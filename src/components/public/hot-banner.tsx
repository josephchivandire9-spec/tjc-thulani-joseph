import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SafeImage } from "@/components/public/home/safe-image";
import { usePlayer, type Track } from "@/components/public/player/player";
import { useLatestActivity, usePublishedBeats, usePublishedHotBanner, usePublishedSongs } from "@/hooks/use-storefront-data";
import type { HotBannerTarget } from "@/types/storefront";
import heroStudioImg from "@/assets/images/hero_tjc_studio_1798522284138.jpg";

interface BannerSlide {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  image: string | null;
  to: HotBannerTarget;
  ctaLabel: string;
  track?: Track;
}

export function HotBanner({ fallbackImage }: { fallbackImage?: string | null }) {
  const player = usePlayer();
  const { songs } = usePublishedSongs(12);
  const { beats } = usePublishedBeats(12);
  const { items: activity } = useLatestActivity(6);
  const { config: bannerConfig } = usePublishedHotBanner();

  const slides = useMemo<BannerSlide[]>(() => {
    const curatedSlides: BannerSlide[] = bannerConfig.slides
      .filter((slide) => slide.enabled)
      .map((slide) => ({
        id: `curated:${slide.id}`,
        tag: slide.tag,
        title: slide.title,
        subtitle: slide.subtitle,
        image: slide.resolvedImage,
        to: slide.to,
        ctaLabel: slide.ctaLabel,
      }));

    if (bannerConfig.mode === "curated") {
      return curatedSlides;
    }

    const out: BannerSlide[] = bannerConfig.mode === "mixed" ? [...curatedSlides] : [];

    for (const song of songs.filter((s) => s.isHot).slice(0, 3)) {
      const track: Track | undefined = song.audioUrl
        ? {
            id: song.id,
            title: song.title,
            artist: song.artist,
            album: song.album,
            src: song.audioUrl,
            cover: song.cover,
            kind: "song",
            ...(song.durationSec ? { durationSec: song.durationSec } : {}),
          }
        : undefined;
      out.push({
        id: `song:${song.id}`,
        tag: "Hot Song",
        title: song.title,
        subtitle: [song.artist, song.genre].filter(Boolean).join(" · "),
        image: song.cover,
        to: "/music",
        ctaLabel: "Open Music",
        ...(track ? { track } : {}),
      });
    }

    for (const beat of beats.slice(0, 3)) {
      const preview = beat.previews[0];
      const src = preview.clipUrl ?? beat.audioUrl;
      const track: Track | undefined = src
        ? {
            id: `${beat.id}:preview:1`,
            title: `${beat.title} — ${preview.label}`,
            artist: `Prod. by ${beat.producer}`,
            album: `${beat.genre} · ${beat.bpm} BPM`,
            src,
            cover: beat.cover,
            kind: "beat",
            bpm: beat.bpm,
            musicalKey: beat.musicalKey,
            previewLabel: preview.label,
            ...(preview.clipUrl
              ? {}
              : { segmentStartSec: preview.startSec, segmentEndSec: preview.endSec }),
          }
        : undefined;
      out.push({
        id: `beat:${beat.id}`,
        tag: beat.featured ? "Hot Beat" : "Beat Drop",
        title: beat.title,
        subtitle: `${beat.genre} · ${beat.bpm} BPM · ${beat.musicalKey}`,
        image: beat.cover,
        to: "/beats",
        ctaLabel: "Explore Beats",
        ...(track ? { track } : {}),
      });
    }

    for (const entry of activity) {
      if (out.some((s) => s.id === entry.id)) continue;
      if (entry.kind === "video" || entry.kind === "post") {
        out.push({
          id: entry.id,
          tag: entry.kind === "video" ? "Hot Video" : "Update",
          title: entry.title,
          subtitle: entry.timestamp,
          image: entry.cover,
          to: entry.to,
          ctaLabel: entry.kind === "video" ? "Watch Video" : "Read More",
        });
      }
      if (out.length >= 6) break;
    }

    return out;
  }, [songs, beats, activity, bannerConfig]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const safeIndex = slides.length > 0 ? activeIndex % slides.length : 0;
  const activeSlide = slides[safeIndex] ?? null;

  useEffect(() => {
    if (slides.length <= 1 || paused) return;
    const ms = Math.max(3000, Math.round(bannerConfig.intervalSec * 1000));
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, ms);
    return () => window.clearInterval(timer);
  }, [slides.length, paused, bannerConfig.intervalSec]);

  const backdrop = activeSlide?.image ?? fallbackImage ?? heroStudioImg;
  const isPlayingSlide =
    Boolean(activeSlide?.track) &&
    player.current?.id === activeSlide?.track?.id &&
    player.playing;

  return (
    <section
      aria-label="Featured highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative isolate overflow-hidden border-b border-border bg-background"
    >
      <SafeImage
        src={backdrop}
        alt={activeSlide?.title ?? "TJC studio atmosphere"}
        loading="eager"
        fetchPriority="high"
        className="absolute inset-0 -z-20 size-full object-cover opacity-45 transition-all duration-700"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/80 to-background/40"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-transparent to-background/30"
      />

      <div className="container-tjc flex min-h-[18rem] flex-col justify-between gap-6 py-10 sm:min-h-[22rem] sm:py-12">
        {activeSlide ? (
          <>
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">
                {activeSlide.tag}
              </p>
              <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl [text-wrap:balance]">
                {activeSlide.title}
              </h1>
              {activeSlide.subtitle && (
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  {activeSlide.subtitle}
                </p>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {activeSlide.track && (
                  <Button
                    type="button"
                    size="default"
                    onClick={() => player.playQueue([activeSlide.track!], activeSlide.track!.id)}
                    className="btn-gold h-10 gap-2 px-5 text-xs font-bold text-gold-foreground"
                  >
                    {isPlayingSlide ? (
                      <Pause className="size-4 fill-current" aria-hidden />
                    ) : (
                      <Play className="size-4 translate-x-px fill-current" aria-hidden />
                    )}
                    {isPlayingSlide ? "Pause" : activeSlide.track.kind === "beat" ? "Preview Beat" : "Play Now"}
                  </Button>
                )}

                <Button
                  asChild
                  variant="outline"
                  className="h-10 gap-2 border-border bg-card/70 px-5 text-xs font-semibold hover:border-gold hover:text-gold"
                >
                  <Link to={activeSlide.to}>
                    {activeSlide.ctaLabel}
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>

            {slides.length > 1 && (
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2" role="tablist" aria-label="Banner slides">
                  {slides.map((slide, idx) => (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === safeIndex}
                      aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                      onClick={() => setActiveIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === safeIndex ? "w-8 bg-gold" : "w-2 bg-white/35 hover:bg-white/60"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)}
                    className="grid size-8 place-items-center rounded-full border border-border bg-card/70 text-foreground transition-colors hover:border-gold hover:text-gold"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => setActiveIndex((prev) => (prev + 1) % slides.length)}
                    className="grid size-8 place-items-center rounded-full border border-border bg-card/70 text-foreground transition-colors hover:border-gold hover:text-gold"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="my-auto flex flex-col items-start gap-5">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              Music · Beats · Visuals
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild className="btn-gold h-10 gap-2 px-5 text-xs font-bold text-gold-foreground">
                <Link to="/music">
                  <Play className="size-3.5 fill-current" aria-hidden />
                  Music
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-10 gap-2 border-border bg-card/70 px-5 text-xs font-semibold hover:border-gold hover:text-gold"
              >
                <Link to="/beats">
                  <SlidersHorizontal className="size-3.5 text-gold" aria-hidden />
                  Explore Beats
                </Link>
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
