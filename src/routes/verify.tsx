import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Search,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { PublicLayout } from "@/components/layout/public-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LicenceAgreementDialog } from "@/components/public/licence-agreement-dialog";
import { usePublicVerificationIndex } from "@/hooks/use-storefront-data";
import {
  computeEffectiveLicenceStatus,
  formatRemainingValidity,
  isValidLicenceIdFormat,
  type EffectiveLicenceStatus,
} from "@/config/licence-agreement";

export const Route = createFileRoute("/verify")({
  validateSearch: (search: Record<string, unknown>): { id?: string } => ({
    ...(typeof search["id"] === "string" && search["id"].trim()
      ? { id: search["id"].trim().toUpperCase() }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "Verify Licence — TJC OS" },
      { name: "description", content: "Verify the authenticity and current status of an official TJC OS music licence." },
      { property: "og:title", content: "Verify Licence — TJC OS" },
      { property: "og:description", content: "Official TJC OS digital music licence verification portal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VerifyLicencePage,
});

function statusPresentation(status: EffectiveLicenceStatus) {
  switch (status) {
    case "valid":
      return {
        label: "Valid Licence",
        icon: CheckCircle2,
        classes: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
        description: "This unique licence reference matches an active official TJC OS record.",
      };
    case "expiring_soon":
      return {
        label: "Expiring Soon",
        icon: Clock,
        classes: "border-amber-500/40 bg-amber-500/10 text-amber-300",
        description: "This licence is active and approaching its scheduled expiration date.",
      };
    case "expired":
      return {
        label: "Expired",
        icon: AlertTriangle,
        classes: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
        description: "This licence has passed its validity window and requires renewal.",
      };
    case "suspended":
      return {
        label: "Suspended",
        icon: Lock,
        classes: "border-amber-500/40 bg-amber-500/10 text-amber-300",
        description: "This licence is temporarily suspended pending administrative review.",
      };
    case "revoked":
      return {
        label: "Revoked / Terminated",
        icon: Ban,
        classes: "border-rose-500/40 bg-rose-500/10 text-rose-300",
        description: "This licence has been terminated under the terms of the TJC OS Agreement.",
      };
    case "refunded":
      return {
        label: "Refunded / Inactive",
        icon: ShieldX,
        classes: "border-rose-500/40 bg-rose-500/10 text-rose-300",
        description: "This payment was refunded and the licence is no longer active.",
      };
  }
}

function fmtDate(iso: string | null | undefined) {
  if (!iso) return "Perpetual (no automatic expiry)";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

function VerifyLicencePage() {
  const { id: queryId } = Route.useSearch();
  const { entries, pending } = usePublicVerificationIndex();

  const [input, setInput] = useState(queryId ?? "");
  const [submittedId, setSubmittedId] = useState(queryId ?? "");
  const [agreementOpen, setAgreementOpen] = useState(false);

  useEffect(() => {
    if (queryId) {
      setInput(queryId);
      setSubmittedId(queryId);
    }
  }, [queryId]);

  const match = useMemo(() => {
    const clean = submittedId.trim().toUpperCase();
    if (!clean) return null;
    return entries.find((e) => e.licenceId.toUpperCase() === clean) ?? null;
  }, [entries, submittedId]);

  const effectiveStatus = match ? computeEffectiveLicenceStatus(match.status, match.expiresAt) : null;
  const presentation = effectiveStatus ? statusPresentation(effectiveStatus) : null;

  const currentUrl =
    typeof window !== "undefined" && match
      ? `${window.location.origin}/verify?id=${encodeURIComponent(match.licenceId)}`
      : match
        ? `/verify?id=${encodeURIComponent(match.licenceId)}`
        : "";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedId(input.trim().toUpperCase());
  };

  return (
    <PublicLayout>
      <div className="border-b border-border bg-card/30">
        <div className="container-tjc py-12 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold">
            TJC OS · Verification Portal
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Verify Music Licence
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Enter your complete unique licence reference (or scan the QR code printed on your certificate) to confirm authenticity and current status. Private emails, prices, and payment details are never shown publicly.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 flex max-w-xl flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value.toUpperCase())}
                placeholder="TJC-LIC-XXXX-XXXX-XXXX"
                className="numeric pl-9 font-mono uppercase tracking-wider"
                aria-label="Unique licence reference"
              />
            </div>
            <Button type="submit" className="btn-gold px-6 font-semibold text-gold-foreground">
              Verify Licence
            </Button>
          </form>
        </div>
      </div>

      <section className="container-tjc py-12 sm:py-16">
        {!submittedId ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-border p-10 text-center">
            <ShieldCheck className="mx-auto size-10 text-gold" aria-hidden />
            <h2 className="mt-4 font-display text-xl font-semibold">
              Enter a complete licence ID to verify
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Every official TJC OS licence carries a permanent random identifier formatted like{" "}
              <span className="numeric font-mono text-gold">TJC-LIC-XXXX-XXXX-XXXX</span>.
            </p>
          </div>
        ) : pending ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card/50 p-10 text-center">
            <p className="text-sm text-muted-foreground">Checking official TJC OS records…</p>
          </div>
        ) : !isValidLicenceIdFormat(submittedId) && !match ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-amber-500/40 bg-amber-500/10 p-8 text-center">
            <AlertTriangle className="mx-auto size-8 text-amber-400" aria-hidden />
            <h2 className="mt-3 font-display text-lg font-semibold text-foreground">
              Enter the complete unique reference
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Partial or sequential numbers are not accepted. Format required:{" "}
              <span className="numeric font-mono text-amber-300">TJC-LIC-XXXX-XXXX-XXXX</span>.
            </p>
          </div>
        ) : !match || !presentation || !effectiveStatus ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center">
            <ShieldX className="mx-auto size-9 text-rose-400" aria-hidden />
            <h2 className="mt-3 font-display text-xl font-semibold text-foreground">
              Licence Record Not Found
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              No issued TJC OS licence matches{" "}
              <span className="numeric font-mono text-foreground">{submittedId}</span>. Double-check
              the printed certificate or contact TJC OS if you believe this is an error.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-6">
            {/* Status Banner */}
            <div className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6 ${presentation.classes}`}>
              <div className="flex items-start gap-3">
                <presentation.icon className="mt-0.5 size-7 shrink-0" aria-hidden />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em]">
                    Verification Result
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-extrabold text-foreground">
                    {presentation.label}
                  </h2>
                  <p className="mt-1 text-sm text-foreground/85">{presentation.description}</p>
                </div>
              </div>
              <span className="numeric rounded-md border border-current/30 bg-background/40 px-3 py-1.5 font-mono text-sm font-bold text-foreground">
                {match.licenceId}
              </span>
            </div>

            {/* 5 Structured Verification Sections */}
            <div className="grid gap-5 md:grid-cols-2">
              {/* A. Licence Identity */}
              <div className="surface-panel rounded-xl border border-border p-5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                  1 · Licence Identity
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Beat Title</dt>
                    <dd className="font-semibold text-foreground">{match.beatTitle}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Beat ID</dt>
                    <dd className="numeric font-mono text-xs text-foreground">{match.beatId}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Producer</dt>
                    <dd className="text-foreground">{match.producer}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Package</dt>
                    <dd className="font-semibold text-gold">{match.tierName}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Category</dt>
                    <dd className="text-foreground">
                      {match.category === "exclusive" ? "Exclusive" : "Non-Exclusive"}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* B. Purchase Summary (Privacy-masked) */}
              <div className="surface-panel rounded-xl border border-border p-5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                  2 · Licensed Buyer (Privacy Protected)
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Purchased By</dt>
                    <dd className="font-semibold text-foreground">{match.maskedBuyerName}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Issue Date</dt>
                    <dd className="text-foreground">{fmtDate(match.issuedAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Platform</dt>
                    <dd className="text-foreground">{match.platform}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Email & Price</dt>
                    <dd className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Lock className="size-3" aria-hidden /> Hidden for privacy
                    </dd>
                  </div>
                </dl>
              </div>

              {/* C. Licence Validity */}
              <div className="surface-panel rounded-xl border border-border p-5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                  3 · Validity Timeline
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Activated</dt>
                    <dd className="text-foreground">{fmtDate(match.activatedAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Duration</dt>
                    <dd className="text-foreground">{match.durationLabel}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Expiration</dt>
                    <dd className="text-foreground">{fmtDate(match.expiresAt)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Remaining</dt>
                    <dd className="font-semibold text-gold">
                      {formatRemainingValidity(match.expiresAt, effectiveStatus)}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* D. Rights Information */}
              <div className="surface-panel rounded-xl border border-border p-5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                  4 · Rights & Agreement
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Commercial Release</dt>
                    <dd className="text-foreground">
                      {match.commercialMonetization ? "Permitted" : "Restricted"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Digital Distribution</dt>
                    <dd className="text-foreground">
                      {match.distributionAllowed ? "Permitted" : "Restricted"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Files</dt>
                    <dd className="text-right text-xs text-foreground">{match.formats}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Agreement</dt>
                    <dd className="numeric font-mono text-xs text-gold">{match.agreementVersion}</dd>
                  </div>
                </dl>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 w-full"
                  onClick={() => setAgreementOpen(true)}
                >
                  <FileText className="size-3.5" aria-hidden />
                  Read 16-Section Agreement
                </Button>
              </div>
            </div>

            {/* E. Authentication Mark */}
            <div className="surface-panel flex flex-col items-center justify-between gap-5 rounded-xl border border-gold/30 p-6 sm:flex-row">
              <div className="space-y-1 text-center sm:text-left">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                  <ShieldCheck className="size-4" aria-hidden />
                  5 · Official Electronic Authentication
                </p>
                <p className="text-sm text-muted-foreground">
                  Verified directly against the published TJC OS Verification Register.
                </p>
                {match.statusNote && (
                  <p className="text-xs text-foreground/80">Note: {match.statusNote}</p>
                )}
                <p className="numeric pt-1 text-[0.7rem] text-muted-foreground">
                  Checked on {new Date().toLocaleString()}
                </p>
              </div>
              {currentUrl && (
                <div className="rounded-lg bg-white p-2">
                  <QRCodeSVG value={currentUrl} size={80} bgColor="#ffffff" fgColor="#12100d" />
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <LicenceAgreementDialog
        open={agreementOpen}
        onOpenChange={setAgreementOpen}
        {...(match?.agreementVersion ? { version: match.agreementVersion } : {})}
      />
    </PublicLayout>
  );
}
