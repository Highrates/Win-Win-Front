import { getServerApiBase } from '@/lib/serverApiBase';
import { PRICING_MARKET_FALLBACK, type PublicPricingMarket } from '@/lib/pricing/markets';

export async function loadPricingMarkets(): Promise<PublicPricingMarket[]> {
  try {
    const res = await fetch(`${getServerApiBase()}/catalog/pricing-markets`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return PRICING_MARKET_FALLBACK;
    const data = (await res.json()) as PublicPricingMarket[];
    if (!Array.isArray(data) || !data.length) return PRICING_MARKET_FALLBACK;
    return data.map((row) => ({
      code: row.code,
      label: row.label,
      shortLabel: row.shortLabel,
      currency: row.currency,
      destination: row.destination,
      cnyRate: row.cnyRate ?? null,
    }));
  } catch {
    return PRICING_MARKET_FALLBACK;
  }
}
