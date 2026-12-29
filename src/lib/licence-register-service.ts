import {
  CURRENT_AGREEMENT_VERSION,
  PLATFORM_IDENTITY,
  PRODUCER_IDENTITY,
  computeExpiryIso,
  formatDurationLabel,
  formatInternalRecordNumber,
  generateUniqueLicenceId,
  type EffectiveLicenceStatus,
} from "@/config/licence-agreement";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import {
  LICENCE_REGISTER_SLUG,
  LICENCE_VERIFY_INDEX_SLUG,
  readLicenceRegister,
  readVerificationIndex,
  toPublicVerificationEntry,
  type IssuedLicenceRecord,
  type LicenseCategory,
  type LicenseTierId,
} from "@/types/storefront";

export interface IssueLicenceInput {
  beatId: string;
  beatRecordId?: string;
  beatTitle: string;
  producer?: string;
  tierId: LicenseTierId;
  tierName: string;
  category: LicenseCategory;
  durationMonths: number | null;
  formats: string;
  distributionLimit: string;
  commercialMonetization?: boolean;
  distributionAllowed?: boolean;
  orderReference?: string;
  buyerName: string;
  buyerEmail: string;
  priceUsd: number;
  currencyCode: string;
  displayTotal: string;
  paymentReference?: string;
  actor?: string;
  agreementVersion?: string;
}

async function fetchConfigRecords() {
  const repo = services().repository<ContentRecord>("site_configuration");
  const result = await repo.list({ perPage: 50, orderBy: "updated_at", ascending: false });
  if (result.error) throw new Error(result.error.message);
  const items = result.data.items.filter((i) => i.deleted_at === null);
  return {
    repo,
    registerRecord: items.find((i) => i.slug === LICENCE_REGISTER_SLUG) ?? null,
    verifyRecord: items.find((i) => i.slug === LICENCE_VERIFY_INDEX_SLUG) ?? null,
  };
}

export async function issueOfficialLicence(input: IssueLicenceInput): Promise<IssuedLicenceRecord> {
  if (!input.buyerName.trim()) throw new Error("Buyer full name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.buyerEmail.trim())) {
    throw new Error("A valid buyer email address is required.");
  }
  if (!input.beatTitle.trim()) throw new Error("Beat title is required.");

  const { repo, registerRecord, verifyRecord } = await fetchConfigRecords();
  const existing = readLicenceRegister(registerRecord);
  const verifyEntries = readVerificationIndex(verifyRecord);

  // Duplicate issuance prevention for the same order reference + beat
  const cleanOrderRef = (input.orderReference ?? "").trim();
  if (cleanOrderRef) {
    const duplicate = existing.find(
      (r) =>
        r.orderReference &&
        r.orderReference === cleanOrderRef &&
        r.beatId === input.beatId &&
        r.status !== "refunded",
    );
    if (duplicate) {
      throw new Error(
        `A licence (${duplicate.licenceId}) has already been issued for order ${cleanOrderRef}.`,
      );
    }
  }

  // Ensure permanent unique ID never collides or reuses retired IDs
  const usedIds = new Set<string>([
    ...existing.map((r) => r.licenceId),
    ...verifyEntries.map((e) => e.licenceId),
  ]);
  const licenceId = generateUniqueLicenceId(usedIds);
  const internalRecordNumber = formatInternalRecordNumber(existing.length + 1);

  // Count active prior non-exclusive licences on the same Beat ID
  const priorNonExclusiveCount = existing.filter(
    (r) =>
      r.beatId === input.beatId &&
      r.category === "non_exclusive" &&
      r.status !== "revoked" &&
      r.status !== "refunded",
  ).length;

  const nowIso = new Date().toISOString();
  const expiresAt = computeExpiryIso(nowIso, input.durationMonths);
  const actor = input.actor?.trim() || "TJC OS Admin";
  const agreementVersion = input.agreementVersion?.trim() || CURRENT_AGREEMENT_VERSION;

  const newRecord: IssuedLicenceRecord = {
    internalRecordNumber,
    licenceId,
    beatId: input.beatId.trim(),
    beatRecordId: input.beatRecordId?.trim() ?? "",
    beatTitle: input.beatTitle.trim(),
    producer: input.producer?.trim() || PRODUCER_IDENTITY,
    platform: PLATFORM_IDENTITY,
    tierId: input.tierId,
    tierName: input.tierName.trim(),
    category: input.category,
    formats: input.formats.trim(),
    distributionLimit: input.distributionLimit.trim(),
    commercialMonetization: input.commercialMonetization !== false,
    distributionAllowed: input.distributionAllowed !== false,
    orderReference: cleanOrderRef,
    buyerName: input.buyerName.trim(),
    buyerEmail: input.buyerEmail.trim().toLowerCase(),
    priceUsd: Math.max(0, Number(input.priceUsd) || 0),
    currencyCode: input.currencyCode.trim() || "USD",
    displayTotal: input.displayTotal.trim() || `$${Number(input.priceUsd || 0).toFixed(2)}`,
    paymentReference: input.paymentReference?.trim() || "MANUAL-VERIFIED",
    issuedAt: nowIso,
    activatedAt: nowIso,
    expiresAt,
    durationLabel: formatDurationLabel(input.durationMonths),
    status: "valid",
    statusReason:
      input.category === "exclusive" && priorNonExclusiveCount > 0
        ? `Exclusive issued with ${priorNonExclusiveCount} prior non-exclusive licence(s) disclosed.`
        : "Officially issued by TJC OS Admin.",
    agreementVersion,
    priorNonExclusiveCount,
    auditLog: [
      {
        at: nowIso,
        action: "Issued",
        reason:
          input.category === "exclusive"
            ? `Exclusive licence issued (prior non-exclusive count: ${priorNonExclusiveCount}).`
            : `${input.tierName} licence issued and activated.`,
        actor,
      },
    ],
  };

  const nextRegister = [newRecord, ...existing];
  const nextPublic = [
    toPublicVerificationEntry(newRecord),
    ...verifyEntries.filter((e) => e.licenceId !== licenceId),
  ];

  // Save full private record inside non-published site_configuration slug
  const savePrivate = await repo.upsertBySlug(LICENCE_REGISTER_SLUG, {
    title: "TJC OS Private Licence Register",
    slug: LICENCE_REGISTER_SLUG,
    category: "licensing",
    description: "Private internal record of issued music licences, buyers, prices, and audit history.",
    metadata: {
      ...(registerRecord?.metadata ?? {}),
      licences: nextRegister,
    },
    status: "private",
    published_at: null,
  });
  if (savePrivate.error) throw new Error(savePrivate.error.message);

  // Save strictly stripped public verification projection (zero emails, zero prices, zero payment IDs)
  const savePublic = await repo.upsertBySlug(LICENCE_VERIFY_INDEX_SLUG, {
    title: "TJC OS Public Verification Index",
    slug: LICENCE_VERIFY_INDEX_SLUG,
    category: "licensing",
    description: "Public privacy-masked verification index backing /verify.",
    metadata: {
      ...(verifyRecord?.metadata ?? {}),
      entries: nextPublic,
    },
    status: "published",
    published_at: verifyRecord?.published_at ?? nowIso,
  });
  if (savePublic.error) throw new Error(savePublic.error.message);

  // If Exclusive licence is issued on a known Beat record, lock the beat from future sales
  if (input.category === "exclusive" && input.beatRecordId) {
    try {
      const songsRepo = services().repository<ContentRecord>("songs");
      const beatRes = await songsRepo.getBySlugOrId(input.beatRecordId);
      if (!beatRes.error && beatRes.data) {
        await songsRepo.update(input.beatRecordId, {
          status: "archived",
          metadata: {
            ...(beatRes.data.metadata ?? {}),
            sold_exclusively: true,
            exclusive_licence_id: licenceId,
          },
        });
      }
    } catch {
      // Non-fatal: licence record is already secured.
    }
  }

  return newRecord;
}

