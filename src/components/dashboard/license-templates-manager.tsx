import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatDurationLabel } from "@/config/licence-agreement";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import {
  BEAT_LICENSE_TEMPLATES_SLUG,
  DEFAULT_LICENSE_TIERS,
  readLicenseTemplates,
  type BeatLicenseTier,
} from "@/types/storefront";

type FourTiers = [BeatLicenseTier, BeatLicenseTier, BeatLicenseTier, BeatLicenseTier];

const DURATION_OPTIONS = [
  { value: "6", label: "6 Months" },
  { value: "12", label: "1 Year" },
  { value: "24", label: "2 Years" },
  { value: "36", label: "3 Years" },
  { value: "60", label: "5 Years" },
  { value: "120", label: "10 Years" },
  { value: "perpetual", label: "Perpetual (No expiry)" },
];

function cloneDefaults(): FourTiers {
  return [
    { ...DEFAULT_LICENSE_TIERS[0], rights: [...DEFAULT_LICENSE_TIERS[0].rights] },
    { ...DEFAULT_LICENSE_TIERS[1], rights: [...DEFAULT_LICENSE_TIERS[1].rights] },
    { ...DEFAULT_LICENSE_TIERS[2], rights: [...DEFAULT_LICENSE_TIERS[2].rights] },
    { ...DEFAULT_LICENSE_TIERS[3], rights: [...DEFAULT_LICENSE_TIERS[3].rights] },
  ];
}

