export interface CheckoutFormDraft {
  name: string;
  email: string;
  paymentMethod: string;
  savedAt: string;
}

const PREFIX = "tjc_draft_v1:";

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadFormDraft(key: string): CheckoutFormDraft | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(`${PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CheckoutFormDraft>;
    if (typeof parsed !== "object" || parsed === null) return null;
    const name = typeof parsed.name === "string" ? parsed.name : "";
    const email = typeof parsed.email === "string" ? parsed.email : "";
    const paymentMethod = typeof parsed.paymentMethod === "string" ? parsed.paymentMethod : "";
    const savedAt = typeof parsed.savedAt === "string" ? parsed.savedAt : "";
    if (!name && !email && !paymentMethod) return null;
    return { name, email, paymentMethod, savedAt };
  } catch {
    return null;
  }
}

export function saveFormDraft(
  key: string,
  draft: { name: string; email: string; paymentMethod: string },
): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const payload: CheckoutFormDraft = {
      name: draft.name,
      email: draft.email,
      paymentMethod: draft.paymentMethod,
      savedAt: new Date().toISOString(),
    };
    storage.setItem(`${PREFIX}${key}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export function clearFormDraft(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(`${PREFIX}${key}`);
  } catch {
    // Ignore storage errors.
  }
}
