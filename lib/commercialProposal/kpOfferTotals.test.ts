import { describe, expect, it } from 'vitest';
import { kpOfferAggregates, kpLinePriceCurrency } from './kpOfferTotals';
import type { CommercialProposalLineApi } from './types';

function line(
  over: Partial<CommercialProposalLineApi> & Pick<CommercialProposalLineApi, 'offerUnitPrice' | 'quantity'>,
): CommercialProposalLineApi {
  return {
    id: 'l1',
    sourceOrderItemId: null,
    sortOrder: 0,
    productId: 'p1',
    productVariantId: null,
    unit: 'шт',
    snapshot: null,
    discountPercent: null,
    deliveryEta: null,
    lineNote: null,
    ...over,
  };
}

describe('kpOfferAggregates', () => {
  it('разделяет ₽ и ¥ по snapshot', () => {
    const totals = kpOfferAggregates([
      line({ id: 'a', offerUnitPrice: 1000, quantity: 2, snapshot: { incoterm: 'DDP' } }),
      line({ id: 'b', offerUnitPrice: 500, quantity: 3, snapshot: { incoterm: 'EXW' } }),
    ]);
    expect(totals.oldTotalRub).toBe(2000);
    expect(totals.newTotalRub).toBe(2000);
    expect(totals.oldTotalCny).toBe(1500);
    expect(totals.newTotalCny).toBe(1500);
    expect(totals.avgDiscountPercent).toBeNull();
  });

  it('средняя скидка только в одной валюте', () => {
    const totals = kpOfferAggregates([
      line({
        id: 'a',
        offerUnitPrice: 1000,
        quantity: 1,
        discountPercent: 10,
        snapshot: { incoterm: 'DDP' },
      }),
      line({
        id: 'b',
        offerUnitPrice: 1000,
        quantity: 1,
        discountPercent: 20,
        snapshot: { incoterm: 'DDP' },
      }),
    ]);
    expect(totals.avgDiscountPercent).toBe(15);
  });

  it('kpLinePriceCurrency читает EXW', () => {
    expect(kpLinePriceCurrency(line({ offerUnitPrice: 1, quantity: 1, snapshot: { priceCurrency: 'CNY' } }))).toBe(
      'CNY',
    );
    expect(kpLinePriceCurrency(line({ offerUnitPrice: 1, quantity: 1 }))).toBe('RUB');
  });
});
