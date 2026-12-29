import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicLayout } from "@/components/layout/public-layout";

export const Route = createFileRoute("/tjc-os")({
  head: () => ({
    meta: [
      { title: "TJC OS — TJC Thulani Joseph" },
      { name: "description", content: "Overview of the TJC OS digital publishing environment." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TjcOsInfoPage,
});

function TjcOsInfoPage() {
  const navigate = useNavigate();

  return (
    <PublicLayout>
      <section className="container-tjc flex min-h-[62vh] flex-col items-center justify-center py-20 text-center">
        <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card/70 p-8 sm:p-10">
          <button
            type="button"
            onDoubleClick={() => void navigate({ to: "/auth" })}
            aria-label="TJC OS"
            className="mx-auto inline-flex select-none items-center justify-center rounded-full border border-gold/30 bg-background px-5 py-2 font-display text-sm font-bold tracking-[0.22em] text-gold transition-colors hover:border-gold/60"
          >
            TJC OS
          </button>

          <h1 className="mt-6 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Nothing appears here
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            TJC OS is the internal digital publishing environment supporting Thulani Joseph’s official releases, media archive, and platform experience. There is nothing to browse on this screen.
          </p>

          <Button asChild variant="outline" className="mt-8 gap-2">
            <Link to="/">
              <ArrowLeft className="size-4" aria-hidden />
              Back to home
            </Link>
          </Button>
        </div>
      </section>
    </PublicLayout>
  );
}
