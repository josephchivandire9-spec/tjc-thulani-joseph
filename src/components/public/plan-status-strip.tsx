import { Link } from "@tanstack/react-router";
import { ArrowRight, ExternalLink } from "lucide-react";
import { usePublishedFreePromoBanner } from "@/hooks/use-storefront-data";
import { safeExternalUrl } from "@/lib/media";

interface PlanStatusStripProps {
  showLink?: boolean;
  className?: string;
}

/** Quiet one-line plan status strip shown inside Music & Membership sections without altering the top navbar. */
export function PlanStatusStrip({ showLink = true, className = "" }: PlanStatusStripProps) {
  return (
    <div
      className={`mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/80 bg-card/70 px-4 py-2.5 text-xs ${className}`}
    >
      <p className="text-muted-foreground">
        <span className="font-semibold text-gold">Free Plan</span>
        <span className="mx-2 text-border" aria-hidden>
          ·
        </span>
        Unlimited streaming
        <span className="mx-2 text-border" aria-hidden>
          ·
        </span>
        Pay only to download
      </p>
      {showLink && (
        <Link
          to="/membership"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-gold transition-colors hover:text-gold-soft"
        >
          View plans
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Optional Admin-controlled sponsor/promo card shown only when enabled and configured in Storefront Manager. */
export function FreePromoBanner({ className = "" }: { className?: string }) {
  const { banner } = usePublishedFreePromoBanner();
  if (!banner.enabled || !banner.title.trim()) return null;

  const isInternal = banner.ctaUrl.startsWith("/");
  const safeUrl = isInternal ? banner.ctaUrl : safeExternalUrl(banner.ctaUrl);

  return (
    <aside
      aria-label="Featured announcement"
      className={`mt-4 flex flex-col gap-3 rounded-xl border border-gold/30 bg-accent/20 px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="min-w-0">
        <p className="font-display text-sm font-semibold text-foreground sm:text-base">
          {banner.title}
        </p>
        {banner.body && (
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{banner.body}</p>
        )}
      </div>

      {safeUrl && banner.ctaLabel && (
        isInternal ? (
          <Link
            to={safeUrl}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-gold px-4 text-xs font-semibold text-gold-foreground transition-colors hover:bg-gold-soft"
          >
            {banner.ctaLabel}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        ) : (
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-gold px-4 text-xs font-semibold text-gold-foreground transition-colors hover:bg-gold-soft"
          >
            {banner.ctaLabel}
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )
      )}
    </aside>
  );
}
