import { describe, expect, it } from 'vitest';
import { productPdpPurchaseStrings } from './productPdpPurchaseI18n';

describe('productPdpPurchaseStrings', () => {
  it('ru: EXW Фошань', () => {
    expect(productPdpPurchaseStrings('ru').exwLabel).toBe('EXW Фошань');
    expect(productPdpPurchaseStrings('ru').ddpRequest).toMatch(/DDP/);
  });

  it('zh: EXW 佛山', () => {
    expect(productPdpPurchaseStrings('zh').exwLabel).toBe('EXW 佛山');
    expect(productPdpPurchaseStrings('zh').priceConditionAria).toBe('价格条件');
    expect(productPdpPurchaseStrings('zh').ddpRequest).toMatch(/DDP/);
  });
});
