import { createFileRoute } from "@tanstack/react-router";
import { PublicLayout } from "@/components/layout/public-layout";
import { InfoHint } from "@/components/public/info-hint";
import { MembershipSection } from "@/components/public/membership-section";

export const Route = createFileRoute("/membership")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Membership — TJC | Thulani Joseph" },
      { name: "description", content: "Support TJC directly with flexible membership plans including free streaming and exclusive access tiers." },
      { property: "og:title", content: "Membership — TJC | Thulani Joseph" },
      { property: "og:description", content: "Flexible supporter plans for music, beats, and videos." },
      { property: "og:url", content: "/membership" },
    ],
    links: [{ rel: "canonical", href: "/membership" }],
  }),
  component: MembershipPage,
});

function MembershipPage() {
  return (
    <PublicLayout>
      <div className="border-b border-border bg-card/30">
        <div className="container-tjc py-10 sm:py-12">
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
              Membership
            </h1>
            <InfoHint
              label="About Membership"
              title="Supporter Plans"
              body="Support TJC directly with monthly or annual plans. Switch your display currency inside any plan selection dialog."
            />
          </div>
        </div>
      </div>
      <MembershipSection standalone />
    </PublicLayout>
  );
}
