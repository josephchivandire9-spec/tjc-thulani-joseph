import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const DEFAULT_ORIGIN = "https://my-page.tjc-thulani-joseph-os.workers.dev";

interface ShareButtonProps {
  /** Path such as "/music", "/beats", "/videos", "/gallery", "/blog". */
  path: string;
  itemId: string;
  title: string;
  text?: string;
  className?: string;
  compact?: boolean;
}

export function buildItemShareUrl(path: string, itemId: string): string {
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : DEFAULT_ORIGIN;
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${origin}${cleanPath}?item=${encodeURIComponent(itemId)}`;
}

export function ShareButton({
  path,
  itemId,
  title,
  text,
  className = "",
  compact = true,
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function",
    );
  }, []);

  const shareUrl = buildItemShareUrl(path, itemId);
  const shareText = text ? `${title} — ${text}` : `${title} | TJC Thulani Joseph`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Share link copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy link. Copy it from the address bar after opening.");
    }
  }

  async function handleNativeShare() {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({
        title,
        text: shareText,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet; no error toast needed.
    }
  }

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          aria-label={`Share ${title}`}
          title={`Share ${title}`}
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-border/80 bg-background/60 text-muted-foreground transition-colors hover:border-gold/60 hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            compact ? "size-9" : "h-9 px-3 text-xs font-medium"
          } ${className}`}
        >
          {copied ? (
            <Check className="size-3.5 text-gold" aria-hidden />
          ) : (
            <Share2 className="size-3.5" aria-hidden />
          )}
          {!compact && <span className="whitespace-nowrap">Share</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-48"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenuLabel className="truncate text-xs text-muted-foreground">
          {title}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void handleCopy()} className="gap-2">
          <Copy className="size-3.5 text-gold" aria-hidden />
          Copy link
        </DropdownMenuItem>
        {canNativeShare && (
          <DropdownMenuItem onSelect={() => void handleNativeShare()} className="gap-2">
            <Share2 className="size-3.5 text-gold" aria-hidden />
            Share on device
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2"
          >
            WhatsApp
            <ExternalLink className="size-3 text-muted-foreground" aria-hidden />
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2"
          >
            X / Twitter
            <ExternalLink className="size-3 text-muted-foreground" aria-hidden />
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a
            href={facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2"
          >
            Facebook
            <ExternalLink className="size-3 text-muted-foreground" aria-hidden />
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
