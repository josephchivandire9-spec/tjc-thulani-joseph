import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { CURRENT_AGREEMENT_VERSION, PRODUCER_IDENTITY } from "@/config/licence-agreement";
import { services } from "@/services";
import {
  buildMembershipContactInput,
  buildOrderContactInput,
  type BeatLicenseTier,
  type LicenseCategory,
  type LicenseTierId,
  type MembershipTier,
  type StorefrontBeat,
} from "@/types/storefront";

export type CartItem =
  | {
      kind: "song";
      id: string;
      songId: string;
      title: string;
      subtitle: string;
      cover: string | null;
      priceUsd: number;
    }
  | {
      kind: "beat";
      id: string;
      beatId: string;
      beatCode: string;
      title: string;
      producer: string;
      genre: string;
      bpm: number;
      musicalKey: string;
      subtitle: string;
      cover: string | null;
      priceUsd: number;
      licenseTier: LicenseTierId;
      licenseName: string;
      category: LicenseCategory;
      durationMonths: number | null;
      durationLabel: string;
      formats: string;
      distributionLimit: string;
      rights: string[];
      includesLyrics: boolean;
      includesStems: boolean;
      lyricsSheet: string;
      agreementVersion: string;
    };

export interface PendingLicensePreview {
  licenseId: string;
  orderId: string;
  beatId: string;
  beatCode: string;
  beatTitle: string;
  producer: string;
  cover: string | null;
  bpm: number;
  musicalKey: string;
  genre: string;
  tier: LicenseTierId;
  tierName: string;
  category: LicenseCategory;
  durationLabel: string;
  formats: string;
  distributionLimit: string;
  rights: string[];
  includesLyrics: boolean;
  includesStems: boolean;
  buyerName: string;
  buyerEmail: string;
  priceUsd: number;
  currencyCode: string;
  displayTotal: string;
  requestedAt: string;
  paymentStatus: "pending";
  lyricsSheet: string;
  agreementVersion: string;
}

export interface PendingOrder {
  orderId: string;
  createdAt: string;
  buyerName: string;
  buyerEmail: string;
  paymentMethod: string;
  currencyCode: string;
  totalUsd: number;
  displayTotal: string;
  paymentStatus: "pending";
  items: CartItem[];
}

export interface PendingMembershipRequest {
  requestId: string;
  tierId: string;
  tierName: string;
  billing: "monthly" | "annual";
  priceUsd: number;
  currencyCode: string;
  displayTotal: string;
  memberName: string;
  memberEmail: string;
  paymentMethod: string;
  requestedAt: string;
  paymentStatus: "pending";
}

interface PersistedState {
  cart: CartItem[];
  pendingOrders: PendingOrder[];
  licensePreviews: PendingLicensePreview[];
  membershipRequests: PendingMembershipRequest[];
}

const STORAGE_KEY = "tjc-storefront-pending-v2";

const EMPTY_STATE: PersistedState = {
  cart: [],
  pendingOrders: [],
  licensePreviews: [],
  membershipRequests: [],
};

function loadState(): PersistedState {
  if (typeof window === "undefined") return EMPTY_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      cart: Array.isArray(parsed.cart) ? parsed.cart : [],
      pendingOrders: Array.isArray(parsed.pendingOrders) ? parsed.pendingOrders : [],
      licensePreviews: Array.isArray(parsed.licensePreviews) ? parsed.licensePreviews : [],
      membershipRequests: Array.isArray(parsed.membershipRequests) ? parsed.membershipRequests : [],
    };
  } catch {
    return EMPTY_STATE;
  }
}

function makeSerial(prefix: string): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  return `${prefix}-${new Date().getFullYear()}-${num}`;
}

