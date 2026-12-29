import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/public-layout";
import { InfoHint } from "@/components/public/info-hint";
import { SongCatalogSection } from "@/components/public/song-catalog-section";

export const Route = createFileRoute("/music")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Music — TJC | Thulani Joseph" },
      { name: "description", content: "Stream TJC songs free inside the browser and download tracks in your local currency." },
      { property: "og:title", content: "Music — TJC | Thulani Joseph" },
      { property: "og:description", content: "Stream TJC songs free and download high-quality releases." },
      { property: "og:url", content: "/music" },
    ],
    links: [{ rel: "canonical", href: "/music" }],
  }),
  component: MusicPage,
});

function MusicPage() {
  return (
    <PublicLayout>
      <div className="border-b border-border bg-card/30">
        <div className="container-tjc py-10 sm:py-12">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Music
            </h1>
            <InfoHint
              label="About Music"
              title="Free Streaming & Downloads"
              body="Stream every published song free inside the browser player. Request an HQ download anytime—prices convert automatically at checkout."
            />
          </div>
        </div>
      </div>
      <SongCatalogSection />
    </PublicLayout>
  );
}
