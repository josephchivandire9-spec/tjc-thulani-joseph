import { DEFAULT_PRICING_CONFIG, type PricingConfig } from "@/config/currency";
import {
  CURRENT_AGREEMENT_VERSION,
  PLATFORM_IDENTITY,
  PRODUCER_IDENTITY,
  formatDurationLabel,
  maskBuyerName,
  type EffectiveLicenceStatus,
} from "@/config/licence-agreement";
import {
  externalMediaProvider,
  getExternalMediaEmbed,
  getExternalMediaLinks,
  getMediaRef,
  isDirectMediaUrl,
  mediaUrl,
  resolveMedia,
  safeExternalUrl,
  type ExternalMediaEmbed,
  type ExternalMediaLink,
  type MediaRef,
} from "@/lib/media";
import type { ContentRecord } from "@/types";

export const STOREFRONT_PRICING_SLUG = "storefront-pricing";
export const MEMBERSHIP_TIERS_SLUG = "membership-tiers";
export const HOT_BANNER_SLUG = "hot-banner";
export const BEAT_LICENSE_TEMPLATES_SLUG = "beat-license-templates";
export const LICENCE_REGISTER_SLUG = "licence-register";
export const LICENCE_VERIFY_INDEX_SLUG = "licence-verify-index";
export const ORDER_SUBJECT_PREFIX = "[ORDER:";
export const MEMBERSHIP_SUBJECT_PREFIX = "[MEMBERSHIP:";

export type LicenseTierId = "basic" | "premium" | "unlimited" | "exclusive";
export type LicenseCategory = "non_exclusive" | "exclusive";

export interface BeatLicenseTier {
  id: LicenseTierId;
  name: string;
  category: LicenseCategory;
  priceUsd: number;
  durationMonths: number | null;
  durationLabel: string;
  formats: string;
  distributionLimit: string;
  rights: string[];
  commercialMonetization: boolean;
  distributionAllowed: boolean;
  includesMp3: boolean;
  includesWav: boolean;
  includesLyrics: boolean;
  includesStems: boolean;
  recommended?: boolean;
}

export interface BeatPreviewSegment {
  label: string;
  startSec: number;
  endSec: number;
  /** Optional custom uploaded clip URL overriding the time window on the main audio file. */
  clipUrl: string | null;
}

export interface StorefrontBeat {
  id: string;
  beatCode: string;
  title: string;
  producer: string;
  genre: string;
  mood: string;
  bpm: number;
  musicalKey: string;
  tags: string[];
  durationSec: number;
  cover: string | null;
  audioUrl: string | null;
  embed: ExternalMediaEmbed | null;
  externalLinks: ExternalMediaLink[];
  description: string;
  lyricsSheet: string;
  previews: [BeatPreviewSegment, BeatPreviewSegment];
  licenses: BeatLicenseTier[];
  publishedAt: string | null;
  featured: boolean;
  soldExclusively: boolean;
}

export interface StorefrontSong {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  bpm: number | null;
  musicalKey: string | null;
  durationSec: number | null;
  cover: string | null;
  audioUrl: string | null;
  embed: ExternalMediaEmbed | null;
  externalLinks: ExternalMediaLink[];
  description: string;
  downloadPriceUsd: number | null;
  featured: boolean;
  isHot: boolean;
  publishedAt: string | null;
}

export interface MembershipTier {
  id: string;
  name: string;
  tagline: string;
  monthlyUsd: number;
  annualUsd: number;
  perks: string[];
  highlighted: boolean;
  enabled: boolean;
  position: number;
}

export interface ActivityFeedItem {
  id: string;
  kind: "song" | "beat" | "video" | "post";
  label: string;
  title: string;
  timestamp: string;
  dateValue: number;
  cover: string | null;
  to: "/music" | "/beats" | "/videos" | "/blog";
}

export const BEAT_GENRES = [
  "All",
  "Afrobeats",
  "Amapiano",
  "Hip-Hop",
  "Trap",
  "R&B / Soul",
  "Gospel / Inspo",
  "Drill",
  "Pop",
] as const;

export const BEAT_MOODS = [
  "All",
  "Energetic",
  "Dark",
  "Chill",
  "Soulful",
  "Uplifting",
  "Emotional",
  "Confident",
] as const;

export const BPM_RANGES = [
  { id: "all", label: "Any BPM", min: 0, max: 300 },
  { id: "slow", label: "70–95", min: 70, max: 95 },
  { id: "mid", label: "96–118", min: 96, max: 118 },
  { id: "fast", label: "119–145", min: 119, max: 145 },
  { id: "high", label: "146+", min: 146, max: 300 },
] as const;

