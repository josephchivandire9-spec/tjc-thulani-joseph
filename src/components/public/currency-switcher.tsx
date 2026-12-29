import { Globe } from "lucide-react";
import { useCurrency } from "@/contexts/currency-context";

export function CurrencySwitcher({ compact = false }: { compact?: boolean }) {
  const { currencyCode, currencies, autoDetected, setCurrencyCode } = useCurrency();

  return (
    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <Globe className="size-3.5 shrink-0 text-gold" aria-hidden />
      {!compact && (
        <span className="hidden whitespace-nowrap sm:inline">
          {autoDetected ? "Region price:" : "Currency:"}
        </span>
      )}
      <select
        aria-label="Select display currency"
        value={currencyCode}
        onChange={(e) => setCurrencyCode(e.target.value)}
        className="h-9 cursor-pointer rounded-md border border-border bg-card px-2.5 pr-7 text-xs font-medium text-foreground transition-colors hover:border-gold/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {currencies.map((curr) => (
          <option key={curr.code} value={curr.code}>
            {curr.code} ({curr.symbol.trim()}) — {curr.countryLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
