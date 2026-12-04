'use client';

import Link from 'next/link';
import { LoginEmailForm } from '@/components/auth-forms';
import authStyles from '@/components/AuthPageShell/AuthPageShell.module.css';
import {
  SlideInPanelModal,
  slideInPanelModalStyles as panel,
} from '@/components/SlideInPanelModal/SlideInPanelModal';
import styles from './ProductPdpLoginModal.module.css';

type Props = {
  open: boolean;
  callbackUrl: string;
  onClose: () => void;
  onAuthenticated: () => void;
};

export function ProductPdpLoginModal({ open, callbackUrl, onClose, onAuthenticated }: Props) {
  return (
    <SlideInPanelModal
      open={open}
      onClose={onClose}
      ariaLabel="Вход в аккаунт"
      panelClassName={panel.panelMax560}
    >
      <div className={`${panel.inner} ${styles.inner}`}>
        <div className={styles.intro}>
          <h2 className={panel.title}>Вход в аккаунт</h2>
          <p className={styles.lead}>Чтобы добавить товар в заказ или проект, войдите в аккаунт.</p>
          <p className={styles.lead}>
            Впервые у нас?{' '}
            <Link
              href={`/register/email?callbackUrl=${encodeURIComponent(callbackUrl)}`}
              className={authStyles.authLinkAccent}
            >
              Зарегистрироваться
            </Link>
          </p>
        </div>
        <LoginEmailForm callbackUrl={callbackUrl} onAuthenticated={onAuthenticated} compact />
      </div>
    </SlideInPanelModal>
  );
}
