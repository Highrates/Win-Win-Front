import { describe, expect, it } from 'vitest';
import { brandCatalogPdfUrls } from './brandCatalogPdfUrls';

describe('brandCatalogPdfUrls', () => {
  it('читает массив', () => {
    expect(
      brandCatalogPdfUrls({
        catalogPdfUrls: [' https://a.pdf ', 'https://b.pdf', 'https://a.pdf'],
        catalogPdfUrl: 'https://legacy.pdf',
      }),
    ).toEqual(['https://a.pdf', 'https://b.pdf']);
  });

  it('fallback на catalogPdfUrl', () => {
    expect(brandCatalogPdfUrls({ catalogPdfUrl: ' https://one.pdf ' })).toEqual([
      'https://one.pdf',
    ]);
  });

  it('пусто', () => {
    expect(brandCatalogPdfUrls({})).toEqual([]);
    expect(brandCatalogPdfUrls({ catalogPdfUrls: [], catalogPdfUrl: null })).toEqual([]);
  });
});
