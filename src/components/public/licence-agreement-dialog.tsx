import { FileText, Scale } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  AGREEMENT_LEGAL_NOTICE,
  CURRENT_AGREEMENT_VERSION,
  PLATFORM_IDENTITY,
  PRODUCER_IDENTITY,
  TJC_LICENCE_AGREEMENT_SECTIONS,
} from "@/config/licence-agreement";

interface LicenceAgreementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  version?: string;
}

export function LicenceAgreementDialog({
  open,
  onOpenChange,
  version = CURRENT_AGREEMENT_VERSION,
}: LicenceAgreementDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto border-border bg-card p-6 sm:p-8">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            <FileText className="size-4" aria-hidden />
            <span>{PLATFORM_IDENTITY} Music Licensing Agreement</span>
            <span className="numeric rounded border border-gold/40 bg-gold/10 px-2 py-0.5 font-mono text-[0.65rem]">
              {version}
            </span>
          </div>
          <DialogTitle className="mt-2 font-display text-2xl font-bold">
            General Licensing Terms & Conditions
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Producer: <strong className="text-foreground">{PRODUCER_IDENTITY}</strong> · Licensing Authority:{" "}
            <strong className="text-foreground">{PLATFORM_IDENTITY}</strong>. Separate from your individual purchase certificate.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
          <Scale className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden />
          <p>{AGREEMENT_LEGAL_NOTICE}</p>
        </div>

        <div className="mt-6 space-y-5 divide-y divide-border/70">
          {TJC_LICENCE_AGREEMENT_SECTIONS.map((section) => (
            <section key={section.number} className="pt-5 first:pt-0">
              <h3 className="font-display text-base font-semibold text-foreground">
                <span className="numeric mr-2 font-mono text-gold">
                  {String(section.number).padStart(2, "0")}.
                </span>
                {section.title}
              </h3>
              <div className="mt-2 space-y-2 text-sm leading-relaxed text-muted-foreground">
                {section.body.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-6 flex justify-end border-t border-border pt-4">
          <Button onClick={() => onOpenChange(false)}>Close Agreement</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
