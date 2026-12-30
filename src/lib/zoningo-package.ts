import type { ContentRecord } from "@/types";
import { isBeatRecord } from "@/types/storefront";

export const SITE_ORIGIN = "https://my-page.tjc-thulani-joseph-os.workers.dev";

export type ReleaseResource = "songs" | "videos";
export type ReleaseKind = "song" | "beat" | "video";

export type ZoningoStatus =
  | "draft"
  | "ready"
  | "submitted"
  | "live";

export type SocialChannelKey = "zoningo" | "youtube" | "tiktok" | "instagram";

export type ChannelStatus = "not_started" | "ready" | "posted";

export interface ReleaseDistributionMeta {
  isrc: string;
  upc: string;
  labelName: string;
  copyrightLine: string;
  songwriter: string;
  producer: string;
  primaryLanguage: string;
  explicit: boolean;
  zoningoStatus: ZoningoStatus;
  zoningoReleaseUrl: string;
  youtubeCaption: string;
  tiktokCaption: string;
  instagramCaption: string;
  channelStatus: Record<SocialChannelKey, ChannelStatus>;
  updatedAt?: string | undefined;
}

export interface NormalizedRelease {
  id: string;
  resource: ReleaseResource;
  kind: ReleaseKind;
  title: string;
  artist: string;
  album: string;
  genre: string;
  releaseDate: string;
  description: string;
  bpm: string;
  musicalKey: string;
  coverRef: string;
  masterRef: string;
  spotifyUrl: string;
  appleMusicUrl: string;
  soundcloudUrl: string;
  youtubeUrl: string;
  vimeoUrl: string;
  tiktokUrl: string;
  canonicalUrl: string;
  status: string;
  distribution: ReleaseDistributionMeta;
  raw: ContentRecord;
}

export interface ChecklistItem {
  id: string;
  label: string;
  detail: string;
  required: boolean;
  complete: boolean;
}

