import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Film } from "lucide-react";
import { PublicLayout } from "@/components/layout/public-layout";
import { HotBanner } from "@/components/public/hot-banner";
import { SafeImage } from "@/components/public/home/safe-image";
import { SongCatalogSection } from "@/components/public/song-catalog-section";
import { BeatStoreSection } from "@/components/public/beat-store-section";
import { MembershipSection } from "@/components/public/membership-section";
import { AdminEmptyState } from "@/components/public/admin-empty-state";
import { InfoHint } from "@/components/public/info-hint";
import { usePublished, usePublishedHomepageSections, formatDate } from "@/components/public/home/home-data";
import { usePublicSiteSettings } from "@/components/public/site-settings";
import { SITE } from "@/constants/site";
import { resolveMedia } from "@/lib/media";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TJC OS — TJC Thulani Joseph" },
      { name: "description", content: SITE.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://my-page.tjc-thulani-joseph-os.workers.dev/" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "TJC OS — TJC Thulani Joseph" },
      { property: "og:description", content: SITE.description },
      { property: "og:image", content: "https://my-page.tjc-thulani-joseph-os.workers.dev/og-share.png" },
    ],
    links: [
      { rel: "canonical", href: "https://my-page.tjc-thulani-joseph-os.workers.dev/" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const { settings } = usePublicSiteSettings();
  const videosQuery = usePublished("videos", 3);
  const homepageSections = usePublishedHomepageSections(6);

  return (
    <PublicLayout>
      {/* Auto-sliding quick banner for hot songs, beats, and updates */}
      <HotBanner fallbackImage={settings.heroImageUrl} />

      {/* Hot Songs */}
      <SongCatalogSection previewMode />

      {/* Beat Store */}
      <BeatStoreSection previewMode />

      {/* Memberships */}
      <MembershipSection />

      {/* Videos */}
      <section className="section-y border-t border-border">
        <div className="container-tjc">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Videos
              </h2>
              <InfoHint
                title="Videos & Sessions"
                body="Official music videos, live sessions, and studio clips published directly by TJC."
              />
            </div>
            <Link
              to="/videos"
              className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-gold hover:text-gold-soft"
            >
              View all
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>

          <div className="mt-7">
            {videosQuery.items.length === 0 ? (
              <AdminEmptyState
                icon={Film}
                title="No videos yet"
                body="New visuals and studio sessions will appear here soon."
                compact
              />
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {videosQuery.items.map((vid) => {
                  const meta = (vid.metadata ?? {}) as Record<string, unknown>;
                  const thumb = resolveMedia(meta, "thumbnail", vid.thumbnail_url);
                  const dateLabel = formatDate(vid.published_at) ?? "";
                  return (
                    <Link
                      key={vid.id}
                      to="/videos"
                      className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card transition-transform duration-200 hover:-translate-y-0.5 hover:border-gold/40"
                    >
                      <div className="relative aspect-video overflow-hidden bg-secondary">
                        {thumb ? (
                          <SafeImage
                            src={thumb}
                            alt={vid.title ?? "Video thumbnail"}
                            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="grid size-full place-items-center font-display text-xl font-bold text-gold/50">
                            TJC
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        <p className="text-xs text-muted-foreground">
                          {[vid.category, dateLabel].filter(Boolean).join(" · ")}
                        </p>
                        <h3 className="mt-1 font-display text-lg font-bold text-foreground transition-colors group-hover:text-gold">
                          {vid.title ?? "Untitled video"}
                        </h3>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {homepageSections.sections.length > 0 && (
            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {homepageSections.sections.map((section) => {
                const img = resolveMedia(section.metadata ?? {}, "section_image", section.thumbnail_url);
                return (
                  <article key={section.id} className="overflow-hidden rounded-xl border border-border bg-card">
                    {img && (
                      <div className="aspect-[16/7] overflow-hidden bg-secondary">
                        <SafeImage src={img} alt={section.title ?? "TJC section"} className="size-full object-cover" />
                      </div>
                    )}
                    <div className="p-6">
                      <h3 className="font-display text-xl font-bold">{section.title}</h3>
                      {section.description && (
                        <p className="mt-2 text-sm text-muted-foreground">{section.description}</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}
