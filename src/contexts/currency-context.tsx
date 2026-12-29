import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import {
  DEFAULT_CURRENCIES,
  DEFAULT_PRICING_CONFIG,
  detectVisitorCurrency,
  formatConvertedPrice,
  getCurrencyByCode,
  type CurrencyDefinition,
  type PricingConfig,
} from "@/config/currency";
import { services } from "@/services";
import type { ContentRecord } from "@/types";
import { STOREFRONT_PRICING_SLUG, readStorefrontPricing } from "@/types/storefront";

const STORAGE_CURRENCY_KEY = "tjc-currency-pref";

interface CurrencyContextValue {
  currencyCode: string;
  currency: CurrencyDefinition;
  currencies: CurrencyDefinition[];
  autoDetected: boolean;
  pricingConfig: PricingConfig;
  setCurrencyCode: (code: string) => void;
  formatPrice: (usdAmount: number) => string;
  formatUsd: (usdAmount: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currencyCode, setCurrencyCodeState] = useState<string>("USD");
  const [autoDetected, setAutoDetected] = useState<boolean>(false);

  const pricingQuery = useQuery({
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
      if (result.error) return DEFAULT_PRICING_CONFIG;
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

  const pricingConfig = pricingQuery.data ?? DEFAULT_PRICING_CONFIG;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_CURRENCY_KEY);
      if (saved && DEFAULT_CURRENCIES.some((c) => c.code === saved)) {
        setCurrencyCodeState(saved);
        setAutoDetected(false);
        return;
      }
    } catch {
      // Ignore storage access errors.
    }
    const detected = detectVisitorCurrency();
    setCurrencyCodeState(detected);
    setAutoDetected(true);
  }, []);

  const setCurrencyCode = useCallback((code: string) => {
    if (!DEFAULT_CURRENCIES.some((c) => c.code === code)) return;
    setCurrencyCodeState(code);
    setAutoDetected(false);
    try {
      window.localStorage.setItem(STORAGE_CURRENCY_KEY, code);
    } catch {
      // Ignore storage errors.
    }
  }, []);

  const currencies = useMemo(
    () =>
      DEFAULT_CURRENCIES.map((c) => ({
        ...c,
        ratePerUsd: pricingConfig.rates[c.code] ?? c.ratePerUsd,
      })),
    [pricingConfig.rates],
  );

  const currency = useMemo(
    () => currencies.find((c) => c.code === currencyCode) ?? getCurrencyByCode("USD"),
    [currencies, currencyCode],
  );

  const formatPrice = useCallback(
    (usdAmount: number) => formatConvertedPrice(usdAmount, currencyCode, pricingConfig.rates),
    [currencyCode, pricingConfig.rates],
  );

  const formatUsd = useCallback(
    (usdAmount: number) => `$${usdAmount.toFixed(2)} USD`,
    [],
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currencyCode,
      currency,
      currencies,
      autoDetected,
      pricingConfig,
      setCurrencyCode,
      formatPrice,
      formatUsd,
    }),
    [
      currencyCode,
      currency,
      currencies,
      autoDetected,
      pricingConfig,
      setCurrencyCode,
      formatPrice,
      formatUsd,
    ],
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used inside CurrencyProvider");
  return ctx;
}
