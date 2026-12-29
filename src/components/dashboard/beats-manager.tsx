import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Eye,
  EyeOff,
  Lock,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MediaField } from "@/components/dashboard/media-field";
import { SafeImage } from "@/components/public/home/safe-image";
import { getMediaRef, mediaUrl, safeExternalUrl, type MediaRef } from "@/lib/media";
import { services } from "@/services";
import type { ContentRecord, ContentStatus } from "@/types";
import { formatBeatId } from "@/config/licence-agreement";
import { usePublishedLicenseTemplates } from "@/hooks/use-storefront-data";
import {
  BEAT_GENRES,
  BEAT_MOODS,
  DEFAULT_LICENSE_TIERS,
  computeAutoBeatPreviews,
  formatDuration,
  isBeatRecord,
  type BeatLicenseTier,
} from "@/types/storefront";

const STATUS_OPTIONS: Array<{ value: ContentStatus; label: string; description: string }> = [
  { value: "draft", label: "Draft", description: "Saved privately while you prepare this beat." },
  { value: "private", label: "Private", description: "Hidden from the public Beat Store." },
  { value: "scheduled", label: "Scheduled", description: "Prepared for a future release date." },
  { value: "published", label: "Published", description: "Live in the public Beat Store." },
  { value: "archived", label: "Archived", description: "Removed from sale and kept for records." },
];

const DURATION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "12", label: "1 Year" },
  { value: "24", label: "2 Years" },
  { value: "36", label: "3 Years" },
  { value: "60", label: "5 Years" },
  { value: "120", label: "10 Years" },
  { value: "perpetual", label: "Perpetual" },
];

function durationValueFromMonths(months: number | null | undefined): string {
  return months === null || months === undefined ? "perpetual" : String(months);
}