interface StorefrontContextValue {
  cart: CartItem[];
  pendingOrders: PendingOrder[];
  licensePreviews: PendingLicensePreview[];
  membershipRequests: PendingMembershipRequest[];
  cartOpen: boolean;
  libraryOpen: boolean;
  activeLicensePreview: PendingLicensePreview | null;
  licenseModalBeat: StorefrontBeat | null;
  membershipModal: { tier: MembershipTier; billing: "monthly" | "annual" } | null;
  setCartOpen: (open: boolean) => void;
  setLibraryOpen: (open: boolean) => void;
  openLicensePreview: (cert: PendingLicensePreview | null) => void;
  openBeatLicenseModal: (beat: StorefrontBeat | null) => void;
  openMembershipModal: (payload: { tier: MembershipTier; billing: "monthly" | "annual" } | null) => void;
  addSongToCart: (song: {
    id: string;
    title: string;
    artist: string;
    cover: string | null;
    priceUsd: number;
  }) => void;
  addBeatToCart: (beat: StorefrontBeat, tier: BeatLicenseTier) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
  submitPendingOrder: (input: {
    buyerName: string;
    buyerEmail: string;
    paymentMethod: string;
    currencyCode: string;
    displayTotal: string;
  }) => { order: PendingOrder; licensePreviews: PendingLicensePreview[] };
  removePendingOrder: (orderId: string) => void;
  submitMembershipRequest: (input: {
    tier: MembershipTier;
    billing: "monthly" | "annual";
    memberName: string;
    memberEmail: string;
    paymentMethod: string;
    currencyCode: string;
    displayTotal: string;
  }) => PendingMembershipRequest;
  removeMembershipRequest: (requestId: string) => void;
  hasPendingSongOrder: (songId: string) => boolean;
  hasPendingBeatOrder: (beatId: string) => boolean;
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

export function StorefrontProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [activeLicensePreview, setActiveLicensePreview] = useState<PendingLicensePreview | null>(null);
  const [licenseModalBeat, setLicenseModalBeat] = useState<StorefrontBeat | null>(null);
  const [membershipModal, setMembershipModal] = useState<{
    tier: MembershipTier;
    billing: "monthly" | "annual";
  } | null>(null);

