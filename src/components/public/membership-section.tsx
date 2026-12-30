import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Check, Clock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminEmptyState } from "@/components/public/admin-empty-state";
import { InfoHint } from "@/components/public/info-hint";
import { FreePromoBanner, PlanStatusStrip } from "@/components/public/plan-status-strip";
import { useCurrency } from "@/contexts/currency-context";
import { useStorefront } from "@/contexts/storefront-context";
import { usePublishedMembershipTiers } from "@/hooks/use-storefront-data";

export function MembershipSection({ standalone = false }: { standalone?: boolean }) {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const { formatPrice, formatUsd, currencyCode } = useCurrency();
  const { membershipRequests, openMembershipModal, setLibraryOpen } = useStorefront();
  const { tiers, pending } = usePublishedMembershipTiers();

  return (
    <section
      id="membership"
      className={standalone ? "py-10 sm:py-14" : "section-y border-t border-border"}
    >
      <div className="container-tjc">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Membership
            </h2>
            <InfoHint
              title="Membership Tiers"
              body="Stream free anytime and pay a flat fee per download, or choose a supporter tier for extra downloads, beat access, music, and video perks. You can switch currency during checkout."
            />
          </div>

          {tiers.some((t) => t.monthlyUsd > 0) && (
            <div
              className="inline-flex rounded-lg border border-border bg-card p-1"
              role="group"
              aria-label="Billing cycle"
            >
              <button
                type="button"
                onClick={() => setBilling("monthly")}
                className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-semibold transition-colors ${
                  billing === "monthly"
                    ? "bg-gold text-gold-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBilling("annual")}
                className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-semibold transition-colors ${
                  billing === "annual"
                    ? "bg-gold text-gold-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Annual
              </button>
            </div>
          )}
        </div>

        <PlanStatusStrip showLink={false} />
        <FreePromoBanner />

        <div className="mt-7">
          {pending ? (
            <div className="grid gap-6 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-64 w-full rounded-xl" />
              ))}
            </div>
          ) : tiers.length === 0 ? (
            <AdminEmptyState
              icon={Sparkles}
              title="Memberships coming soon"
              body="Supporter plans and benefits will be announced here shortly."
              compact
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              {tiers.map((tier) => {
                const hasPending = membershipRequests.some((r) => r.tierId === tier.id);
                const priceUsd = billing === "annual" ? tier.annualUsd : tier.monthlyUsd;
                const isFree = priceUsd <= 0;

                return (
                  <article
                    key={tier.id}
                    className={`flex h-full flex-col rounded-xl border p-6 sm:p-7 ${
                      tier.highlighted
                        ? "border-gold bg-accent/25"
                        : "border-border bg-card"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-display text-2xl font-bold text-foreground">
                        {tier.name}
                      </h3>
                      {hasPending ? (
                        <span className="text-xs font-semibold text-amber-400">Pending</span>
                      ) : isFree ? (
                        <span className="text-xs font-semibold text-gold-soft">Current Plan</span>
                      ) : tier.highlighted ? (
                        <span className="text-xs font-semibold text-gold">Popular</span>
                      ) : null}
                    </div>
                    {tier.tagline && (
                      <p className="mt-1.5 text-sm text-muted-foreground">{tier.tagline}</p>
                    )}

                    <div className="mt-5 border-y border-border py-4">
                      <p className="numeric font-mono text-3xl font-bold text-foreground tabular-nums">
                        {isFree ? "Free" : formatPrice(priceUsd)}
                        {!isFree && (
                          <span className="font-sans text-sm font-normal text-muted-foreground">
                            /{billing === "annual" ? "yr" : "mo"}
                          </span>
                        )}
                      </p>
                      {!isFree && currencyCode !== "USD" && (
                        <p className="numeric mt-1 text-xs text-muted-foreground tabular-nums">
                          {formatUsd(priceUsd)}
                        </p>
                      )}
                    </div>

                    <ul className="mt-5 flex-1 space-y-2.5">
                      {tier.perks.map((perk) => (
                        <li key={perk} className="flex items-start gap-2.5 text-sm text-foreground/90">
                          <Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-7">
                      {isFree ? (
                        <Button variant="outline" className="w-full" asChild>
                          <Link to="/music">Streaming Free</Link>
                        </Button>
                      ) : hasPending ? (
                        <Button
                          variant="outline"
                          className="w-full gap-2 border-amber-500/50 text-amber-400"
                          onClick={() => setLibraryOpen(true)}
                        >
                          <Clock className="size-4" aria-hidden />
                          View Pending
                        </Button>
                      ) : (
                        <Button
                          className={
                            tier.highlighted
                              ? "btn-gold w-full font-semibold text-gold-foreground"
                              : "w-full bg-secondary font-semibold text-foreground hover:bg-accent hover:text-gold"
                          }
                          onClick={() => openMembershipModal({ tier, billing })}
                        >
                          Join {tier.name}
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
