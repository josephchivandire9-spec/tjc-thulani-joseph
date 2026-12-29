import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Award, Copy, ExternalLink, Search, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { LicenceCertificate } from "@/components/public/licence-certificate";
import { useAuth } from "@/contexts/auth-context";
import { usePublishedLicenseTemplates } from "@/hooks/use-storefront-data";
import { issueOfficialLicence } from "@/lib/licence-register-service";
import { services } from "@/services";
import type { BaseRecord, ContentRecord, ContentStatus } from "@/types";
import {
  LICENCE_REGISTER_SLUG,
  LICENCE_VERIFY_INDEX_SLUG,
  isBeatRecord,
  isStorefrontContactSubject,
  parseStorefrontContactMessage,
  readLicenceRegister,
  recordToBeat,
  type IssuedLicenceRecord,
  type LicenseTierId,
  type StorefrontRequestPayload,
} from "@/types/storefront";

interface ContactRow extends BaseRecord {
  name: string;
  email: string;
  subject: string | null;
  message: string;
}

interface ParsedEntry {
  row: ContactRow;
  payload: StorefrontRequestPayload;
  kindGroup: "beat" | "song" | "membership" | "order";
}

const STATUS_OPTIONS: Array<{ value: ContentStatus; label: string }> = [
  { value: "draft", label: "Pending Review" },
  { value: "scheduled", label: "Awaiting Payment" },
  { value: "published", label: "Approved / Fulfilled" },
  { value: "archived", label: "Archived" },
];

