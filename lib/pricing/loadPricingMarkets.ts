import { getServerApiBase } from '@/lib/serverApiBase';
import { PRICING_MARKET_FALLBACK, type PublicPricingMarket } from '@/lib/pricing/markets';

export async function loadPricingMarkets(): Promise<PublicPricingMarket[]> {
  try {
    const res = await fetch(`${getServerApiBase()}/catalog/pricing-markets`, {
      next: { revalidate: 60 },
    });
    if (!res.ok) return PRICING_MARKET_FALLBACK;
    const data = (await res.json()) as PublicPricingMarket[];
    return Array.isArray(data) && data.length ? data : PRICING_MARKET_FALLBACK;
  } catch {
    return PRICING_MARKET_FALLBACK;
  }
}
