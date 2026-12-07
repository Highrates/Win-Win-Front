'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChatWindow } from '@/components/ChatWindow/ChatWindow';
import { useSupportChat, type SupportConversation } from '@/hooks/useSupportChat';
import { adminBackendJson, adminBackendFetch } from '@/lib/adminBackendFetch';
import {
  fetchSupportChatWsToken,
  getOrCreateSharedSupportChatSocket,
  registerSupportChatWsSession,
  waitSupportChatSocketConnect,
} from '@/lib/supportChat/supportChatWsShared';
import {
  ADMIN_SUPPORT_CHAT_UNREAD_REFRESH_EVENT,
  SUPPORT_CHAT_SOCKET_UPDATED_EVENT,
} from '@/lib/supportChat/constants';
import { safeHttpUrl } from '@/lib/supportChat/safeHttpUrl';
import { useAdminLocale } from '@/lib/admin-i18n/adminLocaleContext';
import { adminSupportStrings } from '@/lib/admin-i18n/adminSupportI18n';
import { useDebouncedValue } from '@/lib/adminQuery/useDebouncedValue';
import type { Socket } from 'socket.io-client';
import styles from './SupportAdmin.module.css';

type StatusFilter = 'OPEN' | 'CLOSED' | 'ALL';
type AssigneeFilter = 'all' | 'mine' | 'unassigned';

