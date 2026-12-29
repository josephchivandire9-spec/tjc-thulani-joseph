import { useState } from "react";
import {
  Check,
  Clock,
  CreditCard,
  FileText,
  Library,
  Lock,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SafeImage } from "@/components/public/home/safe-image";
import { CurrencySwitcher } from "@/components/public/currency-switcher";
import { LicenceAgreementDialog } from "@/components/public/licence-agreement-dialog";
import { LicenceCertificate } from "@/components/public/licence-certificate";
import { usePublicVerificationIndex } from "@/hooks/use-storefront-data";
import { CURRENT_AGREEMENT_VERSION } from "@/config/licence-agreement";
import { useCurrency } from "@/contexts/currency-context";
import { useStorefront, type PendingLicensePreview } from "@/contexts/storefront-context";
import type { LicenseTierId } from "@/types/storefront";

const PAYMENT_METHODS = [
  { id: "card", label: "Card (Visa / Mastercard)" },
  { id: "paypal", label: "PayPal" },
  { id: "apple-pay", label: "Apple Pay / Google Pay" },
  { id: "mobile-money", label: "Mobile Money (EcoCash / M-Pesa)" },
] as const;

/* ============================================================
   1. BEAT LICENSE PICKER MODAL (4 Tiers: Basic / Premium / Unlimited / Exclusive)
   ============================================================ */