export const DEFAULT_LICENSE_TIERS: [BeatLicenseTier, BeatLicenseTier, BeatLicenseTier, BeatLicenseTier] = [
  {
    id: "basic",
    name: "Basic",
    category: "non_exclusive",
    priceUsd: 29,
    durationMonths: 24,
    durationLabel: "2 Years",
    formats: "High-Quality MP3",
    distributionLimit: "Up to 5,000 streams · Commercial release",
    rights: [
      "Non-exclusive commercial music release",
      "Streaming monetisation permitted",
      "Spotify, Apple Music, YouTube Music, Deezer & Amazon Music",
      "Up to 5,000 audio streams",
      "Credit required: Produced by TJC Thulani Joseph · Licensed through TJC OS",
    ],
    commercialMonetization: true,
    distributionAllowed: true,
    includesMp3: true,
    includesWav: false,
    includesLyrics: false,
    includesStems: false,
  },
  {
    id: "premium",
    name: "Premium",
    category: "non_exclusive",
    priceUsd: 79,
    durationMonths: 60,
    durationLabel: "5 Years",
    formats: "MP3 + WAV",
    distributionLimit: "Up to 250,000 streams · Commercial release",
    rights: [
      "Non-exclusive commercial music release",
      "Streaming monetisation permitted",
      "Spotify, Apple Music, YouTube Music, Deezer & Amazon Music",
      "Up to 250,000 audio streams · 1 music video",
      "Reference lyrics / notes included",
      "Credit required: Produced by TJC Thulani Joseph · Licensed through TJC OS",
    ],
    commercialMonetization: true,
    distributionAllowed: true,
    includesMp3: true,
    includesWav: true,
    includesLyrics: true,
    includesStems: false,
    recommended: true,
  },
  {
    id: "unlimited",
    name: "Unlimited",
    category: "non_exclusive",
    priceUsd: 149,
    durationMonths: 120,
    durationLabel: "10 Years",
    formats: "MP3 + WAV + Stems (when available)",
    distributionLimit: "Extended commercial release · Subject to agreement",
    rights: [
      "Non-exclusive extended commercial release",
      "Streaming monetisation permitted",
      "Spotify, Apple Music, YouTube Music, Deezer & Amazon Music",
      "Unlimited audio streams under agreement terms",
      "Trackout stems included where available",
      "Reference lyrics / notes included",
      "Credit required: Produced by TJC Thulani Joseph · Licensed through TJC OS",
    ],
    commercialMonetization: true,
    distributionAllowed: true,
    includesMp3: true,
    includesWav: true,
    includesLyrics: true,
    includesStems: true,
  },
  {
    id: "exclusive",
    name: "Exclusive",
    category: "exclusive",
    priceUsd: 499,
    durationMonths: null,
    durationLabel: "Perpetual",
    formats: "MP3 + WAV + Trackout Stems (when available)",
    distributionLimit: "Exclusive rights · Beat removed from new sales",
    rights: [
      "Exclusive rights as defined in the signed agreement",
      "Beat removed from future non-exclusive sales after clearance",
      "Earlier non-exclusive buyers retain previously granted rights",
      "Unlimited commercial streams, radio & live performances",
      "Trackout stems & reference notes included where available",
      "Credit required: Produced by TJC Thulani Joseph · Licensed through TJC OS",
    ],
    commercialMonetization: true,
    distributionAllowed: true,
    includesMp3: true,
    includesWav: true,
    includesLyrics: true,
    includesStems: true,
  },
];