export interface ZoningoPackagePayload {
  schemaVersion: "1.0";
  distributor: "Zoningo";
  exportedAt: string;
  canonicalSiteUrl: string;
  release: {
    id: string;
    kind: ReleaseKind;
    resource: ReleaseResource;
    title: string;
    artist: string;
    album: string;
    primaryGenre: string;
    releaseDate: string;
    description: string;
    bpm: string;
    musicalKey: string;
    explicit: boolean;
    primaryLanguage: string;
    isrc: string;
    upc: string;
    labelName: string;
    copyrightLine: string;
    songwriter: string;
    producer: string;
    zoningoStatus: ZoningoStatus;
    zoningoReleaseUrl: string;
  };
  assets: {
    coverArtwork: string;
    masterMedia: string;
  };
  links: {
    website: string;
    spotify: string;
    appleMusic: string;
    soundcloud: string;
    youtube: string;
    vimeo: string;
    tiktok: string;
  };
  captions: {
    youtube: string;
    tiktok: string;
    instagram: string;
  };
  channelStatus: Record<SocialChannelKey, ChannelStatus>;
  checklist: {
    completedCount: number;
    totalCount: number;
    requiredReady: boolean;
    items: ChecklistItem[];
  };
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function firstNonEmpty(...values: unknown[]): string {
  for (const v of values) {
    const s = asString(v);
    if (s) return s;
  }
  return "";
}

function isChannelStatus(value: unknown): value is ChannelStatus {
  return value === "not_started" || value === "ready" || value === "posted";
}

function isZoningoStatus(value: unknown): value is ZoningoStatus {
  return (
    value === "draft" ||
    value === "ready" ||
    value === "submitted" ||
    value === "live"
  );
}

export function defaultDistributionMeta(
  record: ContentRecord,
  kind: ReleaseKind,
): ReleaseDistributionMeta {
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const existing =
    meta["distribution"] && typeof meta["distribution"] === "object" && !Array.isArray(meta["distribution"])
      ? (meta["distribution"] as Record<string, unknown>)
      : {};
  const rawChannels =
    existing["channelStatus"] &&
    typeof existing["channelStatus"] === "object" &&
    !Array.isArray(existing["channelStatus"])
      ? (existing["channelStatus"] as Record<string, unknown>)
      : {};

  const artist = firstNonEmpty(meta["artist"], "Thulani Joseph");
  const year = (firstNonEmpty(meta["release_date"], record.published_at) || new Date().toISOString()).slice(0, 4);

  const zoningoStatus: ZoningoStatus = isZoningoStatus(existing["zoningoStatus"])
    ? existing["zoningoStatus"]
    : "draft";

  const hasYoutube = Boolean(firstNonEmpty(meta["youtube_url"]));
  const hasTiktok = Boolean(firstNonEmpty(meta["tiktok_url"]));

  const fallbackChannel = (key: SocialChannelKey): ChannelStatus => {
    const saved = rawChannels[key];
    if (isChannelStatus(saved)) return saved;
    if (key === "zoningo") {
      if (zoningoStatus === "live" || zoningoStatus === "submitted") return "posted";
      if (zoningoStatus === "ready") return "ready";
      return "not_started";
    }
    if (key === "youtube" && hasYoutube) return "posted";
    if (key === "tiktok" && hasTiktok) return "posted";
    return "not_started";
  };

  return {
    isrc: asString(existing["isrc"]),
    upc: asString(existing["upc"]),
    labelName: asString(existing["labelName"]) || "TJC Music",
    copyrightLine: asString(existing["copyrightLine"]) || `© ${year} ${artist}`,
    songwriter: asString(existing["songwriter"]) || (kind === "video" ? artist : artist),
    producer: asString(existing["producer"]) || (kind === "beat" ? artist : ""),
    primaryLanguage: asString(existing["primaryLanguage"]) || "English",
    explicit: existing["explicit"] === true,
    zoningoStatus,
    zoningoReleaseUrl: asString(existing["zoningoReleaseUrl"]),
    youtubeCaption: asString(existing["youtubeCaption"]),
    tiktokCaption: asString(existing["tiktokCaption"]),
    instagramCaption: asString(existing["instagramCaption"]),
    channelStatus: {
      zoningo: fallbackChannel("zoningo"),
      youtube: fallbackChannel("youtube"),
      tiktok: fallbackChannel("tiktok"),
      instagram: fallbackChannel("instagram"),
    },
    updatedAt: asString(existing["updatedAt"]) || undefined,
  };
}

export function normalizeRelease(
  record: ContentRecord,
  resource: ReleaseResource,
): NormalizedRelease {
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const kind: ReleaseKind =
    resource === "videos" ? "video" : isBeatRecord(record) ? "beat" : "song";

  const path = kind === "video" ? "/videos" : kind === "beat" ? "/beats" : "/music";
  const canonicalUrl = `${SITE_ORIGIN}${path}?item=${encodeURIComponent(record.id)}`;

  return {
    id: record.id,
    resource,
    kind,
    title: firstNonEmpty(record.title, "Untitled Release"),
    artist: firstNonEmpty(meta["artist"], "Thulani Joseph"),
    album: firstNonEmpty(meta["album"]),
    genre: firstNonEmpty(record.category),
    releaseDate: firstNonEmpty(meta["release_date"]),
    description: firstNonEmpty(record.description),
    bpm: firstNonEmpty(meta["bpm"]),
    musicalKey: firstNonEmpty(meta["musical_key"]),
    coverRef:
      kind === "video"
        ? firstNonEmpty(meta["thumbnail_url"], record.thumbnail_url, meta["thumbnail"])
        : firstNonEmpty(meta["cover_url"], record.thumbnail_url, meta["cover"]),
    masterRef:
      kind === "video"
        ? firstNonEmpty(meta["video_url"], record.url, meta["video"])
        : firstNonEmpty(meta["audio_url"], record.url, meta["audio"], meta["full_audio_url"]),
    spotifyUrl: firstNonEmpty(meta["spotify_url"]),
    appleMusicUrl: firstNonEmpty(meta["apple_music_url"]),
    soundcloudUrl: firstNonEmpty(meta["soundcloud_url"]),
    youtubeUrl: firstNonEmpty(meta["youtube_url"]),
    vimeoUrl: firstNonEmpty(meta["vimeo_url"]),
    tiktokUrl: firstNonEmpty(meta["tiktok_url"]),
    canonicalUrl,
    status: firstNonEmpty(record.status, "draft"),
    distribution: defaultDistributionMeta(record, kind),
    raw: record,
  };
}

function buildTagSlug(value: string): string {
  return value.replace(/[^a-zA-Z0-9]+/g, "").slice(0, 24);
}

export function buildDefaultCaptions(release: NormalizedRelease): {
  youtube: string;
  tiktok: string;
  instagram: string;
} {
  const genreTag = release.genre ? `#${buildTagSlug(release.genre)}` : "#NewMusic";
  const kindLabel =
    release.kind === "video"
      ? "Official Video"
      : release.kind === "beat"
        ? "Official Instrumental"
        : "Official Release";

  const summary =
    release.description ||
    `Listen to ${release.title} by ${release.artist}.`;

  const youtube = [
    `${release.artist} — ${release.title} (${kindLabel})`,
    "",
    summary,
    "",
    `Stream / Licence / More info: ${release.canonicalUrl}`,
    release.spotifyUrl ? `Spotify: ${release.spotifyUrl}` : "",
    release.appleMusicUrl ? `Apple Music: ${release.appleMusicUrl}` : "",
    release.soundcloudUrl ? `SoundCloud: ${release.soundcloudUrl}` : "",
    "",
    `Credits: ${release.distribution.copyrightLine} · ${release.distribution.labelName}`,
    `${genreTag} #ThulaniJoseph #TJC`,
  ]
    .filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""))
    .join("\n")
    .trim();

  const tiktok = [
    `${release.title} by ${release.artist} — out now!`,
    summary.slice(0, 140),
    `Full release: ${release.canonicalUrl}`,
    `${genreTag} #ThulaniJoseph #TJC #${release.kind === "beat" ? "BeatsForArtists" : release.kind === "video" ? "MusicVideo" : "NewRelease"}`,
  ].join("\n\n");

  const instagram = [
    `${release.title} — ${release.artist} (${kindLabel})`,
    "",
    summary,
    "",
    `Listen & share: ${release.canonicalUrl}`,
    release.distribution.labelName ? `Released via ${release.distribution.labelName}` : "",
    "",
    `${genreTag} #ThulaniJoseph #TJC #${release.kind === "video" ? "FilmAndMusic" : "IndependentArtist"}`,
  ]
    .filter((line, idx, arr) => line !== "" || (idx > 0 && arr[idx - 1] !== ""))
    .join("\n")
    .trim();

  return {
    youtube: release.distribution.youtubeCaption || youtube,
    tiktok: release.distribution.tiktokCaption || tiktok,
    instagram: release.distribution.instagramCaption || instagram,
  };
}

