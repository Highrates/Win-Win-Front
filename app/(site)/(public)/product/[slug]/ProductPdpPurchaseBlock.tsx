'use client';

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { MarketSwitcher } from '@/components/PricingMarket/MarketSwitcher';
import { SourcingRequestModal } from '@/components/SourcingRequest/SourcingRequestModal';
import { useSourcingPromoFlow } from '@/components/SourcingRequest/useSourcingPromoFlow';
import { ProductOrderSplit } from './ProductOrderSplit';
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
  /** Доп. кнопки (чертёж / 3D) — только в desktop/mobile row, не в sticky. */
  secondaryActions?: ReactNode;
};

/** Префикс «от» в строке цены выводим отдельным мелким элементом. */
function PriceText({ text }: { text: string }) {
  const match = text.match(/^от\s+(.*)$/);
  if (!match) return <>{text}</>;
  return (
    <>
      <span className={styles.from}>от </span>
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
  secondaryActions,
}: Props) {
  const [recommendationsInView, setRecommendationsInView] = useState(false);
  const [picked, setPicked] = useState<'exw' | 'ddp'>(ddpText ? 'ddp' : 'exw');
  const [bar, setBar] = useState<{ left: number; width: number } | null>(null);
  const priceColRef = useRef<HTMLDivElement>(null);
  const exwRef = useRef<HTMLDivElement>(null);
  const ddpRef = useRef<HTMLDivElement>(null);
  const { openFreshModal, modalProps } = useSourcingPromoFlow();
  const canSelectDdp = Boolean(ddpText);
  const selected = canSelectDdp && picked === 'ddp' ? 'ddp' : 'exw';

  useEffect(() => {
    setPicked(ddpText ? 'ddp' : 'exw');
  }, [variantId, ddpText]);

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
    setPicked(next);
  }

  return (
    <div className={styles.rightRow}>
      <div
        ref={priceColRef}
        className={styles.priceCol}
        data-pending={pricePending ? 'true' : undefined}
        role="radiogroup"
        aria-label="Условие цены"
      >
        <div
          ref={exwRef}
          className={styles.exwLine}
          role="radio"
          aria-checked={selected === 'exw'}
          tabIndex={selected === 'exw' ? 0 : -1}
          onClick={() => setPicked('exw')}
          onKeyDown={(event) => onPriceKey(event, 'exw')}
        >
          <span className={styles.price}>
            <PriceText text={exwText} />
          </span>
          <span className={styles.priceLabel}>EXW Фошань</span>
        </div>
        <div className={styles.priceDivider} aria-hidden="true" />
        <div
          ref={ddpRef}
          className={styles.ddpLine}
          role={canSelectDdp ? 'radio' : undefined}
          aria-checked={canSelectDdp ? selected === 'ddp' : undefined}
          tabIndex={canSelectDdp ? (selected === 'ddp' ? 0 : -1) : undefined}
          onClick={() => {
            if (canSelectDdp) setPicked('ddp');
          }}
          onKeyDown={(event) => {
            if (canSelectDdp) onPriceKey(event, 'ddp');
          }}
        >
          {ddpText ? (
            <span className={styles.ddpPrice}>
              <PriceText text={ddpText} />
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
              Запросить расчёт DDP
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
                DDP {destination}: <PriceText text={ddpText} />
              </>
            ) : (
              <>
                EXW Фошань: <PriceText text={exwText} />
              </>
            )}
          </span>
          <ProductOrderSplit {...orderSplitProps} inStickyBar menuOpensAbove />
        </div>
      </div>
      <SourcingRequestModal {...modalProps} />
    </div>
  );
}
