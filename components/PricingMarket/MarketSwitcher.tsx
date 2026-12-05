'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePricingMarket } from './PricingMarketContext';
import styles from './MarketSwitcher.module.css';

type Props = {
  className?: string;
  /** short — код в шапке. full — название страны. */
  label?: 'short' | 'full';
  menuAlign?: 'start' | 'end';
  /** Рядом с подписью DDP: только стрелка, без названия страны. */
  caption?: boolean;
};

export function MarketSwitcher({
  className,
  label = 'short',
  menuAlign = 'end',
  caption = false,
}: Props) {
  const { market, markets, setMarket } = usePricingMarket();
  const [open, setOpen] = useState(false);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listId = useId();
  const current = markets.find((row) => row.code === market) ?? markets[0];

  function closeMenu(restoreFocus: boolean) {
    setOpen(false);
    setFocusIndex(null);
    if (restoreFocus) triggerRef.current?.focus();
  }

  function selectedIndex() {
    const index = markets.findIndex((row) => row.code === market);
    return index >= 0 ? index : 0;
  }

  function openAt(index: number) {
    if (!markets.length) return;
    const next = (index + markets.length) % markets.length;
    setFocusIndex(next);
    setOpen(true);
  }

  useEffect(() => {
    if (!open || focusIndex == null) return;
    optionRefs.current[focusIndex]?.focus();
  }, [open, focusIndex]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) closeMenu(false);
    }
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  return (
    <div className={className ? `${styles.root} ${className}` : styles.root} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className={caption ? styles.caption : styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`Страна: ${current.label}`}
        onClick={() => (open ? closeMenu(false) : openAt(selectedIndex()))}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            openAt(open ? (focusIndex ?? selectedIndex()) + 1 : selectedIndex());
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            openAt(open ? (focusIndex ?? selectedIndex()) - 1 : selectedIndex());
          } else if (event.key === 'Escape' && open) {
            event.preventDefault();
            closeMenu(true);
          }
        }}
      >
        {caption ? (
          <>
            <img
              src="/icons/arrow.svg"
              alt=""
              width={14}
              height={14}
              className={styles.captionArrow}
              aria-hidden
            />
            {current.hasFca ? (
              <span className={styles.captionFca}>
                {current.label} (FCA)
              </span>
            ) : null}
          </>
        ) : label === 'full' ? (
          current.label
        ) : (
          current.shortLabel
        )}
      </button>
      {open ? (
        <ul
          className={menuAlign === 'start' ? `${styles.menu} ${styles.menuStart}` : styles.menu}
          id={listId}
          role="listbox"
          aria-label="Страна"
        >
          {markets.map((row, index) => (
            <li key={row.code}>
              <button
                ref={(node) => {
                  optionRefs.current[index] = node;
                }}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={row.code === market}
                className={row.code === market ? styles.optionActive : styles.option}
                onClick={() => {
                  closeMenu(true);
                  void setMarket(row.code);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    openAt(index + 1);
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    openAt(index - 1);
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    closeMenu(true);
                  }
                }}
              >
                {row.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
