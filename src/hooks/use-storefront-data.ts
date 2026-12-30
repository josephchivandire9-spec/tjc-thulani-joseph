import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePublished, formatDate } from "@/components/public/home/home-data";
import { services } from "@/services";
import { resolveMedia } from "@/lib/media";
import type { ContentRecord } from "@/types";
import {
  BEAT_LICENSE_TEMPLATES_SLUG,
  DEFAULT_FREE_PROMO_BANNER,
  DEFAULT_HOT_BANNER_CONFIG,
  DEFAULT_MEMBERSHIP_TIERS,
  HOT_BANNER_SLUG,
  LICENCE_VERIFY_INDEX_SLUG,
  MEMBERSHIP_TIERS_SLUG,
  STOREFRONT_PRICING_SLUG,
  isBeatRecord,
  readFreePromoBanner,
  readHotBannerConfig,
  readLicenseTemplates,
  readMembershipTiers,
  readStorefrontPricing,
  readVerificationIndex,
  recordToBeat,
  recordToSong,
  type ActivityFeedItem,
} from "@/types/storefront";

export function usePublishedCatalogRecords(limit = 60) {
  return usePublished("songs", limit);
}

export function usePublishedSongs(limit = 60) {
  const query = usePublishedCatalogRecords(limit);
  const songs = useMemo(
    () =>
      query.items
        .filter((item) => !isBeatRecord(item))
        .map(recordToSong)
        .sort((a, b) => {
          if (a.isHot !== b.isHot) return a.isHot ? -1 : 1;
          return 0;
        }),
    [query.items],
  );
  return { songs, pending: query.pending, error: query.error };
}

export function usePublishedBeats(limit = 60) {
  const query = usePublishedCatalogRecords(limit);
  const { templates } = usePublishedLicenseTemplates();
  const beats = useMemo(
    () =>
      query.items
        .filter((item) => isBeatRecord(item))
        .map((item) => recordToBeat(item, templates))
        .sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return 0;
        }),
    [query.items, templates],
  );
  return { beats, pending: query.pending, error: query.error };
}