export function buildZoningoChecklist(release: NormalizedRelease): ChecklistItem[] {
  const hasStreamingLink = Boolean(
    release.spotifyUrl ||
      release.appleMusicUrl ||
      release.soundcloudUrl ||
      release.youtubeUrl ||
      release.vimeoUrl ||
      release.tiktokUrl,
  );

  const items: ChecklistItem[] = [
    {
      id: "title_artist",
      label: "Title & Primary Artist",
      detail: release.title && release.artist ? `${release.title} — ${release.artist}` : "Add title and artist name.",
      required: true,
      complete: Boolean(release.title && release.title !== "Untitled Release" && release.artist),
    },
    {
      id: "genre",
      label: "Primary Genre / Category",
      detail: release.genre || "Set a genre or category in the content manager.",
      required: true,
      complete: Boolean(release.genre),
    },
    {
      id: "artwork",
      label: "Cover Artwork / Thumbnail",
      detail: release.coverRef
        ? "Attached (verify square 3000×3000 JPG/PNG for Zoningo audio releases)."
        : "Upload cover artwork or paste an image URL.",
      required: true,
      complete: Boolean(release.coverRef),
    },
    {
      id: "master",
      label: release.kind === "video" ? "Video Master or Link" : "Audio Master or Link",
      detail: release.masterRef
        ? "Master asset attached (Zoningo prefers uncompressed 16/24-bit WAV for audio)."
        : hasStreamingLink
          ? "Streaming link found, but no direct master file is attached yet."
          : "Upload a master file or attach a streaming link.",
      required: true,
      complete: Boolean(release.masterRef),
    },
    {
      id: "release_date",
      label: "Release Date",
      detail: release.releaseDate || "Set an official release date before submitting to Zoningo.",
      required: true,
      complete: Boolean(release.releaseDate),
    },
    {
      id: "description",
      label: "Release Description / Caption Base",
      detail: release.description
        ? "Used automatically to draft YouTube, TikTok, and Instagram captions."
        : "Add a short description for press & social captions.",
      required: false,
      complete: Boolean(release.description),
    },
    {
      id: "copyright",
      label: "Label & Copyright Line (℗ / ©)",
      detail:
        release.distribution.labelName && release.distribution.copyrightLine
          ? `${release.distribution.labelName} · ${release.distribution.copyrightLine}`
          : "Fill in label name and copyright line for distributor delivery.",
      required: true,
      complete: Boolean(release.distribution.labelName && release.distribution.copyrightLine),
    },
    {
      id: "credits",
      label: "Songwriter / Credits",
      detail: release.distribution.songwriter
        ? `Songwriter: ${release.distribution.songwriter}`
        : "Add songwriter/composer name (required by most DSPs via Zoningo).",
      required: false,
      complete: Boolean(release.distribution.songwriter),
    },
    {
      id: "codes",
      label: "ISRC / UPC Codes",
      detail:
        release.distribution.isrc || release.distribution.upc
          ? `ISRC: ${release.distribution.isrc || "Auto-assign"} · UPC: ${release.distribution.upc || "Auto-assign"}`
          : "Optional if Zoningo auto-generates ISRC & UPC codes for you.",
      required: false,
      complete: Boolean(release.distribution.isrc || release.distribution.upc),
    },
    {
      id: "social_links",
      label: "Cross-Platform Links",
      detail: hasStreamingLink
        ? "At least one external platform link is saved."
        : "Paste YouTube, TikTok, Spotify, Apple Music, or SoundCloud links once live.",
      required: false,
      complete: hasStreamingLink,
    },
  ];

  return items;
}