export function LicenseTemplatesManager() {
  const queryClient = useQueryClient();
  const repo = useMemo(() => services().repository<ContentRecord>("site_configuration"), []);

  const configQuery = useQuery({
    queryKey: ["site-config-license-templates"],
    queryFn: async () => {
      const result = await repo.list({ perPage: 30, orderBy: "updated_at", ascending: false });
      if (result.error) throw new Error(result.error.message);
      return (
        result.data.items.find(
          (i) => i.slug === BEAT_LICENSE_TEMPLATES_SLUG && i.deleted_at === null,
        ) ?? null
      );
    },
  });

  const [tiers, setTiers] = useState<FourTiers>(cloneDefaults);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!configQuery.isPending && !hydrated) {
      setTiers(readLicenseTemplates(configQuery.data ?? null));
      setHydrated(true);
    }
  }, [configQuery.data, configQuery.isPending, hydrated]);

  const save = useMutation({
    mutationFn: async () => {
      for (const tier of tiers) {
        if (!tier.name.trim()) throw new Error("Every license tier must have a name.");
        if (!Number.isFinite(tier.priceUsd) || tier.priceUsd <= 0) {
          throw new Error(`Price for "${tier.name}" must be greater than 0 USD.`);
        }
      }

      const normalized = tiers.map((tier) => ({
        id: tier.id,
        name: tier.name.trim(),
        category: tier.id === "exclusive" ? "exclusive" : "non_exclusive",
        priceUsd: Math.round(tier.priceUsd * 100) / 100,
        durationMonths: tier.durationMonths,
        durationLabel: formatDurationLabel(tier.durationMonths),
        formats: tier.formats.trim(),
        distributionLimit: tier.distributionLimit.trim(),
        rights: tier.rights.map((r) => r.trim()).filter(Boolean),
        commercialMonetization: tier.commercialMonetization,
        distributionAllowed: tier.distributionAllowed,
        includesMp3: tier.includesMp3,
        includesWav: tier.includesWav,
        includesLyrics: tier.includesLyrics,
        includesStems: tier.includesStems,
        recommended: Boolean(tier.recommended),
      }));

      const existing = configQuery.data ?? null;
      const result = await repo.upsertBySlug(BEAT_LICENSE_TEMPLATES_SLUG, {
        title: "Beat License Templates",
        slug: BEAT_LICENSE_TEMPLATES_SLUG,
        category: "storefront",
        description: "Default 4-tier (Basic, Premium, Unlimited, Exclusive) beat license templates.",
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
      void queryClient.invalidateQueries({ queryKey: ["site-config-license-templates"] });
      void queryClient.invalidateQueries({
        queryKey: ["public-site-config", BEAT_LICENSE_TEMPLATES_SLUG],
      });
      toast.success("4-tier license templates saved");
    },
    onError: (err: Error) => toast.error("Could not save templates", { description: err.message }),
  });

  const updateTier = (id: BeatLicenseTier["id"], patch: Partial<BeatLicenseTier>) => {
    setTiers((prev) => prev.map((tier) => (tier.id === id ? { ...tier, ...patch } : tier)) as FourTiers);
  };

  if (configQuery.isPending) {
    return (
      <div className="mx-auto max-w-6xl">
        <p className="text-sm text-muted-foreground">Loading license templates…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">Licensing · Zero SQL</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Beat License Templates</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Configure all four approved tiers—<strong>Basic</strong>, <strong>Premium</strong>, <strong>Unlimited</strong> (non-exclusive) and <strong>Exclusive</strong>—with individual validity durations, delivered files, and rights clauses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setTiers(cloneDefaults());
              toast.info("Loaded built-in 4-tier defaults. Click Save templates to persist.");
            }}
          >
            <RotateCcw className="size-4" aria-hidden />
            Reset to defaults
          </Button>
          <Button className="rounded-full" disabled={save.isPending} onClick={() => save.mutate()}>
            <Save className="size-4" aria-hidden />
            {save.isPending ? "Saving…" : "Save templates"}
          </Button>
        </div>
      </div>

      <div className="space-y-5">
        {tiers.map((tier) => (
          <Card key={tier.id} className="surface-panel border-border">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-lg">
                <div>
                  <span>{tier.name || tier.id} Licence</span>
                  <span className="ml-2 text-xs font-normal uppercase tracking-[0.14em] text-muted-foreground">
                    {tier.category === "exclusive" ? "Exclusive" : "Non-Exclusive"} · {tier.durationLabel}
                  </span>
                </div>
                <span className="numeric font-mono text-base font-bold text-gold">
                  ${tier.priceUsd.toFixed(2)} USD
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Tier name *</p>
                  <Input
                    value={tier.name}
                    onChange={(e) => updateTier(tier.id, { name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Default price (USD) *</p>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={tier.priceUsd}
                    onChange={(e) =>
                      updateTier(tier.id, { priceUsd: Math.max(0, Number(e.target.value)) })
                    }
                    className="numeric font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Validity duration</p>
                  <Select
                    value={tier.durationMonths === null ? "perpetual" : String(tier.durationMonths)}
                    onValueChange={(val) => {
                      const durationMonths = val === "perpetual" ? null : Number(val);
                      updateTier(tier.id, {
                        durationMonths,
                        durationLabel: formatDurationLabel(durationMonths),
                      });
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DURATION_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground">Formats delivered</p>
                  <Input
                    value={tier.formats}
                    onChange={(e) => updateTier(tier.id, { formats: e.target.value })}
                    placeholder="e.g. MP3 + WAV"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">Distribution / stream limit</p>
                <Input
                  value={tier.distributionLimit}
                  onChange={(e) => updateTier(tier.id, { distributionLimit: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">Rights included (one per line)</p>
                <Textarea
                  rows={4}
                  value={tier.rights.join("\n")}
                  onChange={(e) => updateTier(tier.id, { rights: e.target.value.split(/\r?\n/) })}
                />
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-1 text-sm">
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={tier.commercialMonetization}
                    onCheckedChange={(c) =>
                      updateTier(tier.id, { commercialMonetization: c === true })
                    }
                  />
                  Commercial monetisation
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={tier.distributionAllowed}
                    onCheckedChange={(c) =>
                      updateTier(tier.id, { distributionAllowed: c === true })
                    }
                  />
                  Digital distribution
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={tier.includesMp3}
                    onCheckedChange={(c) => updateTier(tier.id, { includesMp3: c === true })}
                  />
                  MP3
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={tier.includesWav}
                    onCheckedChange={(c) => updateTier(tier.id, { includesWav: c === true })}
                  />
                  WAV
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={tier.includesStems}
                    onCheckedChange={(c) => updateTier(tier.id, { includesStems: c === true })}
                  />
                  Stems (when available)
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={tier.includesLyrics}
                    onCheckedChange={(c) => updateTier(tier.id, { includesLyrics: c === true })}
                  />
                  Reference notes
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox
                    checked={Boolean(tier.recommended)}
                    onCheckedChange={(c) => updateTier(tier.id, { recommended: c === true })}
                  />
                  Popular badge
                </label>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
