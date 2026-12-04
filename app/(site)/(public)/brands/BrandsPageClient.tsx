'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { SearchBoxIcon } from '@/components/SearchBox/SearchBox';
import { UnderlineTabs } from '@/components/UnderlineTabs';
import {
  brandCoverImageUrl,
  filterPublicBrandList,
  type BrandListSegment,
  type PublicBrandListRow,
} from '@/lib/brandsPublic';
import styles from './BrandsPage.module.css';

const BRANDS_PANEL_ID = 'brands-list-panel';

type Props = {
  initialBrands: PublicBrandListRow[];
  initialSegment: BrandListSegment;
};

export function BrandsPageClient({ initialBrands, initialSegment }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [segmentTab, setSegmentTab] = useState<BrandListSegment>(initialSegment);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setSegmentTab(initialSegment);
  }, [initialSegment]);

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
  }, [searchOpen]);

  const filteredBrands = useMemo(
    () => filterPublicBrandList(initialBrands, { segment: segmentTab, query: searchQuery }),
    [initialBrands, searchQuery, segmentTab],
  );

  function selectSegment(id: string) {
    const next: BrandListSegment = id === 'premium' ? 'premium' : 'all';
    setSegmentTab(next);
    const params = new URLSearchParams(window.location.search);
    if (next === 'premium') params.set('segment', 'premium');
    else params.delete('segment');
    const q = params.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  }

  function closeSearch() {
    setSearchQuery('');
    setSearchOpen(false);
    searchButtonRef.current?.focus();
  }

  function toggleSearch() {
    if (searchOpen) {
      closeSearch();
      return;
    }
    setSearchOpen(true);
  }

  function onSearchKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Escape' || !searchOpen) return;
    e.preventDefault();
    closeSearch();
  }

  const breadcrumbs = [
    { label: 'Главная', href: '/', current: false },
    { label: 'Бренды', href: '', current: true },
  ];

  return (
    <main>
      <section className={styles.mainSection} aria-label="Все бренды">
        <div className="padding-global">
          <div className={styles.mainSectionInner}>
            <nav className={styles.breadcrumbs} aria-label="Хлебные крошки">
              {breadcrumbs.map((item, i) => (
                <Fragment key={i}>
                  {i > 0 && <span className={styles.breadcrumbsSep}>/</span>}
                  {item.current ? (
                    <span className={styles.breadcrumbsCurrent}>{item.label}</span>
                  ) : (
                    <Link href={item.href} className={styles.breadcrumbsLink}>
                      {item.label}
                    </Link>
                  )}
                </Fragment>
              ))}
            </nav>

            <div className={styles.toolbar}>
              <UnderlineTabs
                className={styles.brandTabs}
                ariaLabel="Сегмент брендов"
                panelId={BRANDS_PANEL_ID}
                activeId={segmentTab}
                onSelect={selectSegment}
                tabs={[
                  { id: 'all', label: 'Все бренды' },
                  { id: 'premium', label: 'Премиум' },
                ]}
              />
              <div
                className={`${styles.searchReveal} ${searchOpen ? styles.searchRevealOpen : ''}`}
                onKeyDown={onSearchKeyDown}
              >
                <button
                  ref={searchButtonRef}
                  type="button"
                  className={styles.searchRevealButton}
                  aria-label={searchOpen ? 'Закрыть поиск' : 'Поиск по брендам'}
                  aria-expanded={searchOpen}
                  onClick={toggleSearch}
                >
                  <SearchBoxIcon className={styles.searchRevealIcon} />
                </button>
                <input
                  ref={searchInputRef}
                  type="search"
                  className={styles.searchRevealInput}
                  placeholder="Поиск по брендам"
                  aria-label="Поиск по брендам"
                  value={searchQuery}
                  tabIndex={searchOpen ? 0 : -1}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div
              id={BRANDS_PANEL_ID}
              role="tabpanel"
              aria-labelledby={`${BRANDS_PANEL_ID}-tab-${segmentTab}`}
            >
              {filteredBrands.length > 0 ? (
                <div className={styles.brandCardsWrapper}>
                  {filteredBrands.map((brand) => {
                    const src = brandCoverImageUrl(brand) ?? '/images/placeholder.svg';
                    return (
                      <Link
                        key={brand.slug}
                        href={`/brands/${brand.slug}`}
                        className={styles.brandCard}
                      >
                        <span className={styles.brandCardImageWrap}>
                          <img
                            src={src}
                            alt=""
                            className={styles.brandCardImage}
                            width={320}
                            height={320}
                            loading="lazy"
                            decoding="async"
                          />
                        </span>
                        <span className={styles.brandCardName}>{brand.name}</span>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <p className={styles.emptyFeatured}>
                  {searchQuery.trim() ? 'Нет брендов по вашему запросу.' : 'Пока нет брендов.'}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
