import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Copy, Image as ImageIcon, Plus, Save, Trash2 } from "lucide-react";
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
import { MediaField } from "@/components/dashboard/media-field";
import { SafeImage } from "@/components/public/home/safe-image";
import { mediaUrl, safeExternalUrl } from "@/lib/media";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import {
  HOT_BANNER_SLUG,
  HOT_BANNER_TARGETS,
  readHotBannerConfig,
  type HotBannerMode,
  type HotBannerSlideConfig,
  type HotBannerTarget,
} from "@/types/storefront";

function makeSlideId() {
  return `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const MODE_OPTIONS: Array<{ value: HotBannerMode; label: string; description: string }> = [
  {
    value: "auto",
    label: "Auto-pull live hot items",
    description: "Automatically cycles your published hot songs, beats, videos, and updates.",
  },
  {
    value: "mixed",
    label: "Curated + live hot items",
    description: "Shows your custom slides first, then fills remaining slots with live releases.",
  },
  {
    value: "curated",
    label: "Curated slides only",
    description: "Displays strictly the custom slides you enable below.",
  },
];

export function HotBannerManager() {
  const queryClient = useQueryClient();
  const repo = useMemo(() => services().repository<ContentRecord>("site_configuration"), []);

  const configQuery = useQuery({
    queryKey: ["site-config-hot-banner"],
    queryFn: async () => {
      const result = await repo.list({ perPage: 30, orderBy: "updated_at", ascending: false });
      if (result.error) throw new Error(result.error.message);
      return result.data.items.find((i) => i.slug === HOT_BANNER_SLUG && i.deleted_at === null) ?? null;
    },
  });

  const [mode, setMode] = useState<HotBannerMode>("auto");
  const [intervalSec, setIntervalSec] = useState<string>("5.5");
  const [slides, setSlides] = useState<HotBannerSlideConfig[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!configQuery.isPending && !hydrated) {
      const cfg = readHotBannerConfig(configQuery.data ?? null);
      setMode(cfg.mode);
      setIntervalSec(String(cfg.intervalSec));
      setSlides(cfg.slides);
      setHydrated(true);
    }
  }, [configQuery.data, configQuery.isPending, hydrated]);

  const save = useMutation({
    mutationFn: async () => {
      const parsedInterval = Number(intervalSec);
      if (!Number.isFinite(parsedInterval) || parsedInterval < 3 || parsedInterval > 20) {
        throw new Error("Slide interval must be between 3 and 20 seconds.");
      }

      const serializedSlides = slides.map((slide) => {
        if (!slide.title.trim()) {
          throw new Error("Every banner slide must have a title.");
        }
        const rawUrl = slide.imageUrl.trim();
        const safeUrl = rawUrl ? safeExternalUrl(rawUrl) : null;
        if (rawUrl && !safeUrl) {
          throw new Error(`Image URL for "${slide.title}" must start with http:// or https://.`);
        }

        const imagePayload: Record<string, unknown> = {};
        if (slide.imageRef) {
          imagePayload["image_bucket"] = slide.imageRef.bucket;
          imagePayload["image_path"] = slide.imageRef.path;
          imagePayload["image_name"] = slide.imageRef.name;
          imagePayload["image_mime_type"] = slide.imageRef.mimeType;
          imagePayload["image_size"] = slide.imageRef.size;
        }
        if (safeUrl) {
          imagePayload["image_url"] = safeUrl;
        }

        return {
          id: slide.id,
          tag: slide.tag.trim() || "Featured",
          title: slide.title.trim(),
          subtitle: slide.subtitle.trim(),
          to: slide.to,
          ctaLabel: slide.ctaLabel.trim() || "Explore",
          enabled: slide.enabled,
          ...imagePayload,
        };
      });

      const existing = configQuery.data ?? null;
      const result = await repo.upsertBySlug(HOT_BANNER_SLUG, {
        title: "Homepage Hot Banner",
        slug: HOT_BANNER_SLUG,
        category: "storefront",
        description: "Controls homepage auto-sliding banner mode, timing, and custom slides.",
        metadata: {
          ...(existing?.metadata ?? {}),
          mode,
          interval_sec: Math.round(parsedInterval * 10) / 10,
          slides: serializedSlides,
        },
        status: "published",
        published_at: existing?.published_at ?? new Date().toISOString(),
      });
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["site-config-hot-banner"] });
      void queryClient.invalidateQueries({ queryKey: ["public-site-config", HOT_BANNER_SLUG] });
      toast.success("Hot Banner settings saved");
    },
    onError: (err: Error) => toast.error("Could not save Hot Banner", { description: err.message }),
  });

  const addSlide = () => {
    setSlides((prev) => [
      ...prev,
      {
        id: makeSlideId(),
        tag: "Featured",
        title: "",
        subtitle: "",
        imageRef: null,
        imageUrl: "",
        resolvedImage: null,
        to: "/music",
        ctaLabel: "Open Music",
        enabled: true,
      },
    ]);
  };

  const updateSlide = (id: string, patch: Partial<HotBannerSlideConfig>) => {
    setSlides((prev) =>
      prev.map((slide) => {
        if (slide.id !== id) return slide;
        const next = { ...slide, ...patch };
        const refUrl = mediaUrl(next.imageRef);
        const safeUrl = next.imageUrl.trim() ? safeExternalUrl(next.imageUrl.trim()) : null;
        next.resolvedImage = refUrl ?? safeUrl;
        return next;
      }),
    );
  };

  const duplicateSlide = (slide: HotBannerSlideConfig) => {
    setSlides((prev) => [
      ...prev,
      {
        ...slide,
        id: makeSlideId(),
        title: `${slide.title} (Copy)`,
      },
    ]);
  };

  const moveSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    setSlides((prev) => {
      const next = [...prev];
      const current = next[index];
      const swap = next[target];
      if (!current || !swap) return prev;
      next[index] = swap;
      next[target] = current;
      return next;
    });
  };

  if (configQuery.isPending) {
    return (
      <div className="mx-auto max-w-6xl">
        <p className="text-sm text-muted-foreground">Loading Hot Banner settings…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">Storefront · Zero SQL</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Hot Banner Manager</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Control the auto-sliding banner at the top of your homepage. Choose automatic live releases, curated custom slides, or both combined.
          </p>
        </div>
        <Button className="rounded-full" disabled={save.isPending} onClick={() => save.mutate()}>
          <Save className="size-4" aria-hidden />
          {save.isPending ? "Saving…" : "Save Hot Banner"}
        </Button>
      </div>

      {/* Mode & Timing */}
      <Card className="surface-panel border-border">
        <CardHeader>
          <CardTitle className="text-lg">Banner Mode & Timing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-3 md:grid-cols-3">
            {MODE_OPTIONS.map((option) => {
              const active = mode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setMode(option.value)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? "border-gold bg-gold/10"
                      : "border-border bg-background/40 hover:border-gold/40"
                  }`}
                >
                  <p className="font-display text-sm font-semibold text-foreground">{option.label}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {option.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="max-w-xs space-y-1.5">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              Auto-slide interval (seconds)
            </p>
            <Input
              type="number"
              min="3"
              max="20"
              step="0.5"
              value={intervalSec}
              onChange={(e) => setIntervalSec(e.target.value)}
              className="numeric font-mono"
            />
          </div>
        </CardContent>
      </Card>

      {/* Custom Slides */}
      <Card className="surface-panel border-border">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Custom Banner Slides</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Add promo announcements, spotlight releases, or campaign visuals. Used in Mixed and Curated modes.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={addSlide}>
            <Plus className="size-4" aria-hidden />
            Add slide
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {slides.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center">
              <ImageIcon className="mx-auto size-8 text-gold" aria-hidden />
              <p className="mt-3 font-display text-base font-semibold">No custom slides added yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                In Auto mode your homepage banner automatically pulls hot songs, beats, and recent updates. Add a slide anytime to pin your own spotlight.
              </p>
              <Button variant="outline" className="mt-4" onClick={addSlide}>
                <Plus className="size-4" aria-hidden />
                Create first slide
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {slides.map((slide, index) => (
                <div
                  key={slide.id}
                  className="space-y-5 rounded-xl border border-border bg-background/40 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-display text-sm font-semibold text-gold">
                      Slide {index + 1} {slide.title ? `· ${slide.title}` : ""}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={index === 0}
                        onClick={() => moveSlide(index, -1)}
                        aria-label="Move slide up"
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={index === slides.length - 1}
                        onClick={() => moveSlide(index, 1)}
                        aria-label="Move slide down"
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => duplicateSlide(slide)}
                        aria-label="Duplicate slide"
                      >
                        <Copy className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => setSlides((prev) => prev.filter((s) => s.id !== slide.id))}
                        aria-label="Delete slide"
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  {/* Compact live preview strip */}
                  <div className="relative overflow-hidden rounded-lg border border-border bg-card">
                    {slide.resolvedImage && (
                      <SafeImage
                        src={slide.resolvedImage}
                        alt=""
                        className="absolute inset-0 size-full object-cover opacity-35"
                      />
                    )}
                    <div className="relative bg-gradient-to-r from-background/95 via-background/75 to-transparent p-4">
                      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-gold">
                        {slide.tag || "Featured"}
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-foreground">
                        {slide.title || "Slide headline preview"}
                      </p>
                      {slide.subtitle && (
                        <p className="text-xs text-muted-foreground">{slide.subtitle}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Tag label</p>
                      <Input
                        value={slide.tag}
                        onChange={(e) => updateSlide(slide.id, { tag: e.target.value })}
                        placeholder="e.g. Hot Release"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-1 lg:col-span-2">
                      <p className="text-xs text-muted-foreground">Headline *</p>
                      <Input
                        value={slide.title}
                        onChange={(e) => updateSlide(slide.id, { title: e.target.value })}
                        placeholder="Title shown on the banner"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Destination</p>
                      <Select
                        value={slide.to}
                        onValueChange={(value) =>
                          updateSlide(slide.id, { to: value as HotBannerTarget })
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {HOT_BANNER_TARGETS.map((target) => (
                            <SelectItem key={target.value} value={target.value}>
                              {target.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5 sm:col-span-2">
                      <p className="text-xs text-muted-foreground">Subtitle</p>
                      <Input
                        value={slide.subtitle}
                        onChange={(e) => updateSlide(slide.id, { subtitle: e.target.value })}
                        placeholder="Short artist, genre, or promo line"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs text-muted-foreground">Button text</p>
                      <Input
                        value={slide.ctaLabel}
                        onChange={(e) => updateSlide(slide.id, { ctaLabel: e.target.value })}
                        placeholder="e.g. Listen Now"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <MediaField
                      label="Slide image (Storage / Media Library)"
                      bucket="images"
                      accept="image/*"
                      value={slide.imageRef}
                      onChange={(ref) => updateSlide(slide.id, { imageRef: ref })}
                    />
                    <div className="space-y-1.5">
                      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                        Or external image URL
                      </p>
                      <Input
                        value={slide.imageUrl}
                        onChange={(e) => updateSlide(slide.id, { imageUrl: e.target.value })}
                        placeholder="https://..."
                      />
                      <p className="text-xs text-muted-foreground">
                        Uploaded Media Library images take priority over external links.
                      </p>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={slide.enabled}
                      onCheckedChange={(checked) =>
                        updateSlide(slide.id, { enabled: checked === true })
                      }
                    />
                    Enabled on public homepage banner
                  </label>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
