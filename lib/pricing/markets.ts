import {
  PRICING_MARKETS,
  PRICING_MARKET_META,
  exwYuan,
  marketFromCountryHeader,
  parsePricingMarket,
  type PricingMarketCode,
  type PricingMarketMeta,
} from '@win-win/pricing-markets';

export {
  PRICING_MARKETS,
  PRICING_MARKET_META,
  exwYuan,
  marketFromCountryHeader,
  parsePricingMarket,
};
export type { PricingMarketCode, PricingMarketMeta };

export type PricingMarketCurrency = PricingMarketMeta['currency'];

export type PublicPricingMarket = PricingMarketMeta & {
  /** Сколько местной валюты за 1 ¥. Нет основного профиля — null. */
  cnyRate: number | null;
  /** Есть основной FCA-профиль страны — подпись под стрелкой на витрине. */
  hasFca: boolean;
};

export const MARKET_COOKIE = 'ww_market';
/** Заголовок того же запроса: кука появится только в ответе, layout читает страну отсюда. */
export const MARKET_REQUEST_HEADER = 'x-ww-market';

/** Метаданные без курса: живой курс приходит из профиля в БД. */
export const PRICING_MARKET_FALLBACK: PublicPricingMarket[] = PRICING_MARKETS.map((code) => ({
  ...PRICING_MARKET_META[code],
  cnyRate: null,
  hasFca: false,
}));

export function formatMarketMoney(amount: number, currency: PricingMarketCurrency): string {
  const digits = currency === 'BYN' ? 2 : 0;
  const rounded = digits === 0 ? Math.round(amount) : Math.round(amount * 100) / 100;
  const body = rounded.toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const suffix =
    currency === 'RUB' ? '₽' : currency === 'UZS' ? 'сум' : currency === 'KZT' ? '₸' : 'Br';
  return `${body} ${suffix}`;
}

/** EXW в валюте страны. Нет курса — прочерк. */
export function formatExwLocal(
  exwCny: number | null | undefined,
  market: PublicPricingMarket | undefined,
  opts?: { from?: boolean },
): string {
  if (exwCny == null || !Number.isFinite(exwCny) || exwCny <= 0) return '—';
  const rate = market?.cnyRate;
  if (!market || rate == null || !Number.isFinite(rate) || rate <= 0) return '—';
  const text = formatMarketMoney(exwCny * rate, market.currency);
  return opts?.from ? `от ${text}` : text;
}
