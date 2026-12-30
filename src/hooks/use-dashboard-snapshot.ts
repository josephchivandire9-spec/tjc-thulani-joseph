import { useQuery } from "@tanstack/react-query";
import { services } from "@/services";
import type { BaseRecord, ContentRecord } from "@/types";
import {
  LICENCE_REGISTER_SLUG,
  MEMBERSHIP_TIERS_SLUG,
  STOREFRONT_PRICING_SLUG,
  isBeatRecord,
  isStorefrontContactSubject,
  readFreePromoBanner,
  readLicenceRegister,
  recordToBeat,
  recordToSong,
} from "@/types/storefront";

export interface DashboardChecklistItem {
  id: string;
  title: string;
  detail: string;
  moduleSlug: string;
  ctaLabel: string;
  tone: "warning" | "info" | "done";
}

export interface DashboardSnapshot {
  publishedSongs: number;
  songsMissingAudio: number;
  publishedBeats: number;
  beatsMissingPreviews: number;
  publishedVideos: number;
  publishedPosts: number;
  mediaAssets: number;
  pendingOrders: number;
  openContacts: number;
  messagesCount: number;
  subscribersCount: number;
  issuedLicences: number;
  hasCustomTiers: boolean;
  hasCustomPricing: boolean;
  promoBannerEnabled: boolean;
  checklist: DashboardChecklistItem[];
}

const EMPTY_SNAPSHOT: DashboardSnapshot = {
  publishedSongs: 0,
  songsMissingAudio: 0,
  publishedBeats: 0,
  beatsMissingPreviews: 0,
  publishedVideos: 0,
  publishedPosts: 0,
  mediaAssets: 0,
  pendingOrders: 0,
  openContacts: 0,
  messagesCount: 0,
  subscribersCount: 0,
  issuedLicences: 0,
  hasCustomTiers: false,
  hasCustomPricing: false,
  promoBannerEnabled: false,
  checklist: [],
};

type ContactLike = BaseRecord & { subject?: string | null; status?: string | null };

async function safeList<T extends BaseRecord>(
  resource: string,
  perPage: number,
  extra?: { status?: string },
): Promise<{ items: T[]; total: number }> {
  try {
    const res = await services().repository<T>(resource).list({
      perPage,
      orderBy: "updated_at",
      ascending: false,
      ...(extra?.status ? { status: extra.status } : {}),
    });
    if (res.error) return { items: [], total: 0 };
    return { items: res.data.items, total: res.data.total };
  } catch {
    return { items: [], total: 0 };
  }
}