function statusLabel(status: ContentStatus) {
  return STATUS_OPTIONS.find((s) => s.value === status)?.label ?? status;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export function OrdersManager() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { templates } = usePublishedLicenseTemplates();
  const repo = useMemo(() => services().repository<ContactRow>("contacts"), []);

  const [typeFilter, setTypeFilter] = useState<"all" | "beat" | "song" | "membership">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ParsedEntry | null>(null);
  const [deleting, setDeleting] = useState<ParsedEntry | null>(null);

  // One-click Official Licence issuance dialog state
  const [issuingTarget, setIssuingTarget] = useState<{
    entry: ParsedEntry;
    beatTitle: string;
    beatRecordId: string;
    beatCode: string;
    tierId: LicenseTierId;
    priceUsd: string;
    paymentReference: string;
  } | null>(null);
  const [issuedCert, setIssuedCert] = useState<IssuedLicenceRecord | null>(null);

  const list = useQuery({
    queryKey: ["contacts"],
    queryFn: () => repo.list({ perPage: 100, orderBy: "created_at" }),
  });

  const beatsQuery = useQuery({
    queryKey: ["content", "songs"],
    queryFn: () => services().repository<ContentRecord>("songs").list({ perPage: 100, orderBy: "updated_at" }),
  });

  const registerQuery = useQuery({
    queryKey: ["licence-register-private"],
    queryFn: async () => {
      const configRepo = services().repository<ContentRecord>("site_configuration");
      const res = await configRepo.list({ perPage: 50, orderBy: "updated_at", ascending: false });
      if (res.error) throw new Error(res.error.message);
      const record = res.data.items.find((i) => i.deleted_at === null && i.slug === LICENCE_REGISTER_SLUG) ?? null;
      return readLicenceRegister(record);
    },
  });

  const beats = useMemo(() => {
    return (beatsQuery.data?.data?.items ?? [])
      .filter((item) => item.deleted_at === null && isBeatRecord(item))
      .map((item) => recordToBeat(item));
  }, [beatsQuery.data?.data?.items]);

  const issuedLicences = registerQuery.data ?? [];

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["contacts"] });
  };

  const issueMutation = useMutation({
    mutationFn: async () => {
      if (!issuingTarget) throw new Error("No order item selected.");
      const { entry, beatRecordId, beatCode, beatTitle, tierId, priceUsd, paymentReference } = issuingTarget;
      const matchedBeat = beats.find((b) => b.id === beatRecordId);
      const tier =
        matchedBeat?.licenses.find((l) => l.id === tierId) ??
        templates.find((t) => t.id === tierId) ??
        templates[1];

      const numericPrice = Math.max(0, Number(priceUsd) || tier.priceUsd);
      const displayTotal =
        entry.payload.kind === "order" && entry.payload.items.length === 1
          ? entry.payload.displayTotal
          : `$${numericPrice.toFixed(2)} USD`;

      const issued = await issueOfficialLicence({
        beatId: matchedBeat?.beatCode ?? beatCode,
        ...(matchedBeat ? { beatRecordId: matchedBeat.id } : {}),
        beatTitle: matchedBeat?.title ?? beatTitle,
        ...(matchedBeat?.producer ? { producer: matchedBeat.producer } : {}),
        tierId: tier.id,
        tierName: tier.name,
        category: tier.category,
        durationMonths: tier.durationMonths,
        formats: tier.formats,
        distributionLimit: tier.distributionLimit,
        commercialMonetization: tier.commercialMonetization,
        distributionAllowed: tier.distributionAllowed,
        orderReference: entry.payload.referenceId,
        buyerName: entry.payload.buyerName,
        buyerEmail: entry.payload.buyerEmail,
        priceUsd: numericPrice,
        currencyCode: entry.payload.currencyCode || "USD",
        displayTotal,
        paymentReference: paymentReference.trim() || entry.payload.referenceId,
        actor: session?.user.displayName || session?.user.email || "TJC OS Admin",
      });

      // Automatically mark order fulfilled/approved
      const updateRes = await repo.update(entry.row.id, { status: "published" } as Partial<ContactRow>);
      if (!updateRes.error && updateRes.data) {
        setSelected((curr) =>
          curr && curr.row.id === entry.row.id
            ? { ...curr, row: { ...curr.row, status: updateRes.data.status, updated_at: updateRes.data.updated_at } }
            : curr,
        );
      }
      return issued;
    },
    onSuccess: (record) => {
      toast.success(`Official licence ${record.licenceId} issued & order approved`);
      setIssuingTarget(null);
      setIssuedCert(record);
      void queryClient.invalidateQueries({ queryKey: ["licence-register-private"] });
      void queryClient.invalidateQueries({ queryKey: ["public-site-config", LICENCE_VERIFY_INDEX_SLUG] });
      void queryClient.invalidateQueries({ queryKey: ["content", "songs"] });
      void queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
    onError: (err: Error) => {
      toast.error("Could not issue licence", { description: err.message });
    },
  });

  function openIssueModal(
    entry: ParsedEntry,
    item: { title: string; licenseName?: string; priceUsd: number },
  ) {
    const normalizedTitle = item.title.trim().toLowerCase();
    const matchedBeat = beats.find((b) => b.title.trim().toLowerCase() === normalizedTitle) ?? null;
    const licLower = (item.licenseName ?? "").toLowerCase();
    const guessedTier: LicenseTierId = licLower.includes("exclusive")
      ? "exclusive"
      : licLower.includes("unlimited")
        ? "unlimited"
        : licLower.includes("basic")
          ? "basic"
          : "premium";

    setIssuingTarget({
      entry,
      beatTitle: matchedBeat?.title ?? item.title,
      beatRecordId: matchedBeat?.id ?? "",
      beatCode:
        matchedBeat?.beatCode ??
        `TJC-BEAT-${item.title.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase().padStart(6, "0")}`,
      tierId: guessedTier,
      priceUsd: String(item.priceUsd > 0 ? item.priceUsd : 79),
      paymentReference: entry.payload.referenceId,
    });
  }

  const updateStatus = useMutation({
    mutationFn: async ({ row, status }: { row: ContactRow; status: ContentStatus }) => {
      const result = await repo.update(row.id, { status } as Partial<ContactRow>);
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
    onSuccess: (updated) => {
      toast.success(`Updated status to ${statusLabel(updated.status)}`);
      setSelected((curr) =>
        curr && curr.row.id === updated.id
          ? { ...curr, row: { ...curr.row, status: updated.status, updated_at: updated.updated_at } }
          : curr,
      );
      invalidate();
    },
    onError: (err: Error) => toast.error("Could not update status", { description: err.message }),
  });

  const archive = useMutation({
    mutationFn: async (entry: ParsedEntry) => {
      const result = await repo.softDelete(entry.row.id);
      if (result.error) throw new Error(result.error.message);
    },
    onSuccess: () => {
      toast.success("Request archived");
      setDeleting(null);
      setSelected(null);
      invalidate();
    },
    onError: (err: Error) => toast.error("Could not archive request", { description: err.message }),
  });

  const entries = useMemo<ParsedEntry[]>(() => {
    const rawItems = list.data?.data?.items ?? [];
    const parsed: ParsedEntry[] = [];
    for (const row of rawItems) {
      if (!isStorefrontContactSubject(row.subject)) continue;
      const payload = parseStorefrontContactMessage(row.subject, row.message, {
        name: row.name,
        email: row.email,
        createdAt: row.created_at,
      });
      if (!payload) continue;

      let kindGroup: ParsedEntry["kindGroup"] = "order";
      if (payload.kind === "membership") {
        kindGroup = "membership";
      } else {
        const hasBeat = payload.items.some((i) => i.kind === "beat");
        const hasSong = payload.items.some((i) => i.kind === "song");
        kindGroup = hasBeat ? "beat" : hasSong ? "song" : "order";
      }

      parsed.push({ row, payload, kindGroup });
    }
    return parsed;
  }, [list.data?.data?.items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (typeFilter === "beat") {
        if (entry.payload.kind !== "order" || !entry.payload.items.some((i) => i.kind === "beat")) {
          return false;
        }
      } else if (typeFilter === "song") {
        if (entry.payload.kind !== "order" || !entry.payload.items.some((i) => i.kind === "song")) {
          return false;
        }
      } else if (typeFilter === "membership") {
        if (entry.payload.kind !== "membership") return false;
      }

      if (statusFilter !== "all" && entry.row.status !== statusFilter) return false;
      if (!q) return true;

      const haystack = [
        entry.payload.referenceId,
        entry.payload.buyerName,
        entry.payload.buyerEmail,
        entry.row.subject ?? "",
        entry.row.message,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [entries, typeFilter, statusFilter, search]);

  const copyText = (text: string, label: string) => {
    void navigator.clipboard?.writeText(text);
    toast.success(`${label} copied`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">Storefront · Zero SQL</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Orders & Requests</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Review pending beat licenses, song downloads, and membership requests submitted from the public storefront. Saved inside your existing <code>contacts</code> table.
          </p>
        </div>
        <Badge variant="outline" className="border-border text-muted-foreground">
          <ShoppingBag className="mr-2 size-3.5 text-gold" aria-hidden /> {entries.length} total
        </Badge>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ref, name, email, or beat title…"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["beat", "Beat Licenses"],
              ["song", "Song Downloads"],
              ["membership", "Memberships"],
            ] as const
          ).map(([val, label]) => (
            <Button
              key={val}
              size="sm"
              variant={typeFilter === val ? "default" : "outline"}
              onClick={() => setTypeFilter(val)}
            >
              {label}
            </Button>
          ))}
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Filter status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {list.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : list.data?.error ? (
        <Card className="surface-panel border-border">
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">{list.data.error.message}</p>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="surface-panel border-border">
          <CardContent className="p-10 text-center">
            <ShoppingBag className="mx-auto size-8 text-gold" aria-hidden />
            <h2 className="mt-4 font-display text-lg font-semibold">
              {entries.length === 0 ? "No storefront orders or requests yet" : "No matching requests"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {entries.length === 0
                ? "When visitors submit a pending beat license, song download, or membership request, it will appear here automatically."
                : "Adjust your filters or search term to view other entries."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="surface-panel border-border">
          <CardHeader>
            <CardTitle className="text-base font-medium">Queue ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {filtered.map((entry) => {
                const { row, payload } = entry;
                return (
                  <li key={row.id} className="flex flex-wrap items-start gap-4 py-4 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left"
                      onClick={() => setSelected(entry)}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="numeric font-mono text-xs font-semibold text-gold">
                          {payload.referenceId}
                        </span>
                        <Badge variant="outline" className="border-border text-[0.65rem] uppercase tracking-[0.14em]">
                          {payload.kind === "membership"
                            ? "Membership"
                            : entry.kindGroup === "beat"
                              ? "Beat License"
                              : "Song Download"}
                        </Badge>
                        <span className="font-medium text-foreground">{payload.buyerName}</span>
                        <span className="text-xs text-muted-foreground">{payload.buyerEmail}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-muted-foreground">
                        {payload.kind === "membership"
                          ? `${payload.tierName} (${payload.billing}) · ${payload.displayTotal}`
                          : payload.items.length > 0
                            ? `${payload.items.map((i) => i.title).join(", ")} · ${payload.displayTotal}`
                            : `${row.subject ?? "Order"} · ${payload.displayTotal}`}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {payload.paymentMethod} · Received {formatDate(row.created_at)}
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="outline" className="border-border text-muted-foreground">
                        {statusLabel(row.status)}
                      </Badge>
                      <Button size="sm" variant="ghost" onClick={() => setSelected(entry)}>
                        Review
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Detail Dialog */}
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">
              {selected?.payload.kind === "membership" ? "Membership Request" : "Storefront Order"} ·{" "}
              <span className="numeric font-mono text-gold">{selected?.payload.referenceId}</span>
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-5">
              <div className="grid gap-3 rounded-xl border border-border p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Name</p>
                  <p className="mt-1">{selected.payload.buyerName}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Email</p>
                  <button
                    type="button"
                    onClick={() => copyText(selected.payload.buyerEmail, "Email")}
                    className="mt-1 inline-flex items-center gap-1.5 break-all text-left hover:text-gold"
                  >
                    {selected.payload.buyerEmail}
                    <Copy className="size-3.5 shrink-0" />
                  </button>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Quoted Total</p>
                  <p className="numeric mt-1 font-mono font-semibold text-gold">
                    {selected.payload.displayTotal} ({selected.payload.currencyCode})
                  </p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Payment Method</p>
                  <p className="mt-1">{selected.payload.paymentMethod}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Received</p>
                  <p className="mt-1">{formatDate(selected.row.created_at)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Reference</p>
                  <button
                    type="button"
                    onClick={() => copyText(selected.payload.referenceId, "Reference")}
                    className="numeric mt-1 inline-flex items-center gap-1.5 font-mono hover:text-gold"
                  >
                    {selected.payload.referenceId}
                    <Copy className="size-3.5 shrink-0" />
                  </button>
                </div>
              </div>

              {selected.payload.kind === "order" && selected.payload.items.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Items</p>
                  <ul className="mt-2 space-y-2 rounded-xl border border-border bg-background/40 p-4 text-sm">
                    {selected.payload.items.map((item, idx) => {
                      const existingLicence =
                        item.kind === "beat"
                          ? issuedLicences.find(
                              (l) =>
                                l.orderReference === selected.payload.referenceId &&
                                l.beatTitle.trim().toLowerCase() === item.title.trim().toLowerCase() &&
                                l.status !== "refunded",
                            )
                          : null;

                      return (
                        <li
                          key={`${item.title}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-foreground">{item.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.kind === "beat" ? item.licenseName || "License" : "HQ Audio Download"}
                            </p>
                            {existingLicence && (
                              <button
                                type="button"
                                onClick={() => setIssuedCert(existingLicence)}
                                className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400 hover:underline"
                              >
                                <ShieldCheck className="size-3" aria-hidden />
                                Issued: {existingLicence.licenceId}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="numeric font-mono text-gold">${item.priceUsd.toFixed(2)} USD</span>
                            {item.kind === "beat" &&
                              (existingLicence ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setIssuedCert(existingLicence)}
                                >
                                  View Certificate
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  className="btn-gold text-gold-foreground"
                                  onClick={() => openIssueModal(selected, item)}
                                >
                                  <Award className="mr-1.5 size-3.5" aria-hidden />
                                  Issue Official Licence
                                </Button>
                              ))}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {selected.payload.kind === "membership" && (
                <div className="rounded-xl border border-border bg-background/40 p-4 text-sm">
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Requested Plan</p>
                  <p className="mt-1 font-medium text-foreground">
                    {selected.payload.tierName} —{" "}
                    {selected.payload.billing === "annual" ? "Billed Annually" : "Billed Monthly"}
                  </p>
                  <p className="numeric mt-0.5 text-xs text-muted-foreground">
                    Base USD: ${selected.payload.priceUsd.toFixed(2)}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Status</p>
                <Select
                  value={selected.row.status}
                  onValueChange={(status) =>
                    updateStatus.mutate({ row: selected.row, status: status as ContentStatus })
                  }
                  disabled={updateStatus.isPending}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <DialogFooter className="gap-2 sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  className="hairline-gold bg-transparent text-destructive"
                  onClick={() => setDeleting(selected)}
                >
                  <Trash2 className="mr-2 size-4" aria-hidden /> Archive
                </Button>
                <Button type="button" variant="ghost" onClick={() => setSelected(null)}>
                  Close
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Inline Issue Official Licence Confirmation Dialog */}
      <Dialog open={Boolean(issuingTarget)} onOpenChange={(open) => !open && setIssuingTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Issue Official Licence</DialogTitle>
            <DialogDescription>
              Confirm payment verification before issuing a permanent unique Licence ID and approving this order.
            </DialogDescription>
          </DialogHeader>
          {issuingTarget && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border bg-background/50 p-3 text-xs">
                <p className="font-medium text-foreground">{issuingTarget.entry.payload.buyerName}</p>
                <p className="text-muted-foreground">
                  {issuingTarget.entry.payload.buyerEmail} · Order {issuingTarget.entry.payload.referenceId}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label>Match Beat in Catalogue</Label>
                <Select
                  value={issuingTarget.beatRecordId || "__manual__"}
                  onValueChange={(val) => {
                    if (val === "__manual__") {
                      setIssuingTarget((prev) => (prev ? { ...prev, beatRecordId: "" } : prev));
                      return;
                    }
                    const found = beats.find((b) => b.id === val);
                    if (found) {
                      setIssuingTarget((prev) =>
                        prev
                          ? {
                              ...prev,
                              beatRecordId: found.id,
                              beatTitle: found.title,
                              beatCode: found.beatCode,
                            }
                          : prev,
                      );
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose beat" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__manual__">Manual title ({issuingTarget.beatTitle})</SelectItem>
                    {beats.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.title} ({b.beatCode})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Licence Package</Label>
                  <Select
                    value={issuingTarget.tierId}
                    onValueChange={(val) =>
                      setIssuingTarget((prev) => (prev ? { ...prev, tierId: val as LicenseTierId } : prev))
                    }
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
                  <Label>Verified Price (USD)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={issuingTarget.priceUsd}
                    onChange={(e) =>
                      setIssuingTarget((prev) => (prev ? { ...prev, priceUsd: e.target.value } : prev))
                    }
                    className="numeric font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Payment Verification Reference</Label>
                <Input
                  value={issuingTarget.paymentReference}
                  onChange={(e) =>
                    setIssuingTarget((prev) => (prev ? { ...prev, paymentReference: e.target.value } : prev))
                  }
                  placeholder="EFT / PayPal / Card reference"
                />
              </div>

              {issuingTarget.tierId === "exclusive" && (
                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  Issuing an <strong>Exclusive</strong> licence automatically marks this beat Sold Exclusively and locks it from new sales while disclosing prior non-exclusive buyers.
                </p>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIssuingTarget(null)}>
              Cancel
            </Button>
            <Button
              className="btn-gold text-gold-foreground"
              disabled={issueMutation.isPending}
              onClick={() => issueMutation.mutate()}
            >
              <Award className="mr-1.5 size-4" aria-hidden />
              {issueMutation.isPending ? "Issuing..." : "Confirm & Issue Licence"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Issued Certificate Modal */}
      <Dialog open={Boolean(issuedCert)} onOpenChange={(open) => !open && setIssuedCert(null)}>
        <DialogContent className="max-h-[92vh] max-w-4xl overflow-y-auto p-5 sm:p-7">
          <DialogHeader className="sr-only">
            <DialogTitle>Issued Official Music Licence Certificate</DialogTitle>
            <DialogDescription>Official certificate with QR verification code.</DialogDescription>
          </DialogHeader>
          {issuedCert && (
            <div className="space-y-4">
              <LicenceCertificate
                data={{
                  mode: "issued",
                  licenceId: issuedCert.licenceId,
                  beatId: issuedCert.beatId,
                  beatTitle: issuedCert.beatTitle,
                  producer: issuedCert.producer,
                  platform: issuedCert.platform,
                  buyerName: issuedCert.buyerName,
                  buyerEmail: issuedCert.buyerEmail,
                  tierName: issuedCert.tierName,
                  category: issuedCert.category,
                  formats: issuedCert.formats,
                  distributionLimit: issuedCert.distributionLimit,
                  durationLabel: issuedCert.durationLabel,
                  issuedAt: issuedCert.issuedAt,
                  expiresAt: issuedCert.expiresAt,
                  status: issuedCert.status,
                  priceDisplay: issuedCert.displayTotal,
                  agreementVersion: issuedCert.agreementVersion,
                  priorNonExclusiveCount: issuedCert.priorNonExclusiveCount,
                }}
              />
              <div className="flex flex-wrap justify-end gap-2 print:hidden">
                <Button asChild variant="outline" size="sm">
                  <Link to="/dashboard/$module" params={{ module: "licence-register" }}>
                    Open Licence Register <ExternalLink className="ml-1.5 size-3.5" aria-hidden />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this request?</AlertDialogTitle>
            <AlertDialogDescription>
              This entry will be removed from the active queue while remaining recoverable as a soft-deleted record.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={archive.isPending} onClick={() => deleting && archive.mutate(deleting)}>
              <Archive className="mr-2 size-4" aria-hidden /> Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
