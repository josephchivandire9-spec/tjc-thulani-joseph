import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LicenceAgreementDialog } from "@/components/public/licence-agreement-dialog";
import {
  CURRENT_AGREEMENT_VERSION,
  OFFICIAL_CREDIT_TEXT,
  PLATFORM_IDENTITY,
  PRODUCER_IDENTITY,
  type EffectiveLicenceStatus,
} from "@/config/licence-agreement";

export interface CertificateDisplayData {
  mode: "draft" | "issued";
  licenceId: string;
  beatId?: string;
  beatTitle: string;
  producer?: string;
  platform?: string;
  buyerName: string;
  buyerEmail?: string;
  tierName: string;
  category: "non_exclusive" | "exclusive";
  formats: string;
  distributionLimit: string;
  durationLabel: string;
  issuedAt: string;
  expiresAt?: string | null;
  status?: EffectiveLicenceStatus;
  priceDisplay?: string;
  agreementVersion?: string;
  priorNonExclusiveCount?: number;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "Perpetual (No expiry)";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
}

export function LicenceCertificate({
  data,
  showPrice = true,
  showEmail = true,
}: {
  data: CertificateDisplayData;
  showPrice?: boolean;
  showEmail?: boolean;
}) {
  const [agreementOpen, setAgreementOpen] = useState(false);

  const isIssued = data.mode === "issued";
  const agreementVersion = data.agreementVersion || CURRENT_AGREEMENT_VERSION;
  const producer = data.producer || PRODUCER_IDENTITY;
  const platform = data.platform || PLATFORM_IDENTITY;

  const verifyUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/verify?id=${encodeURIComponent(data.licenceId)}`
      : `/verify?id=${encodeURIComponent(data.licenceId)}`;

  const copyId = () => {
    void navigator.clipboard?.writeText(data.licenceId);
    toast.success("Licence reference copied");
  };

  return (
    <div className="space-y-4">
      {/* Crisp print/PDF-ready archival certificate paper */}
      <article className="relative overflow-hidden rounded-xl border-2 border-[#c8a24a] bg-[#faf8f2] p-6 text-[#1a1814] shadow-2xl print:rounded-none print:border print:shadow-none sm:p-10">
        {/* Inner decorative gold hairline border */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-3 rounded-lg border border-[#c8a24a]/45"
        />

        {/* Draft watermark when not officially issued */}
        {!isIssued && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden"
          >
            <span className="-rotate-24 select-none text-center font-display text-4xl font-black uppercase tracking-[0.2em] text-amber-600/12 sm:text-6xl">
              Payment Pending · Draft
            </span>
          </div>
        )}

        <div className="relative space-y-6">
          {/* Header Row */}
          <div className="flex flex-col justify-between gap-4 border-b border-[#c8a24a]/40 pb-5 sm:flex-row sm:items-start">
            <div>
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.28em] text-[#8c6b1f]">
                {platform} · Official Licensing Authority
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#12100d] sm:text-3xl">
                Music Licence Certificate
              </h2>
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-[#5c5344]">
                {data.category === "exclusive"
                  ? "Official Exclusive Beat Licence"
                  : `Official Non-Exclusive ${data.tierName} Licence`}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-start sm:items-end">
              {isIssued ? (
                data.status === "valid" || data.status === "expiring_soon" || !data.status ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    Officially Issued
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-700/30 bg-rose-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-rose-800">
                    <ShieldAlert className="size-3.5" aria-hidden />
                    Status: {data.status.replace("_", " ")}
                  </span>
                )
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-700/30 bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-amber-800">
                  <Clock className="size-3.5" aria-hidden />
                  Draft · Payment Pending
                </span>
              )}
              <button
                type="button"
                onClick={copyId}
                className="numeric mt-2 inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#12100d] hover:text-[#8c6b1f]"
              >
                {data.licenceId}
                <Copy className="size-3 print:hidden" aria-hidden />
              </button>
            </div>
          </div>

          {/* Licensed To */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-[#6d6250]">
                Licensed To
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-[#12100d]">
                {data.buyerName}
              </p>
              {showEmail && data.buyerEmail && (
                <p className="text-xs text-[#5c5344]">{data.buyerEmail}</p>
              )}
            </div>
            {showPrice && data.priceDisplay && (
              <div className="text-left sm:text-right">
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-[#6d6250]">
                  {isIssued ? "Authorised Fee" : "Quoted Fee"}
                </p>
                <p className="numeric mt-1 font-mono text-2xl font-bold text-[#8c6b1f]">
                  {data.priceDisplay}
                </p>
              </div>
            )}
          </div>

          {/* Details Grid */}
          <div className="grid gap-4 rounded-lg border border-[#c8a24a]/35 bg-white/80 p-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                Beat / Track Title
              </p>
              <p className="mt-1 font-display font-bold text-[#12100d]">{data.beatTitle}</p>
            </div>
            {data.beatId && (
              <div>
                <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                  Catalog Beat ID
                </p>
                <p className="numeric mt-1 font-mono font-semibold text-[#12100d]">{data.beatId}</p>
              </div>
            )}
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                Producer (Artist)
              </p>
              <p className="mt-1 font-semibold text-[#12100d]">{producer}</p>
            </div>
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                Licence Package
              </p>
              <p className="mt-1 font-semibold text-[#12100d]">
                {data.tierName} ({data.category === "exclusive" ? "Exclusive" : "Non-Exclusive"})
              </p>
            </div>
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                Date Issued
              </p>
              <p className="mt-1 font-medium text-[#12100d]">{fmtDate(data.issuedAt)}</p>
            </div>
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                Validity & Expiry
              </p>
              <p className="mt-1 font-medium text-[#12100d]">
                {data.durationLabel} · {fmtDate(data.expiresAt ?? null)}
              </p>
            </div>
            <div className="sm:col-span-2 lg:col-span-2">
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                Authorised Files & Scope
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#3a342a]">
                {data.formats} · {data.distributionLimit}
              </p>
            </div>
            <div>
              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-[#6d6250]">
                Agreement Version
              </p>
              <p className="numeric mt-1 font-mono text-xs font-semibold text-[#12100d]">
                {agreementVersion}
              </p>
            </div>
          </div>

          {/* Prior non-exclusive disclosure for Exclusive certificates */}
          {data.category === "exclusive" && (
            <div className="rounded-lg border border-amber-700/25 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
              <strong>Prior Licence Disclosure:</strong>{" "}
              {data.priorNonExclusiveCount && data.priorNonExclusiveCount > 0
                ? `${data.priorNonExclusiveCount} earlier non-exclusive licence${data.priorNonExclusiveCount === 1 ? " was" : "s were"} issued before this Exclusive agreement and remain valid under their original terms. All new non-exclusive sales are halted.`
                : "No earlier non-exclusive licences are recorded on TJC OS for this beat. All future non-exclusive sales are halted."}
            </div>
          )}

          {/* Required Credit */}
          <p className="text-xs text-[#4b4336]">
            <strong>Required Producer Credit:</strong> {OFFICIAL_CREDIT_TEXT}
          </p>

          {/* Electronic Authentication Seal & QR Code */}
          <div className="flex flex-col justify-between gap-6 border-t border-[#c8a24a]/40 pt-5 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-[#8c6b1f]">
                <ShieldCheck className="size-5" aria-hidden />
                <span className="font-display text-sm font-bold uppercase tracking-[0.14em]">
                  {isIssued ? "Electronically Authenticated" : "Illustrative Draft Preview"}
                </span>
              </div>
              <p className="max-w-md text-[0.72rem] leading-relaxed text-[#5c5344]">
                {isIssued
                  ? "This certificate is electronically stamped by TJC OS. Authenticity is backed by a permanent verification record — scan the QR code or verify the Licence ID online."
                  : "Not yet valid as an issued licence. Complete payment clearance to receive a permanent unique TJC-LIC reference backed by the TJC OS Verification Portal."}
              </p>
              <div className="pt-1 font-display text-lg italic text-[#12100d]">
                {platform} · {producer}
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-center gap-1.5 rounded-lg border border-[#c8a24a]/40 bg-white p-2.5">
              <QRCodeSVG
                value={verifyUrl}
                size={92}
                bgColor="#ffffff"
                fgColor="#12100d"
                level="M"
              />
              <span className="text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-[#5c5344]">
                Scan to Verify
              </span>
            </div>
          </div>
        </div>
      </article>

      {/* Actions below certificate (hidden in print) */}
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button variant="outline" size="sm" onClick={() => setAgreementOpen(true)}>
          <FileText className="size-4" aria-hidden />
          View 16-Section Agreement ({agreementVersion})
        </Button>

        <div className="flex flex-wrap gap-2">
          {isIssued && (
            <Button asChild variant="outline" size="sm">
              <Link to="/verify" search={{ id: data.licenceId }}>
                <ExternalLink className="size-4" aria-hidden />
                Verify Online
              </Link>
            </Button>
          )}
          <Button size="sm" className="btn-gold font-semibold text-gold-foreground" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden />
            Print / Save PDF
          </Button>
        </div>
      </div>

      <LicenceAgreementDialog
        open={agreementOpen}
        onOpenChange={setAgreementOpen}
        version={agreementVersion}
      />
    </div>
  );
}
