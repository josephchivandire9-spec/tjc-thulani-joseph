import type { ExternalMediaEmbed } from "@/lib/media";

interface InlineMediaEmbedProps {
  embed: ExternalMediaEmbed;
  compact?: boolean;
}

/**
 * Renders a validated official iframe player for YouTube, Spotify, SoundCloud, Vimeo, or TikTok
 * when a song or beat uses an external streaming link instead of an uploaded audio file.
 */
export function InlineMediaEmbed({ embed, compact = false }: InlineMediaEmbedProps) {
  if (embed.provider === "spotify") {
    return (
      <iframe
        src={embed.url}
        title={embed.title}
        loading="lazy"
        allow={embed.allow}
        allowFullScreen={embed.allowFullScreen}
        className={`w-full border-0 ${compact ? "h-[152px]" : "h-[152px]"}`}
      />
    );
  }

  if (embed.provider === "soundcloud") {
    return (
      <iframe
        src={embed.url}
        title={embed.title}
        loading="lazy"
        allow={embed.allow}
        className={`w-full border-0 ${compact ? "h-[120px]" : "h-[166px]"}`}
      />
    );
  }

  if (embed.provider === "tiktok") {
    return (
      <div className="flex w-full justify-center bg-black">
        <iframe
          src={embed.url}
          title={embed.title}
          loading="lazy"
          allow={embed.allow}
          allowFullScreen={embed.allowFullScreen}
          className="aspect-[9/16] w-full max-w-[360px] border-0"
        />
      </div>
    );
  }

  return (
    <div className="aspect-video w-full bg-black">
      <iframe
        src={embed.url}
        title={embed.title}
        loading="lazy"
        allow={embed.allow}
        allowFullScreen={embed.allowFullScreen}
        className="h-full w-full border-0"
      />
    </div>
  );
}
