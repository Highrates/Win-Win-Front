'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { MarketSwitcher } from '@/components/PricingMarket/MarketSwitcher';
import { SourcingRequestModal } from '@/components/SourcingRequest/SourcingRequestModal';
import { useSourcingPromoFlow } from '@/components/SourcingRequest/useSourcingPromoFlow';
import { ProductOrderSplit } from './ProductOrderSplit';
import { productPdpPurchaseStrings } from './productPdpPurchaseI18n';
import styles from './ProductPdpPurchaseBlock.module.css';

const RECOMMENDATIONS_SECTION_ID = 'product-recommendations';

type ProductOrderSplitProps = React.ComponentProps<typeof ProductOrderSplit>;

type Props = {
  exwText: string;
  ddpText: string | null;
  destination: string;
  /** Выбранная страна ещё не догнала расчёт с сервера. */
  pricePending?: boolean;
  orderSplitProps: ProductOrderSplitProps;
  productId: string;
  productName: string;
  productSlug: string;
  variantId: string;
  variantLabel: string;
  marketCode: 'RU' | 'UZ' | 'KZ' | 'BY';
  marketLabel: string;
  /** Сообщить родителю выбранное условие цены (для строки заказа). */
  onSelectedIncotermChange?: (incoterm: 'EXW' | 'DDP') => void;
  /** Есть себестоимость → можно добавить EXW (иначе «—»). */
  exwPriceReady?: boolean;
  /** Доп. кнопки (чертёж / 3D) — только в desktop/mobile row, не в sticky. */
  secondaryActions?: ReactNode;
};

/** Префикс «от» / «起» в строке цены выводим отдельным мелким элементом. */
function PriceText({ text, fromPrefix }: { text: string; fromPrefix: string }) {
  const match = text.match(/^(?:от|起)\s+(.*)$/);
  if (!match) return <>{text}</>;
  return (
    <>
      <span className={styles.from}>{fromPrefix}</span>
      {match[1]}
    </>
  );
}

