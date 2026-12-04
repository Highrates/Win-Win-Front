import { describe, expect, it } from 'vitest';
import { isPremiumSegmentChecked, segmentPayloadFromCheckbox } from './brandSegmentForm';

describe('сегмент в форме бренда', () => {
  it('новый бренд без сегмента уходит как STANDARD', () => {
    expect(isPremiumSegmentChecked(undefined)).toBe(false);
    expect(segmentPayloadFromCheckbox(false)).toBe('STANDARD');
  });

  it('редактирование PREMIUM сохраняет PREMIUM, пока чекбокс включён', () => {
    const checked = isPremiumSegmentChecked('PREMIUM');
    expect(checked).toBe(true);
    expect(segmentPayloadFromCheckbox(checked)).toBe('PREMIUM');
  });

  it('снятый чекбокс у загруженного PREMIUM отправляет STANDARD', () => {
    expect(isPremiumSegmentChecked('PREMIUM')).toBe(true);
    expect(segmentPayloadFromCheckbox(false)).toBe('STANDARD');
  });
});