export async function updateLicenceStatus(input: {
  licenceId: string;
  newStatus: EffectiveLicenceStatus;
  reason: string;
  actor?: string;
}): Promise<IssuedLicenceRecord> {
  const cleanReason = input.reason.trim();
  if (!cleanReason) {
    throw new Error("A reason is required when changing a licence status.");
  }

  const { repo, registerRecord, verifyRecord } = await fetchConfigRecords();
  const existing = readLicenceRegister(registerRecord);
  const verifyEntries = readVerificationIndex(verifyRecord);

  const index = existing.findIndex((r) => r.licenceId === input.licenceId);
  if (index === -1) throw new Error(`Licence ${input.licenceId} was not found.`);

  const current = existing[index]!;
  const nowIso = new Date().toISOString();
  const actor = input.actor?.trim() || "TJC OS Admin";

  const updated: IssuedLicenceRecord = {
    ...current,
    status: input.newStatus,
    statusReason: cleanReason,
    auditLog: [
      {
        at: nowIso,
        action: `Status → ${input.newStatus.replace("_", " ")}`,
        reason: cleanReason,
        actor,
      },
      ...current.auditLog,
    ],
  };

  const nextRegister = existing.map((item) => (item.licenceId === updated.licenceId ? updated : item));
  const nextPublic = [
    toPublicVerificationEntry(updated),
    ...verifyEntries.filter((e) => e.licenceId !== updated.licenceId),
  ];

  const savePrivate = await repo.upsertBySlug(LICENCE_REGISTER_SLUG, {
    title: "TJC OS Private Licence Register",
    slug: LICENCE_REGISTER_SLUG,
    category: "licensing",
    description: "Private internal record of issued music licences, buyers, prices, and audit history.",
    metadata: {
      ...(registerRecord?.metadata ?? {}),
      licences: nextRegister,
    },
    status: "private",
    published_at: null,
  });
  if (savePrivate.error) throw new Error(savePrivate.error.message);

  const savePublic = await repo.upsertBySlug(LICENCE_VERIFY_INDEX_SLUG, {
    title: "TJC OS Public Verification Index",
    slug: LICENCE_VERIFY_INDEX_SLUG,
    category: "licensing",
    description: "Public privacy-masked verification index backing /verify.",
    metadata: {
      ...(verifyRecord?.metadata ?? {}),
      entries: nextPublic,
    },
    status: "published",
    published_at: verifyRecord?.published_at ?? nowIso,
  });
  if (savePublic.error) throw new Error(savePublic.error.message);

  return updated;
}
