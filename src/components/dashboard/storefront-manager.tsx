import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_CURRENCIES, DEFAULT_PRICING_CONFIG, formatConvertedPrice } from "@/config/currency";
import { safeExternalUrl } from "@/lib/media";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import { CatalogPricingPanel } from "@/components/dashboard/catalog-pricing-panel";
import {
  DEFAULT_FREE_PROMO_BANNER,
  DEFAULT_MEMBERSHIP_TIERS,
  MEMBERSHIP_TIERS_SLUG,
  STOREFRONT_PRICING_SLUG,
  readFreePromoBanner,
  readMembershipTiers,
  readStorefrontPricing,
  type FreePromoBannerConfig,
  type MembershipTier,
} from "@/types/storefront";

function makeTierId(name: string) {
  const base = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "tier";
  return `${base}-${Date.now().toString(36).slice(-4)}`;
}

export function StorefrontManager() {
  const queryClient = useQueryClient();
  const repo = useMemo(() => services().repository<ContentRecord>("site_configuration"), []);

  const configQuery = useQuery({
    queryKey: ["site-config-storefront"],
    queryFn: async () => {
      const result = await repo.list({ perPage: 30, orderBy: "updated_at", ascending: false });
      if (result.error) throw new Error(result.error.message);
      const items = result.data.items.filter((i) => i.deleted_at === null);
      return {
        pricingRecord: items.find((i) => i.slug === STOREFRONT_PRICING_SLUG) ?? null,
        tiersRecord: items.find((i) => i.slug === MEMBERSHIP_TIERS_SLUG) ?? null,
      };
    },
  });

  const [songDownloadUsd, setSongDownloadUsd] = useState<string>(
    String(DEFAULT_PRICING_CONFIG.songDownloadUsd),
  );
  const [rates, setRates] = useState<Record<string, string>>(
    Object.fromEntries(DEFAULT_CURRENCIES.map((c) => [c.code, String(c.ratePerUsd)])),
  );
  const [tiers, setTiers] = useState<MembershipTier[]>([]);
  const [promoBanner, setPromoBanner] = useState<FreePromoBannerConfig>(DEFAULT_FREE_PROMO_BANNER);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<"global" | "catalog" | "bulk" | "memberships">("global");

  useEffect(() => {
    if (!configQuery.isPending && !hydrated && configQuery.data) {
      const pricing = readStorefrontPricing(configQuery.data.pricingRecord);
      setSongDownloadUsd(String(pricing.songDownloadUsd));
      setRates(
        Object.fromEntries(
          DEFAULT_CURRENCIES.map((c) => [c.code, String(pricing.rates[c.code] ?? c.ratePerUsd)]),
        ),
      );
      setPromoBanner(readFreePromoBanner(configQuery.data.pricingRecord));
      setTiers(readMembershipTiers(configQuery.data.tiersRecord));
      setHydrated(true);
    }
  }, [configQuery.data, configQuery.isPending, hydrated]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["site-config-storefront"] });
    void queryClient.invalidateQueries({ queryKey: ["public-site-config"] });
  };

  const savePricing = useMutation({
    mutationFn: async () => {
      const parsedUsd = Number(songDownloadUsd);
      if (!Number.isFinite(parsedUsd) || parsedUsd <= 0) {
        throw new Error("Enter a valid USD song download price greater than 0.");
      }

      const nextRates: Record<string, number> = { USD: 1 };
      for (const curr of DEFAULT_CURRENCIES) {
        if (curr.code === "USD") continue;
        const n = Number(rates[curr.code]);
        if (!Number.isFinite(n) || n <= 0) {
          throw new Error(`Enter a valid conversion rate for ${curr.code}.`);
        }
        nextRates[curr.code] = n;
      }

      const rawPromoUrl = promoBanner.ctaUrl.trim();
      const safePromoUrl = rawPromoUrl.startsWith("/")
        ? rawPromoUrl
        : rawPromoUrl
          ? safeExternalUrl(rawPromoUrl)
          : "";
      if (rawPromoUrl && !safePromoUrl) {
        throw new Error("Promo banner link must be a valid https:// URL or a site path like /membership.");
      }

      const existing = configQuery.data?.pricingRecord ?? null;
      const result = await repo.upsertBySlug(STOREFRONT_PRICING_SLUG, {
        title: "Storefront Pricing & Currency Rates",
        slug: STOREFRONT_PRICING_SLUG,
        category: "storefront",
        description: "Global USD base pricing and pre-saved currency conversion rates.",
        metadata: {
          ...(existing?.metadata ?? {}),
          song_download_usd: Number(parsedUsd.toFixed(2)),
          default_currency: "USD",
          rates: nextRates,
          payments_mode: "pending_gateway",
          free_promo_banner: {
            enabled: promoBanner.enabled,
            title: promoBanner.title.trim(),
            body: promoBanner.body.trim(),
            ctaLabel: promoBanner.ctaLabel.trim(),
            ctaUrl: safePromoUrl ?? "",
          },
        },
        status: "published",
        published_at: existing?.published_at ?? new Date().toISOString(),
      });
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    onSuccess: () => {
      invalidate();
      toast.success("Pricing & currency rates saved to Supabase");
    },
    onError: (err: Error) => toast.error("Could not save pricing", { description: err.message }),
  });

  const saveTiers = useMutation({
    mutationFn: async () => {
      for (const tier of tiers) {
        if (!tier.name.trim()) throw new Error("Every membership tier must have a name.");
        if (tier.monthlyUsd < 0 || tier.annualUsd < 0) {
          throw new Error(`Prices for "${tier.name}" cannot be negative.`);
        }
      }

      const normalized = tiers.map((t, index) => ({
        ...t,
        name: t.name.trim(),
        tagline: t.tagline.trim(),
        perks: t.perks.map((p) => p.trim()).filter(Boolean),
        position: index,
      }));

      const existing = configQuery.data?.tiersRecord ?? null;
      const result = await repo.upsertBySlug(MEMBERSHIP_TIERS_SLUG, {
        title: "Membership Tiers",
        slug: MEMBERSHIP_TIERS_SLUG,
        category: "storefront",
        description: "Admin-managed monthly and annual membership tiers.",
        metadata: {
          ...(existing?.metadata ?? {}),
          tiers: normalized,
        },
        status: "published",
        published_at: existing?.published_at ?? new Date().toISOString(),
      });
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    onSuccess: () => {
      invalidate();
      toast.success("Membership tiers saved to Supabase");
    },
    onError: (err: Error) => toast.error("Could not save membership tiers", { description: err.message }),
  });

  const addTier = () => {
    setTiers((prev) => [
      ...prev,
      {
        id: makeTierId(`tier-${prev.length + 1}`),
        name: "",
        tagline: "",
        monthlyUsd: 5,
        annualUsd: 50,
        perks: [],
        highlighted: false,
        enabled: true,
        position: prev.length,
      },
    ]);
  };

  const loadStarterTiers = () => {
    setTiers(
      DEFAULT_MEMBERSHIP_TIERS.map((tier, index) => ({
        ...tier,
        id: makeTierId(tier.id),
        perks: [...tier.perks],
        position: index,
      })),
    );
    toast.info("Loaded Free, Supporter, and All-Access VIP starter tiers. Click Save tiers to publish.");
  };

  const updateTier = (id: string, patch: Partial<MembershipTier>) => {
    setTiers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const moveTier = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= tiers.length) return;
    setTiers((prev) => {
      const next = [...prev];
      const current = next[index];
      const swap = next[target];
      if (!current || !swap) return prev;
      next[index] = swap;
      next[target] = current;
      return next;
    });
  };

  const previewUsd = Number(songDownloadUsd) > 0 ? Number(songDownloadUsd) : 1.99;

  if (configQuery.isPending) {
    return (
      <div className="mx-auto max-w-6xl">
        <p className="text-sm text-muted-foreground">Loading storefront settings…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.28em] text-gold">Storefront · Zero SQL</p>
        <h1 className="mt-3 font-display text-3xl font-semibold">Memberships & Pricing</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Full pricing control across songs, beats, 4-tier license defaults, memberships, currency rates, and bulk percentage adjustments. Everything saves directly into your existing Supabase tables.
        </p>
      </div>

      {/* Unified Console Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3" role="tablist" aria-label="Pricing sections">
        {[
          { id: "global", label: "Global & Currencies" },
          { id: "catalog", label: "Songs & Beats Prices" },
          { id: "bulk", label: "Bulk % Adjuster" },
          { id: "memberships", label: "Memberships & Banner" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`h-9 whitespace-nowrap rounded-md px-4 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? "bg-gold text-gold-foreground"
                : "bg-secondary text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "catalog" && (
        <CatalogPricingPanel
          mode="catalog"
          globalSongUsd={previewUsd}
          membershipTiers={tiers}
          tiersRecord={configQuery.data?.tiersRecord ?? null}
          onMembershipTiersApplied={setTiers}
        />
      )}

      {activeTab === "bulk" && (
        <CatalogPricingPanel
          mode="bulk"
          globalSongUsd={previewUsd}
          membershipTiers={tiers}
          tiersRecord={configQuery.data?.tiersRecord ?? null}
          onMembershipTiersApplied={setTiers}
        />
      )}

      {/* Pricing & Currency Rates */}
      {activeTab === "global" && (
      <Card className="surface-panel border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Song Download Price & Currency Rates</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Base prices are anchored in USD. Fans automatically see prices converted to their region or chosen currency.
            </p>
          </div>
          <Button
            className="rounded-full"
            disabled={savePricing.isPending}
            onClick={() => savePricing.mutate()}
          >
            <Save className="size-4" aria-hidden />
            {savePricing.isPending ? "Saving…" : "Save pricing"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="max-w-xs">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Global song download price (USD)
            </p>
            <Input
              type="number"
              min="0.49"
              step="0.01"
              value={songDownloadUsd}
              onChange={(e) => setSongDownloadUsd(e.target.value)}
              className="numeric mt-2 font-mono"
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Preview ZAR: <span className="numeric font-mono text-gold">{formatConvertedPrice(previewUsd, "ZAR", { ZAR: Number(rates["ZAR"]) || 18.2 })}</span>
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {DEFAULT_CURRENCIES.filter((c) => c.code !== "USD").map((c) => (
              <div key={c.code} className="rounded-lg border border-border bg-background/50 p-3">
                <p className="text-xs font-semibold text-foreground">1 USD → {c.code}</p>
                <Input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={rates[c.code] ?? String(c.ratePerUsd)}
                  onChange={(e) => setRates((prev) => ({ ...prev, [c.code]: e.target.value }))}
                  className="numeric mt-1.5 h-8 font-mono text-xs"
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      )}

      {/* Optional Free-Tier Promo / Sponsor Banner */}
      {activeTab === "memberships" && (
      <Card className="surface-panel border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Free-Tier Promo / Sponsor Banner (Optional)</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Hidden by default. When enabled with a headline, displays cleanly inside the Music and Membership views for Free listeners.
            </p>
          </div>
          <Button
            className="rounded-full"
            variant="outline"
            disabled={savePricing.isPending}
            onClick={() => savePricing.mutate()}
          >
            <Save className="size-4" aria-hidden />
            {savePricing.isPending ? "Saving…" : "Save banner"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={promoBanner.enabled}
              onCheckedChange={(c) => setPromoBanner((prev) => ({ ...prev, enabled: c === true }))}
            />
            Show promo / sponsor banner on Music and Membership pages
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Headline</p>
              <Input
                value={promoBanner.title}
                onChange={(e) => setPromoBanner((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Support the new EP or sponsor spotlight"
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Supporting line</p>
              <Input
                value={promoBanner.body}
                onChange={(e) => setPromoBanner((prev) => ({ ...prev, body: e.target.value }))}
                placeholder="Optional short message"
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Button label</p>
              <Input
                value={promoBanner.ctaLabel}
                onChange={(e) => setPromoBanner((prev) => ({ ...prev, ctaLabel: e.target.value }))}
                placeholder="e.g. Explore plans"
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Button URL (https:// or /path)</p>
              <Input
                value={promoBanner.ctaUrl}
                onChange={(e) => setPromoBanner((prev) => ({ ...prev, ctaUrl: e.target.value }))}
                placeholder="/membership or https://..."
              />
            </div>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Membership Tiers Manager */}
      {activeTab === "memberships" && (
      <Card className="surface-panel border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Membership Tiers</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Until you save custom tiers, the site automatically serves Free, Supporter, and All-Access VIP. Edit, reorder, or disable plans here.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadStarterTiers}>
              Load Starter Tiers (Free / Supporter / All-Access VIP)
            </Button>
            <Button variant="outline" size="sm" onClick={addTier}>
              <Plus className="size-4" aria-hidden />
              Add tier
            </Button>
            <Button
              className="rounded-full"
              size="sm"
              disabled={saveTiers.isPending}
              onClick={() => saveTiers.mutate()}
            >
              <Save className="size-4" aria-hidden />
              {saveTiers.isPending ? "Saving…" : "Save tiers"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {tiers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <p className="font-display text-base font-semibold">Using default Free / Supporter / All-Access VIP tiers</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Load the default tiers to customize prices and perks, or create a custom tier, then click Save tiers to publish your override.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={loadStarterTiers}>
                  Load Starter Tiers (Free / Supporter / All-Access VIP)
                </Button>
                <Button variant="outline" onClick={addTier}>
                  <Plus className="size-4" aria-hidden />
                  Create custom tier
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {tiers.map((tier, index) => (
                <div
                  key={tier.id}
                  className="space-y-4 rounded-xl border border-border bg-background/40 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-display text-sm font-semibold text-gold">
                      Tier {index + 1} {tier.name ? `· ${tier.name}` : ""}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={index === 0}
                        onClick={() => moveTier(index, -1)}
                        aria-label="Move tier up"
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={index === tiers.length - 1}
                        onClick={() => moveTier(index, 1)}
                        aria-label="Move tier down"
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => setTiers((prev) => prev.filter((t) => t.id !== tier.id))}
                        aria-label="Remove tier"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Tier name *</p>
                      <Input
                        value={tier.name}
                        onChange={(e) => updateTier(tier.id, { name: e.target.value })}
                        placeholder="e.g. Fan"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Tagline</p>
                      <Input
                        value={tier.tagline}
                        onChange={(e) => updateTier(tier.id, { tagline: e.target.value })}
                        placeholder="Short subtitle"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Monthly price (USD, 0 = Free)</p>
                      <Input
                        type="number"
                        min="0"
                        step="0.5"
                        value={tier.monthlyUsd}
                        onChange={(e) =>
                          updateTier(tier.id, { monthlyUsd: Math.max(0, Number(e.target.value)) })
                        }
                        className="numeric font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Annual price (USD, 0 = Free)</p>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={tier.annualUsd}
                        onChange={(e) =>
                          updateTier(tier.id, { annualUsd: Math.max(0, Number(e.target.value)) })
                        }
                        className="numeric font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs text-muted-foreground">Perks (one per line)</p>
                    <Textarea
                      rows={3}
                      value={tier.perks.join("\n")}
                      onChange={(e) =>
                        updateTier(tier.id, { perks: e.target.value.split(/\r?\n/) })
                      }
                      placeholder="Early access to new singles&#10;Monthly unreleased demo"
                    />
                  </div>

                  <div className="flex flex-wrap gap-6">
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={tier.enabled}
                        onCheckedChange={(c) => updateTier(tier.id, { enabled: c === true })}
                      />
                      Visible on public site
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={tier.highlighted}
                        onCheckedChange={(c) => updateTier(tier.id, { highlighted: c === true })}
                      />
                      Highlight as most popular
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  );
}
