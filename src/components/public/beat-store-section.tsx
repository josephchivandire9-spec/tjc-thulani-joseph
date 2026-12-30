import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SafeImage } from "@/components/public/home/safe-image";
import { AdminEmptyState } from "@/components/public/admin-empty-state";
import { InfoHint } from "@/components/public/info-hint";
import { DynamicJsonLd, buildBeatListSchema } from "@/components/public/dynamic-schema";
import { InlineMediaEmbed } from "@/components/public/inline-media-embed";
import { ShareButton } from "@/components/public/share-button";
import { usePlayer, type Track } from "@/components/public/player/player";
import { useCurrency } from "@/contexts/currency-context";
import { useStorefront } from "@/contexts/storefront-context";
import { useSharedItemHighlight, sharedItemElementId } from "@/hooks/use-shared-item";
import { usePublishedBeats, usePublishedLicenseTemplates } from "@/hooks/use-storefront-data";
import {
  BEAT_GENRES,
  BEAT_MOODS,
  BPM_RANGES,
  formatDuration,
  type StorefrontBeat,
} from "@/types/storefront";

interface BeatStoreSectionProps {
  previewMode?: boolean;
}

export function BeatStoreSection({ previewMode = false }: BeatStoreSectionProps) {
  const player = usePlayer();
  const { formatPrice } = useCurrency();
  const { openBeatLicenseModal, hasPendingBeatOrder, setLibraryOpen } = useStorefront();
  const { beats, pending } = usePublishedBeats(60);
  const { templates: licenseTemplates } = usePublishedLicenseTemplates();

  const [genre, setGenre] = useState<string>("All");
  const [mood, setMood] = useState<string>("All");
  const [bpmRangeId, setBpmRangeId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [expandedEmbedId, setExpandedEmbedId] = useState<string | null>(null);

  const beatSchema = useMemo(() => buildBeatListSchema(beats), [beats]);

  const activeBpmRange = BPM_RANGES.find((r) => r.id === bpmRangeId) ?? BPM_RANGES[0];

  const filteredBeats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return beats.filter((beat) => {
      if (genre !== "All" && beat.genre !== genre) return false;
      if (mood !== "All" && beat.mood !== mood) return false;
      if (beat.bpm < activeBpmRange.min || beat.bpm > activeBpmRange.max) return false;
      if (q) {
        const hay = `${beat.title} ${beat.genre} ${beat.mood} ${beat.tags.join(" ")} ${beat.bpm}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [beats, genre, mood, activeBpmRange, search]);

  const displayedBeats = previewMode ? filteredBeats.slice(0, 3) : filteredBeats;
  const highlightedId = useSharedItemHighlight(!pending && displayedBeats.length > 0);
  const hasFilters = genre !== "All" || mood !== "All" || bpmRangeId !== "all" || search.trim() !== "";

  function resetFilters() {
    setGenre("All");
    setMood("All");
    setBpmRangeId("all");
    setSearch("");
  }

  function handlePlayPreview(beat: StorefrontBeat, slotIndex: 0 | 1) {
    const preview = beat.previews[slotIndex];
    const src = preview.clipUrl ?? beat.audioUrl;
    if (!src) return;

    const isCustomClip = Boolean(preview.clipUrl);
    const track: Track = {
      id: `${beat.id}:preview:${slotIndex + 1}`,
      title: `${beat.title} — ${preview.label}`,
      artist: `Prod. by ${beat.producer}`,
      album: `${beat.genre} · ${beat.bpm} BPM`,
      src,
      cover: beat.cover,
      kind: "beat",
      bpm: beat.bpm,
      musicalKey: beat.musicalKey,
      previewLabel: preview.label,
      ...(isCustomClip
        ? {}
        : {
            segmentStartSec: preview.startSec,
            segmentEndSec: preview.endSec,
          }),
      onUnlockClick: () => openBeatLicenseModal(beat),
    };

    player.playQueue([track], track.id);
  }

  return (
    <section id="beats" className={previewMode ? "section-y border-t border-border" : "py-10 sm:py-14"}>
      <DynamicJsonLd schemaKey="beat-store" data={beatSchema} />
      <div className="container-tjc">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Beat Store
            </h2>
            <InfoHint
              title="How Beat Previews & Licensing Work"
              body="Filter beats by genre, mood, or tempo. Listen to dual 30-second previews before choosing Basic, Premium, Unlimited, or Exclusive licensing under the TJC OS 16-section Agreement. Every issued licence receives a permanent QR-verified ID."
            />
          </div>
          {previewMode && (
            <Link
              to="/beats"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-gold transition-colors hover:text-gold-soft"
            >
              Explore beats
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>

        {/* Guided Beat Finder (shown once beats are published) */}
        {beats.length > 0 && (
          <div className="mt-6 space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter beats by genre">
                {BEAT_GENRES.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenre(g)}
                    className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-semibold transition-colors ${
                      genre === g
                        ? "bg-gold text-gold-foreground"
                        : "bg-secondary text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              {!previewMode && (
                <div className="relative w-full lg:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search beat or tag..."
                    className="h-9 bg-background pl-9 text-sm"
                    aria-label="Search beats"
                  />
                </div>
              )}
            </div>

            {!previewMode && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Mood:</span>
                  {BEAT_MOODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMood(m)}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        mood === m
                          ? "bg-accent text-gold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Tempo:</span>
                  {BPM_RANGES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setBpmRangeId(r.id)}
                      className={`shrink-0 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        bpmRangeId === r.id
                          ? "bg-accent text-gold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                {hasFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-gold hover:text-gold-soft"
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                    Reset
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div className="mt-7">
          {pending ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-72 w-full rounded-xl" />
              ))}
            </div>
          ) : beats.length === 0 ? (
            <AdminEmptyState
              icon={SlidersHorizontal}
              title="No beats yet"
              body="Original instrumentals will appear here soon."
              compact
            />
          ) : displayedBeats.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center">
              <p className="font-display text-base font-semibold text-foreground">
                No beats match those filters
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={resetFilters}>
                Reset filters
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {displayedBeats.map((beat) => {
                const pendingOrder = hasPendingBeatOrder(beat.id);
                const lowestPriceUsd =
                  beat.licenses[0]?.priceUsd ?? licenseTemplates[0]?.priceUsd ?? 29;
                const p1Id = `${beat.id}:preview:1`;
                const p2Id = `${beat.id}:preview:2`;
                const p1Playing = player.current?.id === p1Id && player.playing;
                const p2Playing = player.current?.id === p2Id && player.playing;
                const p1Available = Boolean(beat.previews[0].clipUrl ?? beat.audioUrl);
                const p2Available = Boolean(beat.previews[1].clipUrl ?? beat.audioUrl);
                const hasDirectPreview = p1Available || p2Available;
                const hasEmbed = Boolean(beat.embed);
                const firstExternalLink = beat.externalLinks[0] ?? null;
                const isEmbedOpen = expandedEmbedId === beat.id && hasEmbed;

                return (
                  <article
                    key={beat.id}
                    id={sharedItemElementId(beat.id)}
                    className={`flex h-full scroll-mt-24 flex-col overflow-hidden rounded-xl border bg-card transition-transform duration-200 hover:-translate-y-0.5 hover:border-gold/40 ${
                      highlightedId === beat.id ? "border-gold ring-2 ring-gold/70" : "border-border"
                    }`}
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
                      {beat.cover ? (
                        <SafeImage src={beat.cover} alt={beat.title} className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center bg-gradient-to-br from-secondary to-background font-display text-2xl font-bold text-gold/60">
                          TJC
                        </div>
                      )}
                      <div
                        aria-hidden
                        className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent"
                      />

                      <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {hasDirectPreview ? (
                            <>
                              <button
                                type="button"
                                disabled={!p1Available}
                                title={!p1Available ? "Preview audio not attached yet" : undefined}
                                onClick={() => handlePlayPreview(beat, 0)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gold px-3 text-xs font-bold shadow-lg text-gold-foreground transition-transform hover:scale-105 active:scale-95 disabled:opacity-45"
                              >
                                {p1Playing ? (
                                  <Pause className="size-3.5 fill-current" aria-hidden />
                                ) : (
                                  <Play className="size-3.5 translate-x-px fill-current" aria-hidden />
                                )}
                                Preview 1
                              </button>

                              <button
                                type="button"
                                disabled={!p2Available}
                                title={!p2Available ? "Preview audio not attached yet" : undefined}
                                onClick={() => handlePlayPreview(beat, 1)}
                                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold backdrop-blur-md transition-transform hover:scale-105 active:scale-95 disabled:opacity-45 ${
                                  p2Playing
                                    ? "border-gold bg-gold text-gold-foreground"
                                    : "border-white/30 bg-black/55 text-white hover:border-gold"
                                }`}
                              >
                                {p2Playing ? (
                                  <Pause className="size-3.5 fill-current" aria-hidden />
                                ) : (
                                  <Play className="size-3.5 translate-x-px fill-current" aria-hidden />
                                )}
                                Preview 2
                              </button>
                            </>
                          ) : hasEmbed ? (
                            <button
                              type="button"
                              onClick={() => setExpandedEmbedId(isEmbedOpen ? null : beat.id)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gold px-3.5 text-xs font-bold shadow-lg text-gold-foreground transition-transform hover:scale-105 active:scale-95"
                            >
                              {isEmbedOpen ? (
                                <X className="size-3.5" aria-hidden />
                              ) : (
                                <Play className="size-3.5 translate-x-px fill-current" aria-hidden />
                              )}
                              {isEmbedOpen ? "Close Player" : "Play Preview"}
                            </button>
                          ) : firstExternalLink ? (
                            <a
                              href={firstExternalLink.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gold px-3.5 text-xs font-bold shadow-lg text-gold-foreground transition-transform hover:scale-105 active:scale-95"
                            >
                              Listen on {firstExternalLink.label}
                              <ExternalLink className="size-3.5" aria-hidden />
                            </a>
                          ) : null}
                        </div>

                        {beat.durationSec > 0 && (
                          <span className="numeric font-mono text-xs font-medium text-white/90 tabular-nums">
                            {formatDuration(beat.durationSec)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="numeric text-xs text-muted-foreground tabular-nums">
                          {beat.genre} · {beat.bpm} BPM · {beat.musicalKey}
                        </p>
                        <span className="numeric font-mono text-[0.62rem] text-muted-foreground/80">
                          {beat.beatCode}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-xl font-bold text-foreground">
                        {beat.title}
                      </h3>
                      {!hasDirectPreview && !hasEmbed && !firstExternalLink && (
                        <p className="mt-1 text-xs text-muted-foreground/75">
                          Audio preview not attached yet
                        </p>
                      )}
                      {isEmbedOpen && beat.embed && (
                        <div className="mt-3 overflow-hidden rounded-lg border border-border bg-background/60">
                          <InlineMediaEmbed embed={beat.embed} compact />
                        </div>
                      )}

                      <div className="mt-auto pt-5">
                        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                          <p className="numeric font-mono text-base font-bold text-gold tabular-nums">
                            {beat.soldExclusively
                              ? "Sold Exclusively"
                              : pendingOrder
                                ? "Pending"
                                : formatPrice(lowestPriceUsd)}
                          </p>

                          <div className="flex items-center gap-2">
                            <ShareButton
                              path="/beats"
                              itemId={beat.id}
                              title={beat.title}
                              text={`${beat.genre} · ${beat.bpm} BPM`}
                            />
                            {beat.soldExclusively ? (
                              <Button size="sm" variant="outline" disabled className="gap-1.5 opacity-70">
                                <Lock className="size-3.5" aria-hidden />
                                Unavailable
                              </Button>
                            ) : pendingOrder ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setLibraryOpen(true)}
                                className="gap-1.5 border-amber-500/50 text-amber-400"
                              >
                                <Clock className="size-3.5" aria-hidden />
                                Pending
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => openBeatLicenseModal(beat)}
                                className="btn-gold gap-1.5 font-semibold text-gold-foreground"
                              >
                                <Lock className="size-3.5" aria-hidden />
                                License
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        {!previewMode && beats.length > 0 && (
          <div className="mt-12 border-t border-border pt-8">
            <div className="flex items-center gap-2.5">
              <h3 className="font-display text-xl font-bold">License tiers</h3>
              <InfoHint
                title="TJC OS 4-Tier Licensing"
                body="Non-exclusive Basic (MP3), Premium (MP3 + WAV), and Unlimited (MP3 + WAV + Stems when available) all allow commercial monetisation and distribution across Spotify, Apple Music, YouTube Music, Deezer & Amazon Music. Exclusive stops new sales while protecting earlier buyers."
              />
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {licenseTemplates.map((tier) => (
                <div
                  key={tier.id}
                  className={`rounded-xl border p-5 ${
                    tier.recommended ? "border-gold/50 bg-accent/25" : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h4 className="font-display text-base font-bold">{tier.name}</h4>
                    <span className="numeric font-mono text-xs font-semibold text-gold tabular-nums">
                      {formatPrice(tier.priceUsd)}
                    </span>
                  </div>
                  <p className="mt-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-gold/85">
                    {tier.category === "exclusive" ? "Exclusive" : "Non-Exclusive"} · {tier.durationLabel}
                  </p>
                  <p className="mt-1.5 text-xs text-muted-foreground">{tier.formats}</p>
                  <ul className="mt-3 space-y-1.5">
                    {tier.rights.map((r) => (
                      <li key={r} className="flex items-start gap-2 text-xs text-foreground/85">
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-gold" aria-hidden />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
