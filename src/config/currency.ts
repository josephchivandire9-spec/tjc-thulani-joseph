export interface CurrencyDefinition {
  code: string;
  symbol: string;
  name: string;
  countryLabel: string;
  /** Units of this currency per 1 USD (pre-saved baseline rates; live API replaces in backend phase). */
  ratePerUsd: number;
  decimals: number;
  /** Regional locale hint for Intl formatting. */
  locale: string;
}

export interface PricingConfig {
  /** Base USD price for downloading any song to a device. */
  songDownloadUsd: number;
  /** Saved conversion rates editable from Admin preview. */
  rates: Record<string, number>;
}

export const DEFAULT_CURRENCIES: CurrencyDefinition[] = [
  { code: "USD", symbol: "$", name: "US Dollar", countryLabel: "United States / Global", ratePerUsd: 1, decimals: 2, locale: "en-US" },
  { code: "ZAR", symbol: "R", name: "South African Rand", countryLabel: "South Africa", ratePerUsd: 18.2, decimals: 2, locale: "en-ZA" },
  { code: "GBP", symbol: "£", name: "British Pound", countryLabel: "United Kingdom", ratePerUsd: 0.79, decimals: 2, locale: "en-GB" },
  { code: "EUR", symbol: "€", name: "Euro", countryLabel: "Europe", ratePerUsd: 0.92, decimals: 2, locale: "en-IE" },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira", countryLabel: "Nigeria", ratePerUsd: 1580, decimals: 0, locale: "en-NG" },
  { code: "KES", symbol: "KSh ", name: "Kenyan Shilling", countryLabel: "Kenya", ratePerUsd: 129, decimals: 0, locale: "en-KE" },
  { code: "GHS", symbol: "GH₵", name: "Ghanaian Cedi", countryLabel: "Ghana", ratePerUsd: 15.1, decimals: 2, locale: "en-GH" },
  { code: "BWP", symbol: "P", name: "Botswana Pula", countryLabel: "Botswana", ratePerUsd: 13.6, decimals: 2, locale: "en-BW" },
  { code: "CAD", symbol: "CA$", name: "Canadian Dollar", countryLabel: "Canada", ratePerUsd: 1.38, decimals: 2, locale: "en-CA" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", countryLabel: "Australia", ratePerUsd: 1.52, decimals: 2, locale: "en-AU" },
];

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  songDownloadUsd: 1.99,
  rates: Object.fromEntries(DEFAULT_CURRENCIES.map((c) => [c.code, c.ratePerUsd])),
};

const TIMEZONE_TO_CURRENCY: Record<string, string> = {
  "Africa/Johannesburg": "ZAR",
  "Africa/Harare": "USD",
  "Africa/Lagos": "NGN",
  "Africa/Nairobi": "KES",
  "Africa/Accra": "GHS",
  "Africa/Gaborone": "BWP",
  "Europe/London": "GBP",
  "Europe/Dublin": "EUR",
  "Europe/Paris": "EUR",
  "Europe/Berlin": "EUR",
  "Europe/Amsterdam": "EUR",
  "Europe/Madrid": "EUR",
  "Europe/Rome": "EUR",
  "Europe/Lisbon": "EUR",
  "Europe/Brussels": "EUR",
  "Europe/Vienna": "EUR",
  "America/Toronto": "CAD",
  "America/Vancouver": "CAD",
  "Australia/Sydney": "AUD",
  "Australia/Melbourne": "AUD",
  "Australia/Perth": "AUD",
  "Australia/Brisbane": "AUD",
};

const LOCALE_REGION_TO_CURRENCY: Record<string, string> = {
  US: "USD",
  ZA: "ZAR",
  GB: "GBP",
  UK: "GBP",
  NG: "NGN",
  KE: "KES",
  GH: "GHS",
  BW: "BWP",
  CA: "CAD",
  AU: "AUD",
  DE: "EUR",
  FR: "EUR",
  ES: "EUR",
  IT: "EUR",
  NL: "EUR",
  PT: "EUR",
  BE: "EUR",
  IE: "EUR",
  AT: "EUR",
};

/** Best-effort browser region/timezone currency detection (swaps to real IP geolocation in backend phase). */
export function detectVisitorCurrency(): string {
  if (typeof window === "undefined") return "USD";

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_CURRENCY[tz]) {
      return TIMEZONE_TO_CURRENCY[tz];
    }
    if (tz?.startsWith("Europe/")) {
      return "EUR";
    }
  } catch {
    // Ignore Intl errors in restricted runtimes.
  }

  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const lang of langs) {
      const parts = lang.split(/[-_]/);
      const region = parts[1]?.toUpperCase();
      if (region && LOCALE_REGION_TO_CURRENCY[region]) {
        return LOCALE_REGION_TO_CURRENCY[region];
      }
    }
  } catch {
    // Ignore navigator errors.
  }

  return "USD";
}

export function getCurrencyByCode(code: string): CurrencyDefinition {
  return DEFAULT_CURRENCIES.find((c) => c.code === code) ?? DEFAULT_CURRENCIES[0]!;
}

export function formatConvertedPrice(
  usdAmount: number,
  currencyCode: string,
  customRates?: Record<string, number>,
): string {
  const def = getCurrencyByCode(currencyCode);
  const rate = customRates?.[def.code] ?? def.ratePerUsd;
  const converted = usdAmount * rate;

  if (def.decimals === 0) {
    const rounded = Math.round(converted / 10) * 10 || Math.round(converted);
    return `${def.symbol}${rounded.toLocaleString("en-US")}`;
  }

  return `${def.symbol}${converted.toLocaleString("en-US", {
    minimumFractionDigits: def.decimals,
    maximumFractionDigits: def.decimals,
  })}`;
}
