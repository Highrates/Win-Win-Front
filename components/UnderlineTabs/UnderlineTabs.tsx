'use client';

import Link from 'next/link';
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import styles from './UnderlineTabs.module.css';

export type UnderlineTabItem = {
  id: string;
  label: ReactNode;
  /** Если задан — рендер как ссылка (URL-навигация). */
  href?: string;
  /** Доп. атрибуты кнопки/ссылки (`id`, `aria-controls`, …). */
  buttonProps?: Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'type' | 'className' | 'onClick' | 'onMouseEnter' | 'children' | 'href'
  >;
};

type Props = {
  tabs: UnderlineTabItem[];
  activeId: string;
  /** Для button-табов без `href`. */
  onSelect?: (id: string) => void;
  ariaLabel: string;
  className?: string;
  /** `tablist` (по умолчанию) или обычная навигация без role=tab. */
  asTablist?: boolean;
  /**
   * id панели (`role="tabpanel"`). Вкладки получают `aria-controls` и id
   * `${panelId}-tab-${tab.id}`, если свои не заданы в `buttonProps`.
   */
  panelId?: string;
};

/**
 * Горизонтальные табы по центру со скользящей линией (как ScrollCatalog).
 * Неактивный — `--color-gray`, линия — `--account-hairline-width`.
 * На мобилке: fade + chevron, если ряд можно скроллить.
 */
export function UnderlineTabs({
  tabs,
  activeId,
  onSelect,
  ariaLabel,
  className,
  asTablist = true,
  panelId,
}: Props) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const tabsWrapperRef = useRef<HTMLElement>(null);
  const tabBtnRefs = useRef(new Map<string, HTMLElement>());
  const indicatorTarget = hoverId ?? activeId;

  const updateScrollEdges = useCallback(() => {
    const el = tabsWrapperRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = scrollWidth - clientWidth;
    const scrollable = maxScroll > 2;
    setCanScrollPrev(scrollable && scrollLeft > 2);
    setCanScrollNext(scrollable && scrollLeft < maxScroll - 2);
  }, []);

  const updateIndicator = useCallback(() => {
    const wrap = tabsWrapperRef.current;
    if (!wrap) return;
    const btn = tabBtnRefs.current.get(indicatorTarget);
    if (!btn) {
      wrap.style.setProperty('--tabs-indicator-x', '0px');
      wrap.style.setProperty('--tabs-indicator-w', '0px');
      return;
    }
    wrap.style.setProperty('--tabs-indicator-x', `${Math.max(0, btn.offsetLeft)}px`);
    wrap.style.setProperty('--tabs-indicator-w', `${Math.max(0, btn.offsetWidth)}px`);
  }, [indicatorTarget]);

  useLayoutEffect(() => {
    updateIndicator();
    updateScrollEdges();
    const t = window.setTimeout(() => {
      updateIndicator();
      updateScrollEdges();
    }, 0);
    return () => window.clearTimeout(t);
  }, [updateIndicator, updateScrollEdges, activeId, hoverId, tabs]);

  useLayoutEffect(() => {
    const wrap = tabsWrapperRef.current;
    if (!wrap) return;
    const sync = () => {
      updateIndicator();
      updateScrollEdges();
    };
    const ro = new ResizeObserver(sync);
    ro.observe(wrap);
    wrap.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      wrap.removeEventListener('scroll', sync);
      window.removeEventListener('resize', sync);
    };
  }, [updateIndicator, updateScrollEdges]);

  /* Активный таб в зоне видимости + подсказка, что ряд скроллится */
  useLayoutEffect(() => {
    const wrap = tabsWrapperRef.current;
    const btn = tabBtnRefs.current.get(activeId);
    if (!wrap || !btn) return;
    btn.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  }, [activeId, tabs.length]);

  const moveByKey = (fromId: string, key: string) => {
    const index = tabs.findIndex((t) => t.id === fromId);
    if (index < 0 || tabs.length < 2) return;
    let next = index;
    if (key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (key === 'Home') next = 0;
    else if (key === 'End') next = tabs.length - 1;
    else return;
    const nextTab = tabs[next];
    if (!nextTab || nextTab.id === fromId) return;
    if (!nextTab.href) onSelect?.(nextTab.id);
    tabBtnRefs.current.get(nextTab.id)?.focus();
  };

  const onTabsKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!asTablist) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
      return;
    }
    const fromId = (e.target as HTMLElement).getAttribute('data-tab-id');
    if (!fromId) return;
    e.preventDefault();
    moveByKey(fromId, e.key);
  };

  if (!tabs.length) return null;

  const wrapClass = className ? `${styles.tabsWrapper} ${className}` : styles.tabsWrapper;

  const setTabRef = (id: string, el: HTMLElement | null) => {
    if (!el) tabBtnRefs.current.delete(id);
    else tabBtnRefs.current.set(id, el);
  };

  return (
    <div
      className={styles.tabsShell}
      data-can-scroll-prev={canScrollPrev ? 'true' : 'false'}
      data-can-scroll-next={canScrollNext ? 'true' : 'false'}
    >
      <nav
        className={wrapClass}
        aria-label={ariaLabel}
        role={asTablist ? 'tablist' : undefined}
        ref={tabsWrapperRef}
        onMouseLeave={() => setHoverId(null)}
        onKeyDown={onTabsKeyDown}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          const classNameTab = isActive ? styles.tabActive : styles.tab;
          const { role: btnRole, ...restButtonProps } = tab.buttonProps ?? {};
          const tabDomId = restButtonProps.id ?? (panelId ? `${panelId}-tab-${tab.id}` : undefined);
          const controls =
            restButtonProps['aria-controls'] ?? (asTablist && panelId ? panelId : undefined);
          const tabIndex = asTablist ? (isActive ? 0 : -1) : undefined;
          if (tab.href) {
            return (
              <Link
                key={tab.id}
                href={tab.href}
                className={classNameTab}
                onMouseEnter={() => setHoverId(tab.id)}
                ref={(el) => setTabRef(tab.id, el)}
                id={tabDomId}
                aria-controls={controls}
                data-tab-id={tab.id}
                tabIndex={tabIndex}
                role={asTablist ? (btnRole ?? 'tab') : btnRole}
                aria-selected={asTablist ? isActive : undefined}
                aria-current={!asTablist && isActive ? 'page' : undefined}
              >
                {tab.label}
              </Link>
            );
          }

          return (
            <button
              key={tab.id}
              type="button"
              className={classNameTab}
              onClick={() => onSelect?.(tab.id)}
              onMouseEnter={() => setHoverId(tab.id)}
              ref={(el) => setTabRef(tab.id, el)}
              role={asTablist ? (btnRole ?? 'tab') : btnRole}
              aria-selected={asTablist ? isActive : undefined}
              aria-current={!asTablist && isActive ? 'page' : undefined}
              {...restButtonProps}
              id={tabDomId}
              aria-controls={controls}
              data-tab-id={tab.id}
              tabIndex={tabIndex}
            >
              {tab.label}
            </button>
          );
        })}
        <span className={styles.tabsIndicator} aria-hidden="true" />
      </nav>
      <span className={styles.tabsFadeStart} aria-hidden="true" />
      <span className={styles.tabsFadeEnd} aria-hidden="true" />
      {canScrollNext ? (
        <span className={styles.scrollHint} aria-hidden="true">
          <img src="/icons/arrow.svg" alt="" className={styles.scrollHintIcon} />
        </span>
      ) : null}
    </div>
  );
}
