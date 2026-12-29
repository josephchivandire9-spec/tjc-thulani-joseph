export const PRODUCER_IDENTITY = "TJC Thulani Joseph";
export const PLATFORM_IDENTITY = "TJC OS";
export const OFFICIAL_CREDIT_TEXT = `Produced by ${PRODUCER_IDENTITY} · Licensed through ${PLATFORM_IDENTITY}`;
export const CURRENT_AGREEMENT_VERSION = "TJC-AGR-v1.0";
export const AGREEMENT_LEGAL_NOTICE =
  "Original TJC OS template drafted for the South African business context. Have a qualified South African entertainment or intellectual property attorney review final terms prior to commercial reliance.";

export interface AgreementSection {
  number: number;
  title: string;
  body: string[];
}

export const TJC_LICENCE_AGREEMENT_SECTIONS: AgreementSection[] = [
  {
    number: 1,
    title: "Parties — TJC OS and the Customer",
    body: [
      `This Music Licensing Agreement ("Agreement") is entered into between ${PLATFORM_IDENTITY} ("Platform" / "Licensing Authority"), operating as the official commercial licensing platform for the producer known professionally as ${PRODUCER_IDENTITY} ("Producer"), and the purchaser identified on the accompanying Official Music Licence Certificate ("Licensee" or "Customer").`,
      "The general terms set out below govern the rights granted, while the accompanying individually numbered Certificate identifies the specific beat, package, duration, and licence reference issued to the Licensee.",
    ],
  },
  {
    number: 2,
    title: "Definitions — Beats, Music, Licence and Commercial Use",
    body: [
      '"Beat" or "Track" means the original instrumental musical composition and sound recording created by the Producer and listed under a permanent Beat ID in the TJC OS catalogue.',
      '"New Song" means a derivative master recording created by combining the Beat with the Licensee\'s original vocals, lyrics, or musical performance.',
      '"Licence" means the limited permission granted under the package stated on the Certificate (Basic, Premium, Unlimited, or Exclusive). It is not a transfer of underlying copyright unless expressly executed as a separate Exclusive assignment.',
      '"Commercial Use" means distribution, streaming, digital downloads, monetisation, live performances, or media releases intended to generate revenue or promote an artist brand.',
    ],
  },
  {
    number: 3,
    title: "Licence Grant — Rights Purchased by the Customer",
    body: [
      "Subject to full payment verification and ongoing compliance with this Agreement, TJC OS grants the Licensee the non-exclusive (for Basic, Premium, and Unlimited packages) or exclusive (for the Exclusive package) right to record, reproduce, distribute, and publicly perform one (1) New Song incorporating the Beat during the stated validity duration.",
      "For Exclusive licences, TJC OS stops issuing new non-exclusive licences for the Beat upon clearance. Any non-exclusive licences legitimately issued before the Exclusive sale remain valid under their original agreements, and this prior history is disclosed to the Exclusive Licensee before issuance.",
    ],
  },
  {
    number: 4,
    title: "Permitted Use — What the Customer May Do",
    body: [
      "Write, record, mix, and master original vocals or performances over the Beat to create a New Song.",
      "Release and monetise the New Song on recognised digital streaming and distribution platforms—including Spotify, Apple Music, YouTube Music, Deezer, and Amazon Music—within the stream, download, and video limits stated for the purchased package.",
      "Deliver audio files correspond strictly to the licensed tier: Basic (high-quality MP3), Premium (MP3 + WAV), Unlimited (MP3 + WAV + trackout stems where available), and Exclusive (agreed master package including stems where available).",
      "Perform the New Song at live events and share promotional clips on social media platforms subject to proper attribution.",
    ],
  },
  {
    number: 5,
    title: "Restrictions — What the Customer May Not Do",
    body: [
      "Do not resell, lease, sublicense, share, transfer, gift, or redistribute the raw Beat (or its stems) on its own or as part of a beat pack, sample library, or competing instrumental catalogue.",
      "Do not release the Beat unmodified without substantial original vocal, lyrical, or musical contribution.",
      "Do not use the Beat in hate speech, unlawful, defamatory, or fraudulent material, or register the underlying Beat composition as exclusively authored by the Licensee.",
      "Never guess, alter, forge, or reuse a TJC OS Licence Reference ID or QR verification stamp.",
    ],
  },
  {
    number: 6,
    title: "Ownership and Copyright",
    body: [
      `All rights, title, and copyright in the underlying Beat composition and original instrumental recording remain the sole intellectual property of ${PRODUCER_IDENTITY} and/or ${PLATFORM_IDENTITY}.`,
      "The Licensee retains ownership of their newly written lyrics and recorded vocal performances, while the Producer retains agreed underlying composition rights and publishing share as specified in the applicable split sheet or Exclusive buyout schedule.",
    ],
  },
  {
    number: 7,
    title: "Producer Credit and Attribution",
    body: [
      `All commercial and public releases incorporating the Beat must include clear producer credit wherever credits are supported: "${OFFICIAL_CREDIT_TEXT}".`,
      "Separating artist identity from platform authority ensures proper recognition for Thulani Joseph across streaming services while identifying TJC OS as the authorised licensing platform.",
    ],
  },
  {
    number: 8,
    title: "Payment and Licence Activation",
    body: [
      "A licence is NOT active during draft or checkout preview states marked 'Payment Pending'. Only once payment is confirmed and TJC OS officially issues a permanent unique Licence Reference ID (TJC-LIC-XXXX-XXXX-XXXX) does the Licence activate.",
      "Prices are anchored in USD and may be displayed in ZAR or other supported currencies at the current TJC OS conversion rate. Refunds, chargebacks, or reversed payments may result in suspension or termination of the issued Licence.",
    ],
  },
  {
    number: 9,
    title: "Distribution and Monetisation",
    body: [
      "All three non-exclusive packages (Basic, Premium, and Unlimited) allow commercial music release, streaming monetisation, and digital distribution through recognised platforms within the limits specified on the Licence Certificate.",
      "Where a licence carries a fixed validity period (Basic, Premium, or Unlimited), continued commercial distribution beyond expiry requires renewing or upgrading the licence prior to expiry unless otherwise agreed in writing.",
    ],
  },
  {
    number: 10,
    title: "Content ID and Copyright Claims",
    body: [
      "Non-exclusive Licensees may NOT register their New Song (or the underlying Beat) with YouTube Content ID, Meta Rights Manager, TikTok audio fingerprinting, or any automated copyright claiming system that generates strikes against the Producer or other licensed artists.",
      "Only an authorised Exclusive Licensee holding explicit written clearance may enable automated audio fingerprinting after accounting for previously issued non-exclusive licences.",
    ],
  },
  {
    number: 11,
    title: "Warranties and Disclaimers",
    body: [
      "TJC OS warrants that it has the authority to issue licences for the Beat on behalf of TJC Thulani Joseph and that non-exclusive licences issued prior to an Exclusive sale will be disclosed in good faith.",
      "The Beat and accompanying audio files are provided 'as is' for creative production. TJC OS does not guarantee specific commercial revenue, chart placement, or algorithmic distribution results.",
    ],
  },
  {
    number: 12,
    title: "Liability and Indemnification",
    body: [
      "The Licensee agrees to indemnify and hold harmless TJC OS and TJC Thulani Joseph against claims, damages, losses, or legal costs arising from the Licensee's lyrics, unauthorised third-party samples, breach of this Agreement, or unlawful use of the Beat.",
      "To the maximum extent permitted under applicable South African law, the aggregate liability of TJC OS and the Producer under this Agreement shall not exceed the licence fee actually paid for the specific transaction in dispute.",
    ],
  },
  {
    number: 13,
    title: "Termination and Breach",
    body: [
      "If the Licensee materially breaches any restriction or payment obligation, TJC OS may suspend or revoke the Licence and update the public Verification Portal accordingly, recording the reason in its internal audit register.",
      "Upon termination or revocation, the Licensee must cease new commercial distribution and remove infringing uploads within fourteen (14) days of written notice.",
    ],
  },
  {
    number: 14,
    title: "Changes to the Agreement",
    body: [
      "TJC OS may update its general agreement template for future purchases by publishing a new version number (e.g., TJC-AGR-v2.0). Updates do not retroactively alter the rights of previously issued licences, which remain bound to the agreement version recorded on their Certificate.",
    ],
  },
  {
    number: 15,
    title: "Signatures and Electronic Authentication",
    body: [
      "This Agreement is executed electronically upon Licensee acceptance during checkout and official issuance by TJC OS. Every legitimate certificate carries a permanent, cryptographically generated unique Licence ID (TJC-LIC-XXXX-XXXX-XXXX) and scannable QR code linked to the official TJC OS Verification Portal.",
      "A visual stamp image alone is not proof of authenticity; verification must confirm an active record on TJC OS.",
    ],
  },
  {
    number: 16,
    title: "Customer and Purchase Information",
    body: [
      "Complete buyer details (full name, email address, currency, purchase price, payment reference, and status change history) are stored securely inside the private TJC OS Licence Register for administrative traceability and dispute resolution.",
      "To protect customer privacy, the public Verification Portal displays only safe non-sensitive confirmation fields—including the Licence ID, Beat ID and title, Producer, privacy-masked buyer name (e.g., Thulani J.), package, validity status, and agreement version. Private email addresses and purchase prices are never displayed publicly.",
    ],
  },
];

