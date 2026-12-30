import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FileText,
  Film,
  Music,
  PackageCheck,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/auth-context";
import {
  buildDefaultCaptions,
  buildReleaseKitText,
  buildZoningoChecklist,
  buildZoningoCsv,
  buildZoningoPackagePayload,
  downloadTextFile,
  normalizeRelease,
  slugifyFilename,
  type ChannelStatus,
  type NormalizedRelease,
  type ReleaseDistributionMeta,
  type ReleaseKind,
  type SocialChannelKey,
  type ZoningoStatus,
} from "@/lib/zoningo-package";
import { services } from "@/services";
import type { ContentRecord } from "@/types";

const CHANNEL_INFO: Array<{
  key: SocialChannelKey;
  label: string;
  hint: string;
  uploadUrl?: string;
}> = [
  {
    key: "zoningo",
    label: "Zoningo",
    hint: "Music & release distribution",
  },
  {
    key: "youtube",
    label: "YouTube",
    hint: "Videos, Shorts & Official Audio",
    uploadUrl: "https://studio.youtube.com/",
  },
  {
    key: "tiktok",
    label: "TikTok",
    hint: "Clips, teasers & sound links",
    uploadUrl: "https://www.tiktok.com/tiktokstudio/upload",
  },
  {
    key: "instagram",
    label: "Instagram",
    hint: "Reels, posts & stories",
    uploadUrl: "https://www.instagram.com/",
  },
];

const ZONINGO_STATUS_LABELS: Record<ZoningoStatus, string> = {
  draft: "Draft",
  ready: "Ready for Zoningo",
  submitted: "Submitted",
  live: "Live on Stores",
};

const CHANNEL_STATUS_LABELS: Record<ChannelStatus, string> = {
  not_started: "Not started",
  ready: "Ready to post",
  posted: "Posted / Live",
};

const CHANNEL_STATUS_COLOR: Record<ChannelStatus, string> = {
  not_started: "text-muted-foreground",
  ready: "text-gold",
  posted: "text-emerald-400",
};

