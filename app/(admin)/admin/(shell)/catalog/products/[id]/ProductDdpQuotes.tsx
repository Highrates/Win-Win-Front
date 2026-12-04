'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fetchAdminSourcingRequestsList } from '@/lib/userSourcingRequests/adminClientApi';
import type { AdminSourcingRequestListItemApi } from '@/lib/userSourcingRequests/types';
import styles from '@/app/(admin)/admin/catalogAdmin.module.css';

export function ProductDdpQuotes({ productId }: { productId: string }) {
  const [items, setItems] = useState<AdminSourcingRequestListItemApi[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAdminSourcingRequestsList({ page: 1, limit: 20, productId })
      .then((res) => {
        if (!cancelled) setItems(res.items.filter((item) => item.kind === 'DDP_QUOTE'));
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (!items?.length) return null;

  return (
    <section className={styles.backRow}>
      <h2 className={styles.title} style={{ fontSize: '1.125rem' }}>
        Запросы на расчёт DDP
      </h2>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/admin/orders/sourcing/${encodeURIComponent(item.id)}`} className={styles.backLink}>
              {item.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
