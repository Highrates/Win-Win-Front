import { describe, expect, it } from 'vitest';
import { buildProductOfferJsonLd, productJsonLdHtml } from './mapProductPageView';

describe('buildProductOfferJsonLd', () => {
  it('кладёт EXW в валюте витрины', () => {
    const jsonLd = buildProductOfferJsonLd({
      name: 'Диван',
      description: 'Коротко',
      images: ['https://cdn.example/a.jpg'],
      pageUrl: 'https://wupapa.ru/product/divan',
      currency: 'KZT',
      cnyRate: 70,
      exwCnyValues: [12400, 10000],
    });
    expect(jsonLd.offers).toMatchObject({
      '@type': 'Offer',
      priceCurrency: 'KZT',
      price: '700000',
      url: 'https://wupapa.ru/product/divan',
    });
  });

  it('без курса не подставляет рублёвую цену', () => {
    const jsonLd = buildProductOfferJsonLd({
      name: 'Диван',
      description: null,
      images: [],
      pageUrl: 'https://wupapa.ru/product/divan',
      currency: 'UZS',
      cnyRate: null,
      exwCnyValues: [4390],
    });
    const offer = jsonLd.offers as Record<string, unknown>;
    expect(offer.price).toBeUndefined();
    expect(offer.priceCurrency).toBe('UZS');
  });

  it('экранирует < в JSON-LD', () => {
    const html = productJsonLdHtml(
      buildProductOfferJsonLd({
        name: 'a < b',
        description: null,
        images: [],
        pageUrl: 'https://wupapa.ru/product/a',
        currency: 'RUB',
        cnyRate: null,
        exwCnyValues: [],
      }),
    );
    expect(html).not.toContain('<');
    expect(html).toContain('\\u003c');
  });
});