/** EXW и DDP в одном размере. Выбранная сумма отмечена полоской по нижнему краю колонки. */
export function ProductPdpPurchaseBlock({
  exwText,
  ddpText,
  destination,
  pricePending = false,
  orderSplitProps,
  productId,
  productName,
  productSlug,
  variantId,
  variantLabel,
  marketCode,
  marketLabel,
  onSelectedIncotermChange,
  exwPriceReady = true,
  secondaryActions,
}: Props) {
  const t = useMemo(() => productPdpPurchaseStrings(), []);
  const [recommendationsInView, setRecommendationsInView] = useState(false);
  const [picked, setPicked] = useState<'exw' | 'ddp'>(ddpText ? 'ddp' : 'exw');
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
  const priceColRef = useRef<HTMLDivElement>(null);
  const exwRef = useRef<HTMLDivElement>(null);
  const ddpRef = useRef<HTMLDivElement>(null);
  const { openFreshModal, modalProps } = useSourcingPromoFlow();
  const canSelectDdp = Boolean(ddpText);
  const selected = canSelectDdp && picked === 'ddp' ? 'ddp' : 'exw';
  const selectedIncoterm: 'EXW' | 'DDP' = selected === 'exw' ? 'EXW' : 'DDP';

  function pickIncoterm(next: 'exw' | 'ddp') {
    if (next === 'ddp' && !canSelectDdp) return;
    setPicked(next);
    // Синхронно до «Добавить» — не через useEffect (гонка с кликом).
    onSelectedIncotermChange?.(next === 'exw' || !canSelectDdp ? 'EXW' : 'DDP');
  }

  useEffect(() => {
    const next = ddpText ? 'ddp' : 'exw';
    setPicked(next);
    onSelectedIncotermChange?.(next === 'ddp' ? 'DDP' : 'EXW');
  }, [variantId, ddpText, onSelectedIncotermChange]);

  useLayoutEffect(() => {
    const col = priceColRef.current;
    const target = selected === 'ddp' ? ddpRef.current : exwRef.current;
    if (!col || !target) return;

    const place = () => {
      const colRect = col.getBoundingClientRect();
      const rect = target.getBoundingClientRect();
      const left = rect.left - colRect.left;
      const width = rect.width;
      setBar((prev) =>
        prev && Math.abs(prev.left - left) < 0.5 && Math.abs(prev.width - width) < 0.5
          ? prev
          : { left, width },
      );
    };

    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(col);
    observer.observe(target);
    return () => observer.disconnect();
  }, [selected, exwText, ddpText, destination]);

  useEffect(() => {
    const section = document.getElementById(RECOMMENDATIONS_SECTION_ID);
    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => setRecommendationsInView(entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  function onPriceKey(event: KeyboardEvent, next: 'exw' | 'ddp') {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    pickIncoterm(next);
  }

  const exwBlocked = selected === 'exw' && !exwPriceReady;
  const orderSplitWithIncoterm = {
    ...orderSplitProps,
    configurationReadyForProject:
      orderSplitProps.configurationReadyForProject && !exwBlocked,
    configurationHintMessage: exwBlocked
      ? t.exwNoCostHint
      : orderSplitProps.configurationHintMessage,
    onAddToOrder: () => {
      onSelectedIncotermChange?.(selectedIncoterm);
      return orderSplitProps.onAddToOrder();
    },
  };

  return (
    <div className={styles.rightRow}>
      <div
        ref={priceColRef}
        className={styles.priceCol}
        data-pending={pricePending ? 'true' : undefined}
        role="radiogroup"
        aria-label={t.priceConditionAria}
      >
        <div
          ref={exwRef}
          className={styles.exwLine}
          role="radio"
          aria-checked={selected === 'exw'}
          tabIndex={selected === 'exw' ? 0 : -1}
          onClick={() => pickIncoterm('exw')}
          onKeyDown={(event) => onPriceKey(event, 'exw')}
        >
          <span className={styles.price}>
            <PriceText text={exwText} fromPrefix={t.fromPrefix} />
          </span>
          <span className={styles.priceLabel}>{t.exwLabel}</span>
        </div>
        <div className={styles.priceDivider} aria-hidden="true" />
        <div
          ref={ddpRef}
          className={styles.ddpLine}
          role={canSelectDdp ? 'radio' : undefined}
          aria-checked={canSelectDdp ? selected === 'ddp' : undefined}
          tabIndex={canSelectDdp ? (selected === 'ddp' ? 0 : -1) : undefined}
          onClick={() => pickIncoterm('ddp')}
          onKeyDown={(event) => onPriceKey(event, 'ddp')}
        >
          {ddpText ? (
            <span className={styles.ddpPrice}>
              <PriceText text={ddpText} fromPrefix={t.fromPrefix} />
            </span>
          ) : (
            <button
              type="button"
              className={styles.requestPrice}
              disabled={!variantId}
              onClick={() =>
                openFreshModal({
                  productId,
                  productSlug,
                  productName,
                  variantId,
                  variantLabel,
                  market: marketCode,
                  marketLabel,
                  destination,
                })
              }
            >
              {t.ddpRequest}
            </button>
          )}
          <span className={styles.ddpMeta}>
            <span className={styles.priceLabel}>DDP {destination}</span>
            <span className={styles.marketSwitch} onClick={(event) => event.stopPropagation()}>
              <MarketSwitcher label="full" menuAlign="start" caption />
            </span>
          </span>
        </div>
        <span
          className={styles.selectionBar}
          style={bar ? { left: bar.left, width: bar.width } : undefined}
          aria-hidden
        />
      </div>
      <div className={styles.btnsWrapper}>
        {secondaryActions}
        <div className={styles.stickyBar} data-hidden={recommendationsInView || undefined}>
          <span className={styles.stickyPrice}>
            {selected === 'ddp' && ddpText ? (
              <>
                DDP {destination}: <PriceText text={ddpText} fromPrefix={t.fromPrefix} />
              </>
            ) : (
              <>
                {t.exwLabel}: <PriceText text={exwText} fromPrefix={t.fromPrefix} />
              </>
            )}
          </span>
          <ProductOrderSplit {...orderSplitWithIncoterm} inStickyBar menuOpensAbove />
        </div>
      </div>
      <SourcingRequestModal {...modalProps} />
    </div>
  );
}
