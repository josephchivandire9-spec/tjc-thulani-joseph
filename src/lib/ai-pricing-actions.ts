import { applyPercentChange, type PriceRoundingMode } from "@/lib/pricing";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import type { AIPricingProposal, AIPricingProposalRounding } from "@/services/ai/types";
import {
  BEAT_LICENSE_TEMPLATES_SLUG,
  MEMBERSHIP_TIERS_SLUG,
  STOREFRONT_PRICING_SLUG,
  isBeatRecord,
  readLicenseTemplates,
  readMembershipTiers,
  readStorefrontPricing,
} from "@/types/storefront";

export interface AIPricePreviewRow {
  recordId: string;
  label: string;
  field: string;
  oldPrice: number;
  newPrice: number;
  metaKey?: string;
  tierIndex?: number;
}

export interface AIPricePreviewResult {
  rows: AIPricePreviewRow[];
  songs: ContentRecord[];
  templatesRecord: ContentRecord | null;
  pricingRecord: ContentRecord | null;
  tiersRecord: ContentRecord | null;
}

function makeProposalId(): string {
  return `price-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function readPositive(meta: Record<string, unknown>, key: string, fallback: number): number {
  const n = Number(meta[key]);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parseRounding(text: string): AIPricingProposalRounding {
  if (/\.99|99\s*cent|ending\s*in\s*\.?99/i.test(text)) return "ending_99";
  if (/whole\s*dollar|nearest\s*dollar|round\s*to\s*(?:whole|dollar)/i.test(text)) return "whole";
  return "exact";
}

/**
 * Lightweight natural-language parser for common admin pricing commands.
 * Never mutates data directly — returns a proposal requiring Admin/CEO approval.
 */
export function parseLocalPricingCommand(input: string): AIPricingProposal | null {
  const text = input.trim();
  if (!text) return null;

  // Pattern 1: Exact global song download price ("set global song price to $2.49")
  const globalSongMatch = text.match(
    /(?:set|change|update)\s+(?:the\s+)?(?:global\s+)?song(?:\s+download)?\s+price\s+to\s+\$?(\d+(?:\.\d{1,2})?)/i,
  );
  if (globalSongMatch?.[1]) {
    const exact = Math.max(0.49, Math.round(Number(globalSongMatch[1]) * 100) / 100);
    return {
      id: makeProposalId(),
      kind: "set_exact",
      target: "global_song_price",
      exactPriceUsd: exact,
      summary: `Set global song download price to $${exact.toFixed(2)} USD`,
      source: "local",
    };
  }

  // Pattern 2: Exact single license tier default ("set basic license to $25")
  const tierMatch = text.match(
    /(?:set|change|update)\s+(?:the\s+)?(basic|premium|unlimited|exclusive)(?:\s+(?:beat|license|licence|tier|default))*\s+(?:price\s+)?to\s+\$?(\d+(?:\.\d{1,2})?)/i,
  );
  if (tierMatch?.[1] && tierMatch[2]) {
    const tierId = tierMatch[1].toLowerCase() as "basic" | "premium" | "unlimited" | "exclusive";
    const exact = Math.max(1, Math.round(Number(tierMatch[2]) * 100) / 100);
    const label = tierId.charAt(0).toUpperCase() + tierId.slice(1);
    return {
      id: makeProposalId(),
      kind: "set_exact",
      target: "single_license_default",
      tierId,
      exactPriceUsd: exact,
      summary: `Set ${label} default license price to $${exact.toFixed(2)} USD`,
      source: "local",
    };
  }

  // Pattern 3: Bulk percentage adjustment ("decrease all beat prices by 5%")
  const directionMatch = text.match(
    /\b(decrease|reduce|lower|drop|cut|discount|increase|raise|bump|boost|hike)\b/i,
  );
  const percentMatch = text.match(/(-?\d+(?:\.\d{1,2})?)\s*%/);
  if (!directionMatch?.[1] || !percentMatch?.[1]) return null;

  const isNegative = /decrease|reduce|lower|drop|cut|discount/i.test(directionMatch[1]);
  const rawPct = Math.abs(Number(percentMatch[1]));
  if (!Number.isFinite(rawPct) || rawPct <= 0 || rawPct > 500) return null;
  if (isNegative && rawPct >= 100) return null;

  const percentDelta = isNegative ? -rawPct : rawPct;
  const rounding = parseRounding(text);

  let target: AIPricingProposal["target"] | null = null;
  let targetLabel = "";

  if (/\b(?:license|licence)\s*(?:template|default|tier)/i.test(text) || /\bdefaults?\b/i.test(text)) {
    target = "license_defaults";
    targetLabel = "4-tier beat license defaults";
  } else if (/\b(?:membership|plan|subscription)s?\b/i.test(text)) {
    target = "membership_tiers";
    targetLabel = "paid membership tiers";
  } else if (/\b(?:song|track|music|single)s?\b/i.test(text)) {
    target = "all_songs";
    targetLabel = "all songs";
  } else if (/\b(?:beat|instrumental|bill)s?\b/i.test(text)) {
    target = "all_beats";
    targetLabel = "all beats";
  }

  if (!target) return null;

  const verb = percentDelta < 0 ? "Decrease" : "Increase";
  return {
    id: makeProposalId(),
    kind: "bulk_percent",
    target,
    percentDelta,
    rounding,
    summary: `${verb} ${targetLabel} by ${Math.abs(percentDelta)}%${
      rounding === "whole"
        ? " (whole dollars)"
        : rounding === "ending_99"
          ? " (ending in .99)"
          : ""
    }`,
    source: "local",
  };
}

export async function buildPricingPreview(
  proposal: AIPricingProposal,
): Promise<AIPricePreviewResult> {
  const songsRepo = services().repository<ContentRecord>("songs");
  const configRepo = services().repository<ContentRecord>("site_configuration");

  const [songsRes, configRes] = await Promise.all([
    songsRepo.list({ perPage: 100, orderBy: "updated_at", ascending: false }),
    configRepo.list({ perPage: 40, orderBy: "updated_at", ascending: false }),
  ]);

  if (songsRes.error) throw new Error(songsRes.error.message);
  if (configRes.error) throw new Error(configRes.error.message);

  const catalog = songsRes.data.items.filter((i) => i.deleted_at === null);
  const configs = configRes.data.items.filter((i) => i.deleted_at === null);

  const templatesRecord =
    configs.find((i) => i.slug === BEAT_LICENSE_TEMPLATES_SLUG) ?? null;
  const pricingRecord =
    configs.find((i) => i.slug === STOREFRONT_PRICING_SLUG) ?? null;
  const tiersRecord =
    configs.find((i) => i.slug === MEMBERSHIP_TIERS_SLUG) ?? null;

  const templates = readLicenseTemplates(templatesRecord);
  const pricing = readStorefrontPricing(pricingRecord);
  const memberships = readMembershipTiers(tiersRecord);
  const rounding: PriceRoundingMode = proposal.rounding ?? "exact";
  const pct = proposal.percentDelta ?? 0;

  const rows: AIPricePreviewRow[] = [];

  if (proposal.target === "global_song_price" && proposal.exactPriceUsd) {
    rows.push({
      recordId: STOREFRONT_PRICING_SLUG,
      label: "Global Song Download",
      field: "Default USD",
      oldPrice: pricing.songDownloadUsd,
      newPrice: Math.max(0.49, Math.round(proposal.exactPriceUsd * 100) / 100),
      metaKey: "song_download_usd",
    });
  } else if (proposal.target === "single_license_default" && proposal.tierId && proposal.exactPriceUsd) {
    const idx = templates.findIndex((t) => t.id === proposal.tierId);
    const tier = idx >= 0 ? templates[idx] : undefined;
    if (tier) {
      rows.push({
        recordId: BEAT_LICENSE_TEMPLATES_SLUG,
        label: tier.name,
        field: "Template Default",
        oldPrice: tier.priceUsd,
        newPrice: Math.max(1, Math.round(proposal.exactPriceUsd * 100) / 100),
        tierIndex: idx,
      });
    }
  } else if (proposal.target === "all_beats") {
    const beats = catalog.filter((i) => isBeatRecord(i));
    const fields = [
      { key: "basic_price_usd", label: templates[0].name, fallback: templates[0].priceUsd },
      { key: "premium_price_usd", label: templates[1].name, fallback: templates[1].priceUsd },
      { key: "unlimited_price_usd", label: templates[2].name, fallback: templates[2].priceUsd },
      { key: "exclusive_price_usd", label: templates[3].name, fallback: templates[3].priceUsd },
    ];
    for (const beat of beats) {
      const meta = (beat.metadata ?? {}) as Record<string, unknown>;
      for (const f of fields) {
        const oldPrice = readPositive(meta, f.key, f.fallback);
        rows.push({
          recordId: beat.id,
          label: beat.title ?? "Untitled Beat",
          field: f.label,
          oldPrice,
          newPrice: applyPercentChange(oldPrice, pct, rounding, 1),
          metaKey: f.key,
        });
      }
    }
  } else if (proposal.target === "all_songs") {
    const songs = catalog.filter((i) => !isBeatRecord(i));
    for (const song of songs) {
      const meta = (song.metadata ?? {}) as Record<string, unknown>;
      const oldPrice = readPositive(meta, "download_price_usd", pricing.songDownloadUsd);
      rows.push({
        recordId: song.id,
        label: song.title ?? "Untitled Song",
        field: "Download",
        oldPrice,
        newPrice: applyPercentChange(oldPrice, pct, rounding, 0.49),
        metaKey: "download_price_usd",
      });
    }
  } else if (proposal.target === "license_defaults") {
    templates.forEach((tier, idx) => {
      rows.push({
        recordId: BEAT_LICENSE_TEMPLATES_SLUG,
        label: tier.name,
        field: "Template Default",
        oldPrice: tier.priceUsd,
        newPrice: applyPercentChange(tier.priceUsd, pct, rounding, 1),
        tierIndex: idx,
      });
    });
  } else if (proposal.target === "membership_tiers") {
    memberships.forEach((tier, idx) => {
      if (tier.monthlyUsd > 0) {
        rows.push({
          recordId: MEMBERSHIP_TIERS_SLUG,
          label: tier.name,
          field: "Monthly",
          oldPrice: tier.monthlyUsd,
          newPrice: applyPercentChange(tier.monthlyUsd, pct, rounding, 0.49),
          metaKey: "monthlyUsd",
          tierIndex: idx,
        });
      }
      if (tier.annualUsd > 0) {
        rows.push({
          recordId: MEMBERSHIP_TIERS_SLUG,
          label: tier.name,
          field: "Annual",
          oldPrice: tier.annualUsd,
          newPrice: applyPercentChange(tier.annualUsd, pct, rounding, 1),
          metaKey: "annualUsd",
          tierIndex: idx,
        });
      }
    });
  }

  return { rows, songs: catalog, templatesRecord, pricingRecord, tiersRecord };
}

export async function applyPricingProposal(
  proposal: AIPricingProposal,
  preview: AIPricePreviewResult,
): Promise<number> {
  const songsRepo = services().repository<ContentRecord>("songs");
  const configRepo = services().repository<ContentRecord>("site_configuration");

  if (proposal.target === "all_beats" || proposal.target === "all_songs") {
    const byId = new Map<string, AIPricePreviewRow[]>();
    for (const row of preview.rows) {
      const list = byId.get(row.recordId) ?? [];
      list.push(row);
      byId.set(row.recordId, list);
    }

    let count = 0;
    for (const [id, changes] of byId.entries()) {
      const record = preview.songs.find((item) => item.id === id);
      if (!record) continue;
      const nextMeta: Record<string, unknown> = { ...(record.metadata ?? {}) };
      for (const ch of changes) {
        if (ch.metaKey) nextMeta[ch.metaKey] = ch.newPrice;
      }
      const res = await songsRepo.update(id, { metadata: nextMeta });
      if (res.error) throw new Error(res.error.message);
      count += 1;
    }
    return count;
  }

  if (proposal.target === "global_song_price") {
    const row = preview.rows[0];
    if (!row) return 0;
    const existing = preview.pricingRecord;
    const res = await configRepo.upsertBySlug(STOREFRONT_PRICING_SLUG, {
      title: "Storefront Pricing & Currency Rates",
      slug: STOREFRONT_PRICING_SLUG,
      category: "storefront",
      description: "Global USD base pricing and pre-saved currency conversion rates.",
      metadata: {
        ...(existing?.metadata ?? {}),
        song_download_usd: row.newPrice,
      },
      status: "published",
      published_at: existing?.published_at ?? new Date().toISOString(),
    });
    if (res.error) throw new Error(res.error.message);
    return 1;
  }

  if (proposal.target === "license_defaults" || proposal.target === "single_license_default") {
    const existing = preview.templatesRecord;
    const currentTiers = readLicenseTemplates(existing);
    const updated = currentTiers.map((tier, idx) => {
      const row = preview.rows.find((r) => r.tierIndex === idx);
      return row ? { ...tier, priceUsd: row.newPrice } : tier;
    });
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
    return preview.rows.length;
  }

  // membership_tiers
  const existing = preview.tiersRecord;
  const currentMemberships = readMembershipTiers(existing);
  const nextTiers = currentMemberships.map((tier, idx) => {
    const mRow = preview.rows.find((r) => r.tierIndex === idx && r.metaKey === "monthlyUsd");
    const aRow = preview.rows.find((r) => r.tierIndex === idx && r.metaKey === "annualUsd");
    return {
      ...tier,
      ...(mRow ? { monthlyUsd: mRow.newPrice } : {}),
      ...(aRow ? { annualUsd: aRow.newPrice } : {}),
    };
  });
  const res = await configRepo.upsertBySlug(MEMBERSHIP_TIERS_SLUG, {
    title: "Membership Tiers",
    slug: MEMBERSHIP_TIERS_SLUG,
    category: "storefront",
    description: "Admin-managed monthly and annual membership tiers.",
    metadata: { ...(existing?.metadata ?? {}), tiers: nextTiers },
    status: "published",
    published_at: existing?.published_at ?? new Date().toISOString(),
  });
  if (res.error) throw new Error(res.error.message);
  return preview.rows.length;
}
