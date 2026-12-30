export type PriceRoundingMode = "exact" | "whole" | "ending_99";

export function applyPercentChange(
  price: number,
  percentDelta: number,
  rounding: PriceRoundingMode = "exact",
  minPrice = 0.49,
): number {
  if (!Number.isFinite(price) || price < 0) return minPrice;
  if (!Number.isFinite(percentDelta)) return roundPrice(price, rounding, minPrice);

  const multiplier = Math.max(0, 1 + percentDelta / 100);
  const raw = price * multiplier;
  return roundPrice(raw, rounding, minPrice);
}

export function roundPrice(
  value: number,
  rounding: PriceRoundingMode,
  minPrice = 0.49,
): number {
  let result: number;
  if (rounding === "whole") {
    result = Math.round(value);
  } else if (rounding === "ending_99") {
    const floored = Math.floor(value);
    result = floored <= 0 ? 0.99 : floored + 0.99;
  } else {
    result = Math.round(value * 100) / 100;
  }
  return Math.max(minPrice, Math.round(result * 100) / 100);
}

export function formatDeltaPercent(oldPrice: number, newPrice: number): string {
  if (oldPrice <= 0) return "—";
  const pct = ((newPrice - oldPrice) / oldPrice) * 100;
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}
