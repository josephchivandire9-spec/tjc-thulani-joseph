
import { Link } from "@tanstack/react-router";

import { usePublicSiteSettings } from "@/components/public/site-settings";
import { SITE } from "@/constants/site";
import { cn } from "@/lib/utils";
import { SafeImage } from "@/components/public/home/safe-image";

export function Logo({
  className,
  size = 40,
}: {
  className?: string;
  size?: number;
}) {
  const { settings } = usePublicSiteSettings();

  const imageUrl = settings.logoUrl;
  const siteName = settings.siteName || SITE.name;

  const textMark = (
    <span
      className="flex shrink-0 items-center font-display text-xl font-bold tracking-[0.12em] text-gold-gradient"
      aria-hidden="true"
    >
      TJC<span className="ml-1 text-xs font-semibold tracking-[0.08em] text-foreground">OS</span>
    </span>
  );

  return (
    <Link
      to="/"
      className={cn(
        "group inline-flex min-w-0 items-center gap-3",
        className,
      )}
      aria-label={`${siteName} — home`}
    >
      {imageUrl ? (
        <SafeImage
          src={imageUrl}
          alt=""
          width={size}
          height={size}
          fallback={textMark}
          className="shrink-0 rounded-md object-cover transition-transform duration-500 group-hover:scale-105"
          style={{
            width: size,
            height: size,
          }}
        />
      ) : (
        textMark
      )}

      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate font-display text-sm font-semibold tracking-[0.12em] text-foreground">
          {siteName}
        </span>

        <span className="mt-1 text-[0.58rem] uppercase tracking-[0.2em] text-gold">
          Official digital home
        </span>
      </span>
    </Link>
  );
}