function durationMonthsFromValue(value: string): number | null {
  if (!value || value === "perpetual") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

interface BeatDraft {
  beatCode: string;
  title: string;
  producer: string;
  genre: string;
  mood: string;
  bpm: string;
  musicalKey: string;
  tagsText: string;
  description: string;
  lyricsSheet: string;
  featured: boolean;
  soldExclusively: boolean;
  cover: MediaRef | null;
  coverUrl: string;
  audio: MediaRef | null;
  audioUrl: string;
  durationSec: number;
  preview1Start: string;
  preview1End: string;
  preview1Clip: MediaRef | null;
  preview2Start: string;
  preview2End: string;
  preview2Clip: MediaRef | null;
  basicPriceUsd: string;
  basicDuration: string;
  basicFormats: string;
  basicLimit: string;
  basicRights: string;
  premiumPriceUsd: string;
  premiumDuration: string;
  premiumFormats: string;
  premiumLimit: string;
  premiumRights: string;
  unlimitedPriceUsd: string;
  unlimitedDuration: string;
  unlimitedFormats: string;
  unlimitedLimit: string;
  unlimitedRights: string;
  exclusivePriceUsd: string;
  exclusiveDuration: string;
  exclusiveFormats: string;
  exclusiveLimit: string;
  exclusiveRights: string;
  status: ContentStatus;
  scheduledFor: string;
}

function emptyBeatDraft(
  templates?: [BeatLicenseTier, BeatLicenseTier, BeatLicenseTier, BeatLicenseTier],
  nextBeatCode?: string,
): BeatDraft {
  const tiers = templates ?? DEFAULT_LICENSE_TIERS;
  return {
    beatCode: nextBeatCode ?? formatBeatId(1),
    title: "",
    producer: "TJC Thulani Joseph",
    genre: "Afrobeats",
    mood: "Energetic",
    bpm: "110",
    musicalKey: "C minor",
    tagsText: "",
    description: "",
    lyricsSheet: "",
    featured: false,
    soldExclusively: false,
    cover: null,
    coverUrl: "",
    audio: null,
    audioUrl: "",
    durationSec: 0,
    preview1Start: "0",
    preview1End: "30",
    preview1Clip: null,
    preview2Start: "45",
    preview2End: "75",
    preview2Clip: null,
    basicPriceUsd: String(tiers[0].priceUsd),
    basicDuration: durationValueFromMonths(tiers[0].durationMonths),
    basicFormats: tiers[0].formats,
    basicLimit: tiers[0].distributionLimit,
    basicRights: tiers[0].rights.join("\n"),
    premiumPriceUsd: String(tiers[1].priceUsd),
    premiumDuration: durationValueFromMonths(tiers[1].durationMonths),
    premiumFormats: tiers[1].formats,
    premiumLimit: tiers[1].distributionLimit,
    premiumRights: tiers[1].rights.join("\n"),
    unlimitedPriceUsd: String(tiers[2].priceUsd),
    unlimitedDuration: durationValueFromMonths(tiers[2].durationMonths),
    unlimitedFormats: tiers[2].formats,
    unlimitedLimit: tiers[2].distributionLimit,
    unlimitedRights: tiers[2].rights.join("\n"),
    exclusivePriceUsd: String(tiers[3].priceUsd),
    exclusiveDuration: durationValueFromMonths(tiers[3].durationMonths),
    exclusiveFormats: tiers[3].formats,
    exclusiveLimit: tiers[3].distributionLimit,
    exclusiveRights: tiers[3].rights.join("\n"),
    status: "draft",
    scheduledFor: "",
  };
}

function isoToDateTimeLocal(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function draftFromRecord(record: ContentRecord): BeatDraft {
  const meta = (record.metadata ?? {}) as Record<string, unknown>;
  const rightsString = (key: string, fallback: string[]) => {
    const raw = meta[key];
    if (Array.isArray(raw)) return raw.map((r) => String(r)).join("\n");
    if (typeof raw === "string" && raw.trim()) return raw;
    return fallback.join("\n");
  };

  const durationMetaValue = (key: string, fallback: number | null): string => {
    const raw = meta[key];
    if (raw === null || raw === "perpetual") return "perpetual";
    if (raw === undefined || raw === "") return durationValueFromMonths(fallback);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? String(Math.round(n)) : durationValueFromMonths(fallback);
  };

  return {
    beatCode:
      typeof meta["beat_code"] === "string" && meta["beat_code"].trim()
        ? meta["beat_code"].trim()
        : `TJC-BEAT-${record.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase().padStart(6, "0")}`,
    title: record.title ?? "",
    producer: typeof meta["artist"] === "string" ? meta["artist"] : "TJC Thulani Joseph",
    genre: record.category ?? "Afrobeats",
    mood: typeof meta["mood"] === "string" ? meta["mood"] : "Energetic",
    bpm: meta["bpm"] !== undefined && meta["bpm"] !== null ? String(meta["bpm"]) : "110",
    musicalKey: typeof meta["musical_key"] === "string" ? meta["musical_key"] : "C minor",
    tagsText: Array.isArray(record.tags)
      ? record.tags.join(", ")
      : typeof meta["tags_text"] === "string"
        ? meta["tags_text"]
        : "",
    description: record.description ?? "",
    lyricsSheet: record.body ?? (typeof meta["lyrics_sheet"] === "string" ? meta["lyrics_sheet"] : ""),
    featured: Boolean(meta["featured"]),
    soldExclusively: Boolean(meta["sold_exclusively"]),
    cover: getMediaRef(meta, "cover"),
    coverUrl: typeof meta["cover_url"] === "string" ? meta["cover_url"] : "",
    audio: getMediaRef(meta, "audio"),
    audioUrl: typeof meta["audio_url"] === "string" ? meta["audio_url"] : "",
    durationSec: Number.isFinite(Number(meta["duration_sec"])) ? Number(meta["duration_sec"]) : 0,
    preview1Start: meta["preview_1_start"] !== undefined ? String(meta["preview_1_start"]) : "0",
    preview1End: meta["preview_1_end"] !== undefined ? String(meta["preview_1_end"]) : "30",
    preview1Clip: getMediaRef(meta, "preview_1_clip"),
    preview2Start: meta["preview_2_start"] !== undefined ? String(meta["preview_2_start"]) : "45",
    preview2End: meta["preview_2_end"] !== undefined ? String(meta["preview_2_end"]) : "75",
    preview2Clip: getMediaRef(meta, "preview_2_clip"),
    basicPriceUsd: String(meta["basic_price_usd"] ?? DEFAULT_LICENSE_TIERS[0].priceUsd),
    basicDuration: durationMetaValue("basic_duration_months", DEFAULT_LICENSE_TIERS[0].durationMonths),
    basicFormats: typeof meta["basic_formats"] === "string" ? meta["basic_formats"] : DEFAULT_LICENSE_TIERS[0].formats,
    basicLimit: typeof meta["basic_limit"] === "string" ? meta["basic_limit"] : DEFAULT_LICENSE_TIERS[0].distributionLimit,
    basicRights: rightsString("basic_rights", DEFAULT_LICENSE_TIERS[0].rights),
    premiumPriceUsd: String(meta["premium_price_usd"] ?? DEFAULT_LICENSE_TIERS[1].priceUsd),
    premiumDuration: durationMetaValue("premium_duration_months", DEFAULT_LICENSE_TIERS[1].durationMonths),
    premiumFormats: typeof meta["premium_formats"] === "string" ? meta["premium_formats"] : DEFAULT_LICENSE_TIERS[1].formats,
    premiumLimit: typeof meta["premium_limit"] === "string" ? meta["premium_limit"] : DEFAULT_LICENSE_TIERS[1].distributionLimit,
    premiumRights: rightsString("premium_rights", DEFAULT_LICENSE_TIERS[1].rights),
    unlimitedPriceUsd: String(meta["unlimited_price_usd"] ?? DEFAULT_LICENSE_TIERS[2].priceUsd),
    unlimitedDuration: durationMetaValue("unlimited_duration_months", DEFAULT_LICENSE_TIERS[2].durationMonths),
    unlimitedFormats: typeof meta["unlimited_formats"] === "string" ? meta["unlimited_formats"] : DEFAULT_LICENSE_TIERS[2].formats,
    unlimitedLimit: typeof meta["unlimited_limit"] === "string" ? meta["unlimited_limit"] : DEFAULT_LICENSE_TIERS[2].distributionLimit,
    unlimitedRights: rightsString("unlimited_rights", DEFAULT_LICENSE_TIERS[2].rights),
    exclusivePriceUsd: String(meta["exclusive_price_usd"] ?? DEFAULT_LICENSE_TIERS[3].priceUsd),
    exclusiveDuration: durationMetaValue("exclusive_duration_months", DEFAULT_LICENSE_TIERS[3].durationMonths),
    exclusiveFormats: typeof meta["exclusive_formats"] === "string" ? meta["exclusive_formats"] : DEFAULT_LICENSE_TIERS[3].formats,
    exclusiveLimit: typeof meta["exclusive_limit"] === "string" ? meta["exclusive_limit"] : DEFAULT_LICENSE_TIERS[3].distributionLimit,
    exclusiveRights: rightsString("exclusive_rights", DEFAULT_LICENSE_TIERS[3].rights),
    status: record.status,
    scheduledFor: record.status === "scheduled" ? isoToDateTimeLocal(record.published_at) : "",
  };
}

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "beat"
  );
}

