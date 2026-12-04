'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/Button/Button';
import { SourcingAuthGateView } from './SourcingAuthGateView';
import { SourcingSuccessView } from './SourcingSuccessView';
import panelModal from '@/components/SlideInPanelModal/slideInPanelModal.module.css';
import { submitDdpQuoteRequest } from '@/lib/userSourcingRequests/clientApi';
import { getCachedIsAuthenticated } from '@/lib/userSessionClient';
import type { DdpQuoteRequestSeed } from './useSourcingPromoFlow';
import styles from './SourcingRequestModal.module.css';

function newClientRequestId(): string {
  const raw =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  return raw.slice(0, 32);
}

export function DdpQuoteForm({ seed, onClose }: { seed: DdpQuoteRequestSeed; onClose: () => void }) {
  const [view, setView] = useState<'form' | 'auth-required' | 'success'>('form');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const returnPath =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}`
      : `/product/${seed.productSlug}`;
  const authLoginHref = `/login/email?callbackUrl=${encodeURIComponent(returnPath)}`;
  const authRegisterHref = `/register/email?callbackUrl=${encodeURIComponent(returnPath)}`;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const authed = await getCachedIsAuthenticated();
    if (!authed) {
      setView('auth-required');
      return;
    }
    setSubmitting(true);
    try {
      await submitDdpQuoteRequest({
        ...seed,
        clientRequestId: newClientRequestId(),
      });
      setView('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось отправить запрос');
    } finally {
      setSubmitting(false);
    }
  }

  if (view === 'success') {
    return <SourcingSuccessView tone="quote" onClose={onClose} />;
  }
  if (view === 'auth-required') {
    return (
      <SourcingAuthGateView
        authLoginHref={authLoginHref}
        authRegisterHref={authRegisterHref}
        onBackToForm={() => setView('form')}
      />
    );
  }

  return (
    <form className={styles.form} onSubmit={(event) => void onSubmit(event)}>
      <p className={styles.successMessage}>
        Посчитаем DDP для этого варианта. Запрос привязан к товару, стране и городу назначения.
      </p>
      <dl className={styles.quoteFacts}>
        <div>
          <dt>Товар</dt>
          <dd>
            <Link href={`/product/${encodeURIComponent(seed.productSlug)}?v=${encodeURIComponent(seed.variantId)}`}>
              {seed.productName}
            </Link>
          </dd>
        </div>
        <div>
          <dt>Вариант</dt>
          <dd>{seed.variantLabel}</dd>
        </div>
        <div>
          <dt>Страна</dt>
          <dd>{seed.marketLabel}</dd>
        </div>
        <div>
          <dt>Город назначения</dt>
          <dd>{seed.destination}</dd>
        </div>
      </dl>
      {error ? (
        <p className={styles.submitError} role="alert">
          {error}
        </p>
      ) : null}
      <div className={panelModal.actions}>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? 'Отправляем…' : 'Отправить запрос'}
        </Button>
      </div>
    </form>
  );
}
