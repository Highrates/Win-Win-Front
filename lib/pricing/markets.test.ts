import { describe, expect, it } from 'vitest';
import { exwYuan, formatExwLocal, type PublicPricingMarket } from './markets';

const kz: PublicPricingMarket = {
  code: 'KZ',
  label: 'Казахстан',
  shortLabel: 'КЗ',
  currency: 'KZT',
  destination: 'Алматы',
  cnyRate: 70,
  hasFca: false,
};

describe('EXW', () => {
  it('наценка себес 20% увеличивает юань', () => {
    expect(exwYuan(1000, 20)).toBe(1200);
    expect(exwYuan(1000, 0)).toBe(1000);
  });

  it('карточка показывает EXW от в валюте страны', () => {
    expect(formatExwLocal(12400, kz, { from: true }).replace(/\s/g, '')).toBe('от868000₸');
  });
});
