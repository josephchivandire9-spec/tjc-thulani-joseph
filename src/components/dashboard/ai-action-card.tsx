import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-context";
import {
  applyPricingProposal,
  buildPricingPreview,
  type AIPricePreviewResult,
} from "@/lib/ai-pricing-actions";
import { formatDeltaPercent } from "@/lib/pricing";
import type { AIPricingProposal } from "@/services/ai/types";

interface AIActionProposalCardProps {
  proposal: AIPricingProposal;
}

type CardState = "loading" | "pending" | "applying" | "applied" | "cancelled" | "empty" | "error";

export function AIActionProposalCard({ proposal }: AIActionProposalCardProps) {
  const { atLeast } = useAuth();
  const queryClient = useQueryClient();
  const canApprove = atLeast("admin");

  const [state, setState] = useState<CardState>("loading");
  const [preview, setPreview] = useState<AIPricePreviewResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [appliedCount, setAppliedCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    setState("loading");
    setErrorMsg(null);

    buildPricingPreview(proposal)
      .then((res) => {
        if (!active) return;
        setPreview(res);
        setState(res.rows.length > 0 ? "pending" : "empty");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : "Could not load current prices.");
        setState("error");
      });

    return () => {
      active = false;
    };
  }, [proposal]);

  async function handleApprove() {
    if (!preview || !canApprove) return;
    setState("applying");
    setErrorMsg(null);
    try {
      const count = await applyPricingProposal(proposal, preview);
      setAppliedCount(count);
      setState("applied");
      void queryClient.invalidateQueries({ queryKey: ["admin", "pricing-catalog"] });
      void queryClient.invalidateQueries({ queryKey: ["site-config-license-templates"] });
      void queryClient.invalidateQueries({ queryKey: ["site-config-storefront"] });
      void queryClient.invalidateQueries({ queryKey: ["public-site-config"] });
      void queryClient.invalidateQueries({ queryKey: ["public"] });
      toast.success(`Approved & applied ${count} update(s)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not apply price changes.");
      setState("error");
      toast.error("Could not apply price changes");
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-gold/45 bg-card/90 p-4 text-left">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-gold">
            Pricing Proposal ·{" "}
            {state === "applied"
              ? "Applied"
              : state === "cancelled"
                ? "Cancelled"
                : "Approval Required"}
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">{proposal.summary}</p>
        </div>
        {state === "applied" && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="size-3.5" aria-hidden />
            Applied ({appliedCount})
          </span>
        )}
        {state === "cancelled" && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <XCircle className="size-3.5" aria-hidden />
            Cancelled
          </span>
        )}
      </div>

      {state === "loading" && (
        <p className="mt-3 text-xs text-muted-foreground">Loading live prices to build preview…</p>
      )}

      {state === "empty" && (
        <p className="mt-3 text-xs text-muted-foreground">
          No matching items were found in this category to update.
        </p>
      )}

      {state === "error" && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-destructive">
          <ShieldAlert className="size-3.5 shrink-0" aria-hidden />
          {errorMsg ?? "Preview failed."}
        </p>
      )}

      {preview && preview.rows.length > 0 && state !== "cancelled" && (
        <div className="mt-3 max-h-56 overflow-auto rounded-lg border border-border bg-background/70">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-border bg-card text-muted-foreground">
              <tr>
                <th className="px-3 py-1.5 font-medium">Item</th>
                <th className="px-3 py-1.5 font-medium">Tier / Field</th>
                <th className="px-3 py-1.5 text-right font-medium">Current</th>
                <th className="px-3 py-1.5 text-right font-medium">New</th>
                <th className="px-3 py-1.5 text-right font-medium">Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {preview.rows.map((row) => (
                <tr key={`${row.recordId}:${row.field}`}>
                  <td className="px-3 py-1.5 font-medium text-foreground">{row.label}</td>
                  <td className="px-3 py-1.5 text-muted-foreground">{row.field}</td>
                  <td className="numeric px-3 py-1.5 text-right font-mono text-muted-foreground">
                    ${row.oldPrice.toFixed(2)}
                  </td>
                  <td className="numeric px-3 py-1.5 text-right font-mono font-semibold text-gold">
                    ${row.newPrice.toFixed(2)}
                  </td>
                  <td className="numeric px-3 py-1.5 text-right font-mono text-muted-foreground">
                    {formatDeltaPercent(row.oldPrice, row.newPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(state === "pending" || state === "applying") && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {!canApprove ? (
            <p className="text-xs text-muted-foreground">
              Only Admin or CEO accounts can approve and apply price changes.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                disabled={state === "applying"}
                onClick={() => void handleApprove()}
                className="btn-gold h-8 gap-1.5 text-xs font-semibold text-gold-foreground"
              >
                <CheckCircle2 className="size-3.5" aria-hidden />
                {state === "applying" ? "Applying…" : "Approve & Apply"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={state === "applying"}
                onClick={() => setState("cancelled")}
                className="h-8 text-xs"
              >
                Cancel
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
