/**
 * Single source of truth for public brand metadata and navigation.
 * Update here — every layout, menu and SEO tag reads from this file.
 */
export const SITE = {
  brand: "TJC",
  name: "Thulani Joseph",
  fullName: "TJC | Thulani Joseph",
  system: "TJC OS",
  tagline: "Stream the sound, license original beats, and support TJC directly.",
  description:
    "The official digital headquarters of Thulani Joseph — stream songs free, buy original beats with instant licensing, watch live sessions, and join the TJC community.",
  locale: "en",
} as const;

export type NavItem = {
  label: string;
  to: string;
  description?: string;
};

/** Strictly 5 concise single-line links for the top navigation bar contract. */
export const PRIMARY_NAV: NavItem[] = [
  { label: "Discover", to: "/" },
  { label: "Music", to: "/music" },
  { label: "Beats", to: "/beats" },
  { label: "Videos", to: "/videos" },
  { label: "Membership", to: "/membership" },
];

/** Full creative universe routes preserved in footer and mobile menu. */
export const MORE_NAV: NavItem[] = [
  { label: "About", to: "/about" },
  { label: "Gallery", to: "/gallery" },
  { label: "Projects", to: "/projects" },
  { label: "Blog", to: "/blog" },
  { label: "News", to: "/news" },
  { label: "Contact", to: "/contact" },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "Links", to: "/links" },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
];
