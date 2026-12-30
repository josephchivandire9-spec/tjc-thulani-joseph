import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, Bot, Contact, LogOut, Search, ShoppingBag } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/auth-context";
import { DASHBOARD_MODULES, getModule } from "@/config/dashboard-modules";
import { useDashboardSnapshot } from "@/hooks/use-dashboard-snapshot";

export function OsTopbar() {
  const { session, signOut, atLeast, loading, isAuthenticated } = useAuth();
  const aiModule = getModule("ai");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const initials = (session?.user.displayName ?? session?.user.email ?? "TJ").slice(0, 2).toUpperCase();

  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  const { snapshot } = useDashboardSnapshot(isAuthenticated && !loading);
  const totalAlerts = snapshot.pendingOrders + snapshot.openContacts;

  const matchingModules = useMemo(() => {
    const allowed = DASHBOARD_MODULES.filter((m) => !isAuthenticated || atLeast(m.minRole));
    const q = query.trim().toLowerCase();
    if (!q) return allowed.slice(0, 6);
    return allowed
      .filter((m) => `${m.label} ${m.description} ${m.group} ${m.slug}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, isAuthenticated, atLeast]);

  function openModule(slug: string) {
    setQuery("");
    setSearchOpen(false);
    void navigate({ to: "/dashboard/$module", params: { module: slug } });
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger />

      <div className="relative hidden max-w-sm flex-1 md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearchOpen(true);
          }}
          onFocus={() => setSearchOpen(true)}
          onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && matchingModules[0]) {
              e.preventDefault();
              openModule(matchingModules[0].slug);
            } else if (e.key === "Escape") {
              setSearchOpen(false);
            }
          }}
          placeholder="Search or jump to module…"
          className="pl-9"
          aria-label="Search TJC OS modules"
        />
        {searchOpen && (
          <div className="absolute inset-x-0 top-11 z-40 overflow-hidden rounded-lg border border-border bg-card shadow-xl">
            {matchingModules.length === 0 ? (
              <p className="px-3.5 py-3 text-xs text-muted-foreground">No matching modules found.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {matchingModules.map((m) => (
                  <li key={m.slug}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        openModule(m.slug);
                      }}
                      className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-secondary/70"
                    >
                      <m.icon className="size-4 shrink-0 text-gold" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{m.label}</p>
                        <p className="truncate text-[0.68rem] text-muted-foreground">{m.group}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        {!loading && aiModule && atLeast(aiModule.minRole) && (
          <Button asChild variant="luxury" className="h-11 px-5" aria-label="Open TJC AI chat">
            <Link to="/dashboard/$module" params={{ module: "ai" }}>
              <Bot className="size-5" aria-hidden /> TJC AI
            </Link>
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
              <Bell className="size-4" />
              {totalAlerts > 0 && (
                <span className="numeric absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[0.62rem] font-bold leading-4 text-gold-foreground tabular-nums">
                  {totalAlerts > 99 ? "99+" : totalAlerts}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel className="text-xs uppercase tracking-[0.16em] text-gold">
              Action Queue
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => openModule("orders")} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <ShoppingBag className="size-4 text-gold" aria-hidden />
                Pending orders &amp; plans
              </span>
              <span className="numeric font-mono text-xs font-semibold tabular-nums">
                {snapshot.pendingOrders}
              </span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openModule("contacts")} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Contact className="size-4 text-gold" aria-hidden />
                Open enquiries
              </span>
              <span className="numeric font-mono text-xs font-semibold tabular-nums">
                {snapshot.openContacts}
              </span>
            </DropdownMenuItem>
            {snapshot.songsMissingAudio > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => openModule("music")} className="text-xs text-amber-300">
                  {snapshot.songsMissingAudio} song{snapshot.songsMissingAudio === 1 ? "" : "s"} missing audio file
                </DropdownMenuItem>
              </>
            )}
            {snapshot.beatsMissingPreviews > 0 && (
              <DropdownMenuItem onSelect={() => openModule("beats")} className="text-xs text-amber-300">
                {snapshot.beatsMissingPreviews} beat{snapshot.beatsMissingPreviews === 1 ? "" : "s"} missing preview clip
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Account menu">
              <Avatar className="size-8">
                <AvatarFallback className="bg-secondary text-xs text-gold">{initials}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="truncate">{session?.user.email ?? "Not signed in"}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={handleSignOut}>
              <LogOut className="size-4" aria-hidden /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