/* ============================================================
   PERMANENT IDENTIFIER GENERATORS (Secure & Unambiguous)
   ============================================================ */
const SAFE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomChunk(length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = "";
  for (let i = 0; i < length; i++) {
    const idx = bytes[i]! % SAFE_ALPHABET.length;
    out += SAFE_ALPHABET[idx]!;
  }
  return out;
}

/**
 * Generates a permanent, non-guessable unique licence ID: TJC-LIC-XXXX-XXXX-XXXX.
 * Never reused, even if expired, refunded, or revoked.
 */
export function generateUniqueLicenceId(existingIds?: Set<string>): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = `TJC-LIC-${randomChunk(4)}-${randomChunk(4)}-${randomChunk(4)}`;
    if (!existingIds || !existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `TJC-LIC-${randomChunk(4)}-${randomChunk(4)}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
}

export function formatBeatId(sequenceNumber: number): string {
  return `TJC-BEAT-${String(Math.max(1, Math.floor(sequenceNumber))).padStart(6, "0")}`;
}

export function formatInternalRecordNumber(sequenceNumber: number): string {
  return String(Math.max(1, Math.floor(sequenceNumber))).padStart(6, "0");
}

export function isValidLicenceIdFormat(value: string): boolean {
  return /^TJC-LIC-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(
    value.trim().toUpperCase(),
  );
}

/**
 * Privacy-conscious display name for the public verification portal.
 * Example: "Thulani Joseph" -> "Thulani J.", "Alex" -> "Alex".
 */
export function maskBuyerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Verified Customer";
  if (parts.length === 1) return parts[0]!;
  const first = parts[0]!;
  const last = parts[parts.length - 1]!;
  return `${first} ${last.charAt(0).toUpperCase()}.`;
}

export type EffectiveLicenceStatus =
  | "valid"
  | "expiring_soon"
  | "expired"
  | "suspended"
  | "revoked"
  | "refunded";

export function computeEffectiveLicenceStatus(
  storedStatus: EffectiveLicenceStatus,
  expiresAt: string | null,
): EffectiveLicenceStatus {
  if (storedStatus === "suspended" || storedStatus === "revoked" || storedStatus === "refunded") {
    return storedStatus;
  }
  if (!expiresAt) return "valid";
  const expiryMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiryMs)) return "valid";
  const nowMs = Date.now();
  if (expiryMs <= nowMs) return "expired";
  const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;
  if (expiryMs - nowMs <= sixtyDaysMs) return "expiring_soon";
  return "valid";
}

export function formatRemainingValidity(
  expiresAt: string | null,
  status: EffectiveLicenceStatus,
): string {
  if (status === "revoked") return "Terminated";
  if (status === "suspended") return "Temporarily suspended";
  if (status === "refunded") return "Refunded / inactive";
  if (!expiresAt) return "Perpetual (no automatic expiry)";
  const expiryMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiryMs)) return "Perpetual";
  const diffMs = expiryMs - Date.now();
  if (diffMs <= 0) return "Expired";
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  if (days >= 365) {
    const years = Math.floor(days / 365);
    const remDays = days % 365;
    return remDays > 30
      ? `${years} yr${years > 1 ? "s" : ""} ${Math.floor(remDays / 30)} mo remaining`
      : `${years} year${years > 1 ? "s" : ""} remaining`;
  }
  if (days >= 30) {
    const months = Math.floor(days / 30);
    return `${months} month${months > 1 ? "s" : ""} remaining`;
  }
  return `${days} day${days > 1 ? "s" : ""} remaining`;
}

export function formatDurationLabel(months: number | null): string {
  if (months === null || months <= 0) return "Perpetual";
  if (months % 12 === 0) {
    const yrs = months / 12;
    return `${yrs} Year${yrs > 1 ? "s" : ""}`;
  }
  return `${months} Month${months > 1 ? "s" : ""}`;
}

export function computeExpiryIso(activatedAtIso: string, durationMonths: number | null): string | null {
  if (durationMonths === null || durationMonths <= 0) return null;
  const date = new Date(activatedAtIso);
  if (Number.isNaN(date.getTime())) return null;
  date.setMonth(date.getMonth() + durationMonths);
  return date.toISOString();
}
