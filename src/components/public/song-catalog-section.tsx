
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Clock, Disc3, Download, ExternalLink, Pause, Play, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { SafeImage } from "@/components/public/home/safe-image";
import { AdminEmptyState } from "@/components/public/admin-empty-state";
import { InfoHint } from "@/components/public/info-hint";
import { DynamicJsonLd, buildMusicListSchema } from "@/components/public/dynamic-schema";
import { InlineMediaEmbed } from "@/components/public/inline-media-embed";
import { FreePromoBanner, PlanStatusStrip } from "@/components/public/plan-status-strip";
import { ShareButton } from "@/components/public/share-button";
import { usePlayer, type Track } from "@/components/public/player/player";
import { useCurrency } from "@/contexts/currency-context";
import { useStorefront } from "@/contexts/storefront-context";
import { useSharedItemHighlight, sharedItemElementId } from "@/hooks/use-shared-item";
import { usePublishedSongs } from "@/hooks/use-storefront-data";
import { formatDuration } from "@/types/storefront";

export function SongCatalogSection({ previewMode = false }: { previewMode?: boolean }) {
  const player = usePlayer();
  const { pricingConfig, formatPrice } = useCurrency();
  const { addSongToCart, hasPendingSongOrder, setLibraryOpen } = useStorefront();
  const { songs, pending } = usePublishedSongs(60);

  const [genreFilter, setGenreFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [expandedEmbedId, setExpandedEmbedId] = useState<string | null>(null);

  const musicSchema = useMemo(() => buildMusicListSchema(songs), [songs]);

  const genres = useMemo(() => {
    const unique = Array.from(new Set(songs.map((s) => s.genre)));
    return ["All", ...unique];
  }, [songs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return songs.filter((s) => {
      if (genreFilter !== "All" && s.genre !== genreFilter) return false;
      if (q) {
        const hay = `${s.title} ${s.artist} ${s.album} ${s.genre}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [songs, genreFilter, search]);

  const displayed = previewMode ? filtered.slice(0, 5) : filtered;
  const highlightedId = useSharedItemHighlight(!pending && displayed.length > 0);

  const defaultDownloadUsd = pricingConfig.songDownloadUsd;

  const trackQueue: Track[] = displayed
    .filter((s) => Boolean(s.audioUrl))
    .map((s) => {
      const pendingOrder = hasPendingSongOrder(s.id);
      const priceUsd = s.downloadPriceUsd ?? defaultDownloadUsd;
      return {
        id: s.id,
        title: s.title,
        artist: s.artist,
        album: s.album,
        src: s.audioUrl as string,
        cover: s.cover,
        kind: "song",
        ...(s.durationSec ? { durationSec: s.durationSec } : {}),
        ...(s.bpm ? { bpm: s.bpm } : {}),
        ...(s.musicalKey ? { musicalKey: s.musicalKey } : {}),
        onDownloadClick: () => {
          if (pendingOrder) {
            setLibraryOpen(true);
            return;
          }
          addSongToCart({
            id: s.id,
            title: s.title,
            artist: s.artist,
            cover: s.cover,
            priceUsd,
          });
        },
      };
    });

  return (
    <section
      id="music"
      className={previewMode ? "section-y border-t border-border" : "py-10 sm:py-14"}
    >
      <DynamicJsonLd schemaKey="music-catalog" data={musicSchema} />
      <div className="container-tjc">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {previewMode ? "Hot Songs" : "Music"}
            </h2>
            <InfoHint
              title="Free Streaming & Downloads"
              body={`Stream every published TJC song free right inside the site. Downloads are available for a flat fee starting at ${formatPrice(defaultDownloadUsd)} (switch currency during checkout).`}
            />
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {trackQueue.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={() => player.playQueue(trackQueue)}
                className="btn-gold h-9 gap-1.5 px-4 text-xs font-bold text-gold-foreground"
              >
                <Play className="size-3.5 fill-current" aria-hidden />
                Play all
              </Button>
            )}
            {previewMode && (
              <Link
                to="/music"
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-gold hover:text-gold-soft"
              >
                All music
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        </div>

        <PlanStatusStrip />
        <FreePromoBanner />

        {!previewMode && songs.length > 0 && (
          <div className="mt-6 flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {genres.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenreFilter(g)}
                  className={`h-9 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-semibold transition-colors ${
                    genreFilter === g
                      ? "bg-gold text-gold-foreground"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search songs..."
                className="h-9 bg-background pl-9 text-sm"
                aria-label="Search songs"
              />
            </div>
          </div>
        )}

        <div className="mt-7">
          {pending ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full rounded-xl" />
              <Skeleton className="h-16 w-full rounded-xl" />
            </div>
          ) : songs.length === 0 ? (
            <AdminEmptyState
              icon={Disc3}
              title="No songs yet"
              body="New music releases will appear here soon."
              compact
            />
          ) : displayed.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
              No tracks matched your search.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <ul className="divide-y divide-border">
                {displayed.map((song, idx) => {
                  const isCurrent = player.current?.id === song.id;
                  const isPlayingThis = isCurrent && player.playing;
                  const hasAudio = Boolean(song.audioUrl);
                  const hasEmbed = Boolean(song.embed);
                  const firstExternalLink = song.externalLinks[0] ?? null;
                  const canPlayInline = hasAudio || hasEmbed;
                  const isEmbedOpen = expandedEmbedId === song.id && hasEmbed;
                  const pendingOrder = hasPendingSongOrder(song.id);
                  const priceUsd = song.downloadPriceUsd ?? defaultDownloadUsd;

                  const embedProviderLabel =
                    song.embed?.provider === "youtube"
                      ? "YouTube"
                      : song.embed?.provider === "spotify"
                        ? "Spotify"
                        : song.embed?.provider === "soundcloud"
                          ? "SoundCloud"
                          : "Player";

                  function handleRowPlay() {
                    if (hasAudio) {
                      setExpandedEmbedId(null);
                      player.playQueue(trackQueue, song.id);
                      return;
                    }
                    if (hasEmbed) {
                      if (!isEmbedOpen && player.playing) {
                        player.toggle();
                      }
                      setExpandedEmbedId(isEmbedOpen ? null : song.id);
                    }
                  }

                  return (
                    <li
                      key={song.id}
                      id={sharedItemElementId(song.id)}
                      className={`scroll-mt-24 px-4 py-3.5 transition-colors hover:bg-secondary/60 md:px-5 ${
                        isCurrent || isEmbedOpen ? "bg-accent/30" : ""
                      } ${highlightedId === song.id ? "ring-2 ring-inset ring-gold/70 bg-accent/30" : ""}`}
                    >
                      <div className="grid grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[2.5rem_1.8fr_1fr_4.5rem_auto]">
                        <button
                          type="button"
                          disabled={!canPlayInline}
                          title={
                            !canPlayInline
                              ? firstExternalLink
                                ? `Open on ${firstExternalLink.label}`
                                : "Audio file not attached yet"
                              : isEmbedOpen
                                ? "Close player"
                                : undefined
                          }
                          onClick={handleRowPlay}
                          aria-label={
                            !canPlayInline
                              ? `${song.title} — no inline audio`
                              : isEmbedOpen
                                ? `Close ${song.title}`
                                : isPlayingThis
                                  ? `Pause ${song.title}`
                                  : `Play ${song.title}`
                          }
                          className="hidden size-8 place-items-center rounded-full text-sm text-muted-foreground transition-colors hover:bg-gold hover:text-gold-foreground disabled:opacity-40 md:grid"
                        >
                          {isEmbedOpen ? (
                            <X className="size-3.5 text-gold" aria-hidden />
                          ) : isPlayingThis ? (
                            <Pause className="size-3.5 fill-current text-gold" aria-hidden />
                          ) : isCurrent || (!hasAudio && hasEmbed) ? (
                            <Play className="size-3.5 translate-x-px fill-current text-gold" aria-hidden />
                          ) : (
                            <span className="numeric font-mono text-xs tabular-nums">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                          )}
                        </button>

                        <div className="flex min-w-0 items-center gap-3.5">
                          <button
                            type="button"
                            disabled={!canPlayInline}
                            title={!canPlayInline ? "Audio file not attached yet" : undefined}
                            onClick={handleRowPlay}
                            className="group relative size-12 shrink-0 overflow-hidden rounded-md bg-secondary"
                            aria-label={canPlayInline ? `Play ${song.title}` : `${song.title} — audio not attached`}
                          >
                            {song.cover ? (
                              <SafeImage src={song.cover} alt={song.title} className="size-full object-cover" />
                            ) : (
                              <div className="grid size-full place-items-center text-xs font-bold text-gold">
                                TJC
                              </div>
                            )}
                            {canPlayInline && (
                              <span
                                className={`absolute inset-0 grid place-items-center bg-black/45 transition-opacity ${
                                  !hasAudio && hasEmbed && !isEmbedOpen
                                    ? "opacity-75 group-hover:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                    : "opacity-0 group-hover:opacity-100"
                                }`}
                              >
                                {isEmbedOpen ? (
                                  <X className="size-4 text-white" aria-hidden />
                                ) : isPlayingThis ? (
                                  <Pause className="size-4 fill-current text-white" aria-hidden />
                                ) : (
                                  <Play className="size-4 translate-x-px fill-current text-white" aria-hidden />
                                )}
                              </span>
                            )}
                          </button>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={!canPlayInline}
                                title={!canPlayInline ? "Audio file not attached yet" : undefined}
                                onClick={handleRowPlay}
                                className={`truncate text-left font-display text-sm font-semibold sm:text-base ${
                                  isCurrent || isEmbedOpen
                                    ? "text-gold"
                                    : canPlayInline
                                      ? "text-foreground hover:text-gold"
                                      : "text-foreground"
                                }`}
                              >
                                {song.title}
                              </button>
                              {isPlayingThis && (
                                <span className="eq-bars shrink-0" aria-hidden>
                                  <span />
                                  <span />
                                  <span />
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {song.artist}
                              {!hasAudio && hasEmbed && (
                                <button
                                  type="button"
                                  onClick={handleRowPlay}
                                  className="ml-2 font-medium text-gold hover:underline"
                                >
                                  · {isEmbedOpen ? "Hide player" : `Play (${embedProviderLabel})`}
                                </button>
                              )}
                              {!hasAudio && !hasEmbed && firstExternalLink && (
                                <a
                                  href={firstExternalLink.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-2 inline-flex items-center gap-1 font-medium text-gold hover:underline"
                                >
                                  · Listen on {firstExternalLink.label}
                                  <ExternalLink className="size-3" aria-hidden />
                                </a>
                              )}
                              {!hasAudio && !hasEmbed && !firstExternalLink && (
                                <span className="ml-2 text-muted-foreground/70">· No audio</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <p className="hidden truncate text-xs text-muted-foreground md:block">
                          {song.genre}
                        </p>

                        <span className="numeric hidden text-right font-mono text-xs text-muted-foreground tabular-nums md:block">
                          {song.durationSec ? formatDuration(song.durationSec) : "—"}
                        </span>

                        <div className="flex items-center justify-end gap-2">
                          <ShareButton
                            path="/music"
                            itemId={song.id}
                            title={song.title}
                            text={song.artist}
                          />
                          {pendingOrder ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setLibraryOpen(true)}
                              className="h-9 gap-1.5 whitespace-nowrap border-amber-500/50 text-xs text-amber-400"
                            >
                              <Clock className="size-3.5" aria-hidden />
                              Pending
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                addSongToCart({
                                  id: song.id,
                                  title: song.title,
                                  artist: song.artist,
                                  cover: song.cover,
                                  priceUsd,
                                })
                              }
                              className="h-9 gap-1.5 whitespace-nowrap text-xs hover:border-gold hover:text-gold"
                            >
                              <Download className="size-3.5 text-gold" aria-hidden />
                              <span className="numeric font-mono tabular-nums">
                                {formatPrice(priceUsd)}
                              </span>
                            </Button>
                          )}
                        </div>
                      </div>

                      {isEmbedOpen && song.embed && (
                        <div className="mt-3 overflow-hidden rounded-lg border border-border bg-background/60">
                          <div className="flex items-center justify-between gap-3 border-b border-border/70 px-3 py-1.5 text-[11px] text-muted-foreground">
                            <span>Playing via {embedProviderLabel}</span>
                            <div className="flex items-center gap-3">
                              {firstExternalLink && (
                                <a
                                  href={firstExternalLink.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 font-medium text-gold hover:underline"
                                >
                                  Open on {firstExternalLink.label}
                                  <ExternalLink className="size-3" aria-hidden />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => setExpandedEmbedId(null)}
                                className="inline-flex items-center gap-1 hover:text-foreground"
                              >
                                <X className="size-3" aria-hidden />
                                Close
                              </button>
                            </div>
                          </div>
                          <InlineMediaEmbed embed={song.embed} compact />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
