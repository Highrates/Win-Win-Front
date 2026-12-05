import { describe, expect, it } from 'vitest';
import { formatExpectedOrderTotal, orderItemIncoterm } from './formatExpectedOrderTotal';

describe('formatExpectedOrderTotal', () => {
  it('EXW-only → ¥, не 0 ₽', () => {
    const label = formatExpectedOrderTotal(0, 'RUB', [
      { price: 1200, quantity: 2, incoterm: 'EXW' },
    ]);
    expect(label).toMatch(/¥|CNY/i);
    expect(label).not.toMatch(/0\s*₽/);
  });

  it('смешанный заказ → ₽ + ¥', () => {
    const label = formatExpectedOrderTotal(5000, 'RUB', [
      { price: 5000, quantity: 1, incoterm: 'DDP' },
      { price: 800, quantity: 1, snapshot: { priceCurrency: 'CNY' } },
    ]);
    expect(label).toMatch(/₽/);
    expect(label).toMatch(/¥|CNY/i);
    expect(label).toContain('+');
  });

  it('без цен в items → fallback totalAmount', () => {
    expect(formatExpectedOrderTotal(10_000, 'RUB', [{ quantity: 1 }])).toMatch(/10.?000/);
  });

  it('EXW-only с totalAmount 0 → ¥, не 0 ₽', () => {
    const label = formatExpectedOrderTotal(0, 'RUB', [
      { price: 1200, quantity: 2, incoterm: 'EXW' },
    ]);
    expect(label).toMatch(/¥|CNY/i);
    expect(label).not.toMatch(/^0/);
  });
});

describe('orderItemIncoterm', () => {
  it('читает колонку и snapshot', () => {
    expect(orderItemIncoterm({ quantity: 1, incoterm: 'EXW' })).toBe('EXW');
    expect(orderItemIncoterm({ quantity: 1, incoterm: 'DDP' })).toBe('DDP');
    expect(orderItemIncoterm({ quantity: 1, snapshot: { incoterm: 'EXW' } })).toBe('EXW');
    expect(orderItemIncoterm({ quantity: 1, snapshot: { priceCurrency: 'CNY' } })).toBe('EXW');
    expect(orderItemIncoterm({ quantity: 1 })).toBe('DDP');
  });
});
