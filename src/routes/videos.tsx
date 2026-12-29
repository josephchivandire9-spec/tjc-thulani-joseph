import { createFileRoute } from "@tanstack/react-router";
import { Film } from "lucide-react";
import { PublicLayout } from "@/components/layout/public-layout";
import { InfoHint } from "@/components/public/info-hint";
import { MediaCollection } from "@/components/public/media-collection";
import { usePublished } from "@/components/public/home/home-data";
import { AdminEmptyState } from "@/components/public/admin-empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/videos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Videos — TJC | Thulani Joseph" },
      { name: "description", content: "Visual work, studio sessions and films by Thulani Joseph." },
      { property: "og:title", content: "Videos — TJC | Thulani Joseph" },
      { property: "og:description", content: "Visual work, studio sessions and films by Thulani Joseph." },
      { property: "og:url", content: "/videos" },
    ],
    links: [{ rel: "canonical", href: "/videos" }],
  }),
  component: VideosPage,
});

function VideosPage() {
  const published = usePublished("videos", 24);

  return (
    <PublicLayout>
      <div className="border-b border-border bg-card/30">
        <div className="container-tjc py-10 sm:py-12">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Videos
            </h1>
            <InfoHint
              label="About Videos"
              title="Visuals & Sessions"
              body="Watch official music videos, live sessions, and behind-the-beat breakdowns as they are released."
            />
          </div>
        </div>
      </div>

      {published.pending ? (
        <section className="container-tjc py-12 sm:py-16">
          <div className="grid gap-6 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-64 w-full rounded-xl" />
            ))}
          </div>
        </section>
      ) : published.items.length > 0 ? (
        <MediaCollection
          resource="videos"
          kind="video"
          emptyTitle="No videos released yet"
          emptyBody="New visuals and sessions will appear here soon."
        />
      ) : (
        <section className="container-tjc py-12 sm:py-16">
          <AdminEmptyState
            icon={Film}
            title="No videos released yet"
            body="Check back soon for new visuals, live sessions, and studio breakdowns."
          />
        </section>
      )}
    </PublicLayout>
  );
}