export function SupportAdminClient() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get('c')?.trim() || null;
  const { locale } = useAdminLocale();
  const s = useMemo(() => adminSupportStrings(locale), [locale]);
  const timeLocale = locale === 'zh' ? 'zh-CN' : 'ru-RU';

  const [items, setItems] = useState<SupportConversation[]>([]);
  const [status, setStatus] = useState<StatusFilter>('OPEN');
  const [assignee, setAssignee] = useState<AssigneeFilter>('all');
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q.trim(), 300);
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const [listError, setListError] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [erasing, setErasing] = useState(false);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  const chat = useSupportChat({
    enabled: !!selectedId,
    conversationId: selectedId,
    variant: 'admin',
    timeLocale,
  });

  /**
   * Не зависит от selectedId: иначе каждый клик по треду пересоздаёт loadList →
   * WS effect churn + лишний refetch. Deep-link `?c=` читаем через ref.
   */
  const loadList = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const params = new URLSearchParams({
        status,
        assignee,
        ...(debouncedQ ? { q: debouncedQ } : {}),
      });
      const data = await adminBackendJson<{ items: SupportConversation[] }>(
        `support-chat/admin/conversations?${params}`,
      );
      setItems(data.items ?? []);
      const sid = selectedIdRef.current;
      if (sid && !(data.items ?? []).some((i) => i.id === sid)) {
        try {
          const one = await adminBackendJson<{ conversation: SupportConversation }>(
            `support-chat/admin/conversations/${encodeURIComponent(sid)}`,
          );
          if (one.conversation) {
            setItems((prev) => {
              if (prev.some((p) => p.id === one.conversation.id)) return prev;
              return [one.conversation, ...prev];
            });
          }
        } catch {
          /* ignore — покажем threadMissing + back */
        }
      }
    } catch (e) {
      setListError(e instanceof Error ? e.message : s.listLoadError);
    } finally {
      setLoadingList(false);
    }
  }, [status, assignee, debouncedQ, s.listLoadError]);

  const loadListRef = useRef(loadList);
  loadListRef.current = loadList;

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    let disposed = false;
    let unregister: (() => void) | null = null;
    let socket: Socket | null = null;

    const onListEvent = () => {
      if (!disposed) void loadListRef.current();
      if (typeof document !== 'undefined') {
        document.dispatchEvent(new Event(ADMIN_SUPPORT_CHAT_UNREAD_REFRESH_EVENT));
      }
    };

    const attach = (sock: Socket) => {
      socket?.off('support_chat_updated', onListEvent);
      socket = sock;
      socket.on('support_chat_updated', onListEvent);
    };

    const onSocketLayerUpdated = ((ev: Event) => {
      const ce = ev as CustomEvent<{ variant?: string; socket: Socket }>;
      if (disposed || ce.detail?.variant !== 'admin' || !ce.detail.socket) return;
      attach(ce.detail.socket);
    }) as EventListener;

    window.addEventListener(SUPPORT_CHAT_SOCKET_UPDATED_EVENT, onSocketLayerUpdated);

    void (async () => {
      try {
        const auth = await fetchSupportChatWsToken('admin');
        if (disposed) return;
        unregister = registerSupportChatWsSession('admin', auth);
        const sock = getOrCreateSharedSupportChatSocket('admin', auth);
        await waitSupportChatSocketConnect(sock);
        if (disposed) return;
        attach(sock);
      } catch {
        /* badge poll covers */
      }
    })();

    return () => {
      disposed = true;
      window.removeEventListener(SUPPORT_CHAT_SOCKET_UPDATED_EVENT, onSocketLayerUpdated);
      socket?.off('support_chat_updated', onListEvent);
      unregister?.();
    };
  }, []);

  const patchAssign = async (assigneeStaffUserId: string | null) => {
    if (!selectedId) return;
    await adminBackendFetch(
      `support-chat/admin/conversations/${encodeURIComponent(selectedId)}/assign`,
      {
        method: 'PATCH',
        body: JSON.stringify({ assigneeStaffUserId }),
      },
    );
    await loadList();
  };

  const patchStatus = async (next: 'OPEN' | 'CLOSED') => {
    if (!selectedId) return;
    await adminBackendFetch(
      `support-chat/admin/conversations/${encodeURIComponent(selectedId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      },
    );
    await loadList();
  };

  const eraseConversation = async () => {
    if (!selectedId) return;
    if (!window.confirm(s.eraseConfirm)) return;
    setErasing(true);
    setListError(null);
    try {
      const res = await adminBackendFetch(
        `support-chat/admin/conversations/${encodeURIComponent(selectedId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(text.slice(0, 200) || s.eraseError);
      }
      setSelectedId(null);
      await loadList();
    } catch (e) {
      setListError(e instanceof Error ? e.message : s.eraseError);
    } finally {
      setErasing(false);
    }
  };

  const mobileThreadOpen = Boolean(selectedId);

  return (
    <div
      className={`${styles.root}${mobileThreadOpen ? ` ${styles.mobileThreadOpen}` : ''}`}
    >
      <aside className={styles.listPane}>
        <div className={styles.listHeader}>
          <h1 className={styles.title}>{s.title}</h1>
          <div className={styles.filters}>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              aria-label={s.statusAria}
            >
              <option value="OPEN">{s.statusOpen}</option>
              <option value="CLOSED">{s.statusClosed}</option>
              <option value="ALL">{s.statusAll}</option>
            </select>
            <select
              value={assignee}
              onChange={(e) => setAssignee(e.target.value as AssigneeFilter)}
              aria-label={s.assigneeAria}
            >
              <option value="all">{s.assigneeAll}</option>
              <option value="mine">{s.assigneeMine}</option>
              <option value="unassigned">{s.assigneeUnassigned}</option>
            </select>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={s.searchPlaceholder}
              aria-label={s.searchAria}
            />
          </div>
          {listError ? <p style={{ color: '#b42318', fontSize: 13 }}>{listError}</p> : null}
          {loadingList ? <p style={{ color: '#888', fontSize: 13 }}>{s.listRefreshing}</p> : null}
        </div>
        <ul className={styles.list}>
          {items.map((item) => {
            const active = item.id === selectedId;
            const when = item.lastMessageAt
              ? new Date(item.lastMessageAt).toLocaleString(timeLocale, {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '';
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`${styles.item} ${active ? styles.itemActive : ''}`}
                  onClick={() => setSelectedId(item.id)}
                >
                  <div className={styles.itemTop}>
                    <span className={styles.itemName}>
                      {item.contactName || s.noName}
                      {item.needsStaffReply ? (
                        <span className={styles.badgeNeeds} title={s.needsReplyTitle} />
                      ) : null}
                    </span>
                    <span className={styles.itemMeta}>{when}</span>
                  </div>
                  <p className={styles.itemPreview}>{item.preview || s.emptyPreview}</p>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <section className={styles.threadPane}>
        {selectedId ? (
          <>
            <div className={styles.contactCard}>
              <button
                type="button"
                className={styles.backToList}
                onClick={() => setSelectedId(null)}
              >
                ← {s.backToList}
              </button>
              {selected ? (
                <>
                  <strong>{selected.contactName || s.noName}</strong>
                  <div>
                    {selected.contactEmail ? (
                      <a href={`mailto:${selected.contactEmail}`}>{selected.contactEmail}</a>
                    ) : (
                      s.emailMissing
                    )}
                    {selected.contactPhone ? ` · ${selected.contactPhone}` : ''}
                  </div>
                  {selected.userId ? (
                    <div>
                      {s.userLabel}:{' '}
                      <a href={`/admin/clients?user=${encodeURIComponent(selected.userId)}`}>
                        {selected.userId.slice(0, 8)}…
                      </a>
                    </div>
                  ) : (
                    <div>{s.guestLabel}</div>
                  )}
                  {(() => {
                    const pageHref = safeHttpUrl(selected.pageUrl);
                    if (!pageHref) return null;
                    return (
                      <div>
                        {s.pageLabel}:{' '}
                        <a href={pageHref} target="_blank" rel="noopener noreferrer">
                          {selected.pageTitle || pageHref}
                        </a>
                      </div>
                    );
                  })()}
                  <div>
                    {s.statusLabel}:{' '}
                    {selected.status === 'OPEN' ? s.statusOpenWord : s.statusClosedWord}
                    {selected.assigneeLabel
                      ? ` · ${selected.assigneeLabel}`
                      : ` · ${s.unassignedWord}`}
                  </div>
                  <div className={styles.contactActions}>
                    <button
                      type="button"
                      className={styles.primary}
                      onClick={() => void patchAssign('me')}
                    >
                      {s.assignMe}
                    </button>
                    <button type="button" onClick={() => void patchAssign(null)}>
                      {s.unassign}
                    </button>
                    {selected.status === 'OPEN' ? (
                      <button type="button" onClick={() => void patchStatus('CLOSED')}>
                        {s.close}
                      </button>
                    ) : (
                      <button type="button" onClick={() => void patchStatus('OPEN')}>
                        {s.reopen}
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.danger}
                      disabled={erasing}
                      onClick={() => void eraseConversation()}
                    >
                      {erasing ? s.eraseBusy : s.erase}
                    </button>
                  </div>
                </>
              ) : (
                <p className={styles.emptyThread}>
                  {loadingList ? s.listRefreshing : s.threadMissing}
                </p>
              )}
            </div>
            {selected ? (
              <div className={styles.chatWrap}>
                <ChatWindow
                  open
                  onClose={() => undefined}
                  title={s.threadTitle}
                  variant="embedded"
                  embeddedLayout="fill"
                  hideCloseButton
                  messages={chat.messages}
                  onSend={(text) => chat.sendText(text)}
                  pendingOutgoing={chat.pendingOutgoingAttachments}
                  attachmentsEnabled
                  onAttachFiles={(files) => void chat.attachChatFiles(files)}
                  onRemovePendingAttachment={chat.removePendingChatAttachment}
                  pendingAttachmentsHint={chat.pendingAttachmentsHint}
                  errorText={chat.error}
                  composerDisabled={chat.uploadBusy || selected.status === 'CLOSED'}
                  hasOlderHistory={chat.hasOlder}
                  onLoadOlderHistory={() => void chat.loadOlder()}
                  loadingOlderHistory={chat.loadingOlderHistory}
                  loadOlderHistoryLabel={s.loadOlder}
                  onDeleteMessage={(id) => void chat.deleteMessage(id)}
                  allowEmptySend
                  messageEmptyHint={s.messageEmpty}
                />
              </div>
            ) : null}
          </>
        ) : (
          <p className={styles.emptyThread}>{s.emptyThread}</p>
        )}
      </section>
    </div>
  );
}
