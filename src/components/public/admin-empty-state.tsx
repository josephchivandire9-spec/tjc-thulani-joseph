import type { LucideIcon } from "lucide-react";

interface AdminEmptyStateProps {
  icon?: LucideIcon;
  title: string;
  body: string;
  compact?: boolean;
}

/** Customer-facing empty state — never exposes internal admin links or upload prompts. */
export function AdminEmptyState({
  icon: Icon,
  title,
  body,
  compact = false,
}: AdminEmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/45 text-center ${
        compact ? "px-5 py-8" : "px-6 py-12"
      }`}
    >
      {Icon && (
        <div className="mb-3.5 grid size-11 place-items-center rounded-full border border-border bg-background/70 text-gold/80">
          <Icon className="size-5" aria-hidden />
        </div>
      )}
      <h3 className={`font-display font-semibold text-foreground ${compact ? "text-base" : "text-lg"}`}>
        {title}
      </h3>
      <p className={`mt-1.5 max-w-sm text-muted-foreground ${compact ? "text-xs" : "text-sm"}`}>
        {body}
      </p>
    </div>
  );
}
