import { formatMarketMoney, type PricingMarketCurrency } from '@/lib/pricing/markets';

/** Парсит `?priceFrom=` / `?priceTo=` → неотрицательное число или undefined. */
export function parseCatalogPriceBound(raw?: string | null): number | undefined {
  if (raw == null || String(raw).trim() === '') return undefined;
  const n = Number(String(raw).trim().replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.floor(n);
}

export function normalizeCatalogPriceRange(
  from?: number,
  to?: number,
): { priceFrom?: number; priceTo?: number } {
  let priceFrom = from;
  let priceTo = to;
  if (priceFrom != null && priceTo != null && priceFrom > priceTo) {
    const tmp = priceFrom;
    priceFrom = priceTo;
    priceTo = tmp;
  }
  return { priceFrom, priceTo };
}

/** Подпись чипа в валюте рынка (как EXW на карточке), не хардкод ₽. */
export function formatCatalogPriceChip(
  bound: 'from' | 'to',
  value: number,
  currency: PricingMarketCurrency = 'RUB',
): string {
  const text = formatMarketMoney(value, currency);
  return bound === 'from' ? `от ${text}` : `до ${text}`;
}

/** Быстрые пресеты «до N» — суммы в валюте рынка. */
export function catalogPriceQuickPresets(currency: PricingMarketCurrency = 'RUB') {
  if (currency === 'UZS') {
    return [
      { label: 'до 5 млн', priceTo: 5_000_000 },
      { label: 'до 15 млн', priceTo: 15_000_000 },
      { label: 'до 30 млн', priceTo: 30_000_000 },
      { label: 'до 50 млн', priceTo: 50_000_000 },
    ] as const;
  }
  if (currency === 'KZT') {
    return [
      { label: 'до 500k', priceTo: 500_000 },
      { label: 'до 1.5M', priceTo: 1_500_000 },
      { label: 'до 3M', priceTo: 3_000_000 },
      { label: 'до 5M', priceTo: 5_000_000 },
    ] as const;
  }
  if (currency === 'BYN') {
    return [
      { label: 'до 3k', priceTo: 3_000 },
      { label: 'до 8k', priceTo: 8_000 },
      { label: 'до 15k', priceTo: 15_000 },
      { label: 'до 30k', priceTo: 30_000 },
    ] as const;
  }
  return [
    { label: 'до 100k', priceTo: 100_000 },
    { label: 'до 300k', priceTo: 300_000 },
    { label: 'до 500k', priceTo: 500_000 },
    { label: 'до 1M', priceTo: 1_000_000 },
  ] as const;
}

/** @deprecated используйте catalogPriceQuickPresets(currency) */
export const CATALOG_PRICE_QUICK_PRESETS = catalogPriceQuickPresets('RUB');