export function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const safe = Math.floor(seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function isBeatRecord(record: Pick<ContentRecord, "metadata">): boolean {
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  return meta["item_type"] === "beat";
}

/**
 * Automatically computes two ~30-second preview segments from a track duration.
 * Preview 1: Opening window (0s → min(30, duration)).
 * Preview 2: Midpoint/drop window (starts around 45% in, capped cleanly to track end).
 */
export function computeAutoBeatPreviews(durationSec: number): {
  preview1Start: number;
  preview1End: number;
  preview2Start: number;
  preview2End: number;
} {
  const safeDur = Number.isFinite(durationSec) && durationSec > 0 ? Math.round(durationSec) : 120;
  const p1Start = 0;
  const p1End = Math.min(30, safeDur);

  if (safeDur <= 30) {
    const half = Math.max(1, Math.floor(safeDur / 2));
    return {
      preview1Start: 0,
      preview1End: safeDur,
      preview2Start: Math.min(half, safeDur - 1),
      preview2End: safeDur,
    };
  }

  if (safeDur < 60) {
    const p2Start = Math.max(0, safeDur - 30);
    return {
      preview1Start: p1Start,
      preview1End: p1End,
      preview2Start: p2Start,
      preview2End: safeDur,
    };
  }

  const candidateStart = Math.round(safeDur * 0.45);
  const p2Start = Math.max(30, Math.min(safeDur - 30, candidateStart));
  const p2End = Math.min(safeDur, p2Start + 30);

  return {
    preview1Start: p1Start,
    preview1End: p1End,
    preview2Start: p2Start,
    preview2End: p2End,
  };
}

function asNumber(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function asStringArray(value: unknown, fallback: string[]): string[] {
  if (Array.isArray(value)) {
    const clean = value.map((v) => String(v).trim()).filter(Boolean);
    return clean.length > 0 ? clean : fallback;
  }
  if (typeof value === "string" && value.trim()) {
    const clean = value
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    return clean.length > 0 ? clean : fallback;
  }
  return fallback;
}

function resolveDirectAudioUrl(item: ContentRecord, key: string): string | null {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const uploaded = resolveMedia(meta, key, key === "audio" ? item.url : null);
  const external = meta[`${key}_url`];
  if (uploaded && externalMediaProvider(uploaded) === "direct") {
    return uploaded;
  }
  if (isDirectMediaUrl(external)) {
    return external as string;
  }
  return null;
}

const AUDIO_PLATFORM_KEYS = [
  "spotify_url",
  "apple_music_url",
  "soundcloud_url",
  "youtube_url",
];

function resolveAudioLinks(item: ContentRecord): {
  embed: ExternalMediaEmbed | null;
  externalLinks: ExternalMediaLink[];
} {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const candidates = [
    meta["audio_url"],
    item.url,
    meta["spotify_url"],
    meta["soundcloud_url"],
    meta["youtube_url"],
  ];
  let embed: ExternalMediaEmbed | null = null;
  for (const candidate of candidates) {
    const found = getExternalMediaEmbed(candidate);
    if (found) {
      embed = found;
      break;
    }
  }
  const links = getExternalMediaLinks(meta, AUDIO_PLATFORM_KEYS);
  if (links.length === 0 && typeof meta["audio_url"] === "string") {
    const audioLink = safeExternalUrl(meta["audio_url"]);
    if (audioLink && !isDirectMediaUrl(audioLink)) {
      const prov = externalMediaProvider(audioLink);
      if (prov) {
        links.push({
          key: "audio_url",
          label: prov === "youtube" ? "YouTube" : prov === "spotify" ? "Spotify" : prov === "soundcloud" ? "SoundCloud" : prov === "apple-music" ? "Apple Music" : "Open link",
          url: audioLink,
          provider: prov,
        });
      }
    }
  }
  return { embed, externalLinks: links };
}

export function recordToSong(item: ContentRecord): StorefrontSong {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const artist =
    typeof meta["artist"] === "string" && meta["artist"].trim()
      ? meta["artist"].trim()
      : "Thulani Joseph";
  const album =
    typeof meta["album"] === "string" && meta["album"].trim()
      ? meta["album"].trim()
      : "Single";
  const musicalKey =
    typeof meta["musical_key"] === "string" && meta["musical_key"].trim()
      ? meta["musical_key"].trim()
      : null;
  const { embed, externalLinks } = resolveAudioLinks(item);

  return {
    id: item.id,
    title: item.title?.trim() || "Untitled",
    artist,
    album,
    genre: item.category?.trim() || "Original",
    bpm: asNullableNumber(meta["bpm"]),
    musicalKey,
    durationSec: asNullableNumber(meta["duration_sec"]),
    cover: resolveMedia(meta, "cover", item.thumbnail_url),
    audioUrl: resolveDirectAudioUrl(item, "audio"),
    embed,
    externalLinks,
    description: item.description?.trim() ?? "",
    downloadPriceUsd: asNullableNumber(meta["download_price_usd"]),
    featured: Boolean(meta["featured"]),
    isHot: Boolean(meta["is_hot"]) || Boolean(meta["featured"]),
    publishedAt: item.published_at,
  };
}

export function recordToBeat(
  item: ContentRecord,
  templateDefaults?: [BeatLicenseTier, BeatLicenseTier, BeatLicenseTier, BeatLicenseTier],
): StorefrontBeat {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const durationSec = Math.max(0, Math.round(asNumber(meta["duration_sec"], 0)));
  const auto = computeAutoBeatPreviews(durationSec > 0 ? durationSec : 120);

  const p1Start = Math.max(0, asNumber(meta["preview_1_start"], auto.preview1Start));
  const p1EndRaw = asNumber(meta["preview_1_end"], auto.preview1End);
  const p1End = p1EndRaw > p1Start ? p1EndRaw : p1Start + 30;

  const p2Start = Math.max(0, asNumber(meta["preview_2_start"], auto.preview2Start));
  const p2EndRaw = asNumber(meta["preview_2_end"], auto.preview2End);
  const p2End = p2EndRaw > p2Start ? p2EndRaw : p2Start + 30;

  const p1Clip = resolveDirectAudioUrl(item, "preview_1_clip");
  const p2Clip = resolveDirectAudioUrl(item, "preview_2_clip");

  const baseTiers = templateDefaults ?? DEFAULT_LICENSE_TIERS;
  const basicPrice = Math.max(1, asNumber(meta["basic_price_usd"], baseTiers[0].priceUsd));
  const premiumPrice = Math.max(1, asNumber(meta["premium_price_usd"], baseTiers[1].priceUsd));
  const unlimitedPrice = Math.max(1, asNumber(meta["unlimited_price_usd"], baseTiers[2].priceUsd));
  const exclusivePrice = Math.max(1, asNumber(meta["exclusive_price_usd"], baseTiers[3].priceUsd));

  const tags = Array.isArray(item.tags)
    ? item.tags.filter(Boolean)
    : typeof meta["tags_text"] === "string"
      ? meta["tags_text"].split(",").map((t) => t.trim()).filter(Boolean)
      : [];

  const durationFromMeta = (key: string, fallback: number | null): number | null => {
    const raw = meta[key];
    if (raw === null || raw === "perpetual") return null;
    if (raw === undefined || raw === "") return fallback;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
  };

  const buildTier = (
    def: BeatLicenseTier,
    prefix: "basic" | "premium" | "unlimited" | "exclusive",
    priceUsd: number,
  ): BeatLicenseTier => {
    const durationMonths = durationFromMeta(`${prefix}_duration_months`, def.durationMonths);
    const rawFormats = meta[`${prefix}_formats`];
    const rawLimit = meta[`${prefix}_limit`];
    return {
      ...def,
      priceUsd,
      durationMonths,
      durationLabel: formatDurationLabel(durationMonths),
      formats:
        typeof rawFormats === "string" && rawFormats.trim()
          ? rawFormats.trim()
          : def.formats,
      distributionLimit:
        typeof rawLimit === "string" && rawLimit.trim()
          ? rawLimit.trim()
          : def.distributionLimit,
      rights: asStringArray(meta[`${prefix}_rights`], def.rights),
    };
  };

  const fallbackCode = `TJC-BEAT-${item.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase().padStart(6, "0")}`;
  const beatCode =
    typeof meta["beat_code"] === "string" && meta["beat_code"].trim()
      ? meta["beat_code"].trim()
      : fallbackCode;

  const { embed, externalLinks } = resolveAudioLinks(item);

  return {
    id: item.id,
    beatCode,
    title: item.title?.trim() || "Untitled Beat",
    producer:
      typeof meta["artist"] === "string" && meta["artist"].trim()
        ? meta["artist"].trim()
        : PRODUCER_IDENTITY,
    genre: item.category?.trim() || "Instrumental",
    mood: typeof meta["mood"] === "string" && meta["mood"].trim() ? meta["mood"].trim() : "Energetic",
    bpm: Math.max(40, Math.round(asNumber(meta["bpm"], 110))),
    musicalKey:
      typeof meta["musical_key"] === "string" && meta["musical_key"].trim()
        ? meta["musical_key"].trim()
        : "C minor",
    tags,
    durationSec,
    cover: resolveMedia(meta, "cover", item.thumbnail_url),
    audioUrl: resolveDirectAudioUrl(item, "audio"),
    embed,
    externalLinks,
    description: item.description?.trim() ?? "",
    lyricsSheet:
      (typeof item.body === "string" && item.body.trim()) ||
      (typeof meta["lyrics_sheet"] === "string" ? meta["lyrics_sheet"].trim() : ""),
    previews: [
      {
        label: "Preview 1",
        startSec: p1Start,
        endSec: p1End,
        clipUrl: p1Clip,
      },
      {
        label: "Preview 2",
        startSec: p2Start,
        endSec: p2End,
        clipUrl: p2Clip,
      },
    ],
    licenses: [
      buildTier(baseTiers[0], "basic", basicPrice),
      buildTier(baseTiers[1], "premium", premiumPrice),
      buildTier(baseTiers[2], "unlimited", unlimitedPrice),
      buildTier(baseTiers[3], "exclusive", exclusivePrice),
    ],
    publishedAt: item.published_at,
    featured: Boolean(meta["featured"]),
    soldExclusively: Boolean(meta["sold_exclusively"]),
  };
}

export const DEFAULT_MEMBERSHIP_TIERS: MembershipTier[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Unlimited streaming in the browser — pay only when you download",
    monthlyUsd: 0,
    annualUsd: 0,
    perks: [
      "Unlimited full song streaming in browser",
      "Unlimited 30-second beat previews (Preview 1 & Preview 2)",
      "Flat per-track fee only when downloading singles",
      "Notify first when new Free features launch",
    ],
    highlighted: false,
    enabled: true,
    position: 0,
  },
  {
    id: "supporter",
    name: "Supporter",
    tagline: "Back new releases and unlock member download perks",
    monthlyUsd: 9,
    annualUsd: 89,
    perks: [
      "Everything in Free included",
      "Early access to new singles and demos",
      "Member discounts on beat store licenses",
      "Monthly downloadable release pack",
    ],
    highlighted: true,
    enabled: true,
    position: 1,
  },
  {
    id: "all-access-vip",
    name: "All-Access VIP",
    tagline: "Complete music, beat licensing perks, and exclusive studio drops",
    monthlyUsd: 24,
    annualUsd: 229,
    perks: [
      "Everything in Supporter included",
      "All released song downloads included",
      "Priority licensing & studio session updates",
      "Exclusive video & behind-the-scenes drops",
    ],
    highlighted: false,
    enabled: true,
    position: 2,
  },
];

export function readMembershipTiers(record: ContentRecord | null): MembershipTier[] {
  if (!record) return [];
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const raw = meta["tiers"];
  if (!Array.isArray(raw)) return [];

  return raw
    .map((entry, idx): MembershipTier | null => {
      if (typeof entry !== "object" || entry === null) return null;
      const obj = entry as Record<string, unknown>;
      const id = String(obj["id"] ?? "").trim();
      const name = String(obj["name"] ?? "").trim();
      if (!id || !name) return null;
      return {
        id,
        name,
        tagline: String(obj["tagline"] ?? "").trim(),
        monthlyUsd: Math.max(0, asNumber(obj["monthlyUsd"], 0)),
        annualUsd: Math.max(0, asNumber(obj["annualUsd"], 0)),
        perks: Array.isArray(obj["perks"])
          ? obj["perks"].map((p) => String(p).trim()).filter(Boolean)
          : [],
        highlighted: Boolean(obj["highlighted"]),
        enabled: obj["enabled"] !== false,
        position: asNumber(obj["position"], idx),
      };
    })
    .filter((t): t is MembershipTier => t !== null)
    .sort((a, b) => a.position - b.position);
}

export interface FreePromoBannerConfig {
  enabled: boolean;
  title: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
}

export const DEFAULT_FREE_PROMO_BANNER: FreePromoBannerConfig = {
  enabled: false,
  title: "",
  body: "",
  ctaLabel: "",
  ctaUrl: "",
};

export function readFreePromoBanner(record: ContentRecord | null): FreePromoBannerConfig {
  if (!record) return DEFAULT_FREE_PROMO_BANNER;
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const raw = meta["free_promo_banner"];
  if (typeof raw !== "object" || raw === null) return DEFAULT_FREE_PROMO_BANNER;
  const obj = raw as Record<string, unknown>;
  const rawUrl = typeof obj["ctaUrl"] === "string" ? obj["ctaUrl"].trim() : "";
  const safeUrl = rawUrl.startsWith("/") ? rawUrl : rawUrl ? safeExternalUrl(rawUrl) ?? "" : "";
  return {
    enabled: Boolean(obj["enabled"]),
    title: String(obj["title"] ?? "").trim(),
    body: String(obj["body"] ?? "").trim(),
    ctaLabel: String(obj["ctaLabel"] ?? "").trim(),
    ctaUrl: safeUrl,
  };
}

export function readStorefrontPricing(record: ContentRecord | null): PricingConfig {
  if (!record) return DEFAULT_PRICING_CONFIG;
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const songDownloadUsdRaw = Number(meta["song_download_usd"]);
  const rawRates =
    typeof meta["rates"] === "object" && meta["rates"] !== null
      ? (meta["rates"] as Record<string, unknown>)
      : {};

  const mergedRates: Record<string, number> = { ...DEFAULT_PRICING_CONFIG.rates };
  for (const [code, val] of Object.entries(rawRates)) {
    const n = Number(val);
    if (Number.isFinite(n) && n > 0) {
      mergedRates[code] = n;
    }
  }

  return {
    songDownloadUsd:
      Number.isFinite(songDownloadUsdRaw) && songDownloadUsdRaw > 0
        ? songDownloadUsdRaw
        : DEFAULT_PRICING_CONFIG.songDownloadUsd,
    rates: mergedRates,
  };
}

/* ============================================================
   HOT BANNER CONFIG (site_configuration slug: hot-banner)
   ============================================================ */
export type HotBannerMode = "auto" | "mixed" | "curated";
export type HotBannerTarget = "/music" | "/beats" | "/videos" | "/blog" | "/membership";

export const HOT_BANNER_TARGETS: Array<{ value: HotBannerTarget; label: string }> = [
  { value: "/music", label: "Music" },
  { value: "/beats", label: "Beat Store" },
  { value: "/videos", label: "Videos" },
  { value: "/blog", label: "Blog / Updates" },
  { value: "/membership", label: "Membership" },
];

export interface HotBannerSlideConfig {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  imageRef: MediaRef | null;
  imageUrl: string;
  resolvedImage: string | null;
  to: HotBannerTarget;
  ctaLabel: string;
  enabled: boolean;
}

export interface HotBannerConfig {
  mode: HotBannerMode;
  intervalSec: number;
  slides: HotBannerSlideConfig[];
}

export const DEFAULT_HOT_BANNER_CONFIG: HotBannerConfig = {
  mode: "auto",
  intervalSec: 5.5,
  slides: [],
};

function sanitizeBannerTarget(value: unknown): HotBannerTarget {
  const raw = String(value ?? "").trim();
  if (
    raw === "/music" ||
    raw === "/beats" ||
    raw === "/videos" ||
    raw === "/blog" ||
    raw === "/membership"
  ) {
    return raw;
  }
  return "/music";
}

function sanitizeBannerMode(value: unknown): HotBannerMode {
  if (value === "curated" || value === "mixed" || value === "auto") return value;
  return "auto";
}

export function readHotBannerConfig(record: ContentRecord | null): HotBannerConfig {
  if (!record) return DEFAULT_HOT_BANNER_CONFIG;
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const mode = sanitizeBannerMode(meta["mode"]);
  const rawInterval = asNumber(meta["interval_sec"], 5.5);
  const intervalSec = Math.min(20, Math.max(3, rawInterval));
  const rawSlides = meta["slides"];
  if (!Array.isArray(rawSlides)) {
    return { mode, intervalSec, slides: [] };
  }

  const slides: HotBannerSlideConfig[] = [];
  for (const entry of rawSlides) {
    if (typeof entry !== "object" || entry === null) continue;
    const obj = entry as Record<string, unknown>;
    const id = String(obj["id"] ?? "").trim();
    const title = String(obj["title"] ?? "").trim();
    if (!id || !title) continue;

    const imageRef = getMediaRef(obj, "image");
    const rawUrl = typeof obj["image_url"] === "string" ? obj["image_url"].trim() : "";
    const safeUrl = rawUrl ? safeExternalUrl(rawUrl) ?? "" : "";
    const resolvedImage = mediaUrl(imageRef) ?? (safeUrl || null);

    slides.push({
      id,
      tag: String(obj["tag"] ?? "Featured").trim() || "Featured",
      title,
      subtitle: String(obj["subtitle"] ?? "").trim(),
      imageRef,
      imageUrl: safeUrl,
      resolvedImage,
      to: sanitizeBannerTarget(obj["to"]),
      ctaLabel: String(obj["ctaLabel"] ?? "Explore").trim() || "Explore",
      enabled: obj["enabled"] !== false,
    });
  }

  return { mode, intervalSec, slides };
}

/* ============================================================
   BEAT LICENSE TEMPLATES (4 Tiers — site_configuration slug: beat-license-templates)
   ============================================================ */
export function readLicenseTemplates(
  record: ContentRecord | null,
): [BeatLicenseTier, BeatLicenseTier, BeatLicenseTier, BeatLicenseTier] {
  const defaults = DEFAULT_LICENSE_TIERS;
  const byId = new Map<LicenseTierId, BeatLicenseTier>();
  for (const def of defaults) {
    byId.set(def.id, { ...def, rights: [...def.rights] });
  }

  if (record) {
    const meta = (record.metadata ?? {}) as Record<string, unknown>;
    const raw = meta["tiers"];
    if (Array.isArray(raw)) {
      for (const entry of raw) {
        if (typeof entry !== "object" || entry === null) continue;
        const obj = entry as Record<string, unknown>;
        const rawId = String(obj["id"] ?? "").trim();
        if (
          rawId !== "basic" &&
          rawId !== "premium" &&
          rawId !== "unlimited" &&
          rawId !== "exclusive"
        ) {
          continue;
        }
        const fallback = byId.get(rawId)!;
        const priceRaw = asNumber(obj["priceUsd"], fallback.priceUsd);
        const name = String(obj["name"] ?? fallback.name).trim() || fallback.name;
        const formats = String(obj["formats"] ?? fallback.formats).trim() || fallback.formats;
        const distributionLimit =
          String(obj["distributionLimit"] ?? fallback.distributionLimit).trim() ||
          fallback.distributionLimit;
        const rights = asStringArray(obj["rights"], fallback.rights);
        const durationRaw = obj["durationMonths"];
        const durationMonths =
          durationRaw === null
            ? null
            : durationRaw === undefined
              ? fallback.durationMonths
              : Number.isFinite(Number(durationRaw)) && Number(durationRaw) > 0
                ? Math.round(Number(durationRaw))
                : null;

        byId.set(rawId, {
          id: rawId,
          name,
          category: rawId === "exclusive" ? "exclusive" : "non_exclusive",
          priceUsd: Math.max(1, Math.round(priceRaw * 100) / 100),
          durationMonths,
          durationLabel: formatDurationLabel(durationMonths),
          formats,
          distributionLimit,
          rights,
          commercialMonetization:
            typeof obj["commercialMonetization"] === "boolean"
              ? obj["commercialMonetization"]
              : fallback.commercialMonetization,
          distributionAllowed:
            typeof obj["distributionAllowed"] === "boolean"
              ? obj["distributionAllowed"]
              : fallback.distributionAllowed,
          includesMp3:
            typeof obj["includesMp3"] === "boolean" ? obj["includesMp3"] : fallback.includesMp3,
          includesWav:
            typeof obj["includesWav"] === "boolean" ? obj["includesWav"] : fallback.includesWav,
          includesLyrics:
            typeof obj["includesLyrics"] === "boolean"
              ? obj["includesLyrics"]
              : fallback.includesLyrics,
          includesStems:
            typeof obj["includesStems"] === "boolean"
              ? obj["includesStems"]
              : fallback.includesStems,
          ...(typeof obj["recommended"] === "boolean"
            ? { recommended: obj["recommended"] }
            : fallback.recommended
              ? { recommended: true }
              : {}),
        });
      }
    }
  }

  return [
    byId.get("basic")!,
    byId.get("premium")!,
    byId.get("unlimited")!,
    byId.get("exclusive")!,
  ];
}

/* ============================================================
   ISSUED LICENCE REGISTER (Private) & PUBLIC VERIFY INDEX (Safe Projection)
   ============================================================ */
export interface LicenceAuditEntry {
  at: string;
  action: string;
  reason: string;
  actor: string;
}

export interface IssuedLicenceRecord {
  internalRecordNumber: string;
  licenceId: string;
  beatId: string;
  beatRecordId: string;
  beatTitle: string;
  producer: string;
  platform: string;
  tierId: LicenseTierId;
  tierName: string;
  category: LicenseCategory;
  formats: string;
  distributionLimit: string;
  commercialMonetization: boolean;
  distributionAllowed: boolean;
  orderReference: string;
  buyerName: string;
  buyerEmail: string;
  priceUsd: number;
  currencyCode: string;
  displayTotal: string;
  paymentReference: string;
  issuedAt: string;
  activatedAt: string;
  expiresAt: string | null;
  durationLabel: string;
  status: EffectiveLicenceStatus;
  statusReason: string;
  agreementVersion: string;
  priorNonExclusiveCount: number;
  auditLog: LicenceAuditEntry[];
}

/**
 * Strictly stripped public verification entry.
 * NEVER includes buyerEmail, priceUsd, displayTotal, paymentReference, or internalRecordNumber.
 */
export interface PublicVerificationEntry {
  licenceId: string;
  beatId: string;
  beatTitle: string;
  producer: string;
  platform: string;
  maskedBuyerName: string;
  tierId: LicenseTierId;
  tierName: string;
  category: LicenseCategory;
  formats: string;
  distributionLimit: string;
  commercialMonetization: boolean;
  distributionAllowed: boolean;
  issuedAt: string;
  activatedAt: string;
  expiresAt: string | null;
  durationLabel: string;
  status: EffectiveLicenceStatus;
  statusNote: string;
  agreementVersion: string;
  priorNonExclusiveCount: number;
}

export function toPublicVerificationEntry(record: IssuedLicenceRecord): PublicVerificationEntry {
  return {
    licenceId: record.licenceId,
    beatId: record.beatId,
    beatTitle: record.beatTitle,
    producer: record.producer || PRODUCER_IDENTITY,
    platform: record.platform || PLATFORM_IDENTITY,
    maskedBuyerName: maskBuyerName(record.buyerName),
    tierId: record.tierId,
    tierName: record.tierName,
    category: record.category,
    formats: record.formats,
    distributionLimit: record.distributionLimit,
    commercialMonetization: record.commercialMonetization,
    distributionAllowed: record.distributionAllowed,
    issuedAt: record.issuedAt,
    activatedAt: record.activatedAt,
    expiresAt: record.expiresAt,
    durationLabel: record.durationLabel,
    status: record.status,
    statusNote:
      record.status === "valid"
        ? "Official active TJC OS licence"
        : record.status === "revoked"
          ? "Terminated under agreement"
          : record.status === "suspended"
            ? "Temporarily suspended"
            : record.status === "refunded"
              ? "Payment refunded — licence inactive"
              : record.statusReason || "",
    agreementVersion: record.agreementVersion || CURRENT_AGREEMENT_VERSION,
    priorNonExclusiveCount: record.priorNonExclusiveCount,
  };
}

export function readLicenceRegister(record: ContentRecord | null): IssuedLicenceRecord[] {
  if (!record) return [];
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const raw = meta["licences"];
  if (!Array.isArray(raw)) return [];
  const out: IssuedLicenceRecord[] = [];

  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const obj = entry as Record<string, unknown>;
    const licenceId = String(obj["licenceId"] ?? "").trim();
    if (!licenceId) continue;
    const rawTier = String(obj["tierId"] ?? "basic");
    const tierId: LicenseTierId =
      rawTier === "premium" || rawTier === "unlimited" || rawTier === "exclusive"
        ? rawTier
        : "basic";
    const rawStatus = String(obj["status"] ?? "valid");
    const status: EffectiveLicenceStatus =
      rawStatus === "expiring_soon" ||
      rawStatus === "expired" ||
      rawStatus === "suspended" ||
      rawStatus === "revoked" ||
      rawStatus === "refunded"
        ? rawStatus
        : "valid";

    const auditRaw = Array.isArray(obj["auditLog"]) ? obj["auditLog"] : [];
    const auditLog: LicenceAuditEntry[] = auditRaw
      .filter((a): a is Record<string, unknown> => typeof a === "object" && a !== null)
      .map((a) => ({
        at: String(a["at"] ?? ""),
        action: String(a["action"] ?? ""),
        reason: String(a["reason"] ?? ""),
        actor: String(a["actor"] ?? PLATFORM_IDENTITY),
      }));

    out.push({
      internalRecordNumber: String(obj["internalRecordNumber"] ?? "000001"),
      licenceId,
      beatId: String(obj["beatId"] ?? "TJC-BEAT-000001"),
      beatRecordId: String(obj["beatRecordId"] ?? ""),
      beatTitle: String(obj["beatTitle"] ?? "Untitled Beat"),
      producer: String(obj["producer"] ?? PRODUCER_IDENTITY),
      platform: String(obj["platform"] ?? PLATFORM_IDENTITY),
      tierId,
      tierName: String(obj["tierName"] ?? tierId),
      category: obj["category"] === "exclusive" ? "exclusive" : "non_exclusive",
      formats: String(obj["formats"] ?? ""),
      distributionLimit: String(obj["distributionLimit"] ?? ""),
      commercialMonetization: obj["commercialMonetization"] !== false,
      distributionAllowed: obj["distributionAllowed"] !== false,
      orderReference: String(obj["orderReference"] ?? ""),
      buyerName: String(obj["buyerName"] ?? ""),
      buyerEmail: String(obj["buyerEmail"] ?? ""),
      priceUsd: asNumber(obj["priceUsd"], 0),
      currencyCode: String(obj["currencyCode"] ?? "USD"),
      displayTotal: String(obj["displayTotal"] ?? "$0.00"),
      paymentReference: String(obj["paymentReference"] ?? ""),
      issuedAt: String(obj["issuedAt"] ?? new Date().toISOString()),
      activatedAt: String(obj["activatedAt"] ?? new Date().toISOString()),
      expiresAt: typeof obj["expiresAt"] === "string" && obj["expiresAt"] ? obj["expiresAt"] : null,
      durationLabel: String(obj["durationLabel"] ?? "Perpetual"),
      status,
      statusReason: String(obj["statusReason"] ?? ""),
      agreementVersion: String(obj["agreementVersion"] ?? CURRENT_AGREEMENT_VERSION),
      priorNonExclusiveCount: Math.max(0, Math.round(asNumber(obj["priorNonExclusiveCount"], 0))),
      auditLog,
    });
  }

  return out;
}

