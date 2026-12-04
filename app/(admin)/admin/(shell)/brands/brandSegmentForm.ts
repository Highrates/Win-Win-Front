export type BrandSegmentValue = 'PREMIUM' | 'STANDARD';

/** Чекбокс «Премиум» в редакторе. Нет поля или STANDARD — снят. */
export function isPremiumSegmentChecked(segment: string | null | undefined): boolean {
  return segment === 'PREMIUM';
}

/**
 * Тело сохранения. Снятый чекбокс всегда STANDARD.
 * Для уже загруженного PREMIUM чекбокс остаётся включённым, пока его не снимут.
 */
export function segmentPayloadFromCheckbox(checked: boolean): BrandSegmentValue {
  return checked ? 'PREMIUM' : 'STANDARD';
}
