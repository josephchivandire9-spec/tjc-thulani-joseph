import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Bot, Database, Globe, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { INTEGRATIONS } from "@/config/integrations";
import { useAuth } from "@/contexts/auth-context";
import { getModule } from "@/config/dashboard-modules";
import { isSupabaseConfigured } from "@/lib/supabase";
import { ZoningoDeliveryPanel } from "@/components/dashboard/zoningo-delivery-panel";

const CATEGORY_LABELS: Record<string, string> = {
  ai: "Intelligence",
  distribution: "Music Distribution",
  social: "Social Platforms",
  music: "Music Platforms",
  messaging: "Messaging",
  commerce: "Commerce & Payments",
};

export function IntegrationsManager() {
  const { atLeast } = useAuth();
  const aiModule = getModule("ai");
  const supabaseReady = isSupabaseConfigured;

  const categories = Array.from(new Set(INTEGRATIONS.map((i) => i.category)));

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">System · Manage Center</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Integrations</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Live readiness overview for connected platform services and prepared external adapters. Secret values never appear in the browser.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/dashboard/$module" params={{ module: "manage-center" }}>
            Back to Manage Center
          </Link>
        </Button>
      </div>

      {/* Core platform status */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="surface-panel border-border">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Database className="size-5 text-gold" aria-hidden />
              <span className={`text-xs font-semibold ${supabaseReady ? "text-emerald-400" : "text-amber-400"}`}>
                {supabaseReady ? "Connected" : "Needs config"}
              </span>
            </div>
            <CardTitle className="mt-3 text-base">Supabase Backend</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Primary database, authentication, media storage, and storefront configuration.
          </CardContent>
        </Card>

        <Card className="surface-panel border-border">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Wallet className="size-5 text-gold" aria-hidden />
              <span className="text-xs font-semibold text-amber-400">Pending Gateway</span>
            </div>
            <CardTitle className="mt-3 text-base">Checkout &amp; Billing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-relaxed text-muted-foreground">
            <p>Orders and membership requests save safely to Orders &amp; Requests without charging visitors.</p>
            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
              <Link to="/dashboard/$module" params={{ module: "storefront" }}>
                Pricing &amp; Plans <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="surface-panel border-border">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <Bot className="size-5 text-gold" aria-hidden />
              <span className="text-xs font-semibold text-gold">Edge Module</span>
            </div>
            <CardTitle className="mt-3 text-base">TJC AI</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-relaxed text-muted-foreground">
            <p>Runs through role-gated server-side tools and verified knowledge records.</p>
            {aiModule && atLeast(aiModule.minRole) && (
              <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                <Link to="/dashboard/$module" params={{ module: "ai" }}>
                  Open TJC AI <ArrowUpRight className="size-3.5" aria-hidden />
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Central Release & Zoningo Distributor Delivery Package */}
      <ZoningoDeliveryPanel />

      {/* Adapter registry grouped by category */}
      <Card className="surface-panel border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Globe className="size-5 text-gold" aria-hidden />
            Prepared External Adapters
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Required environment key names are shown for server setup reference only.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {categories.map((cat) => {
            const list = INTEGRATIONS.filter((i) => i.category === cat);
            return (
              <div key={cat}>
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold/85">
                  {CATEGORY_LABELS[cat] ?? cat}
                </h2>
                <div className="divide-y divide-border rounded-xl border border-border bg-background/40">
                  {list.map((adapter) => (
                    <div
                      key={adapter.key}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{adapter.label}</p>
                        <p className="numeric font-mono text-xs text-muted-foreground">
                          {adapter.envKeys.length > 0
                            ? adapter.envKeys.join(", ")
                            : "Managed inside TJC OS"}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          adapter.enabled ? "text-emerald-400" : "text-muted-foreground"
                        }`}
                      >
                        <ShieldCheck className="size-3.5" aria-hidden />
                        {adapter.enabled ? "Enabled" : "Ready"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