export function readVerificationIndex(record: ContentRecord | null): PublicVerificationEntry[] {
  if (!record) return [];
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const raw = meta["entries"];
  if (!Array.isArray(raw)) return [];
  const out: PublicVerificationEntry[] = [];

  for (const entry of raw) {
    if (typeof entry !== "object" || entry === null) continue;
    const obj = entry as Record<string, unknown>;
    const licenceId = String(obj["licenceId"] ?? "").trim();
    if (!licenceId) continue;
    const rawTier = String(obj["tierId"] ?? "basic");
    const tierId: LicenseTierId =
      rawTier === "premium" || rawTier === "unlimited" || rawTier === "exclusive"
        ? rawTier
        : "basic";
    const rawStatus = String(obj["status"] ?? "valid");
    const status: EffectiveLicenceStatus =
      rawStatus === "expiring_soon" ||
      rawStatus === "expired" ||
      rawStatus === "suspended" ||
      rawStatus === "revoked" ||
      rawStatus === "refunded"
        ? rawStatus
        : "valid";

    out.push({
      licenceId,
      beatId: String(obj["beatId"] ?? "TJC-BEAT-000001"),
      beatTitle: String(obj["beatTitle"] ?? "Untitled Beat"),
      producer: String(obj["producer"] ?? PRODUCER_IDENTITY),
      platform: String(obj["platform"] ?? PLATFORM_IDENTITY),
      maskedBuyerName: String(obj["maskedBuyerName"] ?? "Verified Customer"),
      tierId,
      tierName: String(obj["tierName"] ?? tierId),
      category: obj["category"] === "exclusive" ? "exclusive" : "non_exclusive",
      formats: String(obj["formats"] ?? ""),
      distributionLimit: String(obj["distributionLimit"] ?? ""),
      commercialMonetization: obj["commercialMonetization"] !== false,
      distributionAllowed: obj["distributionAllowed"] !== false,
      issuedAt: String(obj["issuedAt"] ?? ""),
      activatedAt: String(obj["activatedAt"] ?? ""),
      expiresAt: typeof obj["expiresAt"] === "string" && obj["expiresAt"] ? obj["expiresAt"] : null,
      durationLabel: String(obj["durationLabel"] ?? "Perpetual"),
      status,
      statusNote: String(obj["statusNote"] ?? ""),
      agreementVersion: String(obj["agreementVersion"] ?? CURRENT_AGREEMENT_VERSION),
      priorNonExclusiveCount: Math.max(0, Math.round(asNumber(obj["priorNonExclusiveCount"], 0))),
    });
  }

  return out;
}

