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
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import {
  MEMBERSHIP_TIERS_SLUG,
  STOREFRONT_PRICING_SLUG,
  readMembershipTiers,
  readStorefrontPricing,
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
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!configQuery.isPending && !hydrated && configQuery.data) {
      const pricing = readStorefrontPricing(configQuery.data.pricingRecord);
      setSongDownloadUsd(String(pricing.songDownloadUsd));
      setRates(
        Object.fromEntries(
          DEFAULT_CURRENCIES.map((c) => [c.code, String(pricing.rates[c.code] ?? c.ratePerUsd)]),
        ),
      );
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
    setTiers([
      {
        id: makeTierId("free"),
        name: "Free",
        tagline: "Stream all released music in the browser",
        monthlyUsd: 0,
        annualUsd: 0,
        perks: [
          "Stream all released songs free in the browser",
          "Flat per-track fee when downloading singles",
          "Audition dual 30-second beat previews",
        ],
        highlighted: false,
        enabled: true,
        position: 0,
      },
      {
        id: makeTierId("plus"),
        name: "Plus",
        tagline: "Early releases & selected downloads",
        monthlyUsd: 9,
        annualUsd: 90,
        perks: [
          "Early access to new singles and demos",
          "Limited monthly song downloads included",
          "Member discounts on beat store licenses",
        ],
        highlighted: true,
        enabled: true,
        position: 1,
      },
      {
        id: makeTierId("full-access"),
        name: "Full Access",
        tagline: "All songs, beats, and videos included",
        monthlyUsd: 29,
        annualUsd: 290,
        perks: [
          "Download all released songs included",
          "Full access to published beats and license perks",
          "Download exclusive videos and studio sessions",
        ],
        highlighted: false,
        enabled: true,
        position: 2,
      },
    ]);
    toast.info("Loaded editable starter tiers. Review prices and perks, then click Save tiers to publish.");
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
          Configure your global USD song download price, pre-saved currency conversion rates, and membership tiers. Everything saves directly into your existing Supabase <code>site_configuration</code> table.
        </p>
      </div>

      {/* Pricing & Currency Rates */}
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

      {/* Membership Tiers Manager */}
      <Card className="surface-panel border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Membership Tiers</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Create, edit, reorder, enable, or remove plans. Set $0 for a Free tier. Nothing is published until you click Save tiers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={loadStarterTiers}>
              Load Starter Tiers (Free / Plus / Full Access)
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
              <p className="font-display text-base font-semibold">No membership tiers created yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Load editable starter tiers (Free, Plus, Full Access) or create a custom tier, then click Save tiers to publish.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={loadStarterTiers}>
                  Load Starter Tiers (Free / Plus / Full Access)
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
    </div>
  );
}
