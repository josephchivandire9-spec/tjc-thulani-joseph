import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  FileText,
  Film,
  Info,
  Library,
  Music,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DASHBOARD_MODULES, getModule } from "@/config/dashboard-modules";
import { useAuth } from "@/contexts/auth-context";
import { useDashboardSnapshot } from "@/hooks/use-dashboard-snapshot";

const QUICK_UPLOADS = [
  { slug: "music", label: "Upload Song", icon: Music },
  { slug: "beats", label: "Upload Beat", icon: SlidersHorizontal },
  { slug: "videos", label: "Add Video", icon: Film },
  { slug: "blog", label: "Write Blog", icon: FileText },
  { slug: "media", label: "Media Library", icon: Library },
] as const;

export function OverviewModule() {
  const { session, atLeast, loading, isAuthenticated } = useAuth();
  const { snapshot, pending } = useDashboardSnapshot(isAuthenticated && !loading);

  const aiModule = getModule("ai");
  const quick = DASHBOARD_MODULES.filter((m) => m.group === "Content").slice(0, 6);
  const storefrontSlugs = [
    "beats",
    "storefront",
    "hot-banner",
    "license-templates",
    "licence-register",
    "orders",
  ];
  const storefrontModules = storefrontSlugs
    .map((slug) => getModule(slug))
    .filter((m): m is NonNullable<typeof m> => Boolean(m) && (loading || atLeast(m!.minRole)));

  const allowedUploads = QUICK_UPLOADS.filter((u) => {
    const mod = getModule(u.slug);
    return mod && (loading || atLeast(mod.minRole));
  });

  const metricCards = [
    { label: "Pending Orders", value: snapshot.pendingOrders, slug: "orders", warn: snapshot.pendingOrders > 0 },
    { label: "Published Songs", value: snapshot.publishedSongs, slug: "music", warn: false },
    { label: "Published Beats", value: snapshot.publishedBeats, slug: "beats", warn: false },
    { label: "Issued Licences", value: snapshot.issuedLicences, slug: "licence-register", warn: false },
    { label: "Messages", value: snapshot.messagesCount, slug: "messages", warn: false },
    { label: "Subscribers", value: snapshot.subscribersCount, slug: "newsletter", warn: false },
  ].filter((card) => {
    const mod = getModule(card.slug);
    return mod && (loading || atLeast(mod.minRole));
  });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">TJC OS</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">
            {session?.user.displayName ? `Welcome back, ${session.user.displayName}` : "Command centre"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Upload releases, track incoming requests, and keep every public section ready from one workspace.
          </p>
        </div>

        <Button asChild variant="outline" size="sm" className="h-9 whitespace-nowrap">
          <a href="/" target="_blank" rel="noopener noreferrer">
            Open Live Site <ArrowUpRight className="size-3.5" aria-hidden />
          </a>
        </Button>
      </div>

      {/* Quick-Upload Bar */}
      {allowedUploads.length > 0 && (
        <section className="mt-7">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Quick Upload
          </p>
          <div className="flex flex-wrap gap-2.5">
            {allowedUploads.map((item) => (
              <Button
                key={item.slug}
                asChild
                variant={item.slug === "music" || item.slug === "beats" ? "luxury" : "outline"}
                size="sm"
                className="h-10 gap-2 whitespace-nowrap px-4"
              >
                <Link to="/dashboard/$module" params={{ module: item.slug }}>
                  <item.icon className="size-4" aria-hidden />
                  {item.label}
                </Link>
              </Button>
            ))}
          </div>
        </section>
      )}

      {/* Live Operational Counts */}
      {metricCards.length > 0 && (
        <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {pending
            ? Array.from({ length: Math.min(6, metricCards.length) }).map((_, i) => (
                <Skeleton key={i} className="h-20 rounded-xl" />
              ))
            : metricCards.map((card) => (
                <Link
                  key={card.slug}
                  to="/dashboard/$module"
                  params={{ module: card.slug }}
                  className={`flex flex-col justify-between rounded-xl border p-4 transition-colors hover:border-gold/50 ${
                    card.warn
                      ? "border-amber-500/45 bg-amber-500/10"
                      : "border-border bg-card/70"
                  }`}
                >
                  <span className="text-xs text-muted-foreground">{card.label}</span>
                  <span
                    className={`numeric mt-2 font-mono text-2xl font-bold tabular-nums ${
                      card.warn ? "text-amber-300" : "text-foreground"
                    }`}
                  >
                    {card.value}
                  </span>
                </Link>
              ))}
        </section>
      )}

      {/* Action & Missing-Items Checklist */}
      <section className="mt-8">
        <Card className="surface-panel border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg font-semibold">Action &amp; Missing-Items Checklist</CardTitle>
            <p className="text-xs text-muted-foreground">
              Live checks across your catalog, orders, and storefront defaults.
            </p>
          </CardHeader>
          <CardContent>
            {pending ? (
              <div className="space-y-2.5">
                <Skeleton className="h-12 w-full rounded-lg" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ) : snapshot.checklist.length === 0 ? (
              <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-400" aria-hidden />
                <span>Everything looks good — no pending orders or missing audio files detected.</span>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {snapshot.checklist
                  .filter((item) => {
                    const mod = getModule(item.moduleSlug);
                    return !mod || loading || atLeast(mod.minRole);
                  })
                  .map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        {item.tone === "warning" ? (
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden />
                        ) : (
                          <Info className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">{item.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
                        </div>
                      </div>
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="h-8 shrink-0 self-start whitespace-nowrap text-xs sm:self-center"
                      >
                        <Link to="/dashboard/$module" params={{ module: item.moduleSlug }}>
                          {item.ctaLabel}
                          <ArrowUpRight className="size-3.5" aria-hidden />
                        </Link>
                      </Button>
                    </li>
                  ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      {!loading && aiModule && atLeast(aiModule.minRole) && (
        <section className="mt-8 flex flex-wrap items-center justify-between gap-5 border-y border-gold/25 py-7">
          <div className="flex items-center gap-4">
            <Bot className="size-9 text-gold" aria-hidden />
            <h2 className="font-display text-2xl font-semibold">TJC AI</h2>
          </div>
          <Button asChild variant="luxury" size="lg">
            <Link to="/dashboard/$module" params={{ module: "ai" }}>
              Open AI chat <ArrowUpRight aria-hidden />
            </Link>
          </Button>
        </section>
      )}

      {storefrontModules.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-lg font-semibold">Storefront controls</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {storefrontModules.map((module) => (
              <Link
                key={module.slug}
                to="/dashboard/$module"
                params={{ module: module.slug }}
                className="luxury-tile group rounded-2xl p-5"
              >
                <div className="flex items-center justify-between">
                  <module.icon className="size-5 text-gold" aria-hidden />
                  <ArrowUpRight className="size-4 text-muted-foreground transition-colors group-hover:text-gold" aria-hidden />
                </div>
                <h3 className="mt-4 font-display text-sm font-semibold text-gold-soft">{module.label}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{module.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-display text-lg font-semibold">Quick actions</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quick.map((module) => (
            <Link
              key={module.slug}
              to="/dashboard/$module"
              params={{ module: module.slug }}
              className="luxury-tile group rounded-2xl p-6"
            >
              <div className="flex items-center justify-between">
                <module.icon className="size-5 text-gold" aria-hidden />
                <ArrowUpRight className="size-4 text-muted-foreground transition-colors group-hover:text-gold" aria-hidden />
              </div>
              <h3 className="mt-5 font-display text-base font-semibold text-gold-soft">{module.label}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{module.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