function statusIcon(status: ContentStatus) {
  if (status === "published") return Eye;
  if (status === "private") return Lock;
  if (status === "scheduled") return Send;
  if (status === "archived") return Archive;
  return Pencil;
}

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function BeatsManager() {
  const queryClient = useQueryClient();
  const repo = useMemo(() => services().repository<ContentRecord>("songs"), []);
  const auditionRef = useRef<HTMLAudioElement>(null);
  const { templates: licenseTemplates } = usePublishedLicenseTemplates();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [editing, setEditing] = useState<{ record: ContentRecord | null; draft: BeatDraft } | null>(null);
  const [deleting, setDeleting] = useState<ContentRecord | null>(null);
  const [auditionSlot, setAuditionSlot] = useState<1 | 2 | null>(null);
  const [auditionEndSec, setAuditionEndSec] = useState<number | null>(null);

  const list = useQuery({
    queryKey: ["content", "songs"],
    queryFn: () =>
      repo.list({
        perPage: 100,
        orderBy: "updated_at",
      }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["content", "songs"] });
    void queryClient.invalidateQueries({ queryKey: ["home", "songs"] });
  };

  // Detect real audio duration automatically and auto-cut Preview 1 & Preview 2
  const activeAudioSrc = editing
    ? mediaUrl(editing.draft.audio) ?? safeExternalUrl(editing.draft.audioUrl)
    : null;

  useEffect(() => {
    if (!editing || !activeAudioSrc) return;
    if (editing.draft.durationSec > 0 && editing.record) return;

    const probe = new Audio();
    probe.preload = "metadata";
    probe.src = activeAudioSrc;

    const handleLoaded = () => {
      if (!Number.isFinite(probe.duration) || probe.duration <= 0) return;
      const dur = Math.round(probe.duration);
      const auto = computeAutoBeatPreviews(dur);
      setEditing((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          draft: {
            ...prev.draft,
            durationSec: dur,
            preview1Start: String(auto.preview1Start),
            preview1End: String(auto.preview1End),
            preview2Start: String(auto.preview2Start),
            preview2End: String(auto.preview2End),
          },
        };
      });
      toast.success(`Auto-cut two previews from ${formatDuration(dur)} audio`);
    };

    probe.addEventListener("loadedmetadata", handleLoaded);
    return () => {
      probe.removeEventListener("loadedmetadata", handleLoaded);
      probe.src = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAudioSrc]);

  const stopAudition = () => {
    auditionRef.current?.pause();
    setAuditionSlot(null);
    setAuditionEndSec(null);
  };

  const toggleAudition = (slot: 1 | 2) => {
    if (!editing || !auditionRef.current) return;
    if (auditionSlot === slot) {
      stopAudition();
      return;
    }

    const customClip =
      slot === 1
        ? mediaUrl(editing.draft.preview1Clip)
        : mediaUrl(editing.draft.preview2Clip);
    const src = customClip ?? activeAudioSrc;
    if (!src) {
      toast.error("Upload or attach the beat audio file first.");
      return;
    }

    const start = customClip
      ? 0
      : Math.max(0, Number(slot === 1 ? editing.draft.preview1Start : editing.draft.preview2Start) || 0);
    const end = customClip
      ? null
      : Math.max(start + 1, Number(slot === 1 ? editing.draft.preview1End : editing.draft.preview2End) || start + 30);

    const audio = auditionRef.current;
    audio.src = src;
    audio.currentTime = start;
    setAuditionSlot(slot);
    setAuditionEndSec(end);
    void audio.play().catch(() => {
      toast.error("Could not play this audio preview.");
      stopAudition();
    });
  };

  const handleAutoRecut = () => {
    if (!editing) return;
    const dur = editing.draft.durationSec > 0 ? editing.draft.durationSec : 120;
    const auto = computeAutoBeatPreviews(dur);
    setEditing((prev) =>
      prev
        ? {
            ...prev,
            draft: {
              ...prev.draft,
              preview1Start: String(auto.preview1Start),
              preview1End: String(auto.preview1End),
              preview2Start: String(auto.preview2Start),
              preview2End: String(auto.preview2End),
            },
          }
        : prev,
    );
    toast.success("Reset Preview 1 & Preview 2 to auto-cut 30s windows");
  };

  const save = useMutation({
    mutationFn: async ({ record, draft }: { record: ContentRecord | null; draft: BeatDraft }) => {
      if (!draft.title.trim()) throw new Error("Beat title is required.");
      const bpm = Number(draft.bpm);
      if (!Number.isFinite(bpm) || bpm < 40 || bpm > 260) {
        throw new Error("Enter a valid BPM between 40 and 260.");
      }

      const p1Start = Number(draft.preview1Start);
      const p1End = Number(draft.preview1End);
      const p2Start = Number(draft.preview2Start);
      const p2End = Number(draft.preview2End);

      if (!Number.isFinite(p1Start) || !Number.isFinite(p1End) || p1End <= p1Start) {
        throw new Error("Preview 1 end time must be greater than its start time.");
      }
      if (!Number.isFinite(p2Start) || !Number.isFinite(p2End) || p2End <= p2Start) {
        throw new Error("Preview 2 end time must be greater than its start time.");
      }

      const basicPrice = Number(draft.basicPriceUsd);
      const premiumPrice = Number(draft.premiumPriceUsd);
      const unlimitedPrice = Number(draft.unlimitedPriceUsd);
      const exclusivePrice = Number(draft.exclusivePriceUsd);
      if (basicPrice <= 0 || premiumPrice <= 0 || unlimitedPrice <= 0 || exclusivePrice <= 0) {
        throw new Error("All four license tier prices must be greater than 0 USD.");
      }

      if (draft.status === "scheduled" && !draft.scheduledFor) {
        throw new Error("Choose a future date and time for scheduled publishing.");
      }

      const tags = draft.tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const metadata: Record<string, unknown> = {
        ...(record?.metadata ?? {}),
        item_type: "beat",
        beat_code: draft.beatCode.trim() || formatBeatId(1),
        artist: draft.producer.trim() || "TJC Thulani Joseph",
        mood: draft.mood.trim() || "Energetic",
        bpm: Math.round(bpm),
        musical_key: draft.musicalKey.trim() || "C minor",
        tags_text: draft.tagsText.trim(),
        featured: draft.featured,
        sold_exclusively: draft.soldExclusively,
        cover: draft.cover,
        cover_url: safeExternalUrl(draft.coverUrl),
        audio: draft.audio,
        audio_url: safeExternalUrl(draft.audioUrl),
        duration_sec: draft.durationSec > 0 ? Math.round(draft.durationSec) : null,
        preview_1_start: Math.max(0, Math.round(p1Start)),
        preview_1_end: Math.max(1, Math.round(p1End)),
        preview_1_clip: draft.preview1Clip,
        preview_2_start: Math.max(0, Math.round(p2Start)),
        preview_2_end: Math.max(1, Math.round(p2End)),
        preview_2_clip: draft.preview2Clip,
        basic_price_usd: basicPrice,
        basic_duration_months: durationMonthsFromValue(draft.basicDuration),
        basic_formats: draft.basicFormats.trim(),
        basic_limit: draft.basicLimit.trim(),
        basic_rights: parseLines(draft.basicRights),
        premium_price_usd: premiumPrice,
        premium_duration_months: durationMonthsFromValue(draft.premiumDuration),
        premium_formats: draft.premiumFormats.trim(),
        premium_limit: draft.premiumLimit.trim(),
        premium_rights: parseLines(draft.premiumRights),
        unlimited_price_usd: unlimitedPrice,
        unlimited_duration_months: durationMonthsFromValue(draft.unlimitedDuration),
        unlimited_formats: draft.unlimitedFormats.trim(),
        unlimited_limit: draft.unlimitedLimit.trim(),
        unlimited_rights: parseLines(draft.unlimitedRights),
        exclusive_price_usd: exclusivePrice,
        exclusive_duration_months: durationMonthsFromValue(draft.exclusiveDuration),
        exclusive_formats: draft.exclusiveFormats.trim(),
        exclusive_limit: draft.exclusiveLimit.trim(),
        exclusive_rights: parseLines(draft.exclusiveRights),
        lyrics_sheet: draft.lyricsSheet.trim(),
      };

      const payload: Partial<ContentRecord> = {
        title: draft.title.trim(),
        slug: record?.slug ?? `${slugify(draft.title)}-beat-${Date.now().toString(36)}`,
        category: draft.genre.trim() || "Afrobeats",
        description: draft.description.trim() || null,
        body: draft.lyricsSheet.trim() || null,
        tags,
        thumbnail_url: mediaUrl(draft.cover) ?? safeExternalUrl(draft.coverUrl),
        url: mediaUrl(draft.audio) ?? safeExternalUrl(draft.audioUrl),
        metadata,
        status: draft.status,
        published_at:
          draft.status === "published"
            ? record?.status === "published" && record.published_at
              ? record.published_at
              : new Date().toISOString()
            : draft.status === "scheduled"
              ? new Date(draft.scheduledFor).toISOString()
              : null,
      };

      const result = record
        ? await repo.update(record.id, payload)
        : await repo.create(payload);

      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    onSuccess: (_data, vars) => {
      stopAudition();
      setEditing(null);
      invalidate();
      toast.success(`Beat saved as ${vars.draft.status}`);
    },
    onError: (err: Error) => {
      toast.error("Could not save beat", { description: err.message });
    },
  });

  const quickTogglePublish = useMutation({
    mutationFn: async (record: ContentRecord) => {
      const publishing = record.status !== "published";
      const result = await repo.update(record.id, {
        status: publishing ? "published" : "draft",
        published_at: publishing ? record.published_at ?? new Date().toISOString() : null,
      });
      if (result.error) throw new Error(result.error.message);
      return publishing;
    },
    onSuccess: (publishing) => {
      invalidate();
      toast.success(publishing ? "Beat published to store" : "Beat moved back to draft");
    },
    onError: (err: Error) => toast.error("Update failed", { description: err.message }),
  });

  const destroy = useMutation({
    mutationFn: async (record: ContentRecord) => {
      const result = await repo.softDelete(record.id);
      if (result.error) throw new Error(result.error.message);
    },
    onSuccess: () => {
      invalidate();
      toast.success("Beat deleted");
    },
    onError: (err: Error) => toast.error("Could not delete beat", { description: err.message }),
  });

  const allBeats = (list.data?.data?.items ?? []).filter((item) => isBeatRecord(item));
  const nextBeatCode = formatBeatId(allBeats.length + 1);

  const beats = allBeats
    .filter((item) => statusFilter === "all" || item.status === statusFilter)
    .filter((item) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const meta = (item.metadata ?? {}) as Record<string, unknown>;
      const beatCode = typeof meta["beat_code"] === "string" ? meta["beat_code"] : "";
      return `${item.title ?? ""} ${item.category ?? ""} ${beatCode}`.toLowerCase().includes(q);
    });

  const updateDraft = <K extends keyof BeatDraft>(key: K, value: BeatDraft[K]) => {
    setEditing((prev) => (prev ? { ...prev, draft: { ...prev.draft, [key]: value } } : prev));
  };

  return (
    <div className="mx-auto max-w-6xl">
      <audio
        ref={auditionRef}
        className="hidden"
        onTimeUpdate={(e) => {
          if (auditionEndSec !== null && e.currentTarget.currentTime >= auditionEndSec) {
            stopAudition();
          }
        }}
        onEnded={stopAudition}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">Beat Store · Admin</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">TJC Beat Manager</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Upload real instrumentals into your existing Supabase music bucket. Each beat automatically gets two 30-second previews (Preview 1 & Preview 2) that you can audition, adjust, or replace with custom clips.
          </p>
        </div>

        <Button
          className="rounded-full"
          onClick={() => {
            stopAudition();
            setEditing({ record: null, draft: emptyBeatDraft(licenseTemplates, nextBeatCode) });
          }}
        >
          <Plus className="size-4" aria-hidden />
          New beat
        </Button>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search beats..."
            className="pl-9"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {list.isPending ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : list.data?.error ? (
        <p className="mt-6 text-sm text-muted-foreground">{list.data.error.message}</p>
      ) : beats.length === 0 ? (
        <Card className="mt-6 surface-panel border-border">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <SlidersHorizontal className="size-8 text-gold/70" aria-hidden />
            <p className="mt-3 font-display text-lg font-semibold">No beats uploaded yet</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Add your first instrumental to generate Preview 1 and Preview 2 windows and publish it to the Beat Store.
            </p>
            <Button
              className="mt-5 rounded-full"
              onClick={() => setEditing({ record: null, draft: emptyBeatDraft(licenseTemplates, nextBeatCode) })}
            >
              <Plus className="size-4" aria-hidden />
              Upload first beat
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {beats.map((item) => {
            const meta = (item.metadata ?? {}) as Record<string, unknown>;
            const cover = mediaUrl(getMediaRef(meta, "cover")) ?? item.thumbnail_url;
            const StatusIcon = statusIcon(item.status);
            const published = item.status === "published";
            const bpm = meta["bpm"] ? `${meta["bpm"]} BPM` : "";
            const key = typeof meta["musical_key"] === "string" ? meta["musical_key"] : "";
            const beatCode =
              typeof meta["beat_code"] === "string" && meta["beat_code"].trim()
                ? meta["beat_code"].trim()
                : "";
            const soldExclusively = Boolean(meta["sold_exclusively"]);
            const basicPrice = Number(meta["basic_price_usd"] ?? 29);

            return (
              <Card key={item.id} className="surface-panel overflow-hidden border-border">
                {cover && (
                  <SafeImage src={cover} alt="" className="aspect-video w-full object-cover" />
                )}
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-base font-semibold">
                          {item.title ?? "Untitled Beat"}
                        </h2>
                        {soldExclusively && (
                          <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-300">
                            <Lock className="size-2.5" aria-hidden /> Sold Exclusively
                          </span>
                        )}
                      </div>
                      <p className="numeric text-xs text-muted-foreground">
                        {[beatCode, item.category, bpm, key].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-gold/80">
                      <StatusIcon className="size-3" aria-hidden />
                      {item.status}
                    </span>
                  </div>

                  <p className="numeric font-mono text-xs text-gold">
                    From ${basicPrice.toFixed(0)} (4 tiers) · P1 ({String(meta["preview_1_start"] ?? 0)}–{String(meta["preview_1_end"] ?? 30)}s) · P2 ({String(meta["preview_2_start"] ?? 45)}–{String(meta["preview_2_end"] ?? 75)}s)
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        stopAudition();
                        setEditing({ record: item, draft: draftFromRecord(item) });
                      }}
                    >
                      <Pencil className="size-4" aria-hidden />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={quickTogglePublish.isPending}
                      onClick={() => quickTogglePublish.mutate(item)}
                    >
                      {published ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                      {published ? "Unpublish" : "Publish"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleting(item)}>
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Beat Dialog */}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) {
            stopAudition();
            setEditing(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.record ? "Edit beat" : "New beat"}</DialogTitle>
          </DialogHeader>

          {editing && (
            <div className="space-y-6 py-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Beat title *</p>
                  <Input
                    value={editing.draft.title}
                    onChange={(e) => updateDraft("title", e.target.value)}
                    placeholder="e.g. Midnight Pulse"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Producer</p>
                  <Input
                    value={editing.draft.producer}
                    onChange={(e) => updateDraft("producer", e.target.value)}
                    placeholder="TJC"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Genre</p>
                  <Select value={editing.draft.genre} onValueChange={(v) => updateDraft("genre", v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BEAT_GENRES.filter((g) => g !== "All").map((g) => (
                        <SelectItem key={g} value={g}>
                          {g}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Mood</p>
                  <Select value={editing.draft.mood} onValueChange={(v) => updateDraft("mood", v)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BEAT_MOODS.filter((m) => m !== "All").map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">BPM</p>
                  <Input
                    type="number"
                    min="40"
                    max="260"
                    value={editing.draft.bpm}
                    onChange={(e) => updateDraft("bpm", e.target.value)}
                    className="numeric font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Musical key</p>
                  <Input
                    value={editing.draft.musicalKey}
                    onChange={(e) => updateDraft("musicalKey", e.target.value)}
                    placeholder="e.g. G minor"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Beat ID (permanent catalogue code)
                  </p>
                  <Input
                    value={editing.draft.beatCode}
                    onChange={(e) => updateDraft("beatCode", e.target.value.toUpperCase())}
                    placeholder="TJC-BEAT-000001"
                    className="numeric font-mono"
                  />
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Tags (comma separated)</p>
                  <Input
                    value={editing.draft.tagsText}
                    onChange={(e) => updateDraft("tagsText", e.target.value)}
                    placeholder="afro, night, bounce"
                  />
                </div>
                <label className="flex items-center gap-3 text-sm">
                  <Checkbox
                    checked={editing.draft.featured}
                    onCheckedChange={(c) => updateDraft("featured", c === true)}
                  />
                  Feature at top of Beat Store
                </label>
                <label className="flex items-center gap-3 text-sm text-rose-200/90">
                  <Checkbox
                    checked={editing.draft.soldExclusively}
                    onCheckedChange={(c) => updateDraft("soldExclusively", c === true)}
                  />
                  Sold Exclusively (locks beat from new sales)
                </label>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Description</p>
                <Textarea
                  rows={2}
                  value={editing.draft.description}
                  onChange={(e) => updateDraft("description", e.target.value)}
                  placeholder="Describe the vibe, instruments, and ideal vocal style."
                />
              </div>

              {/* Cover & Full Beat Audio */}
              <div className="grid gap-6 border-t border-border pt-5 sm:grid-cols-2">
                <div className="space-y-3">
                  <MediaField
                    label="Cover artwork"
                    bucket="images"
                    accept="image/*"
                    value={editing.draft.cover}
                    onChange={(ref) => updateDraft("cover", ref)}
                  />
                  <Input
                    type="url"
                    value={editing.draft.coverUrl}
                    onChange={(e) => updateDraft("coverUrl", e.target.value)}
                    placeholder="Or external cover URL (https://...)"
                  />
                </div>

                <div className="space-y-3">
                  <MediaField
                    label="Full beat audio (auto-cuts 2 previews)"
                    bucket="music"
                    accept="audio/*"
                    value={editing.draft.audio}
                    onChange={(ref) => updateDraft("audio", ref)}
                  />
                  <Input
                    type="url"
                    value={editing.draft.audioUrl}
                    onChange={(e) => updateDraft("audioUrl", e.target.value)}
                    placeholder="Or direct MP3/WAV URL (https://...)"
                  />
                  {editing.draft.durationSec > 0 && (
                    <p className="numeric font-mono text-xs text-gold">
                      Detected length: {formatDuration(editing.draft.durationSec)} ({editing.draft.durationSec}s)
                    </p>
                  )}
                </div>
              </div>

              {/* Dual 30-second Previews Editor */}
              <div className="space-y-4 rounded-xl border border-gold/30 bg-background/60 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-semibold">
                      Dual 30-Second Previews (Required)
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Auto-cut from your uploaded beat audio. Edit either start/end window or upload a custom trimmed clip.
                    </p>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={handleAutoRecut}>
                    <Wand2 className="size-3.5" aria-hidden />
                    Auto-cut 30s
                  </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {/* Preview 1 */}
                  <div className="space-y-3 rounded-lg border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-semibold">Preview 1 (Opening)</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => toggleAudition(1)}
                        className="h-8 gap-1.5 text-xs"
                      >
                        {auditionSlot === 1 ? <Pause className="size-3" /> : <Play className="size-3" />}
                        {auditionSlot === 1 ? "Stop" : "Audition"}
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] text-muted-foreground">Start (sec)</p>
                        <Input
                          type="number"
                          min="0"
                          value={editing.draft.preview1Start}
                          onChange={(e) => updateDraft("preview1Start", e.target.value)}
                          className="numeric mt-1 h-8 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">End (sec)</p>
                        <Input
                          type="number"
                          min="1"
                          value={editing.draft.preview1End}
                          onChange={(e) => updateDraft("preview1End", e.target.value)}
                          className="numeric mt-1 h-8 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <MediaField
                      label="Optional custom clip override"
                      bucket="music"
                      accept="audio/*"
                      value={editing.draft.preview1Clip}
                      onChange={(ref) => updateDraft("preview1Clip", ref)}
                    />
                  </div>

                  {/* Preview 2 */}
                  <div className="space-y-3 rounded-lg border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-semibold">Preview 2 (Drop / Hook)</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => toggleAudition(2)}
                        className="h-8 gap-1.5 text-xs"
                      >
                        {auditionSlot === 2 ? <Pause className="size-3" /> : <Play className="size-3" />}
                        {auditionSlot === 2 ? "Stop" : "Audition"}
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] text-muted-foreground">Start (sec)</p>
                        <Input
                          type="number"
                          min="0"
                          value={editing.draft.preview2Start}
                          onChange={(e) => updateDraft("preview2Start", e.target.value)}
                          className="numeric mt-1 h-8 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground">End (sec)</p>
                        <Input
                          type="number"
                          min="1"
                          value={editing.draft.preview2End}
                          onChange={(e) => updateDraft("preview2End", e.target.value)}
                          className="numeric mt-1 h-8 font-mono text-xs"
                        />
                      </div>
                    </div>
                    <MediaField
                      label="Optional custom clip override"
                      bucket="music"
                      accept="audio/*"
                      value={editing.draft.preview2Clip}
                      onChange={(ref) => updateDraft("preview2Clip", ref)}
                    />
                  </div>
                </div>
              </div>

              {/* License Tiers Pricing (4 Approved Tiers) */}
              <div className="space-y-4 border-t border-border pt-5">
                <h3 className="font-display text-base font-semibold">
                  License Tiers — 4 Approved Packages (USD base prices)
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      {
                        label: "Basic (Non-Exclusive)",
                        accent: "border-border",
                        priceKey: "basicPriceUsd",
                        durationKey: "basicDuration",
                        formatsKey: "basicFormats",
                        limitKey: "basicLimit",
                        rightsKey: "basicRights",
                        placeholder: "29",
                      },
                      {
                        label: "Premium (Recommended)",
                        accent: "border-gold/50",
                        priceKey: "premiumPriceUsd",
                        durationKey: "premiumDuration",
                        formatsKey: "premiumFormats",
                        limitKey: "premiumLimit",
                        rightsKey: "premiumRights",
                        placeholder: "79",
                      },
                      {
                        label: "Unlimited (Non-Exclusive)",
                        accent: "border-border",
                        priceKey: "unlimitedPriceUsd",
                        durationKey: "unlimitedDuration",
                        formatsKey: "unlimitedFormats",
                        limitKey: "unlimitedLimit",
                        rightsKey: "unlimitedRights",
                        placeholder: "149",
                      },
                      {
                        label: "Exclusive (Locks Beat)",
                        accent: "border-rose-500/40",
                        priceKey: "exclusivePriceUsd",
                        durationKey: "exclusiveDuration",
                        formatsKey: "exclusiveFormats",
                        limitKey: "exclusiveLimit",
                        rightsKey: "exclusiveRights",
                        placeholder: "499",
                      },
                    ] as const
                  ).map((tier) => (
                    <div key={tier.priceKey} className={`space-y-2 rounded-lg border ${tier.accent} bg-background/40 p-4`}>
                      <p className="font-display text-sm font-semibold text-gold">{tier.label}</p>
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          min="1"
                          step="1"
                          value={editing.draft[tier.priceKey]}
                          onChange={(e) => updateDraft(tier.priceKey, e.target.value)}
                          className="numeric font-mono"
                          placeholder={tier.placeholder}
                        />
                        <Select
                          value={editing.draft[tier.durationKey]}
                          onValueChange={(v) => updateDraft(tier.durationKey, v)}
                        >
                          <SelectTrigger className="text-xs">
                            <SelectValue placeholder="Validity" />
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
                      <Input
                        value={editing.draft[tier.formatsKey]}
                        onChange={(e) => updateDraft(tier.formatsKey, e.target.value)}
                        placeholder="Formats"
                        className="text-xs"
                      />
                      <Input
                        value={editing.draft[tier.limitKey]}
                        onChange={(e) => updateDraft(tier.limitKey, e.target.value)}
                        placeholder="Distribution limit"
                        className="text-xs"
                      />
                      <Textarea
                        rows={3}
                        value={editing.draft[tier.rightsKey]}
                        onChange={(e) => updateDraft(tier.rightsKey, e.target.value)}
                        placeholder="One right per line"
                        className="text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 border-t border-border pt-5">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Reference lyrics / producer notes (included with Premium & Exclusive)
                </p>
                <Textarea
                  rows={4}
                  value={editing.draft.lyricsSheet}
                  onChange={(e) => updateDraft("lyricsSheet", e.target.value)}
                  placeholder="Optional reference chorus, structure, or licensing notes..."
                />
              </div>

              <div className="space-y-3 border-t border-border pt-5">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Publishing status</p>
                <Select
                  value={editing.draft.status}
                  onValueChange={(v) => updateDraft("status", v as ContentStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {STATUS_OPTIONS.find((s) => s.value === editing.draft.status)?.description}
                </p>
                {editing.draft.status === "scheduled" && (
                  <Input
                    type="datetime-local"
                    value={editing.draft.scheduledFor}
                    onChange={(e) => updateDraft("scheduledFor", e.target.value)}
                  />
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                stopAudition();
                setEditing(null);
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={save.isPending}
              onClick={() => editing && save.mutate(editing)}
            >
              {save.isPending ? "Saving..." : `Save ${editing?.draft.status ?? "draft"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.title ?? "this beat"}?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed from the public Beat Store immediately. Stored audio and artwork files stay in your Media Library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleting) destroy.mutate(deleting);
                setDeleting(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