export function usePublishedMembershipTiers() {
  const query = useQuery({
    queryKey: ["public-site-config", MEMBERSHIP_TIERS_SLUG],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("site_configuration")
        .list({
          status: "published",
          perPage: 25,
          orderBy: "updated_at",
          ascending: false,
        });
      if (result.error) {
        return DEFAULT_MEMBERSHIP_TIERS;
      }
      const record =
        result.data.items.find(
          (item) => item.slug === MEMBERSHIP_TIERS_SLUG && item.deleted_at === null,
        ) ?? null;
      if (!record) return DEFAULT_MEMBERSHIP_TIERS;
      return readMembershipTiers(record).filter((tier) => tier.enabled);
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  return {
    tiers: query.data ?? DEFAULT_MEMBERSHIP_TIERS,
    pending: query.isPending,
    error: query.error,
  };
}

export function usePublishedStorefrontPricing() {
  return useQuery({
    queryKey: ["public-site-config", STOREFRONT_PRICING_SLUG],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("site_configuration")
        .list({
          status: "published",
          perPage: 25,
          orderBy: "updated_at",
          ascending: false,
        });
      if (result.error) {
        return null;
      }
      const record =
        result.data.items.find(
          (item) => item.slug === STOREFRONT_PRICING_SLUG && item.deleted_at === null,
        ) ?? null;
      return readStorefrontPricing(record);
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}

export function usePublishedFreePromoBanner() {
  const query = useQuery({
    queryKey: ["public-site-config", STOREFRONT_PRICING_SLUG, "free-promo-banner"],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("site_configuration")
        .list({
          status: "published",
          perPage: 25,
          orderBy: "updated_at",
          ascending: false,
        });
      if (result.error) {
        return DEFAULT_FREE_PROMO_BANNER;
      }
      const record =
        result.data.items.find(
          (item) => item.slug === STOREFRONT_PRICING_SLUG && item.deleted_at === null,
        ) ?? null;
      return readFreePromoBanner(record);
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  return {
    banner: query.data ?? DEFAULT_FREE_PROMO_BANNER,
    pending: query.isPending,
  };
}

export function usePublishedHotBanner() {
  const query = useQuery({
    queryKey: ["public-site-config", HOT_BANNER_SLUG],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("site_configuration")
        .list({
          status: "published",
          perPage: 25,
          orderBy: "updated_at",
          ascending: false,
        });
      if (result.error) {
        return DEFAULT_HOT_BANNER_CONFIG;
      }
      const record =
        result.data.items.find(
          (item) => item.slug === HOT_BANNER_SLUG && item.deleted_at === null,
        ) ?? null;
      return readHotBannerConfig(record);
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  return {
    config: query.data ?? DEFAULT_HOT_BANNER_CONFIG,
    pending: query.isPending,
    error: query.error,
  };
}

export function usePublishedLicenseTemplates() {
  const query = useQuery({
    queryKey: ["public-site-config", BEAT_LICENSE_TEMPLATES_SLUG],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("site_configuration")
        .list({
          status: "published",
          perPage: 25,
          orderBy: "updated_at",
          ascending: false,
        });
      if (result.error) {
        return readLicenseTemplates(null);
      }
      const record =
        result.data.items.find(
          (item) => item.slug === BEAT_LICENSE_TEMPLATES_SLUG && item.deleted_at === null,
        ) ?? null;
      return readLicenseTemplates(record);
    },
    staleTime: 60_000,
  });

  return {
    templates: query.data ?? readLicenseTemplates(null),
    pending: query.isPending,
  };
}

export function usePublicVerificationIndex() {
  const query = useQuery({
    queryKey: ["public-site-config", LICENCE_VERIFY_INDEX_SLUG],
    queryFn: async () => {
      const result = await services()
        .repository<ContentRecord>("site_configuration")
        .list({
          status: "published",
          perPage: 40,
          orderBy: "updated_at",
          ascending: false,
        });
      if (result.error) return [];
      const record =
        result.data.items.find(
          (item) => item.slug === LICENCE_VERIFY_INDEX_SLUG && item.deleted_at === null,
        ) ?? null;
      return readVerificationIndex(record);
    },
    staleTime: 20_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  return {
    entries: query.data ?? [],
    pending: query.isPending,
    refetch: query.refetch,
  };
}

export function useLatestActivity(limit = 5) {
  const songsQuery = usePublishedCatalogRecords(20);
  const videosQuery = usePublished("videos", 10);
  const postsQuery = usePublished("posts", 10);

  const items = useMemo<ActivityFeedItem[]>(() => {
    const entries: ActivityFeedItem[] = [];

    for (const rec of songsQuery.items) {
      const meta = (rec.metadata ?? {}) as Record<string, unknown>;
      const beat = isBeatRecord(rec);
      const rawDate = rec.published_at ?? rec.updated_at;
      entries.push({
        id: `${beat ? "beat" : "song"}:${rec.id}`,
        kind: beat ? "beat" : "song",
        label: beat ? "New beat" : "New song",
        title: rec.title?.trim() || "Untitled",
        timestamp: formatDate(rawDate) ?? "Published",
        dateValue: rawDate ? Date.parse(rawDate) || 0 : 0,
        cover: resolveMedia(meta, "cover", rec.thumbnail_url),
        to: beat ? "/beats" : "/music",
      });
    }

    for (const rec of videosQuery.items) {
      const meta = (rec.metadata ?? {}) as Record<string, unknown>;
      const rawDate = rec.published_at ?? rec.updated_at;
      entries.push({
        id: `video:${rec.id}`,
        kind: "video",
        label: "New video",
        title: rec.title?.trim() || "Untitled video",
        timestamp: formatDate(rawDate) ?? "Published",
        dateValue: rawDate ? Date.parse(rawDate) || 0 : 0,
        cover: resolveMedia(meta, "thumbnail", rec.thumbnail_url),
        to: "/videos",
      });
    }

    for (const rec of postsQuery.items) {
      const meta = (rec.metadata ?? {}) as Record<string, unknown>;
      const rawDate = rec.published_at ?? rec.updated_at;
      entries.push({
        id: `post:${rec.id}`,
        kind: "post",
        label: "Update",
        title: rec.title?.trim() || "New post",
        timestamp: formatDate(rawDate) ?? "Published",
        dateValue: rawDate ? Date.parse(rawDate) || 0 : 0,
        cover: resolveMedia(meta, "featured_image", rec.thumbnail_url),
        to: "/blog",
      });
    }

    return entries.sort((a, b) => b.dateValue - a.dateValue).slice(0, limit);
  }, [songsQuery.items, videosQuery.items, postsQuery.items, limit]);

  return {
    items,
    pending: songsQuery.pending || videosQuery.pending || postsQuery.pending,
  };
}
