import { orderLinePriceCurrencyFromSnapshot } from '@win-win/order-item-snapshot';
import type { CommercialProposalLineApi } from './types';

export type KpOfferTotals = {
  oldTotalRub: number;
  newTotalRub: number;
  oldTotalCny: number;
  newTotalCny: number;
  /** null — смешанные валюты, средняя скидка бессмысленна. */
  avgDiscountPercent: number | null;
};

export function kpLineUnitAfterDiscount(line: CommercialProposalLineApi): number {
  const unit = line.offerUnitPrice;
  const disc = line.discountPercent != null && Number.isFinite(line.discountPercent) ? line.discountPercent : 0;
  const factor = 1 - Math.min(100, Math.max(0, disc)) / 100;
  return Math.round(unit * factor * 100) / 100;
}

/** Сумма строки в валюте оффера. */
export function kpLineTotalRub(line: CommercialProposalLineApi): number {
  return Math.round(kpLineUnitAfterDiscount(line) * line.quantity * 100) / 100;
}

export function kpLinePriceCurrency(line: CommercialProposalLineApi) {
  return orderLinePriceCurrencyFromSnapshot(line.snapshot);
}

export function kpOfferAggregates(lines: CommercialProposalLineApi[]): KpOfferTotals {
  let oldRub = 0;
  let newRub = 0;
  let oldCny = 0;
  let newCny = 0;
  let weightedDisc = 0;
  let weightBase = 0;
  const currencies = new Set<string>();
  for (const l of lines) {
    const base = l.offerUnitPrice * l.quantity;
    const after = kpLineTotalRub(l);
    const d = l.discountPercent != null && Number.isFinite(l.discountPercent) ? l.discountPercent : 0;
    const currency = kpLinePriceCurrency(l);
    if (base > 0) currencies.add(currency);
    if (currency === 'CNY') {
      oldCny += base;
      newCny += after;
    } else if (currency === 'RUB') {
      oldRub += base;
      newRub += after;
    }
    weightedDisc += base * d;
    weightBase += base;
  }
  const mixed = currencies.size > 1;
  return {
    oldTotalRub: Math.round(oldRub * 100) / 100,
    newTotalRub: Math.round(newRub * 100) / 100,
    oldTotalCny: Math.round(oldCny * 100) / 100,
    newTotalCny: Math.round(newCny * 100) / 100,
    avgDiscountPercent: mixed || !(weightBase > 0) ? null : weightedDisc / weightBase,
  };
}