export function buildZoningoPackagePayload(release: NormalizedRelease): ZoningoPackagePayload {
  const checklistItems = buildZoningoChecklist(release);
  const completedCount = checklistItems.filter((item) => item.complete).length;
  const requiredReady = checklistItems
    .filter((item) => item.required)
    .every((item) => item.complete);

  return {
    schemaVersion: "1.0",
    distributor: "Zoningo",
    exportedAt: new Date().toISOString(),
    canonicalSiteUrl: SITE_ORIGIN,
    release: {
      id: release.id,
      kind: release.kind,
      resource: release.resource,
      title: release.title,
      artist: release.artist,
      album: release.album,
      primaryGenre: release.genre,
      releaseDate: release.releaseDate,
      description: release.description,
      bpm: release.bpm,
      musicalKey: release.musicalKey,
      explicit: release.distribution.explicit,
      primaryLanguage: release.distribution.primaryLanguage,
      isrc: release.distribution.isrc,
      upc: release.distribution.upc,
      labelName: release.distribution.labelName,
      copyrightLine: release.distribution.copyrightLine,
      songwriter: release.distribution.songwriter,
      producer: release.distribution.producer,
      zoningoStatus: release.distribution.zoningoStatus,
      zoningoReleaseUrl: release.distribution.zoningoReleaseUrl,
    },
    assets: {
      coverArtwork: release.coverRef,
      masterMedia: release.masterRef,
    },
    links: {
      website: release.canonicalUrl,
      spotify: release.spotifyUrl,
      appleMusic: release.appleMusicUrl,
      soundcloud: release.soundcloudUrl,
      youtube: release.youtubeUrl,
      vimeo: release.vimeoUrl,
      tiktok: release.tiktokUrl,
    },
    captions: buildDefaultCaptions(release),
    channelStatus: release.distribution.channelStatus,
    checklist: {
      completedCount,
      totalCount: checklistItems.length,
      requiredReady,
      items: checklistItems,
    },
  };
}