export function ZoningoDeliveryPanel() {
  const queryClient = useQueryClient();
  const { atLeast } = useAuth();
  const canEdit = atLeast("admin");

  const [filterKind, setFilterKind] = useState<"all" | ReleaseKind>("all");
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [draft, setDraft] = useState<ReleaseDistributionMeta | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const releasesQuery = useQuery({
    queryKey: ["dashboard", "distribution-releases"],
    queryFn: async () => {
      const songsRepo = services().repository<ContentRecord>("songs");
      const videosRepo = services().repository<ContentRecord>("videos");
      const [songsRes, videosRes] = await Promise.all([
        songsRepo.list({ perPage: 100, orderBy: "updated_at", ascending: false }),
        videosRepo.list({ perPage: 100, orderBy: "updated_at", ascending: false }),
      ]);
      if (songsRes.error) throw new Error(songsRes.error.message);
      if (videosRes.error) throw new Error(videosRes.error.message);

      const songReleases = songsRes.data.items
        .filter((i) => i.deleted_at === null)
        .map((i) => normalizeRelease(i, "songs"));
      const videoReleases = videosRes.data.items
        .filter((i) => i.deleted_at === null)
        .map((i) => normalizeRelease(i, "videos"));

      return [...songReleases, ...videoReleases].sort((a, b) =>
        (b.raw.updated_at ?? "").localeCompare(a.raw.updated_at ?? ""),
      );
    },
  });

  const allReleases = releasesQuery.data ?? [];
  const filteredReleases = useMemo(
    () =>
      filterKind === "all"
        ? allReleases
        : allReleases.filter((item) => item.kind === filterKind),
    [allReleases, filterKind],
  );

  const activeRelease = useMemo(() => {
    if (filteredReleases.length === 0) return null;
    const found = filteredReleases.find(
      (item) => `${item.resource}:${item.id}` === selectedKey,
    );
    return found ?? filteredReleases[0];
  }, [filteredReleases, selectedKey]);

  useEffect(() => {
    if (!activeRelease) {
      setDraft(null);
      return;
    }
    const key = `${activeRelease.resource}:${activeRelease.id}`;
    if (key !== selectedKey) setSelectedKey(key);
    setDraft(activeRelease.distribution);
  }, [activeRelease, selectedKey]);

  const effectiveRelease: NormalizedRelease | null = useMemo(() => {
    if (!activeRelease) return null;
    return draft
      ? { ...activeRelease, distribution: draft }
      : activeRelease;
  }, [activeRelease, draft]);

  const checklist = useMemo(
    () => (effectiveRelease ? buildZoningoChecklist(effectiveRelease) : []),
    [effectiveRelease],
  );

  const completedCount = checklist.filter((i) => i.complete).length;
  const requiredItems = checklist.filter((i) => i.required);
  const requiredCompleteCount = requiredItems.filter((i) => i.complete).length;
  const readinessPct =
    checklist.length > 0
      ? Math.round((completedCount / checklist.length) * 100)
      : 0;

  const captions = useMemo(
    () => (effectiveRelease ? buildDefaultCaptions(effectiveRelease) : null),
    [effectiveRelease],
  );

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!activeRelease || !draft) throw new Error("Select a release first.");
      const repo = services().repository<ContentRecord>(activeRelease.resource);
      const nextDistribution: ReleaseDistributionMeta = {
        ...draft,
        updatedAt: new Date().toISOString(),
      };
      const nextMeta: Record<string, unknown> = {
        ...(activeRelease.raw.metadata ?? {}),
        distribution: nextDistribution,
      };
      const res = await repo.update(activeRelease.id, { metadata: nextMeta });
      if (res.error) throw new Error(res.error.message);
      return nextDistribution;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["dashboard", "distribution-releases"],
      });
      toast.success("Zoningo & social distribution details saved.");
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Could not save release details.");
    },
  });

  const handleCopy = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copied.`);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  const handleExport = (format: "json" | "csv" | "txt") => {
    if (!effectiveRelease) return;
    const payload = buildZoningoPackagePayload(effectiveRelease);
    const base = `${slugifyFilename(effectiveRelease.title)}-zoningo`;

    if (format === "json") {
      downloadTextFile(
        `${base}-package.json`,
        JSON.stringify(payload, null, 2),
        "application/json;charset=utf-8",
      );
      toast.success("Zoningo JSON delivery package downloaded.");
      return;
    }

    if (format === "csv") {
      downloadTextFile(
        `${base}-metadata.csv`,
        buildZoningoCsv(payload),
        "text/csv;charset=utf-8",
      );
      toast.success("Zoningo CSV metadata sheet downloaded.");
      return;
    }

    downloadTextFile(
      `${base}-release-kit.txt`,
      buildReleaseKitText(payload),
      "text/plain;charset=utf-8",
    );
    toast.success("Release kit text brief downloaded.");
  };

  const updateDraft = <K extends keyof ReleaseDistributionMeta>(
    key: K,
    value: ReleaseDistributionMeta[K],
  ) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const updateChannelStatus = (channel: SocialChannelKey, status: ChannelStatus) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            channelStatus: { ...prev.channelStatus, [channel]: status },
          }
        : prev,
    );
  };

  return (
    <Card className="surface-panel border-border" id="zoningo-delivery">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-gold">
              Upload Once · Distribute Everywhere
            </p>
            <CardTitle className="mt-2 flex items-center gap-2 text-xl">
              <PackageCheck className="size-5 text-gold" aria-hidden />
              Zoningo Distributor Checklist &amp; Delivery Package
            </CardTitle>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Select any song, beat, or video uploaded to your website to verify distributor readiness, prepare ISRC/UPC &amp; copyright credits, copy YouTube/TikTok/Instagram captions, and export a Zoningo delivery package.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
              <Link to="/dashboard/$module" params={{ module: "music" }}>
                <Music className="size-3.5" aria-hidden /> Upload Song
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
              <Link to="/dashboard/$module" params={{ module: "videos" }}>
                <Film className="size-3.5" aria-hidden /> Upload Video
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
              <Link to="/dashboard/$module" params={{ module: "beats" }}>
                <SlidersHorizontal className="size-3.5" aria-hidden /> Beats
              </Link>
            </Button>
          </div>
        </div>

        {/* Filter & selector bar */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter releases">
            {(["all", "song", "video", "beat"] as const).map((kind) => (
              <Button
                key={kind}
                size="sm"
                variant={filterKind === kind ? "default" : "outline"}
                className="h-8 px-3 text-xs capitalize"
                onClick={() => setFilterKind(kind)}
              >
                {kind === "all" ? `All (${allReleases.length})` : `${kind}s`}
              </Button>
            ))}
          </div>

          {filteredReleases.length > 0 && (
            <div className="min-w-[240px] flex-1">
              <Select
                value={activeRelease ? `${activeRelease.resource}:${activeRelease.id}` : ""}
                onValueChange={setSelectedKey}
              >
                <SelectTrigger className="h-8 text-xs" aria-label="Select release">
                  <SelectValue placeholder="Choose a release…" />
                </SelectTrigger>
                <SelectContent>
                  {filteredReleases.map((item) => (
                    <SelectItem
                      key={`${item.resource}:${item.id}`}
                      value={`${item.resource}:${item.id}`}
                      className="text-xs"
                    >
                      [{item.kind.toUpperCase()}] {item.title} — {item.artist}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {releasesQuery.isLoading && (
          <p className="text-sm text-muted-foreground">Loading uploaded songs, beats, and videos…</p>
        )}

        {releasesQuery.isError && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden />
            <div>
              <p className="font-semibold">Unable to load releases right now</p>
              <p className="mt-1 text-amber-100/80">
                {releasesQuery.error instanceof Error
                  ? releasesQuery.error.message
                  : "Check your Supabase connection and try again."}
              </p>
            </div>
          </div>
        )}

        {!releasesQuery.isLoading && !releasesQuery.isError && filteredReleases.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-background/40 p-6 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">No releases found in this category yet.</p>
            <p className="mt-1 text-xs">
              Upload a song, video, or beat first, then return here to generate its Zoningo delivery package.
            </p>
          </div>
        )}

        {effectiveRelease && draft && captions && (
          <div className="space-y-6">
            {/* Summary readiness bar & exports */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-background/50 p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {effectiveRelease.title}
                  </span>
                  <span className="text-xs text-gold uppercase tracking-[0.16em]">
                    {effectiveRelease.kind}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    · {readinessPct}% complete ({requiredCompleteCount}/{requiredItems.length} required)
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Official link:{" "}
                  <a
                    href={effectiveRelease.canonicalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-gold hover:underline"
                  >
                    {effectiveRelease.canonicalUrl}
                    <ExternalLink className="size-3" aria-hidden />
                  </a>
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => handleExport("json")}
                >
                  <FileJson className="size-3.5" aria-hidden /> JSON Package
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => handleExport("csv")}
                >
                  <FileSpreadsheet className="size-3.5" aria-hidden /> CSV Sheet
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => handleExport("txt")}
                >
                  <FileText className="size-3.5" aria-hidden /> Release Kit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() =>
                    void handleCopy(
                      "full-kit",
                      buildReleaseKitText(buildZoningoPackagePayload(effectiveRelease)),
                      "Release kit brief",
                    )
                  }
                >
                  {copiedKey === "full-kit" ? (
                    <Check className="size-3.5 text-emerald-400" aria-hidden />
                  ) : (
                    <Download className="size-3.5" aria-hidden />
                  )}
                  Copy Brief
                </Button>
              </div>
            </div>

            {/* Channel readiness tracker */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {CHANNEL_INFO.map((channel) => {
                const status = draft.channelStatus[channel.key];
                return (
                  <div
                    key={channel.key}
                    className="space-y-2.5 rounded-xl border border-border bg-background/40 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{channel.label}</p>
                        <p className="text-[11px] text-muted-foreground">{channel.hint}</p>
                      </div>
                      {channel.uploadUrl && (
                        <a
                          href={channel.uploadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground transition-colors hover:text-gold"
                          aria-label={`Open ${channel.label}`}
                        >
                          <ExternalLink className="size-3.5" aria-hidden />
                        </a>
                      )}
                    </div>
                    <Select
                      value={status}
                      disabled={!canEdit}
                      onValueChange={(value) =>
                        updateChannelStatus(channel.key, value as ChannelStatus)
                      }
                    >
                      <SelectTrigger className={`h-8 text-xs font-medium ${CHANNEL_STATUS_COLOR[status]}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(["not_started", "ready", "posted"] as ChannelStatus[]).map((opt) => (
                          <SelectItem key={opt} value={opt} className="text-xs">
                            {CHANNEL_STATUS_LABELS[opt]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>

            {/* Two-column Checklist + Zoningo Metadata Form */}
            <div className="grid gap-6 lg:grid-cols-5">
              {/* Checklist */}
              <div className="space-y-3 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                    Readiness Checklist
                  </h3>
                  <span className="numeric text-xs text-muted-foreground">
                    {completedCount}/{checklist.length}
                  </span>
                </div>
                <div className="divide-y divide-border rounded-xl border border-border bg-background/40">
                  {checklist.map((item) => (
                    <div key={item.id} className="flex items-start gap-2.5 p-3 text-xs">
                      {item.complete ? (
                        <CheckCircle2
                          className="mt-0.5 size-4 shrink-0 text-emerald-400"
                          aria-hidden
                        />
                      ) : (
                        <AlertCircle
                          className={`mt-0.5 size-4 shrink-0 ${
                            item.required ? "text-amber-400" : "text-muted-foreground"
                          }`}
                          aria-hidden
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">
                          {item.label}
                          {item.required && !item.complete && (
                            <span className="ml-1.5 text-[10px] uppercase tracking-wider text-amber-400">
                              Required
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 leading-relaxed text-muted-foreground">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Zoningo metadata editor */}
              <div className="space-y-4 lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                    Zoningo Delivery Metadata
                  </h3>
                  {canEdit && (
                    <Button
                      size="sm"
                      className="h-8 text-xs"
                      disabled={saveMutation.isPending}
                      onClick={() => saveMutation.mutate()}
                    >
                      <Save className="size-3.5" aria-hidden />
                      {saveMutation.isPending ? "Saving…" : "Save Release Details"}
                    </Button>
                  )}
                </div>

                <div className="grid gap-3 rounded-xl border border-border bg-background/40 p-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-status" className="text-xs">
                      Zoningo Status
                    </Label>
                    <Select
                      value={draft.zoningoStatus}
                      disabled={!canEdit}
                      onValueChange={(value) =>
                        updateDraft("zoningoStatus", value as ZoningoStatus)
                      }
                    >
                      <SelectTrigger id="zoningo-status" className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(["draft", "ready", "submitted", "live"] as ZoningoStatus[]).map(
                          (opt) => (
                            <SelectItem key={opt} value={opt} className="text-xs">
                              {ZONINGO_STATUS_LABELS[opt]}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-label" className="text-xs">
                      Record Label
                    </Label>
                    <Input
                      id="zoningo-label"
                      value={draft.labelName}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("labelName", e.target.value)}
                      placeholder="TJC Music"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-isrc" className="text-xs">
                      ISRC Code (optional)
                    </Label>
                    <Input
                      id="zoningo-isrc"
                      value={draft.isrc}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("isrc", e.target.value)}
                      placeholder="Auto-assigned by Zoningo if blank"
                      className="h-9 font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-upc" className="text-xs">
                      UPC / EAN Code (optional)
                    </Label>
                    <Input
                      id="zoningo-upc"
                      value={draft.upc}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("upc", e.target.value)}
                      placeholder="Auto-assigned by Zoningo if blank"
                      className="h-9 font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-copyright" className="text-xs">
                      Copyright Line (℗ / ©)
                    </Label>
                    <Input
                      id="zoningo-copyright"
                      value={draft.copyrightLine}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("copyrightLine", e.target.value)}
                      placeholder="© 2026 Thulani Joseph"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-language" className="text-xs">
                      Primary Language
                    </Label>
                    <Input
                      id="zoningo-language"
                      value={draft.primaryLanguage}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("primaryLanguage", e.target.value)}
                      placeholder="English"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-songwriter" className="text-xs">
                      Songwriter / Composer
                    </Label>
                    <Input
                      id="zoningo-songwriter"
                      value={draft.songwriter}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("songwriter", e.target.value)}
                      placeholder="Full legal or credited name"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zoningo-producer" className="text-xs">
                      Producer
                    </Label>
                    <Input
                      id="zoningo-producer"
                      value={draft.producer}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("producer", e.target.value)}
                      placeholder="Producer name"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="zoningo-url" className="text-xs">
                      Zoningo Dashboard / Smart Link (optional)
                    </Label>
                    <Input
                      id="zoningo-url"
                      value={draft.zoningoReleaseUrl}
                      disabled={!canEdit}
                      onChange={(e) => updateDraft("zoningoReleaseUrl", e.target.value)}
                      placeholder="https://..."
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 sm:col-span-2">
                    <div>
                      <p className="text-xs font-medium text-foreground">Explicit Lyrics / Content</p>
                      <p className="text-[11px] text-muted-foreground">
                        Mark Yes if the release contains explicit language.
                      </p>
                    </div>
                    <Switch
                      checked={draft.explicit}
                      disabled={!canEdit}
                      onCheckedChange={(checked) => updateDraft("explicit", checked)}
                      aria-label="Explicit content"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Platform captions */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                Ready-to-Post Captions (YouTube · TikTok · Instagram)
              </h3>
              <div className="grid gap-4 md:grid-cols-3">
                {(
                  [
                    {
                      key: "youtube" as const,
                      draftKey: "youtubeCaption" as const,
                      label: "YouTube Description",
                      value: captions.youtube,
                    },
                    {
                      key: "tiktok" as const,
                      draftKey: "tiktokCaption" as const,
                      label: "TikTok Caption",
                      value: captions.tiktok,
                    },
                    {
                      key: "instagram" as const,
                      draftKey: "instagramCaption" as const,
                      label: "Instagram Caption",
                      value: captions.instagram,
                    },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-background/40 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={`caption-${item.key}`} className="text-xs font-semibold">
                        {item.label}
                      </Label>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => void handleCopy(item.key, item.value, item.label)}
                      >
                        {copiedKey === item.key ? (
                          <Check className="size-3.5 text-emerald-400" aria-hidden />
                        ) : (
                          <ClipboardCopy className="size-3.5" aria-hidden />
                        )}
                        Copy
                      </Button>
                    </div>
                    <Textarea
                      id={`caption-${item.key}`}
                      rows={5}
                      disabled={!canEdit}
                      value={draft[item.draftKey] || item.value}
                      onChange={(e) => updateDraft(item.draftKey, e.target.value)}
                      className="text-xs leading-relaxed"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
