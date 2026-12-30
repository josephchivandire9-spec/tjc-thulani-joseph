import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Percent,
  RotateCcw,
  Save,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  applyPercentChange,
  formatDeltaPercent,
  type PriceRoundingMode,
} from "@/lib/pricing";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import {
  BEAT_LICENSE_TEMPLATES_SLUG,
  MEMBERSHIP_TIERS_SLUG,
  isBeatRecord,
  readLicenseTemplates,
  type BeatLicenseTier,
  type MembershipTier,
} from "@/types/storefront";

type FourTiers = [BeatLicenseTier, BeatLicenseTier, BeatLicenseTier, BeatLicenseTier];

type BulkTarget = "all_beats" | "all_songs" | "license_defaults" | "membership_tiers";

interface PreviewRow {
  id: string;
  label: string;
  field: string;
  oldPrice: number;
  newPrice: number;
  metaKey?: string;
  tierIndex?: number;
}

interface BeatDraft {
  basic: string;
  premium: string;
  unlimited: string;
  exclusive: string;
}

interface CatalogPricingPanelProps {
  mode: "bulk" | "catalog";
  globalSongUsd: number;
  membershipTiers: MembershipTier[];
  tiersRecord: ContentRecord | null;
  onMembershipTiersApplied: (next: MembershipTier[]) => void;
}

