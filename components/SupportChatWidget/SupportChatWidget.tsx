'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChatWindow } from '@/components/ChatWindow/ChatWindow';
import { useSupportChat, type SupportConversation } from '@/hooks/useSupportChat';
import { readUpstreamJsonErrorMessage } from '@/lib/readUpstreamJsonError';
import { safeHttpUrl } from '@/lib/supportChat/safeHttpUrl';
import { USER_SESSION_CHANGED_EVENT } from '@/lib/userSessionClient';
import styles from './SupportChatWidget.module.css';

/** pageUrl на бэке тоже sanitize; здесь — не слать мусор/non-http. */
function currentPageUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return safeHttpUrl(window.location.href) ?? undefined;
}

export function SupportChatWidget() {
  const pathname = usePathname() ?? '';
  const hidden = pathname === '/admin' || pathname.startsWith('/admin/');

  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [booting, setBooting] = useState(false);
  const [needsPrechat, setNeedsPrechat] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [hasStaffReplyUnread, setHasStaffReplyUnread] = useState(false);
  /** Тихий boot на mount уже пробовали (чтобы не дёргать API на каждом скрытом admin). */
  const [bootstrapped, setBootstrapped] = useState(false);
  /** Последнее сообщение, увиденное при открытой панели (после markRead). */
  const lastSeenMessageIdRef = useRef<string | null>(null);
  /** Предыдущий хвост ленты — ловим live STAFF без open. */
  const prevLastMessageIdRef = useRef<string | null>(null);
  /** После первой стабильной ленты (loading=false) — дальше только дельта = live. */
  const unreadBaselineReadyRef = useRef(false);
  const unreadBaselineConversationIdRef = useRef<string | null>(null);

  const chat = useSupportChat({
    enabled: !!conversation?.id && !needsPrechat,
    conversationId: conversation?.id ?? null,
    variant: 'site',
    panelOpen: open,
  });

  const ensureSession = useCallback(async () => {
    const res = await fetch('/api/support-chat/session', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
    const j = (await res.json()) as { mode?: string };
    return j.mode === 'user' ? 'user' : 'visitor';
  }, []);

  const loadMe = useCallback(async () => {
    const res = await fetch('/api/support-chat/me', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
    const j = (await res.json()) as { conversation?: SupportConversation | null };
    return j.conversation ?? null;
  }, []);

  /** Soft logout / login: SiteChrome не размонтирует виджет — сбрасываем чужую сессию. */
  useEffect(() => {
    const onSessionChanged = () => {
      setOpen(false);
      setConversation(null);
      setNeedsPrechat(false);
      setBootError(null);
      setFormError(null);
      setHasStaffReplyUnread(false);
      setBootstrapped(false);
      lastSeenMessageIdRef.current = null;
      prevLastMessageIdRef.current = null;
      unreadBaselineReadyRef.current = false;
      unreadBaselineConversationIdRef.current = null;
    };
    window.addEventListener(USER_SESSION_CHANGED_EVENT, onSessionChanged);
    return () => window.removeEventListener(USER_SESSION_CHANGED_EVENT, onSessionChanged);
  }, []);

  /** Фон: подтянуть существующий диалог и unread без открытия панели. */
  useEffect(() => {
    if (hidden || bootstrapped) return;
    let cancelled = false;
    void (async () => {
      try {
        await ensureSession();
        const existing = await loadMe();
        if (cancelled) return;
        if (existing) {
          setConversation(existing);
          setNeedsPrechat(false);
          if (existing.hasUnreadStaffReply) setHasStaffReplyUnread(true);
        }
      } catch {
        /* нет cookie/сессии — лаунчер молча ждёт клика */
      } finally {
        if (!cancelled) setBootstrapped(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hidden, bootstrapped, ensureSession, loadMe]);

  const openPanel = useCallback(async () => {
    setOpen(true);
    setBootError(null);
    setFormError(null);
    setHasStaffReplyUnread(false);
    setBooting(true);
    try {
      const m = await ensureSession();
      const existing = await loadMe();
      if (existing) {
        setConversation(existing);
        setNeedsPrechat(false);
        return;
      }
      if (m === 'user') {
        const res = await fetch('/api/support-chat/me', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pageUrl: currentPageUrl(),
            pageTitle: document.title,
          }),
        });
        if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
        const j = (await res.json()) as { conversation: SupportConversation };
        setConversation(j.conversation);
        setNeedsPrechat(false);
      } else {
        setNeedsPrechat(true);
        setConversation(null);
      }
    } catch (e) {
      setBootError(e instanceof Error ? e.message : 'Не удалось открыть чат');
    } finally {
      setBooting(false);
    }
  }, [ensureSession, loadMe]);

  /** Deep-link из письма `support_chat_reply`: `/?support=open`. */
  useEffect(() => {
    if (hidden || typeof window === 'undefined') return;
    const u = new URL(window.location.href);
    if (u.searchParams.get('support') !== 'open') return;
    u.searchParams.delete('support');
    const next = `${u.pathname}${u.search}${u.hash}`;
    window.history.replaceState({}, '', next);
    void openPanel();
  }, [hidden, openPanel]);

  const startGuest = useCallback(async () => {
    setFormError(null);
    const contactName = name.trim();
    const contactEmail = email.trim();
    const contactPhone = phone.trim();
    if (!contactName) {
      setFormError('Укажите имя');
      return;
    }
    if (!contactEmail && !contactPhone) {
      setFormError('Укажите email или телефон');
      return;
    }
    setBooting(true);
    try {
      await ensureSession();
      const res = await fetch('/api/support-chat/me', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName,
          contactEmail: contactEmail || undefined,
          contactPhone: contactPhone || undefined,
          pageUrl: currentPageUrl(),
          pageTitle: document.title,
        }),
      });
      if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
      const j = (await res.json()) as { conversation: SupportConversation };
      setConversation(j.conversation);
      setNeedsPrechat(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Не удалось начать диалог');
    } finally {
      setBooting(false);
    }
  }, [name, email, phone, ensureSession]);

  /**
   * Unread: live STAFF при закрытой панели (в т.ч. после silent boot, lastSeen=null),
   * без ложного срабатывания на hydrate истории и на close уже просмотренного.
   */
  useEffect(() => {
    const cid = conversation?.id ?? null;
    if (cid !== unreadBaselineConversationIdRef.current) {
      unreadBaselineConversationIdRef.current = cid;
      unreadBaselineReadyRef.current = false;
      prevLastMessageIdRef.current = null;
      lastSeenMessageIdRef.current = null;
    }

    const last = chat.messages[chat.messages.length - 1];
    const lastId = last?.id ?? null;
    if (open) {
      setHasStaffReplyUnread(false);
      if (last) lastSeenMessageIdRef.current = last.id;
      prevLastMessageIdRef.current = lastId;
      unreadBaselineReadyRef.current = true;
      return;
    }
    if (!cid) return;
    if (chat.loading) {
      prevLastMessageIdRef.current = lastId;
      return;
    }
    const prev = prevLastMessageIdRef.current;
    prevLastMessageIdRef.current = lastId;
    if (!unreadBaselineReadyRef.current) {
      unreadBaselineReadyRef.current = true;
      return;
    }
    if (!last || last.ocAuthorRole !== 'STAFF') return;
    if (last.id === prev) return;
    if (last.id === lastSeenMessageIdRef.current) return;
    setHasStaffReplyUnread(true);
  }, [chat.messages, open, chat.loading, conversation?.id]);

  if (hidden) return null;

  const prechatBanner = needsPrechat ? (
    <div className={styles.prechat}>
      <p className={styles.prechatLead}>Чтобы начать диалог, укажите имя и способ связи.</p>
      <div className={styles.field}>
        <label htmlFor="support-chat-name">Имя</label>
        <input
          id="support-chat-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
        />
      </div>
      <div className={styles.field}>
        <label htmlFor="support-chat-email">Email</label>
        <input
          id="support-chat-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </div>
      <div className={styles.field}>
        <label htmlFor="support-chat-phone">Телефон</label>
        <input
          id="support-chat-phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          autoComplete="tel"
        />
      </div>
      {formError ? <p className={styles.formError}>{formError}</p> : null}
      <button
        type="button"
        className={styles.startBtn}
        disabled={booting}
        onClick={() => void startGuest()}
      >
        Начать чат
      </button>
    </div>
  ) : null;

  return (
    <>
      {!open ? (
        <button
          type="button"
          className={styles.launcher}
          aria-label={
            hasStaffReplyUnread ? 'Открыть чат поддержки — есть ответ' : 'Открыть чат поддержки'
          }
          onClick={() => void openPanel()}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7A2.5 2.5 0 0 1 17.5 16H9l-4 3.5V6.5Z"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
          {hasStaffReplyUnread ? (
            <span className={styles.dot} aria-hidden data-testid="support-unread-dot" />
          ) : null}
        </button>
      ) : null}

      <ChatWindow
        open={open}
        onClose={() => setOpen(false)}
        title="Поддержка Wupapa"
        variant="portal"
        messages={needsPrechat || booting ? [] : chat.messages}
        onSend={needsPrechat || booting ? undefined : (text) => chat.sendText(text)}
        pendingOutgoing={chat.pendingOutgoingAttachments}
        attachmentsEnabled={!needsPrechat && !booting}
        onAttachFiles={needsPrechat ? undefined : (files) => void chat.attachChatFiles(files)}
        onRemovePendingAttachment={chat.removePendingChatAttachment}
        pendingAttachmentsHint={chat.pendingAttachmentsHint}
        errorText={chat.error || bootError}
        composerDisabled={needsPrechat || booting || chat.uploadBusy}
        composerBanner={prechatBanner}
        messageEmptyHint={
          booting
            ? 'Загрузка…'
            : needsPrechat
              ? 'Заполните форму ниже'
              : 'Напишите ваш вопрос — ответим в рабочее время'
        }
        inputPlaceholder="Ваше сообщение"
        hasOlderHistory={chat.hasOlder}
        onLoadOlderHistory={() => void chat.loadOlder()}
        loadingOlderHistory={chat.loadingOlderHistory}
        onDeleteMessage={(id) => void chat.deleteMessage(id)}
        allowEmptySend
      />
    </>
  );
}
