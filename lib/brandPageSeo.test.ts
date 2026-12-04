import { describe, expect, it } from 'vitest';
import { brandPageJsonLdHtml, brandPageSeo } from './brandPageSeo';

describe('brandPageSeo', () => {
  it('метка «Премиум» попадает в title, description и JSON-LD', () => {
    const { metadata, jsonLd } = brandPageSeo(
      { name: 'VI-CO', slug: 'vi-co', segment: 'PREMIUM' },
      { siteOrigin: 'https://wupapa.ru' },
    );
    expect(metadata.title).toContain('Премиум');
    expect(metadata.description).toContain('Премиум');
    expect(jsonLd.additionalProperty).toEqual({
      '@type': 'PropertyValue',
      name: 'Сегмент',
      value: 'Премиум',
    });
    expect(brandPageJsonLdHtml(jsonLd)).toContain('Премиум');
  });

  it('без сегмента Премиум метку не добавляет', () => {
    const { metadata, jsonLd } = brandPageSeo({
      name: 'Альфа',
      slug: 'alfa',
      segment: 'STANDARD',
    });
    expect(String(metadata.title)).not.toContain('Премиум');
    expect(jsonLd.additionalProperty).toBeUndefined();
  });
});
