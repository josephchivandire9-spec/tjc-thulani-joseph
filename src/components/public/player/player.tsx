import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Download, Lock, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import { SafeImage } from "@/components/public/home/safe-image";
import { externalMediaProvider, isDirectMediaUrl, resolveMedia } from "@/lib/media";
import type { ContentRecord } from "@/types";
import { formatDuration } from "@/types/storefront";

export interface Track {
  id: string;
  title: string;
  artist: string | null;
  album: string | null;
  src: string;
  cover: string | null;
  kind?: "song" | "beat";
  durationSec?: number;
  bpm?: number;
  musicalKey?: string;
  /** Preview label shown in the dock (e.g. "Preview 1" or "Preview 2"). */
  previewLabel?: string;
  /** Optional start timestamp (in seconds) within the real audio file. */
  segmentStartSec?: number;
  /** Optional end timestamp (in seconds) within the real audio file where playback stops. */
  segmentEndSec?: number;
  /** Optional callback triggered when clicking "Select License" after a beat preview ends. */
  onUnlockClick?: () => void;
  /** Optional callback triggered when clicking "Download" on a streaming song. */
  onDownloadClick?: () => void;
}

/** Builds a playable track from a published song record; null when it has no in-site audio. */
export function songToTrack(item: ContentRecord): Track | null {
  const metadata = (item.metadata ?? {}) as Record<string, unknown>;
  const uploaded = resolveMedia(metadata, "audio", item.url);
  const external = metadata["audio_url"];
  const src =
    uploaded && externalMediaProvider(uploaded) === "direct"
      ? uploaded
      : isDirectMediaUrl(external)
        ? (external as string)
        : null;
  if (!src) return null;
  const durRaw = Number(metadata["duration_sec"]);
  const bpmRaw = Number(metadata["bpm"]);
  return {
    id: item.id,
    title: item.title ?? "Untitled",
    artist: typeof metadata["artist"] === "string" ? (metadata["artist"] as string) : null,
    album: typeof metadata["album"] === "string" ? (metadata["album"] as string) : null,
    src,
    cover: resolveMedia(metadata, "cover", item.thumbnail_url),
    kind: "song",
    ...(Number.isFinite(durRaw) && durRaw > 0 ? { durationSec: durRaw } : {}),
    ...(Number.isFinite(bpmRaw) && bpmRaw > 0 ? { bpm: bpmRaw } : {}),
    ...(typeof metadata["musical_key"] === "string" && metadata["musical_key"].trim()
      ? { musicalKey: metadata["musical_key"].trim() }
      : {}),
  };
}

interface PlayerState {
  queue: Track[];
  index: number;
  playing: boolean;
  previewEnded: boolean;
  playbackError: string | null;
  /** Position relative to the active segment (or 0 for full tracks). */
  time: number;
  /** Total length of the active segment (or full track duration). */
  duration: number;
  current: Track | null;
  playQueue: (tracks: Track[], startId?: string) => void;
  toggle: () => void;
  retryPlayback: () => void;
  next: () => void;
  previous: () => void;
  seek: (relativeSec: number) => void;
  close: () => void;
}