function BeatLicenseModal() {
  const { licenseModalBeat, openBeatLicenseModal, addBeatToCart, hasPendingBeatOrder } = useStorefront();
  const { formatPrice, formatUsd, currencyCode } = useCurrency();
  const { entries: publicLicences } = usePublicVerificationIndex();
  const [selectedId, setSelectedId] = useState<LicenseTierId>("premium");
  const [acceptedAgreement, setAcceptedAgreement] = useState(false);
  const [agreementOpen, setAgreementOpen] = useState(false);

  if (!licenseModalBeat) return null;

  const selectedTier =
    licenseModalBeat.licenses.find((l) => l.id === selectedId) ?? licenseModalBeat.licenses[0]!;
  const pendingOrder = hasPendingBeatOrder(licenseModalBeat.id);

  const priorNonExclusiveCount = publicLicences.filter(
    (entry) =>
      entry.beatId === licenseModalBeat.beatCode &&
      entry.category === "non_exclusive" &&
      entry.status !== "refunded" &&
      entry.status !== "revoked",
  ).length;

  return (
    <Dialog
      open={Boolean(licenseModalBeat)}
      onOpenChange={(open) => {
        if (!open) {
          setAcceptedAgreement(false);
          openBeatLicenseModal(null);
        }
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto border-border bg-card p-0">
        <div className="border-b border-border p-6">
          <DialogHeader>
            <div className="flex items-start gap-4">
              {licenseModalBeat.cover ? (
                <SafeImage
                  src={licenseModalBeat.cover}
                  alt={licenseModalBeat.title}
                  className="size-16 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-secondary font-display font-bold text-gold">
                  TJC
                </div>
              )}
              <div className="min-w-0 text-left">
                <p className="numeric font-mono text-xs text-gold/90">{licenseModalBeat.beatCode}</p>
                <DialogTitle className="mt-0.5 font-display text-2xl font-bold">
                  {licenseModalBeat.title}
                </DialogTitle>
                <DialogDescription className="mt-1 text-sm text-muted-foreground">
                  Prod. by {licenseModalBeat.producer} · {licenseModalBeat.genre} · {licenseModalBeat.mood} · {licenseModalBeat.bpm} BPM · Key {licenseModalBeat.musicalKey}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="space-y-6 p-6">
          {pendingOrder && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
              You already have a pending license request for this beat. Adding another tier updates your checkout bag preview.
            </div>
          )}

          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">Choose your licence package</p>
              <CurrencySwitcher compact />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {licenseModalBeat.licenses.map((tier) => {
                const active = tier.id === selectedTier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedId(tier.id)}
                    className={`flex flex-col rounded-lg border p-4 text-left transition-colors ${
                      active
                        ? "border-gold bg-accent/50"
                        : "border-border bg-background/60 hover:border-gold/40"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-base font-bold text-foreground">
                        {tier.name}
                      </span>
                      {tier.recommended && (
                        <span className="text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-gold">
                          Popular
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[0.65rem] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                      {tier.category === "exclusive" ? "Exclusive" : "Non-Exclusive"} · {tier.durationLabel}
                    </p>
                    <p className="numeric mt-2 font-mono text-xl font-bold text-gold tabular-nums">
                      {formatPrice(tier.priceUsd)}
                    </p>
                    {currencyCode !== "USD" && (
                      <p className="numeric mt-0.5 text-xs text-muted-foreground tabular-nums">
                        Base {formatUsd(tier.priceUsd)}
                      </p>
                    )}
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{tier.formats}</p>
                    <p className="mt-1 text-xs text-foreground/80">{tier.distributionLimit}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedTier.category === "exclusive" && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
              <strong>Exclusive Licence Disclosure (Prior-Buyer Protection):</strong>{" "}
              {priorNonExclusiveCount > 0
                ? `${priorNonExclusiveCount} existing non-exclusive licence${priorNonExclusiveCount === 1 ? " is" : "s are"} currently active on TJC OS for this beat. Those earlier buyers retain their previously granted rights. Once this Exclusive licence is issued, all new non-exclusive sales stop immediately.`
                : "No active prior non-exclusive licences are currently recorded for this beat. Once this Exclusive licence is issued, the beat is removed from new sales."}
            </div>
          )}

          <div className="rounded-lg border border-border bg-background/60 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold">
                  {selectedTier.name} Licence terms · {selectedTier.durationLabel}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Includes a permanent QR-verified certificate once payment clears and TJC OS issues your licence.
                </p>
              </div>
              <p className="numeric font-mono text-2xl font-bold text-gold tabular-nums">
                {formatPrice(selectedTier.priceUsd)}
              </p>
            </div>

            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {selectedTier.rights.map((right) => (
                <li key={right} className="flex items-start gap-2.5 text-sm text-foreground/90">
                  <Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />
                  <span>{right}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* 16-Section Agreement Review & Acceptance */}
          <div className="space-y-3 rounded-lg border border-border bg-card/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Agreement Version: <span className="numeric font-mono text-gold">{CURRENT_AGREEMENT_VERSION}</span>
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAgreementOpen(true)}
              >
                <FileText className="size-3.5" aria-hidden />
                Review 16-Section Agreement
              </Button>
            </div>
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-foreground/90">
              <Checkbox
                checked={acceptedAgreement}
                onCheckedChange={(c) => setAcceptedAgreement(c === true)}
                className="mt-0.5"
              />
              <span>
                I have reviewed and agree to the <strong>TJC OS Music Licensing Agreement ({CURRENT_AGREEMENT_VERSION})</strong>, including producer credit (<em>Produced by TJC Thulani Joseph · Licensed through TJC OS</em>) and validity duration terms.
              </span>
            </label>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              variant="outline"
              onClick={() => {
                setAcceptedAgreement(false);
                openBeatLicenseModal(null);
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={!acceptedAgreement}
              className="btn-gold font-semibold text-gold-foreground disabled:opacity-50"
              onClick={() => {
                addBeatToCart(licenseModalBeat, selectedTier);
                setAcceptedAgreement(false);
              }}
            >
              Add {selectedTier.name} Licence — {formatPrice(selectedTier.priceUsd)}
            </Button>
          </div>
        </div>
      </DialogContent>

      <LicenceAgreementDialog open={agreementOpen} onOpenChange={setAgreementOpen} />
    </Dialog>
  );
}

/* ============================================================
   2. CART & CHECKOUT DRAWER (Payment Pending Mode)
   ============================================================ */
function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    removeFromCart,
    submitPendingOrder,
    openLicensePreview,
    setLibraryOpen,
  } = useStorefront();
  const { formatPrice, formatUsd, currencyCode } = useCurrency();

  const [step, setStep] = useState<"bag" | "checkout" | "done">("bag");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0].label);
  const [formError, setFormError] = useState<string | null>(null);
  const [orderSummary, setOrderSummary] = useState<{
    orderId: string;
    previews: PendingLicensePreview[];
  } | null>(null);

  const subtotalUsd = cart.reduce((sum, item) => sum + item.priceUsd, 0);

  function resetAndClose(open: boolean) {
    setCartOpen(open);
    if (!open) {
      window.setTimeout(() => {
        setStep("bag");
        setFormError(null);
      }, 200);
    }
  }

  function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!buyerName.trim() || buyerName.trim().length < 2) {
      setFormError("Enter your full name for your order reference and draft license terms.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())) {
      setFormError("Enter a valid email address.");
      return;
    }
    setFormError(null);
    const result = submitPendingOrder({
      buyerName: buyerName.trim(),
      buyerEmail: buyerEmail.trim(),
      paymentMethod,
      currencyCode,
      displayTotal: formatPrice(subtotalUsd),
    });
    setOrderSummary({ orderId: result.order.orderId, previews: result.licensePreviews });
    setStep("done");
  }

  return (
    <Sheet open={cartOpen} onOpenChange={resetAndClose}>
      <SheetContent side="right" className="flex w-full flex-col border-border bg-card p-0 sm:max-w-md">
        <div className="border-b border-border p-6">
          <SheetHeader>
            <SheetTitle className="font-display text-xl font-bold">
              {step === "bag" ? "Your Bag" : step === "checkout" ? "Checkout Preview" : "Payment Pending"}
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              {step === "done"
                ? "Awaiting live payment gateway integration — no charge was made."
                : `Prices shown in ${currencyCode} · Converted from USD base pricing.`}
            </SheetDescription>
          </SheetHeader>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === "bag" && (
            <>
              {cart.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-display text-lg font-semibold text-foreground">Your bag is empty</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Stream published songs free, or add a download or beat license to preview checkout.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {cart.map((item) => (
                    <li key={item.id} className="flex items-start gap-3 py-4 first:pt-0">
                      {item.cover ? (
                        <SafeImage
                          src={item.cover}
                          alt={item.title}
                          className="size-14 shrink-0 rounded-md object-cover"
                        />
                      ) : (
                        <div className="grid size-14 shrink-0 place-items-center rounded-md bg-secondary text-xs font-bold text-gold">
                          TJC
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-sm font-semibold text-foreground">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</p>
                        <p className="numeric mt-2 font-mono text-sm font-semibold text-gold tabular-nums">
                          {formatPrice(item.priceUsd)}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${item.title}`}
                        onClick={() => removeFromCart(item.id)}
                        className="rounded-md p-2 text-muted-foreground transition-colors hover:text-destructive"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {step === "checkout" && (
            <form id="tjc-checkout-form" onSubmit={handleSubmitOrder} className="space-y-5">
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                <p className="text-xs leading-relaxed text-amber-200">
                  Live payments are not connected yet. Submitting creates a <strong>Payment Pending</strong> order reference in My Library without charging any card or unlocking unpaid downloads.
                </p>
              </div>

              <div>
                <Label htmlFor="checkout-name">Full name (appears on draft license)</Label>
                <Input
                  id="checkout-name"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="e.g. Tendai Moyo"
                  className="mt-2"
                  required
                />
              </div>

              <div>
                <Label htmlFor="checkout-email">Email address</Label>
                <Input
                  id="checkout-email"
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-2"
                  required
                />
              </div>

              <div>
                <p className="mb-2 text-sm font-medium">Preferred payment method</p>
                <div className="space-y-2">
                  {PAYMENT_METHODS.map((pm) => {
                    const active = paymentMethod === pm.label;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.label)}
                        className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                          active
                            ? "border-gold bg-accent/50 text-foreground"
                            : "border-border bg-background/40 text-muted-foreground hover:border-gold/40"
                        }`}
                      >
                        <CreditCard className="size-4 shrink-0 text-gold" aria-hidden />
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && <p className="text-xs text-destructive">{formError}</p>}
            </form>
          )}

          {step === "done" && orderSummary && (
            <div className="space-y-5">
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-5">
                <div className="flex items-center gap-2 text-amber-400">
                  <Clock className="size-5" aria-hidden />
                  <span className="text-sm font-semibold">Payment Pending</span>
                </div>
                <p className="mt-2 font-display text-xl font-bold">
                  Ref <span className="numeric font-mono">{orderSummary.orderId}</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  No payment was processed yet. Once a live payment provider is connected, completed orders will unlock full downloads and signed licenses automatically.
                </p>
              </div>

              {orderSummary.previews.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">Draft license terms preview</p>
                  {orderSummary.previews.map((cert) => (
                    <button
                      key={cert.licenseId}
                      type="button"
                      onClick={() => {
                        setCartOpen(false);
                        openLicensePreview(cert);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-lg border border-border bg-background/60 p-4 text-left transition-colors hover:border-gold"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-semibold">{cert.beatTitle}</p>
                        <p className="numeric text-xs text-muted-foreground">
                          {cert.tierName} · Pending · {cert.licenseId}
                        </p>
                      </div>
                      <FileText className="size-4 shrink-0 text-gold" aria-hidden />
                    </button>
                  ))}
                </div>
              )}

              <Button
                className="w-full"
                variant="outline"
                onClick={() => {
                  resetAndClose(false);
                  setLibraryOpen(true);
                }}
              >
                <Library className="size-4" aria-hidden />
                View in My Library
              </Button>
            </div>
          )}
        </div>

        {step !== "done" && cart.length > 0 && (
          <div className="border-t border-border bg-background/60 p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">Display currency</span>
              <CurrencySwitcher compact />
            </div>
            <div className="mb-4 flex items-baseline justify-between">
              <span className="text-sm text-muted-foreground">Estimated Total</span>
              <div className="text-right">
                <p className="numeric font-mono text-2xl font-bold text-gold tabular-nums">
                  {formatPrice(subtotalUsd)}
                </p>
                {currencyCode !== "USD" && (
                  <p className="numeric text-xs text-muted-foreground tabular-nums">
                    Base: {formatUsd(subtotalUsd)}
                  </p>
                )}
              </div>
            </div>

            {step === "bag" ? (
              <Button className="btn-gold w-full font-semibold text-gold-foreground" onClick={() => setStep("checkout")}>
                Continue to Checkout Preview
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep("bag")}>
                  Back
                </Button>
                <Button
                  type="submit"
                  form="tjc-checkout-form"
                  className="btn-gold flex-1 font-semibold text-gold-foreground"
                >
                  Save Pending Order
                </Button>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ============================================================
   3. DRAFT LICENCE CERTIFICATE PREVIEW (Archival QR Format — Clearly Marked Pending)
   ============================================================ */
function LicensePreviewModal() {
  const { activeLicensePreview, openLicensePreview } = useStorefront();
  const { formatPrice } = useCurrency();

  if (!activeLicensePreview) return null;

  const cert = activeLicensePreview;

  return (
    <Dialog open={Boolean(activeLicensePreview)} onOpenChange={(open) => !open && openLicensePreview(null)}>
      <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto border-amber-500/40 bg-card p-5 sm:p-7">
        <DialogHeader className="sr-only">
          <DialogTitle>{cert.beatTitle} — Draft Licence Certificate</DialogTitle>
          <DialogDescription>Payment Pending draft preview certificate.</DialogDescription>
        </DialogHeader>
        <LicenceCertificate
          data={{
            mode: "draft",
            licenceId: cert.licenseId,
            beatId: cert.beatCode,
            beatTitle: cert.beatTitle,
            producer: cert.producer,
            buyerName: cert.buyerName,
            buyerEmail: cert.buyerEmail,
            tierName: cert.tierName,
            category: cert.category,
            formats: cert.formats,
            distributionLimit: cert.distributionLimit,
            durationLabel: cert.durationLabel,
            issuedAt: cert.requestedAt,
            expiresAt: null,
            priceDisplay: formatPrice(cert.priceUsd),
            agreementVersion: cert.agreementVersion,
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/* ============================================================
   4. MY LIBRARY DRAWER (Pending Orders & Membership Requests)
   ============================================================ */
function LibraryDrawer() {
  const {
    libraryOpen,
    setLibraryOpen,
    pendingOrders,
    licensePreviews,
    membershipRequests,
    removePendingOrder,
    removeMembershipRequest,
    openLicensePreview,
  } = useStorefront();

  return (
    <Sheet open={libraryOpen} onOpenChange={setLibraryOpen}>
      <SheetContent side="right" className="flex w-full flex-col border-border bg-card p-0 sm:max-w-md">
        <div className="border-b border-border p-6">
          <SheetHeader>
            <SheetTitle className="font-display text-xl font-bold">My TJC Library</SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Saved pending orders, draft license terms, and membership requests awaiting payment gateway confirmation.
            </SheetDescription>
          </SheetHeader>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto p-6">
          {/* Membership Requests */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Membership Requests ({membershipRequests.length})
            </p>
            {membershipRequests.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No membership requests submitted yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {membershipRequests.map((req) => (
                  <li key={req.requestId} className="rounded-lg border border-amber-500/35 bg-background/60 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-base font-bold text-foreground">
                          {req.tierName} ({req.billing})
                        </p>
                        <p className="numeric text-xs text-amber-400">
                          Payment Pending · {req.requestId}
                        </p>
                      </div>
                      <span className="numeric font-mono text-sm font-semibold text-gold">
                        {req.displayTotal}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {req.memberName} · {req.memberEmail}
                    </p>
                    <button
                      type="button"
                      onClick={() => removeMembershipRequest(req.requestId)}
                      className="mt-3 text-xs font-medium text-muted-foreground underline hover:text-destructive"
                    >
                      Remove request
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Pending Orders */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Pending Orders ({pendingOrders.length})
            </p>
            {pendingOrders.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                No pending orders yet. Add a song download or beat license to preview checkout.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {pendingOrders.map((order) => (
                  <li key={order.orderId} className="rounded-lg border border-border bg-background/60 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="numeric font-mono text-sm font-semibold text-foreground">
                          {order.orderId}
                        </p>
                        <p className="text-xs text-amber-400">Payment Pending</p>
                      </div>
                      <span className="numeric font-mono text-sm font-semibold text-gold">
                        {order.displayTotal}
                      </span>
                    </div>
                    <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                      {order.items.map((item) => (
                        <li key={item.id}>• {item.title} ({item.kind === "beat" ? item.licenseName : "Download"})</li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => removePendingOrder(order.orderId)}
                      className="mt-3 text-xs font-medium text-muted-foreground underline hover:text-destructive"
                    >
                      Remove pending order
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Draft License Terms */}
          {licensePreviews.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                Draft License Previews ({licensePreviews.length})
              </p>
              <ul className="mt-3 space-y-2.5">
                {licensePreviews.map((cert) => (
                  <li key={cert.licenseId} className="rounded-lg border border-border bg-background/60 p-3.5">
                    <p className="truncate font-display text-sm font-semibold">{cert.beatTitle}</p>
                    <p className="numeric text-xs text-muted-foreground">
                      {cert.tierName} · Pending · {cert.licenseId}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-2.5 gap-1.5"
                      onClick={() => openLicensePreview(cert)}
                    >
                      <FileText className="size-3.5" aria-hidden />
                      View Draft Terms
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ============================================================
   5. MEMBERSHIP REQUEST MODAL (Payment Pending)
   ============================================================ */
function MembershipModal() {
  const { membershipModal, openMembershipModal, submitMembershipRequest, setLibraryOpen } = useStorefront();
  const { formatPrice, formatUsd, currencyCode } = useCurrency();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS[0].label);
  const [error, setError] = useState<string | null>(null);

  if (!membershipModal) return null;

  const { tier, billing } = membershipModal;
  const priceUsd = billing === "annual" ? tier.annualUsd : tier.monthlyUsd;
  const displayTotal = formatPrice(priceUsd);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Enter your name to save this membership request.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setError(null);
    submitMembershipRequest({
      tier,
      billing,
      memberName: name.trim(),
      memberEmail: email.trim(),
      paymentMethod,
      currencyCode,
      displayTotal,
    });
    setLibraryOpen(true);
  }

  return (
    <Dialog open={Boolean(membershipModal)} onOpenChange={(open) => !open && openMembershipModal(null)}>
      <DialogContent className="max-w-lg border-border bg-card">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-bold">
            Request TJC {tier.name}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {tier.tagline || "Supporter tier"} ({billing === "annual" ? "Billed annually" : "Billed monthly"})
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="mt-2 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Display currency</span>
            <CurrencySwitcher compact />
          </div>
          <div className="flex items-baseline justify-between rounded-lg border border-gold/30 bg-accent/40 p-4">
            <span className="text-sm font-medium text-foreground">Quoted fee</span>
            <div className="text-right">
              <p className="numeric font-mono text-2xl font-bold text-gold tabular-nums">
                {displayTotal}
                <span className="font-sans text-xs font-normal text-muted-foreground">
                  /{billing === "annual" ? "yr" : "mo"}
                </span>
              </p>
              {currencyCode !== "USD" && (
                <p className="numeric text-xs text-muted-foreground tabular-nums">
                  Base: {formatUsd(priceUsd)}
                </p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="member-name">Full name</Label>
            <Input
              id="member-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5"
              required
            />
          </div>

          <div>
            <Label htmlFor="member-email">Email address</Label>
            <Input
              id="member-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5"
              required
            />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Preferred payment method</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.label)}
                  className={`rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                    paymentMethod === pm.label
                      ? "border-gold bg-accent/50 text-foreground"
                      : "border-border bg-background/40 text-muted-foreground hover:border-gold/40"
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <p className="flex items-start gap-2 text-xs text-amber-200">
            <Lock className="mt-0.5 size-3.5 shrink-0 text-amber-400" aria-hidden />
            Live billing is not connected yet. This saves your request as Payment Pending without charging you.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => openMembershipModal(null)}>
              Cancel
            </Button>
            <Button type="submit" className="btn-gold font-semibold text-gold-foreground">
              Save Pending Request
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StorefrontOverlays() {
  return (
    <>
      <BeatLicenseModal />
      <CartDrawer />
      <LicensePreviewModal />
      <LibraryDrawer />
      <MembershipModal />
    </>
  );
}
