import { useEffect } from "react";
import type { StorefrontBeat, StorefrontSong } from "@/types/storefront";
import type { ContentRecord } from "@/types";
import type { PublishedRecord } from "@/components/public/published-collection";
import { resolveMedia } from "@/lib/media";

const SITE_ORIGIN = "https://my-page.tjc-thulani-joseph-os.workers.dev";
const SCHEMA_ATTR = "data-tjc-dynamic-schema";

function safeJsonLd(payload: unknown): string {
  return JSON.stringify(payload).replace(/</g, "\\u003c");
}

/**
 * Safely manages a single dynamic JSON-LD script element in document.head
 * without touching the preserved Google Search Console verification tag or canonical links.
 */
export function DynamicJsonLd({
  schemaKey,
  data,
}: {
  schemaKey: string;
  data: Record<string, unknown> | null;
}) {
  useEffect(() => {
    if (typeof document === "undefined" || !data) return;
    const head = document.head;
    const selector = `script[${SCHEMA_ATTR}="${schemaKey}"]`;
    let script = head.querySelector<HTMLScriptElement>(selector);
    if (!script) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute(SCHEMA_ATTR, schemaKey);
      head.appendChild(script);
    }
    script.textContent = safeJsonLd(data);
    return () => {
      script?.remove();
    };
  }, [schemaKey, data]);

  return null;
}

export function buildMusicListSchema(songs: StorefrontSong[]): Record<string, unknown> | null {
  if (songs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "TJC Thulani Joseph — Songs",
    url: `${SITE_ORIGIN}/music`,
    itemListElement: songs.slice(0, 30).map((song, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "MusicRecording",
        name: song.title,
        byArtist: { "@type": "MusicGroup", name: song.artist },
        inAlbum: { "@type": "MusicAlbum", name: song.album },
        genre: song.genre,
        url: `${SITE_ORIGIN}/music?item=${encodeURIComponent(song.id)}`,
        ...(song.cover ? { image: song.cover } : {}),
        ...(song.durationSec ? { duration: `PT${Math.round(song.durationSec)}S` } : {}),
        ...(song.description ? { description: song.description } : {}),
        ...(song.publishedAt ? { datePublished: song.publishedAt } : {}),
      },
    })),
  };
}

export function buildBeatListSchema(beats: StorefrontBeat[]): Record<string, unknown> | null {
  if (beats.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "TJC Thulani Joseph — Beat Store",
    url: `${SITE_ORIGIN}/beats`,
    itemListElement: beats.slice(0, 30).map((beat, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Product",
        name: `${beat.title} (Instrumental Beat)`,
        sku: beat.beatCode,
        category: beat.genre,
        brand: { "@type": "Brand", name: "TJC OS" },
        url: `${SITE_ORIGIN}/beats?item=${encodeURIComponent(beat.id)}`,
        ...(beat.cover ? { image: beat.cover } : {}),
        description:
          beat.description ||
          `${beat.genre} beat produced by ${beat.producer} at ${beat.bpm} BPM (${beat.musicalKey}).`,
        offers: {
          "@type": "Offer",
          price: beat.licenses[0]?.priceUsd ?? 29,
          priceCurrency: "USD",
          availability: beat.soldExclusively
            ? "https://schema.org/OutOfStock"
            : "https://schema.org/InStock",
          url: `${SITE_ORIGIN}/beats?item=${encodeURIComponent(beat.id)}`,
        },
      },
    })),
  };
}

export function buildMediaListSchema(
  resource: "songs" | "videos" | "gallery",
  items: ContentRecord[],
): Record<string, unknown> | null {
  if (items.length === 0) return null;
  const routePath = resource === "songs" ? "/music" : resource === "videos" ? "/videos" : "/gallery";
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `TJC Thulani Joseph — ${resource === "songs" ? "Music" : resource === "videos" ? "Videos" : "Gallery"}`,
    url: `${SITE_ORIGIN}${routePath}`,
    itemListElement: items.slice(0, 30).map((item, idx) => {
      const meta = (item.metadata ?? {}) as Record<string, unknown>;
      const cover = resolveMedia(
        meta,
        resource === "songs" ? "cover" : resource === "videos" ? "thumbnail" : "image",
        item.thumbnail_url,
      );
      const url = `${SITE_ORIGIN}${routePath}?item=${encodeURIComponent(item.id)}`;
      if (resource === "videos") {
        return {
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "VideoObject",
            name: item.title ?? "TJC Video",
            description: item.description ?? `Video release by TJC Thulani Joseph`,
            url,
            ...(cover ? { thumbnailUrl: cover } : {}),
            ...(item.published_at ? { uploadDate: item.published_at } : {}),
          },
        };
      }
      if (resource === "gallery") {
        return {
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "ImageObject",
            name: item.title ?? "TJC Photo",
            description: item.description ?? `Official photo from TJC Thulani Joseph`,
            url,
            ...(cover ? { contentUrl: cover } : {}),
            ...(item.published_at ? { datePublished: item.published_at } : {}),
          },
        };
      }
      return {
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "MusicRecording",
          name: item.title ?? "TJC Song",
          byArtist: { "@type": "MusicGroup", name: "Thulani Joseph" },
          url,
          ...(cover ? { image: cover } : {}),
        },
      };
    }),
  };
}

export function buildPublishedListSchema(
  resource: string,
  items: PublishedRecord[],
): Record<string, unknown> | null {
  if (items.length === 0) return null;
  const routePath =
    resource === "posts"
      ? "/blog"
      : resource === "news"
        ? "/news"
        : resource === "projects"
          ? "/projects"
          : "/";
  const schemaType =
    resource === "posts" ? "BlogPosting" : resource === "news" ? "NewsArticle" : "CreativeWork";
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `TJC Thulani Joseph — ${resource}`,
    url: `${SITE_ORIGIN}${routePath}`,
    itemListElement: items.slice(0, 30).map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": schemaType,
        headline: item.title ?? "Untitled",
        name: item.title ?? "Untitled",
        author: { "@type": "Person", name: "Thulani Joseph" },
        url: `${SITE_ORIGIN}${routePath}?item=${encodeURIComponent(item.id)}`,
        ...(item.description ? { description: item.description } : {}),
        ...(item.thumbnail_url ? { image: item.thumbnail_url } : {}),
        ...(item.published_at ? { datePublished: item.published_at } : {}),
      },
    })),
  };
}
