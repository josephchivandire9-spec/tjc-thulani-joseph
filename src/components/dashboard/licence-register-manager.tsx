import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  Copy,
  ExternalLink,
  History,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { LicenceCertificate } from "@/components/public/licence-certificate";
import { useAuth } from "@/contexts/auth-context";
import { usePublishedLicenseTemplates } from "@/hooks/use-storefront-data";
import {
  computeEffectiveLicenceStatus,
  formatRemainingValidity,
  type EffectiveLicenceStatus,
} from "@/config/licence-agreement";
import { issueOfficialLicence, updateLicenceStatus } from "@/lib/licence-register-service";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import {
  LICENCE_REGISTER_SLUG,
  LICENCE_VERIFY_INDEX_SLUG,
  isBeatRecord,
  readLicenceRegister,
  recordToBeat,
  type IssuedLicenceRecord,
  type LicenseTierId,
} from "@/types/storefront";

const STATUS_BADGE: Record<EffectiveLicenceStatus, string> = {
  valid: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  expiring_soon: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  expired: "border-zinc-500/40 bg-zinc-500/10 text-zinc-300",
  suspended: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  revoked: "border-rose-500/40 bg-rose-500/10 text-rose-300",
  refunded: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

const EDITABLE_STATUSES: Array<{ value: EffectiveLicenceStatus; label: string }> = [
  { value: "valid", label: "Valid / Active" },
  { value: "suspended", label: "Suspended" },
  { value: "revoked", label: "Revoked / Terminated" },
  { value: "refunded", label: "Refunded / Inactive" },
  { value: "expired", label: "Expired" },
];

export function LicenceRegisterManager() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { templates } = usePublishedLicenseTemplates();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<IssuedLicenceRecord | null>(null);
  const [certRecord, setCertRecord] = useState<IssuedLicenceRecord | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);

  // Status update draft inside detail modal
  const [nextStatus, setNextStatus] = useState<EffectiveLicenceStatus>("suspended");
  const [statusReason, setStatusReason] = useState("");

  // Manual issuance form state
  const [selectedBeatRecordId, setSelectedBeatRecordId] = useState<string>("");
  const [manualBeatTitle, setManualBeatTitle] = useState("");
  const [manualBeatCode, setManualBeatCode] = useState("");
  const [tierId, setTierId] = useState<LicenseTierId>("basic");
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [priceUsd, setPriceUsd] = useState("29");
  const [currencyCode, setCurrencyCode] = useState("USD");
  const [paymentRef, setPaymentRef] = useState("");

  const registerQuery = useQuery({
    queryKey: ["licence-register-private"],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("site_configuration")
        .list({ perPage: 50, orderBy: "updated_at", ascending: false });
      if (result.error) throw new Error(result.error.message);
      const record =
        result.data.items.find(
          (i) => i.slug === LICENCE_REGISTER_SLUG && i.deleted_at === null,
        ) ?? null;
      return readLicenceRegister(record);
    },
  });

  const beatsQuery = useQuery({
    queryKey: ["content", "songs"],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("songs")
        .list({ perPage: 100, orderBy: "updated_at" });
      if (result.error) return [];
      return result.data.items.filter((i) => isBeatRecord(i)).map((item) => recordToBeat(item));
    },
  });

  const records = useMemo(() => registerQuery.data ?? [], [registerQuery.data]);
  const availableBeats = beatsQuery.data ?? [];

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["licence-register-private"] });
    void queryClient.invalidateQueries({
      queryKey: ["public-site-config", LICENCE_VERIFY_INDEX_SLUG],
    });
    void queryClient.invalidateQueries({ queryKey: ["content", "songs"] });
    void queryClient.invalidateQueries({ queryKey: ["home", "songs"] });
  };

  const issueMutation = useMutation({
    mutationFn: async () => {
      const pickedBeat = availableBeats.find((b) => b.id === selectedBeatRecordId) ?? null;
      const tier =
        pickedBeat?.licenses.find((l) => l.id === tierId) ??
        templates.find((t) => t.id === tierId) ??
        templates[0];
      const finalPrice = Number(priceUsd) || tier.priceUsd;
      return issueOfficialLicence({
        beatId: pickedBeat?.beatCode ?? (manualBeatCode.trim() || "TJC-BEAT-CUSTOM"),
        ...(pickedBeat ? { beatRecordId: pickedBeat.id } : {}),
        beatTitle: pickedBeat?.title ?? manualBeatTitle.trim(),
        ...(pickedBeat?.producer ? { producer: pickedBeat.producer } : {}),
        tierId: tier.id,
        tierName: tier.name,
        category: tier.category,
        durationMonths: tier.durationMonths,
        formats: tier.formats,
        distributionLimit: tier.distributionLimit,
        commercialMonetization: tier.commercialMonetization,
        distributionAllowed: tier.distributionAllowed,
        buyerName,
        buyerEmail,
        priceUsd: finalPrice,
        currencyCode,
        displayTotal: `${currencyCode} ${finalPrice.toFixed(2)}`,
        paymentReference: paymentRef || "MANUAL-ISSUED",
        actor: session?.user.displayName || "TJC OS Admin",
      });
    },
    onSuccess: (created) => {
      invalidateAll();
      setIssueOpen(false);
      setBuyerName("");
      setBuyerEmail("");
      setPaymentRef("");
      setCertRecord(created);
      toast.success(`Issued official licence ${created.licenceId}`);
    },
    onError: (err: Error) => toast.error("Could not issue licence", { description: err.message }),
  });

  const statusMutation = useMutation({
    mutationFn: async (record: IssuedLicenceRecord) =>
      updateLicenceStatus({
        licenceId: record.licenceId,
        newStatus: nextStatus,
        reason: statusReason,
        actor: session?.user.displayName || "TJC OS Admin",
      }),
    onSuccess: (updated) => {
      invalidateAll();
      setSelected(updated);
      setStatusReason("");
      toast.success(`Updated ${updated.licenceId} to ${updated.status.replace("_", " ")}`);
    },
    onError: (err: Error) => toast.error("Status update failed", { description: err.message }),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      const effective = computeEffectiveLicenceStatus(rec.status, rec.expiresAt);
      if (statusFilter !== "all" && effective !== statusFilter) return false;
      if (!q) return true;
      return [
        rec.licenceId,
        rec.internalRecordNumber,
        rec.beatId,
        rec.beatTitle,
        rec.buyerName,
        rec.buyerEmail,
        rec.orderReference,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [records, search, statusFilter]);

  const activeBeatCode =
    availableBeats.find((b) => b.id === selectedBeatRecordId)?.beatCode ?? manualBeatCode.trim();
  const priorNonExclusiveCount = activeBeatCode
    ? records.filter(
        (r) =>
          r.beatId === activeBeatCode &&
          r.category === "non_exclusive" &&
          r.status !== "revoked" &&
          r.status !== "refunded",
      ).length
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">Licensing · Zero SQL</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Licence Register</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Private internal register of every issued licence, buyer record, payment reference, and immutable audit trail. Public <code>/verify</code> reads only a privacy-masked projection.
          </p>
        </div>
        <Button className="rounded-full" onClick={() => setIssueOpen(true)}>
          <Plus className="size-4" aria-hidden />
          Issue Licence
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Licence ID, Beat ID, name, email, or order ref…"
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="valid">Valid</SelectItem>
            <SelectItem value="expiring_soon">Expiring Soon</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
            <SelectItem value="revoked">Revoked</SelectItem>
            <SelectItem value="refunded">Refunded</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {registerQuery.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : registerQuery.error ? (
        <Card className="surface-panel border-border">
          <CardContent className="p-6 text-sm text-muted-foreground">
            {registerQuery.error instanceof Error ? registerQuery.error.message : "Could not load licence register."}
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="surface-panel border-border">
          <CardContent className="p-10 text-center">
            <Award className="mx-auto size-9 text-gold" aria-hidden />
            <h2 className="mt-4 font-display text-lg font-semibold">
              {records.length === 0 ? "No official licences issued yet" : "No matching licences"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {records.length === 0
                ? "Issue licences directly from verified orders inside Orders & Requests or click Issue Licence above."
                : "Try a different search term or status filter."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="surface-panel border-border">
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base font-medium">
              <span>Issued Records ({filtered.length})</span>
              <span className="text-xs font-normal text-muted-foreground">
                Permanent IDs are never reused
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {filtered.map((rec) => {
                const eff = computeEffectiveLicenceStatus(rec.status, rec.expiresAt);
                return (
                  <li key={rec.licenceId} className="flex flex-wrap items-start gap-4 py-4 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => {
                        setSelected(rec);
                        setNextStatus(rec.status);
                        setStatusReason("");
                      }}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="numeric font-mono text-xs font-semibold text-gold">
                          {rec.licenceId}
                        </span>
                        <span className="numeric rounded bg-secondary px-1.5 py-0.5 font-mono text-[0.65rem] text-muted-foreground">
                          #{rec.internalRecordNumber}
                        </span>
                        <Badge variant="outline" className={STATUS_BADGE[eff]}>
                          {eff.replace("_", " ")}
                        </Badge>
                        <span className="font-medium text-foreground">{rec.beatTitle}</span>
                        <span className="text-xs text-muted-foreground">({rec.tierName})</span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {rec.buyerName} · {rec.buyerEmail} · {rec.displayTotal} ({rec.currencyCode}) · {rec.durationLabel}
                      </p>
                      <p className="numeric mt-1 text-[0.7rem] text-muted-foreground/80">
                        Beat {rec.beatId} · Issued {new Date(rec.issuedAt).toLocaleDateString()} · {formatRemainingValidity(rec.expiresAt, eff)}
                      </p>
                    </button>
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" variant="outline" onClick={() => setCertRecord(rec)}>
                        Certificate
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSelected(rec);
                          setNextStatus(rec.status);
                          setStatusReason("");
                        }}
                      >
                        Manage
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Detail & Status Management Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">
              Record #{selected?.internalRecordNumber} ·{" "}
              <span className="numeric font-mono text-gold">{selected?.licenceId}</span>
            </DialogTitle>
            <DialogDescription>
              Private internal licence details and immutable audit trail.
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-5">
              <div className="grid gap-3 rounded-xl border border-border p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-muted-foreground">Customer</p>
                  <p className="font-medium">{selected.buyerName}</p>
                  <p className="break-all text-xs text-muted-foreground">{selected.buyerEmail}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Beat</p>
                  <p className="font-medium">{selected.beatTitle}</p>
                  <p className="numeric font-mono text-xs text-muted-foreground">{selected.beatId}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Package & Price</p>
                  <p className="font-medium">
                    {selected.tierName} ({selected.category === "exclusive" ? "Exclusive" : "Non-Exclusive"})
                  </p>
                  <p className="numeric font-mono text-xs text-gold">
                    {selected.displayTotal} (USD ${selected.priceUsd.toFixed(2)})
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Payment / Order Ref</p>
                  <p className="numeric font-mono text-xs">{selected.paymentReference}</p>
                  {selected.orderReference && (
                    <p className="numeric font-mono text-[0.7rem] text-muted-foreground">
                      Order: {selected.orderReference}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => setCertRecord(selected)}>
                  <ShieldCheck className="size-4" aria-hidden />
                  View Printable Certificate
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard?.writeText(selected.licenceId);
                    toast.success("Licence ID copied");
                  }}
                >
                  <Copy className="size-4" aria-hidden />
                  Copy ID
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to="/verify" search={{ id: selected.licenceId }}>
                    <ExternalLink className="size-4" aria-hidden />
                    Open Public Verify
                  </Link>
                </Button>
              </div>

              {/* Status Change */}
              <div className="space-y-3 rounded-xl border border-border bg-background/40 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">
                  Update Licence Status
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    value={nextStatus}
                    onValueChange={(v) => setNextStatus(v as EffectiveLicenceStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EDITABLE_STATUSES.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Mandatory reason for status change…"
                  />
                </div>
                <Button
                  size="sm"
                  disabled={statusMutation.isPending || !statusReason.trim()}
                  onClick={() => statusMutation.mutate(selected)}
                >
                  {statusMutation.isPending ? "Saving…" : "Save Status & Update Public Portal"}
                </Button>
              </div>

              {/* Immutable Audit History */}
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  <History className="size-3.5" aria-hidden />
                  Audit History
                </p>
                <ul className="mt-2 space-y-2 rounded-xl border border-border p-3 text-xs">
                  {selected.auditLog.map((entry, idx) => (
                    <li key={idx} className="border-b border-border/50 pb-2 last:border-0 last:pb-0">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold text-foreground">{entry.action}</span>
                        <span className="numeric text-muted-foreground">
                          {new Date(entry.at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-0.5 text-muted-foreground">
                        {entry.reason} — <em>{entry.actor}</em>
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Printable Certificate Modal */}
      <Dialog open={Boolean(certRecord)} onOpenChange={(open) => !open && setCertRecord(null)}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-5 sm:p-7">
          <DialogHeader className="sr-only">
            <DialogTitle>Official Certificate {certRecord?.licenceId}</DialogTitle>
            <DialogDescription>Printable official TJC OS music licence certificate.</DialogDescription>
          </DialogHeader>
          {certRecord && (
            <LicenceCertificate
              data={{
                mode: "issued",
                licenceId: certRecord.licenceId,
                beatId: certRecord.beatId,
                beatTitle: certRecord.beatTitle,
                producer: certRecord.producer,
                platform: certRecord.platform,
                buyerName: certRecord.buyerName,
                buyerEmail: certRecord.buyerEmail,
                tierName: certRecord.tierName,
                category: certRecord.category,
                formats: certRecord.formats,
                distributionLimit: certRecord.distributionLimit,
                durationLabel: certRecord.durationLabel,
                issuedAt: certRecord.issuedAt,
                expiresAt: certRecord.expiresAt,
                status: computeEffectiveLicenceStatus(certRecord.status, certRecord.expiresAt),
                priceDisplay: certRecord.displayTotal,
                agreementVersion: certRecord.agreementVersion,
                priorNonExclusiveCount: certRecord.priorNonExclusiveCount,
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Issue Licence Modal */}
      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Issue Official TJC OS Licence</DialogTitle>
            <DialogDescription>
              Generates a permanent unique <code>TJC-LIC-XXXX-XXXX-XXXX</code> ID and publishes its privacy-masked verification record.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Select catalog beat (or enter custom below)</Label>
              <Select
                value={selectedBeatRecordId}
                onValueChange={(v) => {
                  setSelectedBeatRecordId(v);
                  const found = availableBeats.find((b) => b.id === v);
                  if (found) {
                    setManualBeatTitle(found.title);
                    setManualBeatCode(found.beatCode);
                    const tier = found.licenses.find((l) => l.id === tierId);
                    if (tier) setPriceUsd(String(tier.priceUsd));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose published beat…" />
                </SelectTrigger>
                <SelectContent>
                  {availableBeats.map((beat) => (
                    <SelectItem key={beat.id} value={beat.id}>
                      {beat.title} ({beat.beatCode})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {!selectedBeatRecordId && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Beat title *</Label>
                  <Input value={manualBeatTitle} onChange={(e) => setManualBeatTitle(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Beat ID</Label>
                  <Input
                    value={manualBeatCode}
                    onChange={(e) => setManualBeatCode(e.target.value)}
                    placeholder="TJC-BEAT-000001"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Licence package</Label>
                <Select
                  value={tierId}
                  onValueChange={(v) => {
                    const next = v as LicenseTierId;
                    setTierId(next);
                    const picked = availableBeats.find((b) => b.id === selectedBeatRecordId);
                    const tier =
                      picked?.licenses.find((l) => l.id === next) ??
                      templates.find((t) => t.id === next);
                    if (tier) setPriceUsd(String(tier.priceUsd));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} ({t.durationLabel})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Amount (USD / Currency)</Label>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    min="0"
                    value={priceUsd}
                    onChange={(e) => setPriceUsd(e.target.value)}
                    className="numeric font-mono"
                  />
                  <Input
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                    className="w-20 font-mono uppercase"
                  />
                </div>
              </div>
            </div>

            {tierId === "exclusive" && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                <strong>Exclusive Pre-Check:</strong>{" "}
                {priorNonExclusiveCount > 0
                  ? `${priorNonExclusiveCount} prior non-exclusive licence(s) exist for this beat. Issuing Exclusive records that disclosure and locks the beat from future sales.`
                  : "No prior non-exclusive licences found. Issuing Exclusive locks this beat from future sales."}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Customer full name *</Label>
                <Input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Customer email *</Label>
                <Input
                  type="email"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Payment reference (optional)</Label>
              <Input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="Gateway transaction ID or EFT ref"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setIssueOpen(false)}>
              Cancel
            </Button>
            <Button disabled={issueMutation.isPending} onClick={() => issueMutation.mutate()}>
              {issueMutation.isPending ? "Issuing…" : "Generate & Issue Licence"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