function readNum(meta: Record<string, unknown>, key: string, fallback: number): number {
  const n = Number(meta[key]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parseOptionalPositive(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

export function CatalogPricingPanel({
  mode,
  globalSongUsd,
  membershipTiers,
  tiersRecord,
  onMembershipTiersApplied,
}: CatalogPricingPanelProps) {
  const queryClient = useQueryClient();
  const songsRepo = useMemo(() => services().repository<ContentRecord>("songs"), []);
  const configRepo = useMemo(() => services().repository<ContentRecord>("site_configuration"), []);

  const catalogQuery = useQuery({
    queryKey: ["admin", "pricing-catalog"],
    queryFn: async () => {
      const result = await songsRepo.list({
        perPage: 100,
        orderBy: "updated_at",
        ascending: false,
      });
      if (result.error) throw new Error(result.error.message);
      return result.data.items.filter((item) => item.deleted_at === null);
    },
  });

  const templatesQuery = useQuery({
    queryKey: ["site-config-license-templates"],
    queryFn: async () => {
      const result = await configRepo.list({
        perPage: 30,
        orderBy: "updated_at",
        ascending: false,
      });
      if (result.error) throw new Error(result.error.message);
      return (
        result.data.items.find(
          (i) => i.slug === BEAT_LICENSE_TEMPLATES_SLUG && i.deleted_at === null,
        ) ?? null
      );
    },
  });

  const allItems = useMemo(() => catalogQuery.data ?? [], [catalogQuery.data]);
  const songs = useMemo(() => allItems.filter((item) => !isBeatRecord(item)), [allItems]);
  const beats = useMemo(() => allItems.filter((item) => isBeatRecord(item)), [allItems]);

  const savedTemplates = useMemo<FourTiers>(
    () => readLicenseTemplates(templatesQuery.data ?? null),
    [templatesQuery.data],
  );

  // Quick-editor state for default 4-tier license prices
  const [templatePrices, setTemplatePrices] = useState<[string, string, string, string]>([
    String(savedTemplates[0].priceUsd),
    String(savedTemplates[1].priceUsd),
    String(savedTemplates[2].priceUsd),
    String(savedTemplates[3].priceUsd),
  ]);
  const [templateHydrated, setTemplateHydrated] = useState(false);

  useEffect(() => {
    if (!templatesQuery.isPending && !templateHydrated) {
      setTemplatePrices([
        String(savedTemplates[0].priceUsd),
        String(savedTemplates[1].priceUsd),
        String(savedTemplates[2].priceUsd),
        String(savedTemplates[3].priceUsd),
      ]);
      setTemplateHydrated(true);
    }
  }, [templatesQuery.isPending, templateHydrated, savedTemplates]);

  // Inline row drafts
  const [songDrafts, setSongDrafts] = useState<Record<string, string>>({});
  const [beatDrafts, setBeatDrafts] = useState<Record<string, BeatDraft>>({});

  // Bulk adjustment state
  const [bulkTarget, setBulkTarget] = useState<BulkTarget>("all_beats");
  const [percentInput, setPercentInput] = useState("-5");
  const [rounding, setRounding] = useState<PriceRoundingMode>("exact");
  const [previewRows, setPreviewRows] = useState<PreviewRow[] | null>(null);
  const [previewPercent, setPreviewPercent] = useState<number>(0);
  const [previewTarget, setPreviewTarget] = useState<BulkTarget>("all_beats");

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "pricing-catalog"] });
    void queryClient.invalidateQueries({ queryKey: ["site-config-license-templates"] });
    void queryClient.invalidateQueries({ queryKey: ["site-config-storefront"] });
    void queryClient.invalidateQueries({ queryKey: ["public-site-config"] });
    void queryClient.invalidateQueries({ queryKey: ["public"] });
  };

  const saveTemplatePrices = useMutation({
    mutationFn: async () => {
      const nextPrices = templatePrices.map((raw, idx) => {
        const parsed = Number(raw);
        if (!Number.isFinite(parsed) || parsed < 1) {
          throw new Error(`Enter a valid USD price (>= $1) for ${savedTemplates[idx]?.name ?? "tier"}.`);
        }
        return Math.round(parsed * 100) / 100;
      });
      const updated = savedTemplates.map((tier, idx) => ({
        ...tier,
        priceUsd: nextPrices[idx] ?? tier.priceUsd,
      }));
      const existing = templatesQuery.data ?? null;
      const res = await configRepo.upsertBySlug(BEAT_LICENSE_TEMPLATES_SLUG, {
        title: "Beat License Templates",
        slug: BEAT_LICENSE_TEMPLATES_SLUG,
        category: "storefront",
        description: "Default 4-tier (Basic, Premium, Unlimited, Exclusive) beat license templates.",
        metadata: { ...(existing?.metadata ?? {}), tiers: updated },
        status: "published",
        published_at: existing?.published_at ?? new Date().toISOString(),
      });
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess: () => {
      invalidateAll();
      toast.success("Default 4-tier license prices updated");
    },
    onError: (err: Error) => toast.error("Could not update defaults", { description: err.message }),
  });

  const saveSongPrice = useMutation({
    mutationFn: async ({ song, rawPrice }: { song: ContentRecord; rawPrice: string }) => {
      const nextMeta: Record<string, unknown> = { ...(song.metadata ?? {}) };
      if (rawPrice.trim() === "") {
        delete nextMeta["download_price_usd"];
      } else {
        const parsed = parseOptionalPositive(rawPrice);
        if (parsed === null || parsed < 0.49) {
          throw new Error("Song download price must be at least $0.49 USD or left blank for global default.");
        }
        nextMeta["download_price_usd"] = parsed;
      }
      const res = await songsRepo.update(song.id, { metadata: nextMeta });
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess: (_d, vars) => {
      setSongDrafts((prev) => {
        const copy = { ...prev };
        delete copy[vars.song.id];
        return copy;
      });
      invalidateAll();
      toast.success(`Saved price for "${vars.song.title ?? "Song"}"`);
    },
    onError: (err: Error) => toast.error("Could not save song price", { description: err.message }),
  });

  const saveBeatPrices = useMutation({
    mutationFn: async ({ beat, draft }: { beat: ContentRecord; draft: BeatDraft }) => {
      const basic = parseOptionalPositive(draft.basic);
      const premium = parseOptionalPositive(draft.premium);
      const unlimited = parseOptionalPositive(draft.unlimited);
      const exclusive = parseOptionalPositive(draft.exclusive);
      const nextMeta: Record<string, unknown> = { ...(beat.metadata ?? {}) };

      const pairs: Array<[string, string, number | null]> = [
        ["basic_price_usd", draft.basic, basic],
        ["premium_price_usd", draft.premium, premium],
        ["unlimited_price_usd", draft.unlimited, unlimited],
        ["exclusive_price_usd", draft.exclusive, exclusive],
      ];

      for (const [key, raw, parsed] of pairs) {
        if (raw.trim() === "") {
          delete nextMeta[key];
        } else if (parsed === null || parsed < 1) {
          throw new Error("Beat license prices must be at least $1 USD or blank to inherit template default.");
        } else {
          nextMeta[key] = parsed;
        }
      }

      const res = await songsRepo.update(beat.id, { metadata: nextMeta });
      if (res.error) throw new Error(res.error.message);
    },
    onSuccess: (_d, vars) => {
      setBeatDrafts((prev) => {
        const copy = { ...prev };
        delete copy[vars.beat.id];
        return copy;
      });
      invalidateAll();
      toast.success(`Saved license prices for "${vars.beat.title ?? "Beat"}"`);
    },
    onError: (err: Error) => toast.error("Could not save beat prices", { description: err.message }),
  });

  function buildPreview() {
    const pct = Number(percentInput);
    if (!Number.isFinite(pct) || pct === 0 || pct <= -100 || pct > 500) {
      toast.error("Enter a valid percentage between -99% and +500% (not 0).");
      return;
    }

    const rows: PreviewRow[] = [];

    if (bulkTarget === "all_beats") {
      const tiers: Array<{ key: string; label: string; fallback: number }> = [
        { key: "basic_price_usd", label: savedTemplates[0].name, fallback: savedTemplates[0].priceUsd },
        { key: "premium_price_usd", label: savedTemplates[1].name, fallback: savedTemplates[1].priceUsd },
        { key: "unlimited_price_usd", label: savedTemplates[2].name, fallback: savedTemplates[2].priceUsd },
        { key: "exclusive_price_usd", label: savedTemplates[3].name, fallback: savedTemplates[3].priceUsd },
      ];
      for (const beat of beats) {
        const meta = (beat.metadata ?? {}) as Record<string, unknown>;
        for (const t of tiers) {
          const oldPrice = readNum(meta, t.key, t.fallback);
          const newPrice = applyPercentChange(oldPrice, pct, rounding, 1);
          rows.push({
            id: beat.id,
            label: beat.title ?? "Untitled Beat",
            field: t.label,
            oldPrice,
            newPrice,
            metaKey: t.key,
          });
        }
      }
    } else if (bulkTarget === "all_songs") {
      for (const song of songs) {
        const meta = (song.metadata ?? {}) as Record<string, unknown>;
        const oldPrice = readNum(meta, "download_price_usd", globalSongUsd);
        const newPrice = applyPercentChange(oldPrice, pct, rounding, 0.49);
        rows.push({
          id: song.id,
          label: song.title ?? "Untitled Song",
          field: "Download",
          oldPrice,
          newPrice,
          metaKey: "download_price_usd",
        });
      }
    } else if (bulkTarget === "license_defaults") {
      savedTemplates.forEach((tier, index) => {
        const oldPrice = tier.priceUsd;
        const newPrice = applyPercentChange(oldPrice, pct, rounding, 1);
        rows.push({
          id: tier.id,
          label: tier.name,
          field: "Template Default",
          oldPrice,
          newPrice,
          tierIndex: index,
        });
      });
    } else if (bulkTarget === "membership_tiers") {
      membershipTiers.forEach((tier, index) => {
        if (tier.monthlyUsd > 0) {
          rows.push({
            id: `${tier.id}:monthly`,
            label: tier.name || `Tier ${index + 1}`,
            field: "Monthly",
            oldPrice: tier.monthlyUsd,
            newPrice: applyPercentChange(tier.monthlyUsd, pct, rounding, 0.49),
            metaKey: "monthlyUsd",
            tierIndex: index,
          });
        }
        if (tier.annualUsd > 0) {
          rows.push({
            id: `${tier.id}:annual`,
            label: tier.name || `Tier ${index + 1}`,
            field: "Annual",
            oldPrice: tier.annualUsd,
            newPrice: applyPercentChange(tier.annualUsd, pct, rounding, 1),
            metaKey: "annualUsd",
            tierIndex: index,
          });
        }
      });
    }

    if (rows.length === 0) {
      toast.info("No matching items found to adjust in this category.");
      return;
    }

    setPreviewPercent(pct);
    setPreviewTarget(bulkTarget);
    setPreviewRows(rows);
  }

  const applyBulk = useMutation({
    mutationFn: async () => {
      if (!previewRows || previewRows.length === 0) return 0;

      if (previewTarget === "all_beats" || previewTarget === "all_songs") {
        const byId = new Map<string, PreviewRow[]>();
        for (const row of previewRows) {
          const list = byId.get(row.id) ?? [];
          list.push(row);
          byId.set(row.id, list);
        }

        let updatedCount = 0;
        for (const [id, changes] of byId.entries()) {
          const record = allItems.find((item) => item.id === id);
          if (!record) continue;
          const nextMeta: Record<string, unknown> = { ...(record.metadata ?? {}) };
          for (const ch of changes) {
            if (ch.metaKey) nextMeta[ch.metaKey] = ch.newPrice;
          }
          const res = await songsRepo.update(id, { metadata: nextMeta });
          if (res.error) throw new Error(res.error.message);
          updatedCount += 1;
        }
        return updatedCount;
      }

      if (previewTarget === "license_defaults") {
        const updated = savedTemplates.map((tier, idx) => {
          const row = previewRows.find((r) => r.tierIndex === idx);
          return row ? { ...tier, priceUsd: row.newPrice } : tier;
        });
        const existing = templatesQuery.data ?? null;
        const res = await configRepo.upsertBySlug(BEAT_LICENSE_TEMPLATES_SLUG, {
          title: "Beat License Templates",
          slug: BEAT_LICENSE_TEMPLATES_SLUG,
          category: "storefront",
          description: "Default 4-tier (Basic, Premium, Unlimited, Exclusive) beat license templates.",
          metadata: { ...(existing?.metadata ?? {}), tiers: updated },
          status: "published",
          published_at: existing?.published_at ?? new Date().toISOString(),
        });
        if (res.error) throw new Error(res.error.message);
        setTemplatePrices([
          String(updated[0]?.priceUsd ?? savedTemplates[0].priceUsd),
          String(updated[1]?.priceUsd ?? savedTemplates[1].priceUsd),
          String(updated[2]?.priceUsd ?? savedTemplates[2].priceUsd),
          String(updated[3]?.priceUsd ?? savedTemplates[3].priceUsd),
        ]);
        return updated.length;
      }

      // membership_tiers
      const nextTiers = membershipTiers.map((tier, idx) => {
        const monthlyRow = previewRows.find(
          (r) => r.tierIndex === idx && r.metaKey === "monthlyUsd",
        );
        const annualRow = previewRows.find(
          (r) => r.tierIndex === idx && r.metaKey === "annualUsd",
        );
        return {
          ...tier,
          ...(monthlyRow ? { monthlyUsd: monthlyRow.newPrice } : {}),
          ...(annualRow ? { annualUsd: annualRow.newPrice } : {}),
        };
      });
      const res = await configRepo.upsertBySlug(MEMBERSHIP_TIERS_SLUG, {
        title: "Membership Tiers",
        slug: MEMBERSHIP_TIERS_SLUG,
        category: "storefront",
        description: "Admin-managed monthly and annual membership tiers.",
        metadata: { ...(tiersRecord?.metadata ?? {}), tiers: nextTiers },
        status: "published",
        published_at: tiersRecord?.published_at ?? new Date().toISOString(),
      });
      if (res.error) throw new Error(res.error.message);
      onMembershipTiersApplied(nextTiers);
      return nextTiers.length;
    },
    onSuccess: (count) => {
      setPreviewRows(null);
      setSongDrafts({});
      setBeatDrafts({});
      invalidateAll();
      toast.success(`Applied ${previewPercent > 0 ? `+${previewPercent}%` : `${previewPercent}%`} update to ${count} item(s)`);
    },
    onError: (err: Error) => toast.error("Could not apply bulk update", { description: err.message }),
  });

  if (mode === "bulk") {
    return (
      <Card className="surface-panel border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Percent className="size-5 text-gold" aria-hidden />
            Bulk % Price Adjuster (Preview &amp; Approve)
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Adjust prices across your beats, songs, default license tiers, or paid memberships by any percentage. Nothing changes until you review the before/after table and click Approve &amp; Apply.
          </p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Target group</p>
              <Select
                value={bulkTarget}
                onValueChange={(val) => {
                  setBulkTarget(val as BulkTarget);
                  setPreviewRows(null);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all_beats">All Beats ({beats.length})</SelectItem>
                  <SelectItem value="all_songs">All Songs ({songs.length})</SelectItem>
                  <SelectItem value="license_defaults">4-Tier License Defaults (4)</SelectItem>
                  <SelectItem value="membership_tiers">Paid Membership Tiers</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Percentage change (%)</p>
              <Input
                type="number"
                step="0.5"
                value={percentInput}
                onChange={(e) => {
                  setPercentInput(e.target.value);
                  setPreviewRows(null);
                }}
                placeholder="-5 or +10"
                className="numeric font-mono"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {["-15", "-10", "-5", "5", "10"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setPercentInput(preset);
                      setPreviewRows(null);
                    }}
                    className={`rounded-md border px-2 py-0.5 font-mono text-[0.7rem] transition-colors ${
                      percentInput === preset
                        ? "border-gold bg-gold text-gold-foreground"
                        : "border-border text-muted-foreground hover:border-gold/60 hover:text-foreground"
                    }`}
                  >
                    {Number(preset) > 0 ? `+${preset}%` : `${preset}%`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Rounding style</p>
              <Select
                value={rounding}
                onValueChange={(val) => {
                  setRounding(val as PriceRoundingMode);
                  setPreviewRows(null);
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="exact">Exact cents (e.g. $27.55)</SelectItem>
                  <SelectItem value="whole">Whole dollar (e.g. $28.00)</SelectItem>
                  <SelectItem value="ending_99">End in .99 (e.g. $27.99)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={buildPreview}
              disabled={catalogQuery.isPending || templatesQuery.isPending}
              className="btn-gold gap-1.5 font-semibold text-gold-foreground"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              Preview changes
            </Button>
            {previewRows && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreviewRows(null)}
                className="gap-1.5"
              >
                <X className="size-4" aria-hidden />
                Cancel preview
              </Button>
            )}
          </div>

          {previewRows && (
            <div className="space-y-4 rounded-xl border border-gold/50 bg-accent/15 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                    Approval Required
                  </p>
                  <p className="text-sm text-foreground">
                    {previewRows.length} price update(s) ready ({previewPercent > 0 ? `+${previewPercent}%` : `${previewPercent}%`}).
                  </p>
                </div>
                <Button
                  type="button"
                  disabled={applyBulk.isPending}
                  onClick={() => applyBulk.mutate()}
                  className="btn-gold gap-1.5 font-semibold text-gold-foreground"
                >
                  <CheckCircle2 className="size-4" aria-hidden />
                  {applyBulk.isPending ? "Applying…" : "Approve & Apply"}
                </Button>
              </div>

              <div className="max-h-80 overflow-auto rounded-lg border border-border bg-background/70">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-border bg-card text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Item</th>
                      <th className="px-3 py-2 font-medium">Tier / Field</th>
                      <th className="px-3 py-2 text-right font-medium">Current</th>
                      <th className="px-3 py-2 text-right font-medium">New</th>
                      <th className="px-3 py-2 text-right font-medium">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {previewRows.map((row) => (
                      <tr key={`${row.id}:${row.field}`}>
                        <td className="px-3 py-2 font-medium text-foreground">{row.label}</td>
                        <td className="px-3 py-2 text-muted-foreground">{row.field}</td>
                        <td className="numeric px-3 py-2 text-right font-mono text-muted-foreground">
                          ${row.oldPrice.toFixed(2)}
                        </td>
                        <td className="numeric px-3 py-2 text-right font-mono font-semibold text-gold">
                          ${row.newPrice.toFixed(2)}
                        </td>
                        <td className="numeric px-3 py-2 text-right font-mono text-muted-foreground">
                          {formatDeltaPercent(row.oldPrice, row.newPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Default 4-tier license prices */}
      <Card className="surface-panel border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Default Beat License Prices (4 Tiers)</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Beats without a custom override inherit these live USD prices on the public Beat Store.
            </p>
          </div>
          <Button
            className="rounded-full"
            size="sm"
            disabled={saveTemplatePrices.isPending || templatesQuery.isPending}
            onClick={() => saveTemplatePrices.mutate()}
          >
            <Save className="size-4" aria-hidden />
            {saveTemplatePrices.isPending ? "Saving…" : "Save defaults"}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {savedTemplates.map((tier, idx) => (
              <div key={tier.id} className="rounded-lg border border-border bg-background/50 p-3">
                <p className="text-xs font-semibold text-foreground">{tier.name}</p>
                <p className="text-[0.68rem] uppercase tracking-[0.14em] text-muted-foreground">
                  {tier.durationLabel}
                </p>
                <Input
                  type="number"
                  min="1"
                  step="0.01"
                  value={templatePrices[idx] ?? ""}
                  onChange={(e) => {
                    const next: [string, string, string, string] = [...templatePrices] as [
                      string,
                      string,
                      string,
                      string,
                    ];
                    next[idx] = e.target.value;
                    setTemplatePrices(next);
                  }}
                  className="numeric mt-2 h-9 font-mono text-sm"
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Individual Song Download Prices */}
      <Card className="surface-panel border-border">
        <CardHeader>
          <CardTitle className="text-lg">Song Download Prices ({songs.length})</CardTitle>
          <p className="text-xs text-muted-foreground">
            Leave blank to inherit the global song price (${globalSongUsd.toFixed(2)} USD), or set a custom USD download price per track.
          </p>
        </CardHeader>
        <CardContent>
          {catalogQuery.isPending ? (
            <p className="text-sm text-muted-foreground">Loading songs…</p>
          ) : songs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No songs found yet.</p>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-background/40">
              {songs.map((song) => {
                const meta = (song.metadata ?? {}) as Record<string, unknown>;
                const storedRaw = meta["download_price_usd"];
                const storedStr =
                  storedRaw !== undefined && storedRaw !== null && Number(storedRaw) > 0
                    ? String(storedRaw)
                    : "";
                const draft = songDrafts[song.id] ?? storedStr;
                const isDirty = song.id in songDrafts && draft !== storedStr;

                return (
                  <div
                    key={song.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {song.title ?? "Untitled Song"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {storedStr ? `Custom: $${Number(storedStr).toFixed(2)}` : `Global default: $${globalSongUsd.toFixed(2)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0.49"
                        step="0.01"
                        placeholder={globalSongUsd.toFixed(2)}
                        value={draft}
                        onChange={(e) =>
                          setSongDrafts((prev) => ({ ...prev, [song.id]: e.target.value }))
                        }
                        className="numeric h-9 w-28 font-mono text-xs"
                        aria-label={`Price for ${song.title ?? "song"}`}
                      />
                      {storedStr && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          title="Reset to global default"
                          onClick={() => saveSongPrice.mutate({ song, rawPrice: "" })}
                          disabled={saveSongPrice.isPending}
                        >
                          <RotateCcw className="size-3.5" aria-hidden />
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant={isDirty ? "default" : "outline"}
                        disabled={!isDirty || saveSongPrice.isPending}
                        onClick={() => saveSongPrice.mutate({ song, rawPrice: draft })}
                        className="h-9"
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Individual Beat License Prices */}
      <Card className="surface-panel border-border">
        <CardHeader>
          <CardTitle className="text-lg">Beat License Prices ({beats.length})</CardTitle>
          <p className="text-xs text-muted-foreground">
            Override any tier price per beat in USD. Blank fields automatically inherit your saved default template price.
          </p>
        </CardHeader>
        <CardContent>
          {catalogQuery.isPending ? (
            <p className="text-sm text-muted-foreground">Loading beats…</p>
          ) : beats.length === 0 ? (
            <p className="text-sm text-muted-foreground">No beats found yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-background/40">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-border bg-card text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Beat</th>
                    <th className="px-2 py-2.5 font-medium">{savedTemplates[0].name}</th>
                    <th className="px-2 py-2.5 font-medium">{savedTemplates[1].name}</th>
                    <th className="px-2 py-2.5 font-medium">{savedTemplates[2].name}</th>
                    <th className="px-2 py-2.5 font-medium">{savedTemplates[3].name}</th>
                    <th className="px-4 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {beats.map((beat) => {
                    const meta = (beat.metadata ?? {}) as Record<string, unknown>;
                    const stored: BeatDraft = {
                      basic: meta["basic_price_usd"] ? String(meta["basic_price_usd"]) : "",
                      premium: meta["premium_price_usd"] ? String(meta["premium_price_usd"]) : "",
                      unlimited: meta["unlimited_price_usd"] ? String(meta["unlimited_price_usd"]) : "",
                      exclusive: meta["exclusive_price_usd"] ? String(meta["exclusive_price_usd"]) : "",
                    };
                    const draft = beatDrafts[beat.id] ?? stored;
                    const isDirty =
                      beat.id in beatDrafts &&
                      (draft.basic !== stored.basic ||
                        draft.premium !== stored.premium ||
                        draft.unlimited !== stored.unlimited ||
                        draft.exclusive !== stored.exclusive);

                    const fields: Array<{ key: keyof BeatDraft; placeholder: number }> = [
                      { key: "basic", placeholder: savedTemplates[0].priceUsd },
                      { key: "premium", placeholder: savedTemplates[1].priceUsd },
                      { key: "unlimited", placeholder: savedTemplates[2].priceUsd },
                      { key: "exclusive", placeholder: savedTemplates[3].priceUsd },
                    ];

                    return (
                      <tr key={beat.id}>
                        <td className="px-4 py-3 font-medium text-foreground">
                          {beat.title ?? "Untitled Beat"}
                        </td>
                        {fields.map((f) => (
                          <td key={f.key} className="px-2 py-2">
                            <Input
                              type="number"
                              min="1"
                              step="0.01"
                              placeholder={String(f.placeholder)}
                              value={draft[f.key]}
                              onChange={(e) =>
                                setBeatDrafts((prev) => ({
                                  ...prev,
                                  [beat.id]: { ...draft, [f.key]: e.target.value },
                                }))
                              }
                              className="numeric h-8 w-24 font-mono text-xs"
                              aria-label={`${beat.title ?? "beat"} ${f.key} price`}
                            />
                          </td>
                        ))}
                        <td className="px-4 py-2 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant={isDirty ? "default" : "outline"}
                            disabled={!isDirty || saveBeatPrices.isPending}
                            onClick={() => saveBeatPrices.mutate({ beat, draft })}
                            className="h-8 text-xs"
                          >
                            Save
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
