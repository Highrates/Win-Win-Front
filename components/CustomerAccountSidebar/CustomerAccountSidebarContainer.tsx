'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { teardownOrderChatWsForLogout } from '@/lib/orderChat/orderChatWsShared';
import { teardownSupportChatWs } from '@/lib/supportChat/supportChatWsShared';
import { invalidateUserClientCaches } from '@/lib/userSessionClient';
import { ACCOUNT_WORK_NOTIFICATIONS_EVENT, dispatchAccountWorkFeedRefreshEvent } from '@/lib/account/orders';
import {
  accountWorkHasNotification,
  parseAccountWorkUnreadSummary,
} from '@/lib/account/workNotifications';
import { CustomerAccountSidebar } from './CustomerAccountSidebar';

type ProfileMe = {
  firstName?: string | null;
  lastName?: string | null;
  winWinPartnerApproved?: boolean;
  userGroupLabel?: string | null;
};

function displayName(firstName: string | null | undefined, lastName: string | null | undefined): string {
  const t = [firstName, lastName].filter((x) => x && String(x).trim()).join(' ').trim();
  return t || 'Имя пользователя';
}

export function CustomerAccountSidebarContainer() {
  const [userName, setUserName] = useState('Имя пользователя');
  const [isWinWinPartner, setIsWinWinPartner] = useState(false);
  const [userGroupLabel, setUserGroupLabel] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [orderChatNotify, setOrderChatNotify] = useState(false);
  const [workTabNotify, setWorkTabNotify] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const prevWorkUnreadRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/user/profile', { cache: 'no-store', credentials: 'same-origin' });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as ProfileMe;
        if (cancelled) return;
        setUserName(displayName(data.firstName, data.lastName));
        setIsWinWinPartner(Boolean(data.winWinPartnerApproved));
        setUserGroupLabel(data.userGroupLabel?.trim() ? data.userGroupLabel.trim() : null);
      } catch {
        /* keep defaults */
      } finally {
        if (!cancelled) setProfileLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const [allRes, workRes] = await Promise.all([
          fetch('/api/user/order-chat/me/unread-count', {
            credentials: 'same-origin',
            cache: 'no-store',
          }),
          fetch('/api/user/order-chat/me/unread-count?scope=work', {
            credentials: 'same-origin',
            cache: 'no-store',
          }),
        ]);
        if (cancelled) return;
        if (allRes.ok) {
          const summary = parseAccountWorkUnreadSummary(await allRes.json());
          if (!cancelled) setOrderChatNotify(accountWorkHasNotification(summary));
        } else if (!cancelled) setOrderChatNotify(false);
        if (workRes.ok) {
          const summary = parseAccountWorkUnreadSummary(await workRes.json());
          const signal = (summary.count ?? 0) + (summary.unseenKpCount ?? 0);
          if (!cancelled) {
            if (signal > prevWorkUnreadRef.current) {
              dispatchAccountWorkFeedRefreshEvent();
            }
            prevWorkUnreadRef.current = signal;
            setWorkTabNotify(accountWorkHasNotification(summary));
          }
        } else if (!cancelled) setWorkTabNotify(false);
      } catch {
        if (!cancelled) {
          setOrderChatNotify(false);
          setWorkTabNotify(false);
        }
      }
    };
    void poll();
    const id = window.setInterval(poll, 45_000);
    const onWorkNotifications = () => void poll();
    window.addEventListener(ACCOUNT_WORK_NOTIFICATIONS_EVENT, onWorkNotifications);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener(ACCOUNT_WORK_NOTIFICATIONS_EVENT, onWorkNotifications);
    };
  }, []);

  const handleLogout = useCallback(async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/user/logout', { method: 'POST', credentials: 'same-origin' });
      teardownOrderChatWsForLogout('account');
      teardownSupportChatWs('site');
      invalidateUserClientCaches({ authenticated: false });
    } catch {
      teardownOrderChatWsForLogout('account');
      teardownSupportChatWs('site');
      invalidateUserClientCaches({ authenticated: false });
    } finally {
      // Hard nav — не зависеть от soft RSC / чужого `_rsc`-шторма.
      window.location.assign('/');
    }
  }, []);

  const menuHrefOverrides = workTabNotify ? { '/account/orders': '/account/orders?tab=work' } : {};

  return (
    <CustomerAccountSidebar
      userName={userName}
      isWinWinPartner={isWinWinPartner}
      userGroupLabel={userGroupLabel}
      profileLoaded={profileLoaded}
      menuItemsWithNotification={orderChatNotify ? ['/account/orders'] : []}
      menuHrefOverrides={menuHrefOverrides}
      onLogout={() => void handleLogout()}
      loggingOut={loggingOut}
    />
  );
}
