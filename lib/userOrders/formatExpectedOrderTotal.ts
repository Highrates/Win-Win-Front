import { orderLinePriceCurrencyFromSnapshot } from '@win-win/order-item-snapshot';

function formatMoney(
  amount: string | number,
  currency: string,
  numberLocale = 'ru-RU',
): string {
  const n = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(numberLocale, {
    style: 'currency',
    currency: currency || 'RUB',
    maximumFractionDigits: 0,
  }).format(n);
}

export type ExpectedOrderTotalItem = {
  price?: string | number | null;
  quantity: number;
  incoterm?: string | null;
  snapshot?: unknown;
};

/** Incoterm строки: колонка → snapshot → CNY ⇒ EXW. */
export function orderItemIncoterm(item: ExpectedOrderTotalItem): 'EXW' | 'DDP' {
  if (item.incoterm === 'EXW') return 'EXW';
  if (item.incoterm === 'DDP') return 'DDP';
  const snap =
    item.snapshot && typeof item.snapshot === 'object' && !Array.isArray(item.snapshot)
      ? (item.snapshot as Record<string, unknown>)
      : null;
  if (snap?.incoterm === 'EXW') return 'EXW';
  if (orderLinePriceCurrencyFromSnapshot(item.snapshot) === 'CNY') return 'EXW';
  return 'DDP';
}

/** Валюта цены строки: EXW → CNY, иначе из snapshot. */
export function orderItemPriceCurrency(item: ExpectedOrderTotalItem): string {
  if (orderItemIncoterm(item) === 'EXW') return 'CNY';
  return orderLinePriceCurrencyFromSnapshot(item.snapshot);
}

/**
 * Ожидаемая сумма по валютам строк (₽ / ¥ / ₸ / …).
 * `totalAmount` — только DDP ₽; без цен в items — fallback на него.
 */
export function formatExpectedOrderTotal(
  totalAmount: string | number,
  currency: string,
  items: ExpectedOrderTotalItem[],
  opts?: { numberLocale?: string },
): string {
  const numberLocale = opts?.numberLocale ?? 'ru-RU';
  const byCurrency = new Map<string, number>();
  let sawPriced = false;
  for (const it of items) {
    if (it.price == null || it.price === '') continue;
    const unit = typeof it.price === 'string' ? parseFloat(it.price) : Number(it.price);
    if (!Number.isFinite(unit)) continue;
    sawPriced = true;
    const qty = Number.isFinite(it.quantity) && it.quantity > 0 ? it.quantity : 1;
    const line = unit * qty;
    const cur = orderItemPriceCurrency(it);
    byCurrency.set(cur, (byCurrency.get(cur) ?? 0) + line);
  }

  if (!sawPriced) {
    return formatMoney(totalAmount, currency, numberLocale);
  }

  const order = ['RUB', 'CNY', 'KZT', 'UZS', 'BYN'];
  const parts: string[] = [];
  for (const code of order) {
    const v = byCurrency.get(code);
    if (v != null && v > 0) parts.push(formatMoney(v, code, numberLocale));
    byCurrency.delete(code);
  }
  for (const [code, v] of byCurrency) {
    if (v > 0) parts.push(formatMoney(v, code, numberLocale));
  }
  return parts.length ? parts.join(' + ') : '—';
}
