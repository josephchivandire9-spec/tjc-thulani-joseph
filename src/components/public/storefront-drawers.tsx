import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  CreditCard,
  FileText,
  Library,
  Lock,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
import { clearFormDraft, loadFormDraft, saveFormDraft } from "@/lib/form-drafts";
import type { LicenseTierId } from "@/types/storefront";

const PAYMENT_METHODS = [
  { id: "card", label: "Card (Visa / Mastercard)" },
  { id: "paypal", label: "PayPal" },
  { id: "apple-pay", label: "Apple Pay / Google Pay" },
  { id: "mobile-money", label: "Mobile Money (EcoCash / M-Pesa)" },
] as const;

interface UnsavedExitBannerProps {
  onSaveDraft: () => void;
  onDiscard: () => void;
  onKeepEditing: () => void;
}

function UnsavedExitBanner({ onSaveDraft, onDiscard, onKeepEditing }: UnsavedExitBannerProps) {
  return (
    <div
      role="alert"
      className="border-t border-amber-500/40 bg-amber-500/10 px-5 py-4 sm:px-6"
    >
      <div className="flex items-start gap-2.5 text-amber-200">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">
            Leave without finishing?
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-amber-200/90">
            Your details have not been submitted yet. Save a draft in this browser so you can pick up right where you left off.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="btn-gold h-9 font-semibold text-gold-foreground"
              onClick={onSaveDraft}
            >
              Save Draft &amp; Exit
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-9 border-amber-500/40 text-foreground hover:bg-amber-500/15"
              onClick={onDiscard}
            >
              Discard &amp; Exit
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-9 text-muted-foreground hover:text-foreground"
              onClick={onKeepEditing}
            >
              Keep Editing
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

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
      <DialogContent className="flex max-h-[90dvh] max-w-4xl flex-col gap-0 overflow-hidden border-border bg-card p-0">
        <div className="shrink-0 border-b border-border px-5 py-4 pr-12 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setAcceptedAgreement(false);
              openBeatLicenseModal(null);
            }}
            className="mb-3 inline-flex h-8 items-center gap-1.5 rounded-md px-2 -ml-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to beats
          </button>
          <DialogHeader>
            <div className="flex items-start gap-4">
              {licenseModalBeat.cover ? (
                <SafeImage
                  src={licenseModalBeat.cover}
                  alt={licenseModalBeat.title}
                  className="size-14 shrink-0 rounded-lg object-cover sm:size-16"
                />
              ) : (
                <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-secondary font-display font-bold text-gold sm:size-16">
                  TJC
                </div>
              )}
              <div className="min-w-0 text-left">
                <p className="numeric font-mono text-xs text-gold/90">{licenseModalBeat.beatCode}</p>
                <DialogTitle className="mt-0.5 font-display text-xl font-bold sm:text-2xl">
                  {licenseModalBeat.title}
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  Prod. by {licenseModalBeat.producer} · {licenseModalBeat.genre} · {licenseModalBeat.mood} · {licenseModalBeat.bpm} BPM · Key {licenseModalBeat.musicalKey}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-5 sm:p-6">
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

        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-border bg-background/80 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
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

  const DRAFT_KEY = "checkout:bag";
  const defaultPayment = PAYMENT_METHODS[0].label;

  const [step, setStep] = useState<"bag" | "checkout" | "done">("bag");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(defaultPayment);
  const [baseline, setBaseline] = useState({ name: "", email: "", paymentMethod: defaultPayment as string });
  const [draftRestored, setDraftRestored] = useState(false);
  const [exitWarningTarget, setExitWarningTarget] = useState<"bag" | "close" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [orderSummary, setOrderSummary] = useState<{
    orderId: string;
    previews: PendingLicensePreview[];
  } | null>(null);

  const subtotalUsd = cart.reduce((sum, item) => sum + item.priceUsd, 0);

  useEffect(() => {
    if (!cartOpen) return;
    const saved = loadFormDraft(DRAFT_KEY);
    if (saved) {
      const nextMethod = saved.paymentMethod || defaultPayment;
      setBuyerName(saved.name);
      setBuyerEmail(saved.email);
      setPaymentMethod(nextMethod);
      setBaseline({ name: saved.name, email: saved.email, paymentMethod: nextMethod });
      setDraftRestored(true);
    } else {
      setBaseline({ name: "", email: "", paymentMethod: defaultPayment });
      setDraftRestored(false);
    }
    setExitWarningTarget(null);
  }, [cartOpen, defaultPayment]);

  const isDirty =
    step === "checkout" &&
    (buyerName !== baseline.name ||
      buyerEmail !== baseline.email ||
      paymentMethod !== baseline.paymentMethod) &&
    Boolean(buyerName.trim() || buyerEmail.trim() || paymentMethod !== defaultPayment);

  function forceClose() {
    setExitWarningTarget(null);
    setCartOpen(false);
    window.setTimeout(() => {
      setStep("bag");
      setFormError(null);
    }, 200);
  }

  function requestExit(target: "bag" | "close") {
    if (step === "checkout" && isDirty) {
      setExitWarningTarget(target);
      return;
    }
    if (target === "bag") {
      setExitWarningTarget(null);
      setFormError(null);
      setStep("bag");
      return;
    }
    forceClose();
  }

  function handleSaveDraftAndExit() {
    saveFormDraft(DRAFT_KEY, { name: buyerName, email: buyerEmail, paymentMethod });
    setBaseline({ name: buyerName, email: buyerEmail, paymentMethod });
    setDraftRestored(true);
    const target = exitWarningTarget ?? "close";
    setExitWarningTarget(null);
    toast.success("Checkout draft saved on this device.");
    if (target === "bag") {
      setStep("bag");
    } else {
      forceClose();
    }
  }

  function handleDiscardAndExit() {
    clearFormDraft(DRAFT_KEY);
    setBuyerName("");
    setBuyerEmail("");
    setPaymentMethod(defaultPayment);
    setBaseline({ name: "", email: "", paymentMethod: defaultPayment });
    setDraftRestored(false);
    const target = exitWarningTarget ?? "close";
    setExitWarningTarget(null);
    if (target === "bag") {
      setStep("bag");
    } else {
      forceClose();
    }
  }

  function resetAndClose(open: boolean) {
    if (open) {
      setCartOpen(true);
      return;
    }
    requestExit("close");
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
    clearFormDraft(DRAFT_KEY);
    setBuyerName("");
    setBuyerEmail("");
    setPaymentMethod(defaultPayment);
    setBaseline({ name: "", email: "", paymentMethod: defaultPayment });
    setDraftRestored(false);
    setExitWarningTarget(null);
    setOrderSummary({ orderId: result.order.orderId, previews: result.licensePreviews });
    setStep("done");
  }

  return (
    <Sheet open={cartOpen} onOpenChange={resetAndClose}>
      <SheetContent
        side="right"
        className="flex h-dvh w-full flex-col gap-0 border-border bg-card p-0 sm:max-w-md"
        onEscapeKeyDown={(e) => {
          if (step === "checkout" && isDirty) {
            e.preventDefault();
            setExitWarningTarget("close");
          }
        }}
        onPointerDownOutside={(e) => {
          if (step === "checkout" && isDirty) {
            e.preventDefault();
            setExitWarningTarget("close");
          }
        }}
      >
        <div className="shrink-0 border-b border-border px-5 py-4 pr-12 sm:px-6">
          <button
            type="button"
            onClick={() => requestExit(step === "checkout" ? "bag" : "close")}
            className="mb-2.5 -ml-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {step === "checkout" ? "Back to bag" : "Back"}
          </button>
          <SheetHeader className="text-left">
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

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6">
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
              {draftRestored && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-gold/30 bg-accent/25 px-3.5 py-2.5 text-xs">
                  <span className="text-foreground/90">Saved draft restored</span>
                  <button
                    type="button"
                    onClick={() => {
                      clearFormDraft(DRAFT_KEY);
                      setBuyerName("");
                      setBuyerEmail("");
                      setPaymentMethod(defaultPayment);
                      setBaseline({ name: "", email: "", paymentMethod: defaultPayment });
                      setDraftRestored(false);
                    }}
                    className="font-semibold text-gold hover:text-gold-soft"
                  >
                    Clear draft
                  </button>
                </div>
              )}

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

        {exitWarningTarget && (
          <UnsavedExitBanner
            onSaveDraft={handleSaveDraftAndExit}
            onDiscard={handleDiscardAndExit}
            onKeepEditing={() => setExitWarningTarget(null)}
          />
        )}

        {step !== "done" && cart.length > 0 && (
          <div className="shrink-0 border-t border-border bg-background/80 p-5 sm:p-6">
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
                <Button type="button" variant="outline" onClick={() => requestExit("bag")}>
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
      <SheetContent side="right" className="flex h-dvh w-full flex-col gap-0 border-border bg-card p-0 sm:max-w-md">
        <div className="shrink-0 border-b border-border px-5 py-4 pr-12 sm:px-6">
          <button
            type="button"
            onClick={() => setLibraryOpen(false)}
            className="mb-2.5 -ml-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back
          </button>
          <SheetHeader className="text-left">
            <SheetTitle className="font-display text-xl font-bold">My TJC Library</SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Saved pending orders, draft license terms, and membership requests awaiting payment gateway confirmation.
            </SheetDescription>
          </SheetHeader>
        </div>

        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain p-5 sm:p-6">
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
  const defaultPayment = PAYMENT_METHODS[0].label;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(defaultPayment);
  const [baseline, setBaseline] = useState({ name: "", email: "", paymentMethod: defaultPayment as string });
  const [draftRestored, setDraftRestored] = useState(false);
  const [showExitWarning, setShowExitWarning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tierId = membershipModal?.tier.id ?? null;
  const draftKey = tierId ? `membership:${tierId}` : null;

  useEffect(() => {
    if (!draftKey) {
      setShowExitWarning(false);
      setError(null);
      return;
    }
    const saved = loadFormDraft(draftKey);
    if (saved) {
      const nextMethod = saved.paymentMethod || defaultPayment;
      setName(saved.name);
      setEmail(saved.email);
      setPaymentMethod(nextMethod);
      setBaseline({ name: saved.name, email: saved.email, paymentMethod: nextMethod });
      setDraftRestored(true);
    } else {
      setName("");
      setEmail("");
      setPaymentMethod(defaultPayment);
      setBaseline({ name: "", email: "", paymentMethod: defaultPayment });
      setDraftRestored(false);
    }
    setShowExitWarning(false);
    setError(null);
  }, [draftKey, defaultPayment]);

  if (!membershipModal) return null;

  const { tier, billing } = membershipModal;
  const priceUsd = billing === "annual" ? tier.annualUsd : tier.monthlyUsd;
  const displayTotal = formatPrice(priceUsd);

  const isDirty =
    (name !== baseline.name ||
      email !== baseline.email ||
      paymentMethod !== baseline.paymentMethod) &&
    Boolean(name.trim() || email.trim() || paymentMethod !== defaultPayment);

  function closeImmediately() {
    setShowExitWarning(false);
    setError(null);
    openMembershipModal(null);
  }

  function requestClose() {
    if (isDirty) {
      setShowExitWarning(true);
      return;
    }
    closeImmediately();
  }

  function handleSaveDraftAndExit() {
    if (draftKey) {
      saveFormDraft(draftKey, { name, email, paymentMethod });
      toast.success(`Saved draft for TJC ${tier.name} on this device.`);
    }
    closeImmediately();
  }

  function handleDiscardAndExit() {
    if (draftKey) clearFormDraft(draftKey);
    setName("");
    setEmail("");
    setPaymentMethod(defaultPayment);
    setBaseline({ name: "", email: "", paymentMethod: defaultPayment });
    setDraftRestored(false);
    closeImmediately();
  }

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
    if (draftKey) clearFormDraft(draftKey);
    setShowExitWarning(false);
    setDraftRestored(false);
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
    <Dialog
      open={Boolean(membershipModal)}
      onOpenChange={(open) => {
        if (!open) requestClose();
      }}
    >
      <DialogContent
        className="flex max-h-[90dvh] max-w-lg flex-col gap-0 overflow-hidden border-border bg-card p-0"
        onEscapeKeyDown={(e) => {
          if (isDirty) {
            e.preventDefault();
            setShowExitWarning(true);
          }
        }}
        onPointerDownOutside={(e) => {
          if (isDirty) {
            e.preventDefault();
            setShowExitWarning(true);
          }
        }}
      >
        {/* Sticky header with visible Back button */}
        <div className="shrink-0 border-b border-border px-5 py-4 pr-12 sm:px-6">
          <button
            type="button"
            onClick={requestClose}
            className="mb-2.5 -ml-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            Back to plans
          </button>
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-xl font-bold sm:text-2xl">
              Request TJC {tier.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground sm:text-sm">
              {tier.tagline || "Supporter tier"} ({billing === "annual" ? "Billed annually" : "Billed monthly"})
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Scrollable form body */}
        <form
          id="tjc-membership-form"
          onSubmit={submit}
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 sm:p-6"
        >
          {draftRestored && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-gold/30 bg-accent/25 px-3.5 py-2.5 text-xs">
              <span className="text-foreground/90">Saved draft restored</span>
              <button
                type="button"
                onClick={() => {
                  if (draftKey) clearFormDraft(draftKey);
                  setName("");
                  setEmail("");
                  setPaymentMethod(defaultPayment);
                  setBaseline({ name: "", email: "", paymentMethod: defaultPayment });
                  setDraftRestored(false);
                }}
                className="font-semibold text-gold hover:text-gold-soft"
              >
                Clear draft
              </button>
            </div>
          )}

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
        </form>

        {/* Inline unsaved-changes confirmation */}
        {showExitWarning && (
          <UnsavedExitBanner
            onSaveDraft={handleSaveDraftAndExit}
            onDiscard={handleDiscardAndExit}
            onKeepEditing={() => setShowExitWarning(false)}
          />
        )}

        {/* Sticky action footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-background/80 px-5 py-3.5 sm:justify-end sm:px-6">
          <Button type="button" variant="outline" onClick={requestClose}>
            Back
          </Button>
          <Button
            type="submit"
            form="tjc-membership-form"
            className="btn-gold flex-1 font-semibold text-gold-foreground sm:flex-initial"
          >
            Save Pending Request
          </Button>
        </div>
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
