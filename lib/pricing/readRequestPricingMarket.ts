import 'server-only';

import { cookies, headers } from 'next/headers';
import {
  MARKET_COOKIE,
  MARKET_REQUEST_HEADER,
  parsePricingMarket,
  type PricingMarketCode,
} from '@/lib/pricing/markets';

/**
 * Страна этого запроса. Кука — сохранённый выбор.
 * На первом заходе её ещё нет: middleware кладёт страну по IP в заголовок,
 * а куку только в ответ.
 */
export function readRequestPricingMarket(): PricingMarketCode {
  const fromCookie = cookies().get(MARKET_COOKIE)?.value?.trim();
  if (fromCookie) return parsePricingMarket(fromCookie);
  return parsePricingMarket(headers().get(MARKET_REQUEST_HEADER));
}
