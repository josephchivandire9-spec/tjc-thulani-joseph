import { Link } from "@tanstack/react-router";
import { Check, Minus, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DASHBOARD_MODULES } from "@/config/dashboard-modules";
import { useAuth } from "@/contexts/auth-context";
import type { Role } from "@/types";

const ROLE_ORDER: Role[] = ["editor", "admin", "ceo"];

function roleAllows(userRole: Role, requiredRole: Role): boolean {
  return ROLE_ORDER.indexOf(userRole) >= ROLE_ORDER.indexOf(requiredRole);
}

export function SecurityManager() {
  const { session, atLeast } = useAuth();
  const activeRole: Role = atLeast("ceo") ? "ceo" : atLeast("admin") ? "admin" : "editor";

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">System · Manage Center</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Security &amp; Permissions</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Role-based access matrix for every TJC OS dashboard module. Permissions are enforced on both client routing and server-side Supabase rules.
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/dashboard/$module" params={{ module: "manage-center" }}>
            Back to Manage Center
          </Link>
        </Button>
      </div>

      {/* Active account summary */}
      <Card className="surface-panel border-border">
        <CardHeader className="flex flex-row items-center gap-3 pb-3">
          <Shield className="size-5 text-gold" aria-hidden />
          <CardTitle className="text-base">Your Active Session</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
          <div>
            <span className="text-muted-foreground">Account: </span>
            <span className="font-medium text-foreground">{session?.user.email ?? "Unknown"}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Role: </span>
            <span className="font-semibold uppercase tracking-wide text-gold">{activeRole}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Accessible modules: </span>
            <span className="numeric font-mono font-semibold text-foreground tabular-nums">
              {DASHBOARD_MODULES.filter((m) => roleAllows(activeRole, m.minRole)).length} / {DASHBOARD_MODULES.length}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Role matrix */}
      <Card className="surface-panel border-border">
        <CardHeader>
          <CardTitle className="text-lg">Module Role Matrix</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-[0.16em] text-muted-foreground">
                <th className="py-3 pr-4 font-semibold">Module</th>
                <th className="px-3 py-3 font-semibold">Group</th>
                <th className="px-3 py-3 font-semibold">Min Role</th>
                <th className="px-3 py-3 text-center font-semibold">Editor</th>
                <th className="px-3 py-3 text-center font-semibold">Admin</th>
                <th className="px-3 py-3 text-center font-semibold">CEO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {DASHBOARD_MODULES.map((m) => (
                <tr key={m.slug} className="hover:bg-secondary/35">
                  <td className="py-3 pr-4 font-medium text-foreground">
                    {roleAllows(activeRole, m.minRole) ? (
                      <Link
                        to="/dashboard/$module"
                        params={{ module: m.slug }}
                        className="hover:text-gold"
                      >
                        {m.label}
                      </Link>
                    ) : (
                      m.label
                    )}
                  </td>
                  <td className="px-3 py-3 text-xs text-muted-foreground">{m.group}</td>
                  <td className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-gold">
                    {m.minRole}
                  </td>
                  {ROLE_ORDER.map((role) => {
                    const allowed = roleAllows(role, m.minRole);
                    return (
                      <td key={role} className="px-3 py-3 text-center">
                        {allowed ? (
                          <Check className="mx-auto size-4 text-emerald-400" aria-label="Allowed" />
                        ) : (
                          <Minus className="mx-auto size-4 text-muted-foreground/40" aria-label="Restricted" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
