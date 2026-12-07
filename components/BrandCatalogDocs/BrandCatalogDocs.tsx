'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { AccountDocRow } from '@/components/AccountDocRow/AccountDocRow';
import styles from './BrandCatalogDocs.module.css';

type Props = {
  /** Уже абсолютные URL PDF. */
  hrefs: string[];
  title?: string;
};

/**
 * Один AccountDocRow для первого каталога; остальные — через «+N», без дублей строк.
 */
export function BrandCatalogDocs({ hrefs, title = 'КАТАЛОГ БРЕНДА' }: Props) {
  const urls = hrefs.map((u) => u.trim()).filter(Boolean);
  const primary = urls[0];
  const extra = urls.slice(1);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!primary) return null;

  return (
    <div ref={rootRef} className={styles.wrap}>
      <div className={styles.row}>
        <div className={styles.docSlot}>
          <AccountDocRow
            title={title}
            fileType={{ kind: 'pdf', badge: 'PDF' }}
            href={primary}
            action="open"
          />
        </div>
        {extra.length > 0 ? (
          <button
            type="button"
            className={styles.moreBtn}
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={`Ещё каталоги: ${extra.length}`}
            onClick={() => setOpen((v) => !v)}
          >
            +{extra.length}
          </button>
        ) : null}
      </div>
      {extra.length > 0 && open ? (
        <ul id={menuId} className={styles.menu} role="list">
          {extra.map((href, i) => (
            <li key={`${href}-${i}`}>
              <a
                href={href}
                className={styles.menuLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Каталог {i + 2}
                <span className={styles.menuBadge}>PDF</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