/* ============================================================
   STOREFRONT ORDERS & MEMBERSHIP REQUESTS VIA EXISTING contacts TABLE
   ============================================================ */
export interface StoredOrderItemSummary {
  kind: "song" | "beat";
  title: string;
  subtitle: string;
  licenseName?: string;
  priceUsd: number;
}

export interface StorefrontOrderPayload {
  kind: "order";
  referenceId: string;
  buyerName: string;
  buyerEmail: string;
  paymentMethod: string;
  currencyCode: string;
  totalUsd: number;
  displayTotal: string;
  paymentStatus: "pending";
  createdAt: string;
  items: StoredOrderItemSummary[];
}

export interface StorefrontMembershipPayload {
  kind: "membership";
  referenceId: string;
  buyerName: string;
  buyerEmail: string;
  tierId: string;
  tierName: string;
  billing: "monthly" | "annual";
  paymentMethod: string;
  currencyCode: string;
  priceUsd: number;
  displayTotal: string;
  paymentStatus: "pending";
  createdAt: string;
}

export type StorefrontRequestPayload = StorefrontOrderPayload | StorefrontMembershipPayload;

const STOREFRONT_JSON_MARKER = "---TJC_STOREFRONT_JSON---";

export function isStorefrontContactSubject(subject: string | null | undefined): boolean {
  if (!subject) return false;
  return (
    subject.startsWith(ORDER_SUBJECT_PREFIX) ||
    subject.startsWith(MEMBERSHIP_SUBJECT_PREFIX)
  );
}

