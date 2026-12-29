import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/public-layout";
import { InfoHint } from "@/components/public/info-hint";
import { BeatStoreSection } from "@/components/public/beat-store-section";

export const Route = createFileRoute("/beats")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Beat Store — TJC | Thulani Joseph" },
      { name: "description", content: "Find original instrumentals by genre, mood, and BPM. Preview beats and license Basic, Premium, or Exclusive rights." },
      { property: "og:title", content: "Beat Store — TJC | Thulani Joseph" },
      { property: "og:description", content: "Original beats by TJC with 30-second previews and instant license agreements." },
      { property: "og:url", content: "/beats" },
    ],
    links: [{ rel: "canonical", href: "/beats" }],
  }),
  component: BeatsPage,
});

function BeatsPage() {
  return (
    <PublicLayout>
      <div className="border-b border-border bg-card/30">
        <div className="container-tjc py-10 sm:py-12">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Beat Store
            </h1>
            <InfoHint
              label="About Beat Store"
              title="Original Instrumentals & Licensing"
              body="Filter beats by genre, mood, and BPM. Audition Preview 1 and Preview 2, then pick Basic, Premium, or Exclusive license terms—currency options appear inside checkout."
            />
          </div>
        </div>
      </div>
      <BeatStoreSection />
    </PublicLayout>
  );
}