const PlayerContext = createContext<PlayerState | null>(null);

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);

  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [previewEnded, setPreviewEnded] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [rawTime, setRawTime] = useState(0);
  const [rawDuration, setRawDuration] = useState(0);

  const current = queue[index] ?? null;

  const segStart = current?.segmentStartSec !== undefined ? Math.max(0, current.segmentStartSec) : 0;
  const hasBoundedSegment = Boolean(
    current && current.segmentEndSec !== undefined && current.segmentEndSec > segStart,
  );
  const segEnd = hasBoundedSegment
    ? (current!.segmentEndSec as number)
    : rawDuration;

  const displayDuration = hasBoundedSegment
    ? Math.max(1, segEnd - segStart)
    : rawDuration || current?.durationSec || 0;
  const displayTime = Math.max(0, Math.min(displayDuration || 0, rawTime - segStart));

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  const applySegmentStart = useCallback((audio: HTMLAudioElement, track: Track) => {
    const start = track.segmentStartSec !== undefined ? Math.max(0, track.segmentStartSec) : 0;
    if (audio.readyState >= 1) {
      if (Math.abs(audio.currentTime - start) > 0.25) {
        try {
          audio.currentTime = start;
        } catch {
          // Ignore seek errors before metadata finishes buffering.
        }
      }
      setRawTime(start);
    }
  }, []);

  const next = useCallback(() => {
    setPreviewEnded(false);
    setPlaybackError(null);
    setIndex((i) => {
      if (i + 1 < queue.length) return i + 1;
      setPlaying(false);
      return i;
    });
  }, [queue.length]);

  const previous = useCallback(() => {
    setPreviewEnded(false);
    setPlaybackError(null);
    if (displayTime > 3 && audioRef.current && current) {
      audioRef.current.currentTime = segStart;
      setRawTime(segStart);
      return;
    }
    setIndex((i) => Math.max(0, i - 1));
  }, [displayTime, current, segStart]);

  // Configure active track when track identity, src, or segment window changes
  useEffect(() => {
    const audio = audioRef.current;
    setPreviewEnded(false);
    setPlaybackError(null);

    if (!current || !audio) {
      audio?.pause();
      setRawTime(0);
      setRawDuration(0);
      return;
    }

    const start = current.segmentStartSec !== undefined ? Math.max(0, current.segmentStartSec) : 0;
    if (audio.src !== current.src) {
      audio.src = current.src;
      audio.load();
    } else if (audio.readyState >= 1) {
      try {
        audio.currentTime = start;
      } catch {
        // Ignore seek error.
      }
    }
    setRawTime(start);
    setRawDuration(current.durationSec ?? (Number.isFinite(audio.duration) ? audio.duration : 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, current?.src, current?.segmentStartSec, current?.segmentEndSec]);

  // React to play/pause state
  useEffect(() => {
    const audio = audioRef.current;
    if (!current || !audio) return;

    if (playing && !previewEnded) {
      applySegmentStart(audio, current);
      void audio.play().catch((err: unknown) => {
        const name = err instanceof Error ? err.name : "";
        if (name === "AbortError") return;
        setPlaying(false);
        if (name !== "NotAllowedError") {
          setPlaybackError("Unable to play this audio file. Check the link or retry.");
        }
      });
    } else {
      audio.pause();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, previewEnded, current?.id, current?.src, current?.segmentStartSec, current?.segmentEndSec]);

  const playQueue = useCallback(
    (tracks: Track[], startId?: string) => {
      const playable = tracks.filter((t) => Boolean(t.src));
      if (playable.length === 0) return;
      const start = Math.max(0, startId ? playable.findIndex((t) => t.id === startId) : 0);
      const target = playable[start];
      if (target && current?.id === target.id && !previewEnded) {
        setPlaying((p) => !p);
        return;
      }
      setPreviewEnded(false);
      setPlaybackError(null);
      setQueue(playable);
      setIndex(start);
      setPlaying(true);
    },
    [current?.id, previewEnded],
  );

  const toggle = useCallback(() => {
    if (!current || !audioRef.current) return;
    setPlaybackError(null);
    if (previewEnded) {
      setPreviewEnded(false);
      audioRef.current.currentTime = segStart;
      setRawTime(segStart);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  }, [current, previewEnded, segStart]);

  const retryPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!current || !audio) return;
    setPlaybackError(null);
    setPreviewEnded(false);
    audio.src = current.src;
    audio.load();
    setRawTime(segStart);
    setPlaying(true);
    void audio.play().catch((err: unknown) => {
      const name = err instanceof Error ? err.name : "";
      if (name === "AbortError") return;
      setPlaying(false);
      if (name !== "NotAllowedError") {
        setPlaybackError("Unable to play this audio file. Check the link or retry.");
      }
    });
  }, [current, segStart]);

  const seek = useCallback(
    (relativeSec: number) => {
      if (!current || !audioRef.current) return;
      const clampedRel = Math.max(0, Math.min(displayDuration, relativeSec));
      const targetRaw = segStart + clampedRel;
      setPreviewEnded(false);
      setPlaybackError(null);
      setRawTime(targetRaw);
      try {
        audioRef.current.currentTime = targetRaw;
      } catch {
        // Ignore seek error while loading.
      }
    },
    [current, displayDuration, segStart],
  );

  const close = useCallback(() => {
    setPlaying(false);
    setPreviewEnded(false);
    setPlaybackError(null);
    setQueue([]);
    audioRef.current?.pause();
  }, []);

  const value = useMemo<PlayerState>(
    () => ({
      queue,
      index,
      playing,
      previewEnded,
      playbackError,
      time: displayTime,
      duration: displayDuration,
      current,
      playQueue,
      toggle,
      retryPlayback,
      next,
      previous,
      seek,
      close,
    }),
    [
      queue,
      index,
      playing,
      previewEnded,
      playbackError,
      displayTime,
      displayDuration,
      current,
      playQueue,
      toggle,
      retryPlayback,
      next,
      previous,
      seek,
      close,
    ],
  );

  const progressPct = displayDuration > 0 ? Math.min(100, (displayTime / displayDuration) * 100) : 0;

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="metadata"
        onEnded={() => {
          if (hasBoundedSegment) {
            setPlaying(false);
            setPreviewEnded(true);
            setRawTime(segEnd);
          } else {
            next();
          }
        }}
        onPlay={() => {
          if (!previewEnded) {
            setPlaybackError(null);
            setPlaying(true);
          }
        }}
        onPause={() => {
          if (!audioRef.current?.ended) setPlaying(false);
        }}
        onError={() => {
          if (!current) return;
          setPlaying(false);
          setPlaybackError("Unable to play this audio file. Check the link or retry.");
        }}
        onTimeUpdate={(e) => {
          const t = e.currentTarget.currentTime;
          if (hasBoundedSegment && t >= segEnd) {
            e.currentTarget.pause();
            setRawTime(segEnd);
            setPlaying(false);
            setPreviewEnded(true);
            return;
          }
          setRawTime(t);
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setRawDuration(e.currentTarget.duration);
          }
          if (current) {
            const start = current.segmentStartSec !== undefined ? Math.max(0, current.segmentStartSec) : 0;
            if (start > 0 && start < e.currentTarget.duration) {
              try {
                e.currentTarget.currentTime = start;
                setRawTime(start);
              } catch {
                // Ignore seek error.
              }
            }
          }
        }}
        className="hidden"
      />
      {current && (
        <>
          <div aria-hidden className="h-20 sm:h-22" />
          <div
            role="region"
            aria-label="Music player"
            className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur-xl"
          >
            <div className="relative h-1.5 w-full bg-secondary">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 left-0 bg-gold transition-[width] duration-100"
                style={{ width: `${progressPct}%` }}
              />
              <input
                type="range"
                aria-label="Seek track position"
                min={0}
                max={Math.max(1, displayDuration)}
                step={0.1}
                value={Math.min(displayTime, Math.max(1, displayDuration))}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute inset-0 h-3 w-full -translate-y-1 cursor-pointer opacity-0"
              />
            </div>

            <div className="container-tjc flex h-[4.5rem] items-center gap-3 sm:gap-5">
              {/* Track info */}
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {current.cover ? (
                  <SafeImage src={current.cover} alt="" className="size-11 shrink-0 rounded-md object-cover sm:size-12" />
                ) : (
                  <div className="grid size-11 shrink-0 place-items-center rounded-md bg-secondary text-xs font-semibold text-gold sm:size-12">
                    TJC
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-display text-sm font-semibold sm:text-base">{current.title}</p>
                    {playing && (
                      <span className="eq-bars hidden sm:inline-flex" aria-hidden>
                        <span />
                        <span />
                        <span />
                      </span>
                    )}
                  </div>
                  <p
                    className={`truncate text-xs ${
                      playbackError ? "text-amber-400" : "text-muted-foreground"
                    }`}
                  >
                    {playbackError
                      ? playbackError
                      : current.kind === "beat"
                        ? previewEnded
                          ? `${current.previewLabel ?? "Preview"} ended · Choose a license to request this beat`
                          : `${current.previewLabel ?? "Preview"} (${formatDuration(displayDuration)} clip)${current.bpm ? ` · ${current.bpm} BPM` : ""}`
                        : [current.artist, current.album].filter(Boolean).join(" · ") || "Streaming free"}
                  </p>
                </div>
              </div>

              {/* Controls */}
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                {playbackError ? (
                  <button
                    type="button"
                    onClick={retryPlayback}
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-500/50 bg-amber-500/10 px-3 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                    Retry
                  </button>
                ) : previewEnded && current.onUnlockClick ? (
                  <button
                    type="button"
                    onClick={current.onUnlockClick}
                    className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-gold px-4 text-xs font-semibold text-gold-foreground transition-colors hover:bg-gold-soft"
                  >
                    <Lock className="size-3.5" aria-hidden />
                    Select License
                  </button>
                ) : current.kind === "song" && current.onDownloadClick ? (
                  <button
                    type="button"
                    onClick={current.onDownloadClick}
                    className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-secondary/70 px-3 text-xs font-semibold text-foreground transition-colors hover:border-gold hover:text-gold sm:inline-flex"
                  >
                    <Download className="size-3.5 text-gold" aria-hidden />
                    Download
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={previous}
                  aria-label="Previous track"
                  className="hidden rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
                >
                  <SkipBack className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={toggle}
                  aria-label={playing ? "Pause" : "Play"}
                  className="grid size-10 place-items-center rounded-full bg-gold text-gold-foreground transition-transform hover:scale-105 active:scale-95 sm:size-11"
                >
                  {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
                </button>
                <button
                  type="button"
                  onClick={next}
                  disabled={index + 1 >= queue.length}
                  aria-label="Next track"
                  className="hidden rounded-md p-2 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-35 sm:inline-flex"
                >
                  <SkipForward className="size-4" />
                </button>
              </div>

              {/* Time & Volume */}
              <div className="hidden flex-1 items-center justify-end gap-3 md:flex">
                <span className="numeric text-xs text-muted-foreground tabular-nums">
                  {formatDuration(displayTime)} / {formatDuration(displayDuration)}
                </span>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? "Unmute" : "Mute"}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  {muted || volume === 0 ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
                </button>
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={1}
                  step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setVolume(Number(e.target.value));
                    setMuted(false);
                  }}
                  className="w-20 accent-[var(--gold)]"
                />
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close player"
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={close}
                aria-label="Close player"
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground md:hidden"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </PlayerContext.Provider>
  );
}