export function buildOrderContactInput(payload: StorefrontOrderPayload): {
  name: string;
  email: string;
  subject: string;
  message: string;
} {
  const lines = [
    `Order Reference: ${payload.referenceId}`,
    `Status: Payment Pending`,
    `Payment Method: ${payload.paymentMethod}`,
    `Total: ${payload.displayTotal} (Base USD: $${payload.totalUsd.toFixed(2)})`,
    `Items (${payload.items.length}):`,
    ...payload.items.map(
      (item) =>
        `- ${item.title} (${item.kind === "beat" ? item.licenseName || "License" : "HQ Download"}) — $${item.priceUsd.toFixed(2)} USD`,
    ),
    "",
    STOREFRONT_JSON_MARKER,
    JSON.stringify(payload),
  ];

  const subject = `${ORDER_SUBJECT_PREFIX}${payload.referenceId}] ${payload.items.length} item${payload.items.length === 1 ? "" : "s"} (${payload.displayTotal})`;

  return {
    name: payload.buyerName.slice(0, 100),
    email: payload.buyerEmail.slice(0, 255),
    subject: subject.slice(0, 150),
    message: lines.join("\n").slice(0, 2000),
  };
}

export function buildMembershipContactInput(payload: StorefrontMembershipPayload): {
  name: string;
  email: string;
  subject: string;
  message: string;
} {
  const lines = [
    `Membership Request: ${payload.referenceId}`,
    `Status: Payment Pending`,
    `Tier: ${payload.tierName} (${payload.billing})`,
    `Payment Method: ${payload.paymentMethod}`,
    `Quoted Fee: ${payload.displayTotal} (Base USD: $${payload.priceUsd.toFixed(2)})`,
    "",
    STOREFRONT_JSON_MARKER,
    JSON.stringify(payload),
  ];

  const subject = `${MEMBERSHIP_SUBJECT_PREFIX}${payload.referenceId}] ${payload.tierName} (${payload.billing})`;

  return {
    name: payload.buyerName.slice(0, 100),
    email: payload.buyerEmail.slice(0, 255),
    subject: subject.slice(0, 150),
    message: lines.join("\n").slice(0, 2000),
  };
}

