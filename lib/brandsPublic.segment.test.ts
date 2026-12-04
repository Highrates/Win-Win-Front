import { describe, expect, it } from 'vitest';
import { filterPublicBrandList, type PublicBrandListRow } from './brandsPublic';

function row(name: string, segment: 'PREMIUM' | 'STANDARD'): PublicBrandListRow {
  return {
    id: name,
    slug: name,
    name,
    shortDescription: null,
    description: null,
    logoUrl: null,
    coverImageUrl: null,
    backgroundImageUrl: null,
    sortOrder: 0,
    isActive: true,
    segment,
  };
}

const brands = [row('Вико', 'PREMIUM'), row('Альфа', 'STANDARD'), row('Престиж', 'PREMIUM')];

describe('filterPublicBrandList', () => {
  it('фильтр «Премиум» вместе с поиском оставляет только подходящие имена', () => {
    expect(
      filterPublicBrandList(brands, { segment: 'premium', query: 'вик' }).map((b) => b.name),
    ).toEqual(['Вико']);
  });

  it('без фильтра сортирует все бренды по алфавиту', () => {
    expect(filterPublicBrandList(brands, { segment: 'all', query: ' ' }).map((b) => b.name)).toEqual([
      'Альфа',
      'Вико',
      'Престиж',
    ]);
  });
});
