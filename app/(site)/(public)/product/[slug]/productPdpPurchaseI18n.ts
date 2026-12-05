import { detectRichBlockLocale, type RichBlockLocale } from '@/lib/richBlockI18n';

const pick = <T,>(locale: RichBlockLocale, ru: T, zh: T): T => (locale === 'zh' ? zh : ru);

/** Подписи блока цены PDP (ru / zh по html[lang] или navigator). */
export function productPdpPurchaseStrings(locale: RichBlockLocale = detectRichBlockLocale()) {
  return {
    priceConditionAria: pick(locale, 'Условие цены', '价格条件'),
    exwLabel: pick(locale, 'EXW Фошань', 'EXW 佛山'),
    ddpRequest: pick(locale, 'Запросить расчёт DDP', '申请 DDP 报价'),
    exwNoCostHint: pick(
      locale,
      'Нет цены EXW для этого варианта — нужна себестоимость в юанях',
      '该变体无 EXW 价格 — 需要人民币成本价',
    ),
    fromPrefix: pick(locale, 'от ', '起 '),
  };
}