  useEffect(() => {
    setState(loadState());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues.
    }
  }, [state, hydrated]);

  const hasPendingSongOrder = useCallback(
    (songId: string) =>
      state.pendingOrders.some((order) =>
        order.items.some((item) => item.kind === "song" && item.songId === songId),
      ),
    [state.pendingOrders],
  );

  const hasPendingBeatOrder = useCallback(
    (beatId: string) =>
      state.pendingOrders.some((order) =>
        order.items.some((item) => item.kind === "beat" && item.beatId === beatId),
      ),
    [state.pendingOrders],
  );

  const addSongToCart = useCallback(
    (song: { id: string; title: string; artist: string; cover: string | null; priceUsd: number }) => {
      setState((prev) => {
        const exists = prev.cart.some((item) => item.id === `song:${song.id}`);
        if (exists) return prev;
        return {
          ...prev,
          cart: [
            ...prev.cart,
            {
              kind: "song",
              id: `song:${song.id}`,
              songId: song.id,
              title: song.title,
              subtitle: `${song.artist} · HQ Audio Download`,
              cover: song.cover,
              priceUsd: song.priceUsd,
            },
          ],
        };
      });
      toast.success(`Added "${song.title}" to your bag`);
      setCartOpen(true);
    },
    [],
  );

  const addBeatToCart = useCallback((beat: StorefrontBeat, tier: BeatLicenseTier) => {
    setState((prev) => {
      const filtered = prev.cart.filter((item) => !(item.kind === "beat" && item.beatId === beat.id));
      return {
        ...prev,
        cart: [
          ...filtered,
          {
            kind: "beat",
            id: `beat:${beat.id}:${tier.id}`,
            beatId: beat.id,
            beatCode: beat.beatCode,
            title: beat.title,
            producer: beat.producer || PRODUCER_IDENTITY,
            genre: beat.genre,
            bpm: beat.bpm,
            musicalKey: beat.musicalKey,
            subtitle: `${tier.name} (${tier.durationLabel}) · ${beat.bpm} BPM · ${beat.musicalKey}`,
            cover: beat.cover,
            priceUsd: tier.priceUsd,
            licenseTier: tier.id,
            licenseName: tier.name,
            category: tier.category,
            durationMonths: tier.durationMonths,
            durationLabel: tier.durationLabel,
            formats: tier.formats,
            distributionLimit: tier.distributionLimit,
            rights: tier.rights,
            includesLyrics: tier.includesLyrics,
            includesStems: tier.includesStems,
            lyricsSheet: beat.lyricsSheet,
            agreementVersion: CURRENT_AGREEMENT_VERSION,
          },
        ],
      };
    });
    setLicenseModalBeat(null);
    toast.success(`Added "${beat.title}" (${tier.name} License) to your bag`);
    setCartOpen(true);
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      cart: prev.cart.filter((item) => item.id !== id),
    }));
  }, []);

  const clearCart = useCallback(() => {
    setState((prev) => ({ ...prev, cart: [] }));
  }, []);

  const submitPendingOrder = useCallback(
    (input: {
      buyerName: string;
      buyerEmail: string;
      paymentMethod: string;
      currencyCode: string;
      displayTotal: string;
    }) => {
      const orderId = makeSerial("TJC-ORD");
      const nowIso = new Date().toISOString();
      const totalUsd = state.cart.reduce((sum, item) => sum + item.priceUsd, 0);

      const order: PendingOrder = {
        orderId,
        createdAt: nowIso,
        buyerName: input.buyerName,
        buyerEmail: input.buyerEmail,
        paymentMethod: input.paymentMethod,
        currencyCode: input.currencyCode,
        totalUsd,
        displayTotal: input.displayTotal,
        paymentStatus: "pending",
        items: [...state.cart],
      };

      const newPreviews: PendingLicensePreview[] = [];
      for (const item of state.cart) {
        if (item.kind === "beat") {
          newPreviews.push({
            licenseId: makeSerial("TJC-DRAFT"),
            orderId,
            beatId: item.beatId,
            beatCode: item.beatCode,
            beatTitle: item.title,
            producer: item.producer,
            cover: item.cover,
            bpm: item.bpm,
            musicalKey: item.musicalKey,
            genre: item.genre,
            tier: item.licenseTier,
            tierName: item.licenseName,
            category: item.category,
            durationLabel: item.durationLabel,
            formats: item.formats,
            distributionLimit: item.distributionLimit,
            rights: item.rights,
            includesLyrics: item.includesLyrics,
            includesStems: item.includesStems,
            buyerName: input.buyerName,
            buyerEmail: input.buyerEmail,
            priceUsd: item.priceUsd,
            currencyCode: input.currencyCode,
            displayTotal: input.displayTotal,
            requestedAt: nowIso,
            paymentStatus: "pending",
            lyricsSheet: item.lyricsSheet,
            agreementVersion: item.agreementVersion,
          });
        }
      }

      setState((prev) => ({
        ...prev,
        cart: [],
        pendingOrders: [order, ...prev.pendingOrders],
        licensePreviews: [...newPreviews, ...prev.licensePreviews],
      }));

      void services()
        .repository("contacts")
        .create(
          buildOrderContactInput({
            kind: "order",
            referenceId: order.orderId,
            buyerName: order.buyerName,
            buyerEmail: order.buyerEmail,
            paymentMethod: order.paymentMethod,
            currencyCode: order.currencyCode,
            totalUsd: order.totalUsd,
            displayTotal: order.displayTotal,
            paymentStatus: "pending",
            createdAt: order.createdAt,
            items: order.items.map((item) => ({
              kind: item.kind,
              title: item.title,
              subtitle: item.subtitle,
              ...(item.kind === "beat" ? { licenseName: item.licenseName } : {}),
              priceUsd: item.priceUsd,
            })),
          }) as never,
        )
        .catch(() => {
          // Keeps local pending order even when backend is not configured yet.
        });

      toast.info("Order saved as Payment Pending", {
        description: `Reference ${orderId} is awaiting live payment gateway confirmation.`,
      });

      return { order, licensePreviews: newPreviews };
    },
    [state.cart],
  );

  const removePendingOrder = useCallback((orderId: string) => {
    setState((prev) => ({
      ...prev,
      pendingOrders: prev.pendingOrders.filter((o) => o.orderId !== orderId),
      licensePreviews: prev.licensePreviews.filter((l) => l.orderId !== orderId),
    }));
    toast.info("Removed pending order");
  }, []);

  const submitMembershipRequest = useCallback(
    (input: {
      tier: MembershipTier;
      billing: "monthly" | "annual";
      memberName: string;
      memberEmail: string;
      paymentMethod: string;
      currencyCode: string;
      displayTotal: string;
    }) => {
      const request: PendingMembershipRequest = {
        requestId: makeSerial("TJC-MEM"),
        tierId: input.tier.id,
        tierName: input.tier.name,
        billing: input.billing,
        priceUsd: input.billing === "annual" ? input.tier.annualUsd : input.tier.monthlyUsd,
        currencyCode: input.currencyCode,
        displayTotal: input.displayTotal,
        memberName: input.memberName,
        memberEmail: input.memberEmail,
        paymentMethod: input.paymentMethod,
        requestedAt: new Date().toISOString(),
        paymentStatus: "pending",
      };

      setState((prev) => ({
        ...prev,
        membershipRequests: [request, ...prev.membershipRequests],
      }));
      setMembershipModal(null);
      void services()
        .repository("contacts")
        .create(
          buildMembershipContactInput({
            kind: "membership",
            referenceId: request.requestId,
            buyerName: request.memberName,
            buyerEmail: request.memberEmail,
            tierId: request.tierId,
            tierName: request.tierName,
            billing: request.billing,
            paymentMethod: request.paymentMethod,
            currencyCode: request.currencyCode,
            priceUsd: request.priceUsd,
            displayTotal: request.displayTotal,
            paymentStatus: "pending",
            createdAt: request.requestedAt,
          }) as never,
        )
        .catch(() => {
          // Keeps local pending request even when backend is not configured yet.
        });

      toast.info("Membership request saved as Payment Pending", {
        description: `${request.requestId} (${input.tier.name}) is awaiting live billing confirmation.`,
      });
      return request;
    },
    [],
  );

  const removeMembershipRequest = useCallback((requestId: string) => {
    setState((prev) => ({
      ...prev,
      membershipRequests: prev.membershipRequests.filter((r) => r.requestId !== requestId),
    }));
    toast.info("Removed pending membership request");
  }, []);

  const value = useMemo<StorefrontContextValue>(
    () => ({
      cart: state.cart,
      pendingOrders: state.pendingOrders,
      licensePreviews: state.licensePreviews,
      membershipRequests: state.membershipRequests,
      cartOpen,
      libraryOpen,
      activeLicensePreview,
      licenseModalBeat,
      membershipModal,
      setCartOpen,
      setLibraryOpen,
      openLicensePreview: setActiveLicensePreview,
      openBeatLicenseModal: setLicenseModalBeat,
      openMembershipModal: setMembershipModal,
      addSongToCart,
      addBeatToCart,
      removeFromCart,
      clearCart,
      submitPendingOrder,
      removePendingOrder,
      submitMembershipRequest,
      removeMembershipRequest,
      hasPendingSongOrder,
      hasPendingBeatOrder,
    }),
    [
      state,
      cartOpen,
      libraryOpen,
      activeLicensePreview,
      licenseModalBeat,
      membershipModal,
      addSongToCart,
      addBeatToCart,
      removeFromCart,
      clearCart,
      submitPendingOrder,
      removePendingOrder,
      submitMembershipRequest,
      removeMembershipRequest,
      hasPendingSongOrder,
      hasPendingBeatOrder,
    ],
  );

  return <StorefrontContext.Provider value={value}>{children}</StorefrontContext.Provider>;
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (!ctx) throw new Error("useStorefront must be used inside StorefrontProvider");
  return ctx;
}