function escapeCsvCell(value: unknown): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildZoningoCsv(payload: ZoningoPackagePayload): string {
  const r = payload.release;
  const headers = [
    "Title",
    "Artist",
    "Album",
    "Release Type",
    "Primary Genre",
    "Release Date",
    "Language",
    "Explicit",
    "ISRC",
    "UPC",
    "Label",
    "Copyright Line",
    "Songwriter",
    "Producer",
    "BPM",
    "Key",
    "Zoningo Status",
    "Website URL",
    "Cover Artwork",
    "Master Media",
    "Spotify URL",
    "Apple Music URL",
    "SoundCloud URL",
    "YouTube URL",
    "TikTok URL",
  ];

  const row = [
    r.title,
    r.artist,
    r.album,
    r.kind,
    r.primaryGenre,
    r.releaseDate,
    r.primaryLanguage,
    r.explicit ? "Yes" : "No",
    r.isrc,
    r.upc,
    r.labelName,
    r.copyrightLine,
    r.songwriter,
    r.producer,
    r.bpm,
    r.musicalKey,
    r.zoningoStatus,
    payload.links.website,
    payload.assets.coverArtwork,
    payload.assets.masterMedia,
    payload.links.spotify,
    payload.links.appleMusic,
    payload.links.soundcloud,
    payload.links.youtube,
    payload.links.tiktok,
  ];

  return `${headers.map(escapeCsvCell).join(",")}\n${row.map(escapeCsvCell).join(",")}\n`;
}

export function buildReleaseKitText(payload: ZoningoPackagePayload): string {
  const r = payload.release;
  const checkLines = payload.checklist.items
    .map((item) => `[${item.complete ? "x" : " "}] ${item.label}${item.required ? " (required)" : ""} — ${item.detail}`)
    .join("\n");

  return [
    `TJC CENTRAL RELEASE & ZONINGO DELIVERY KIT`,
    `==========================================`,
    `Title: ${r.title}`,
    `Artist: ${r.artist}`,
    `Type: ${r.kind.toUpperCase()}`,
    `Genre: ${r.primaryGenre || "—"}`,
    `Release Date: ${r.releaseDate || "—"}`,
    `Label / Copyright: ${r.labelName || "—"} | ${r.copyrightLine || "—"}`,
    `Songwriter / Producer: ${r.songwriter || "—"} / ${r.producer || "—"}`,
    `ISRC / UPC: ${r.isrc || "Auto-assign"} / ${r.upc || "Auto-assign"}`,
    `Language / Explicit: ${r.primaryLanguage} / ${r.explicit ? "Explicit" : "Clean"}`,
    `Zoningo Status: ${r.zoningoStatus}`,
    `Official Website Link: ${payload.links.website}`,
    ``,
    `ASSETS`,
    `------`,
    `Cover / Thumbnail: ${payload.assets.coverArtwork || "MISSING"}`,
    `Master Audio / Video: ${payload.assets.masterMedia || "MISSING"}`,
    ``,
    `CHECKLIST (${payload.checklist.completedCount}/${payload.checklist.totalCount})`,
    `---------`,
    checkLines,
    ``,
    `YOUTUBE CAPTION`,
    `---------------`,
    payload.captions.youtube,
    ``,
    `TIKTOK CAPTION`,
    `--------------`,
    payload.captions.tiktok,
    ``,
    `INSTAGRAM CAPTION`,
    `-----------------`,
    payload.captions.instagram,
    ``,
    `Exported at: ${payload.exportedAt}`,
  ].join("\n");
}

export function slugifyFilename(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "release"
  );
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