export function useDashboardSnapshot(enabled = true) {
  const query = useQuery({
    queryKey: ["dashboard-live-snapshot"],
    enabled,
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    queryFn: async (): Promise<DashboardSnapshot> => {
      const [
        songsRes,
        videosRes,
        postsRes,
        mediaRes,
        contactsRes,
        messagesRes,
        newsletterRes,
        configRes,
      ] = await Promise.all([
        safeList<ContentRecord>("songs", 100),
        safeList<ContentRecord>("videos", 50, { status: "published" }),
        safeList<ContentRecord>("posts", 50, { status: "published" }),
        safeList<BaseRecord>("media_library", 100),
        safeList<ContactLike>("contacts", 100),
        safeList<BaseRecord>("messages", 100),
        safeList<BaseRecord>("newsletter", 100),
        safeList<ContentRecord>("site_configuration", 40),
      ]);

      const activeSongsAndBeats = songsRes.items.filter(
        (r) => r.deleted_at === null && r.status === "published",
      );
      const songRecords = activeSongsAndBeats.filter((r) => !isBeatRecord(r)).map(recordToSong);
      const beatRecords = activeSongsAndBeats.filter((r) => isBeatRecord(r)).map((item) => recordToBeat(item));

      const songsMissingAudio = songRecords.filter(
        (s) => !s.audioUrl && !s.embed && s.externalLinks.length === 0,
      ).length;
      const beatsMissingPreviews = beatRecords.filter(
        (b) =>
          !b.previews[0].clipUrl &&
          !b.previews[1].clipUrl &&
          !b.audioUrl &&
          !b.embed &&
          b.externalLinks.length === 0,
      ).length;

      const activeContacts = contactsRes.items.filter((r) => r.deleted_at === null);
      const orderRecords = activeContacts.filter((r) => isStorefrontContactSubject(r.subject));
      const pendingOrders = orderRecords.filter((r) => {
        const s = String(r.status ?? "").toLowerCase();
        return s !== "archived" && s !== "resolved" && s !== "completed" && s !== "closed";
      }).length;
      const openContacts = activeContacts.filter((r) => {
        if (isStorefrontContactSubject(r.subject)) return false;
        const s = String(r.status ?? "").toLowerCase();
        return s !== "archived" && s !== "resolved" && s !== "closed";
      }).length;

      const activeConfigs = configRes.items.filter((r) => r.deleted_at === null);
      const licenceRecord =
        activeConfigs.find((r) => r.slug === LICENCE_REGISTER_SLUG) ?? null;
      const issuedLicences = readLicenceRegister(licenceRecord).length;

      const tiersRecord =
        activeConfigs.find((r) => r.slug === MEMBERSHIP_TIERS_SLUG) ?? null;
      const pricingRecord =
        activeConfigs.find((r) => r.slug === STOREFRONT_PRICING_SLUG) ?? null;
      const hasCustomTiers = Boolean(tiersRecord);
      const hasCustomPricing = Boolean(pricingRecord);
      const promoBannerEnabled = readFreePromoBanner(pricingRecord).enabled;

      const checklist: DashboardChecklistItem[] = [];

      if (pendingOrders > 0) {
        checklist.push({
          id: "pending-orders",
          title: `${pendingOrders} pending order${pendingOrders === 1 ? "" : "s"} awaiting review`,
          detail: "Confirm payment requests or issue QR-verified beat licences from Orders & Requests.",
          moduleSlug: "orders",
          ctaLabel: "Open Orders",
          tone: "warning",
        });
      }

      if (openContacts > 0) {
        checklist.push({
          id: "open-contacts",
          title: `${openContacts} open contact enquir${openContacts === 1 ? "y" : "ies"}`,
          detail: "Booking, collaboration, or direct support requests waiting for follow-up.",
          moduleSlug: "contacts",
          ctaLabel: "Review Contacts",
          tone: "warning",
        });
      }

      if (songsMissingAudio > 0) {
        checklist.push({
          id: "songs-missing-audio",
          title: `${songsMissingAudio} published song${songsMissingAudio === 1 ? " is" : "s are"} missing an audio file`,
          detail: "Attach an uploaded MP3/WAV or direct audio URL so visitors can stream these tracks.",
          moduleSlug: "music",
          ctaLabel: "Fix in Music",
          tone: "warning",
        });
      }

      if (beatsMissingPreviews > 0) {
        checklist.push({
          id: "beats-missing-previews",
          title: `${beatsMissingPreviews} published beat${beatsMissingPreviews === 1 ? " is" : "s are"} missing preview audio`,
          detail: "Attach a main beat file or Preview 1 / Preview 2 clips so buyers can audition before licensing.",
          moduleSlug: "beats",
          ctaLabel: "Fix in Beats",
          tone: "warning",
        });
      }

      if (!hasCustomTiers) {
        checklist.push({
          id: "default-tiers",
          title: "Membership tiers are using built-in defaults",
          detail: "Free, Supporter, and All-Access VIP are live. Save custom tiers anytime to tailor prices or perks.",
          moduleSlug: "storefront",
          ctaLabel: "Customize Plans",
          tone: "info",
        });
      }

      if (songRecords.length === 0) {
        checklist.push({
          id: "no-songs",
          title: "No published songs yet",
          detail: "Upload your first single so visitors can stream music right on the site.",
          moduleSlug: "music",
          ctaLabel: "Upload Song",
          tone: "info",
        });
      }

      if (beatRecords.length === 0) {
        checklist.push({
          id: "no-beats",
          title: "No published beats yet",
          detail: "Add your first instrumental with dual previews and 4-tier licensing.",
          moduleSlug: "beats",
          ctaLabel: "Upload Beat",
          tone: "info",
        });
      }

      if (videosRes.total === 0) {
        checklist.push({
          id: "no-videos",
          title: "No published videos yet",
          detail: "Publish music videos, visualizers, or studio sessions to keep fans engaged.",
          moduleSlug: "videos",
          ctaLabel: "Add Video",
          tone: "info",
        });
      }

      return {
        publishedSongs: songRecords.length,
        songsMissingAudio,
        publishedBeats: beatRecords.length,
        beatsMissingPreviews,
        publishedVideos: videosRes.total,
        publishedPosts: postsRes.total,
        mediaAssets: mediaRes.total,
        pendingOrders,
        openContacts,
        messagesCount: messagesRes.total,
        subscribersCount: newsletterRes.total,
        issuedLicences,
        hasCustomTiers,
        hasCustomPricing,
        promoBannerEnabled,
        checklist,
      };
    },
  });

  return {
    snapshot: query.data ?? EMPTY_SNAPSHOT,
    pending: query.isPending,
    refetch: query.refetch,
  };
}