export function parseStorefrontContactMessage(
  subject: string | null | undefined,
  message: string | null | undefined,
  fallback: { name: string; email: string; createdAt: string | null },
): StorefrontRequestPayload | null {
  if (!isStorefrontContactSubject(subject)) return null;
  const rawMessage = message ?? "";
  const markerIndex = rawMessage.indexOf(STOREFRONT_JSON_MARKER);
  if (markerIndex !== -1) {
    const jsonPart = rawMessage.slice(markerIndex + STOREFRONT_JSON_MARKER.length).trim();
    try {
      const parsed = JSON.parse(jsonPart) as Record<string, unknown>;
      if (parsed["kind"] === "order") {
        const rawItems = Array.isArray(parsed["items"]) ? parsed["items"] : [];
        const items: StoredOrderItemSummary[] = rawItems
          .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
          .map((entry) => ({
            kind: entry["kind"] === "beat" ? "beat" : "song",
            title: String(entry["title"] ?? "Item"),
            subtitle: String(entry["subtitle"] ?? ""),
            ...(typeof entry["licenseName"] === "string" ? { licenseName: entry["licenseName"] } : {}),
            priceUsd: asNumber(entry["priceUsd"], 0),
          }));

        return {
          kind: "order",
          referenceId: String(parsed["referenceId"] ?? "TJC-ORD"),
          buyerName: String(parsed["buyerName"] ?? fallback.name),
          buyerEmail: String(parsed["buyerEmail"] ?? fallback.email),
          paymentMethod: String(parsed["paymentMethod"] ?? "Unspecified"),
          currencyCode: String(parsed["currencyCode"] ?? "USD"),
          totalUsd: asNumber(parsed["totalUsd"], 0),
          displayTotal: String(parsed["displayTotal"] ?? "$0.00"),
          paymentStatus: "pending",
          createdAt: String(parsed["createdAt"] ?? fallback.createdAt ?? new Date().toISOString()),
          items,
        };
      }
      if (parsed["kind"] === "membership") {
        return {
          kind: "membership",
          referenceId: String(parsed["referenceId"] ?? "TJC-MEM"),
          buyerName: String(parsed["buyerName"] ?? fallback.name),
          buyerEmail: String(parsed["buyerEmail"] ?? fallback.email),
          tierId: String(parsed["tierId"] ?? ""),
          tierName: String(parsed["tierName"] ?? "Tier"),
          billing: parsed["billing"] === "annual" ? "annual" : "monthly",
          paymentMethod: String(parsed["paymentMethod"] ?? "Unspecified"),
          currencyCode: String(parsed["currencyCode"] ?? "USD"),
          priceUsd: asNumber(parsed["priceUsd"], 0),
          displayTotal: String(parsed["displayTotal"] ?? "$0.00"),
          paymentStatus: "pending",
          createdAt: String(parsed["createdAt"] ?? fallback.createdAt ?? new Date().toISOString()),
        };
      }
    } catch {
      // Fall through to plain fallback parsing below.
    }
  }

  const safeSubject = subject ?? "";
  if (safeSubject.startsWith(ORDER_SUBJECT_PREFIX)) {
    const endBracket = safeSubject.indexOf("]");
    const refId =
      endBracket > ORDER_SUBJECT_PREFIX.length
        ? safeSubject.slice(ORDER_SUBJECT_PREFIX.length, endBracket).trim()
        : "TJC-ORD";
    return {
      kind: "order",
      referenceId: refId,
      buyerName: fallback.name,
      buyerEmail: fallback.email,
      paymentMethod: "Pending",
      currencyCode: "USD",
      totalUsd: 0,
      displayTotal: "Pending",
      paymentStatus: "pending",
      createdAt: fallback.createdAt ?? new Date().toISOString(),
      items: [],
    };
  }

  const endBracket = safeSubject.indexOf("]");
  const refId =
    endBracket > MEMBERSHIP_SUBJECT_PREFIX.length
      ? safeSubject.slice(MEMBERSHIP_SUBJECT_PREFIX.length, endBracket).trim()
      : "TJC-MEM";
  return {
    kind: "membership",
    referenceId: refId,
    buyerName: fallback.name,
    buyerEmail: fallback.email,
    tierId: "",
    tierName: safeSubject.slice(endBracket + 1).trim() || "Membership",
    billing: "monthly",
    paymentMethod: "Pending",
    currencyCode: "USD",
    priceUsd: 0,
    displayTotal: "Pending",
    paymentStatus: "pending",
    createdAt: fallback.createdAt ?? new Date().toISOString(),
  };
}
