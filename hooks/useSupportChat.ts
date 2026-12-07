'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { useChatAttachments } from '@/hooks/useChatAttachments';
import type { ChatWindowMessage } from '@/components/ChatWindow/ChatWindow';
import { privateFileHref } from '@/lib/privateFiles';
import { readUpstreamJsonErrorMessage } from '@/lib/readUpstreamJsonError';
import {
  ADMIN_SUPPORT_CHAT_UNREAD_REFRESH_EVENT,
  CHAT_MESSAGES_PAGE_DEFAULT,
  SUPPORT_CHAT_ATTACHMENT_REFS_PAYLOAD_MAX_CHARS,
  SUPPORT_CHAT_ATTACHMENTS_MAX,
  SUPPORT_CHAT_POST_BODY_MAX_CHARS,
  SUPPORT_CHAT_SOCKET_UPDATED_EVENT,
  SUPPORT_CHAT_UPLOAD_MAX_FILE_BYTES,
} from '@/lib/supportChat/constants';
import { computeSupportChatMessageDeletableInUi } from '@/lib/supportChat/supportChatDeletionUi';
import { safeHttpUrl } from '@/lib/supportChat/safeHttpUrl';
import {
  fetchSupportChatWsToken,
  getOrCreateSharedSupportChatSocket,
  registerSupportChatWsSession,
  waitSupportChatSocketConnect,
} from '@/lib/supportChat/supportChatWsShared';
import {
  describeOrderChatUploadFailure,
  orderChatFileTooLargeUserMessage,
} from '@/lib/orderChat/orderChatUploadError';

export type SupportConversation = {
  id: string;
  status: 'OPEN' | 'CLOSED';
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  userId: string | null;
  pageUrl: string | null;
  pageTitle: string | null;
  needsStaffReply?: boolean;
  /** Ответ staff после lastRead (GET /me). */
  hasUnreadStaffReply?: boolean;
  assigneeStaffUserId?: string | null;
  assigneeLabel?: string | null;
  lastMessageAt?: string | null;
  preview?: string | null;
  createdAt?: string;
};

type ApiMessage = {
  id: string;
  conversationId: string;
  authorUserId: string | null;
  authorVisitorId: string | null;
  authorRole: 'CUSTOMER' | 'STAFF';
  authorLabel: string;
  authorAvatarUrl: string | null;
  body: string;
  deletedAt: string | null;
  createdAt: string;
  attachments: Array<{
    id: string;
    filename: string;
    mimeType: string | null;
    kind: 'FILE' | 'IMAGE';
    inline: boolean;
  }>;
};

const STAFF_AVATAR = '/images/Admin-avatar.jpeg';

function mapApiToUi(
  m: ApiMessage,
  viewerSub: string | null,
  fileVariant: 'support' | 'admin',
  chatVariant: 'site' | 'admin',
  timeLocale: string,
): ChatWindowMessage {
  const mine =
    (viewerSub && m.authorUserId && m.authorUserId === viewerSub) ||
    (viewerSub && m.authorVisitorId && m.authorVisitorId === viewerSub);
  const time = new Date(m.createdAt);
  const timeLabel = Number.isNaN(time.getTime())
    ? ''
    : time.toLocaleTimeString(timeLocale, { hour: '2-digit', minute: '2-digit' });
  const deleted = !!m.deletedAt;
  const docs = deleted
    ? undefined
    : m.attachments
        .filter((a) => a.kind === 'FILE')
        .map((a) => ({
          id: a.id,
          filename: a.filename,
          url: privateFileHref(`chat:${a.id}`, fileVariant),
          inline: a.inline,
        }));
  const images = deleted
    ? undefined
    : m.attachments
        .filter((a) => a.kind === 'IMAGE')
        .map((a) => ({
          id: a.id,
          src: privateFileHref(`chat:${a.id}`, fileVariant),
          alt: a.filename,
        }));
  return {
    id: m.id,
    senderName: mine ? 'Вы' : m.authorLabel,
    senderAvatarUrl:
      m.authorRole === 'STAFF' ? STAFF_AVATAR : m.authorAvatarUrl || undefined,
    timeLabel,
    content: deleted ? undefined : m.body || undefined,
    documents: docs?.length ? docs : undefined,
    images: images?.length ? images : undefined,
    isDeleted: deleted,
    deletable: computeSupportChatMessageDeletableInUi({
      variant: chatVariant,
      viewerSub,
      deleted,
      authorUserId: m.authorUserId,
      authorVisitorId: m.authorVisitorId,
      authorRole: m.authorRole,
      createdAtIso: m.createdAt,
    }),
    ocAuthorRole: m.authorRole,
    ocCreatedAtIso: m.createdAt,
    ocAuthorUserId: m.authorUserId ?? undefined,
    ocAuthorVisitorId: m.authorVisitorId ?? undefined,
  };
}

function markMessageDeletedLocally(m: ChatWindowMessage): ChatWindowMessage {
  return {
    ...m,
    isDeleted: true,
    content: undefined,
    documents: undefined,
    images: undefined,
    deletable: false,
  };
}

async function parseUploadResponse(res: Response) {
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new Error(text.trim().slice(0, 280) || 'Ошибка загрузки');
  }
  const o = parsed as Record<string, unknown>;
  const url = typeof o.url === 'string' ? o.url.trim() : '';
  if (!url) throw new Error('Сервер не вернул ссылку на файл');
  return {
    url,
    filename: typeof o.filename === 'string' ? o.filename : 'file',
    mimeType: typeof o.mimeType === 'string' ? o.mimeType : 'application/octet-stream',
    kind: (o.kind === 'IMAGE' || o.kind === 'FILE'
      ? o.kind
      : String(o.mimeType || '').startsWith('image/')
        ? 'IMAGE'
        : 'FILE') as 'FILE' | 'IMAGE',
  };
}

export function useSupportChat(opts: {
  enabled: boolean;
  conversationId: string | null;
  variant?: 'site' | 'admin';
  /** ru-RU | zh-CN — время в списке сообщений */
  timeLocale?: string;
  /**
   * Панель открыта. При false (виджет свёрнут) — WS и история работают,
   * markRead не вызывается, чтобы точка unread не сбрасывалась.
   */
  panelOpen?: boolean;
}) {
  const {
    enabled,
    conversationId,
    variant = 'site',
    timeLocale = 'ru-RU',
    panelOpen = true,
  } = opts;
  const fileVariant = variant === 'admin' ? 'admin' : 'support';
  const [messages, setMessages] = useState<ChatWindowMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlderHistory, setLoadingOlderHistory] = useState(false);
  const viewerRef = useRef<string | null>(null);
  const conversationIdRef = useRef(conversationId);
  conversationIdRef.current = conversationId;
  const messagesRef = useRef<ChatWindowMessage[]>([]);
  messagesRef.current = messages;

  const messagesBase = useCallback(
    (id: string) =>
      variant === 'admin'
        ? `/api/admin/backend/support-chat/admin/conversations/${encodeURIComponent(id)}/messages`
        : `/api/support-chat/${encodeURIComponent(id)}/messages`,
    [variant],
  );
  const readBase = useCallback(
    (id: string) =>
      variant === 'admin'
        ? `/api/admin/backend/support-chat/admin/conversations/${encodeURIComponent(id)}/read`
        : `/api/support-chat/${encodeURIComponent(id)}/read`,
    [variant],
  );
  const uploadBase = useCallback(
    (id: string) =>
      variant === 'admin'
        ? `/api/admin/backend/support-chat/admin/conversations/${encodeURIComponent(id)}/upload`
        : `/api/support-chat/${encodeURIComponent(id)}/upload`,
    [variant],
  );
  const deleteBase = useCallback(
    (id: string, messageId: string) =>
      variant === 'admin'
        ? `/api/admin/backend/support-chat/admin/conversations/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}`
        : `/api/support-chat/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}`,
    [variant],
  );

  const uploadFile = useCallback(
    async (file: File) => {
      const id = conversationIdRef.current;
      if (!id) throw new Error('Нет диалога');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(uploadBase(id), {
        method: 'POST',
        credentials: 'same-origin',
        body: fd,
      });
      if (!res.ok) throw new Error(await describeOrderChatUploadFailure(res));
      return parseUploadResponse(res);
    },
    [uploadBase],
  );

  const {
    pendingOutgoingAttachments,
    attachChatFiles,
    removePendingChatAttachment,
    getReadyAttachments,
    clearPendingAttachments,
    pendingAttachmentsHint,
    uploadBusy,
  } = useChatAttachments({
    enabled: Boolean(conversationId && enabled),
    uploadFile,
    onError: setError,
    maxFileBytes: SUPPORT_CHAT_UPLOAD_MAX_FILE_BYTES,
    maxAttachments: SUPPORT_CHAT_ATTACHMENTS_MAX,
    fileTooLargeMessage: orderChatFileTooLargeUserMessage(),
    maxAttachmentsMessage: `Не более ${SUPPORT_CHAT_ATTACHMENTS_MAX} вложений`,
  });

  /** Обновить deletable по истечении 24h окна. */
  useEffect(() => {
    if (!enabled || !conversationId) return undefined;
    const tick = (): void => {
      setMessages((prev) =>
        prev.map((row) => {
          if (!row.ocCreatedAtIso || !row.ocAuthorRole) return row;
          const nextDeletable = computeSupportChatMessageDeletableInUi({
            variant,
            viewerSub: viewerRef.current,
            deleted: !!row.isDeleted,
            authorUserId: row.ocAuthorUserId ?? null,
            authorVisitorId: row.ocAuthorVisitorId ?? null,
            authorRole: row.ocAuthorRole,
            createdAtIso: row.ocCreatedAtIso,
          });
          if (row.deletable === nextDeletable) return row;
          return { ...row, deletable: nextDeletable };
        }),
      );
    };
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [enabled, conversationId, variant]);

  useEffect(() => {
    if (!enabled || !conversationId) {
      setMessages([]);
      setHasOlder(false);
      setLoadingOlderHistory(false);
      setError(null);
      return;
    }

    let disposed = false;
    let unregister: (() => void) | null = null;
    let activeSocket: Socket | null = null;

    const onCreated = (payload: ApiMessage) => {
      if (disposed || payload.conversationId !== conversationId) return;
      setMessages((prev) => {
        if (prev.some((x) => x.id === payload.id)) return prev;
        return [
          ...prev,
          mapApiToUi(payload, viewerRef.current, fileVariant, variant, timeLocale),
        ];
      });
      if (variant === 'admin' && payload.authorRole === 'CUSTOMER' && typeof document !== 'undefined') {
        document.dispatchEvent(new Event(ADMIN_SUPPORT_CHAT_UNREAD_REFRESH_EVENT));
      }
    };

    const onDeleted = (payload: { id?: string }) => {
      if (disposed || !payload?.id) return;
      setMessages((prev) =>
        prev.map((m) => (m.id === payload.id ? markMessageDeletedLocally(m) : m)),
      );
    };

    const detach = () => {
      activeSocket?.off('support_chat_message', onCreated);
      activeSocket?.off('support_chat_message_deleted', onDeleted);
    };

    const attach = (socket: Socket) => {
      detach();
      activeSocket = socket;
      socket.on('support_chat_message', onCreated);
      socket.on('support_chat_message_deleted', onDeleted);
      socket.emit('join_support_chat', { conversationId });
    };

    const wsVariant = variant === 'admin' ? 'admin' : 'site';

    const onUpdated = ((ev: Event) => {
      const ce = ev as CustomEvent<{ variant?: string; socket: Socket }>;
      if (disposed || !ce.detail?.socket) return;
      if (ce.detail.variant && ce.detail.variant !== wsVariant) return;
      attach(ce.detail.socket);
    }) as EventListener;

    window.addEventListener(SUPPORT_CHAT_SOCKET_UPDATED_EVENT, onUpdated);

    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const wsAuth = await fetchSupportChatWsToken(wsVariant);
        viewerRef.current = wsAuth.sub;

        const res = await fetch(
          `${messagesBase(conversationId)}?limit=${CHAT_MESSAGES_PAGE_DEFAULT}`,
          { credentials: 'same-origin', cache: 'no-store' },
        );
        if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
        const data = (await res.json()) as {
          messages?: ApiMessage[];
          hasOlder?: boolean;
        };
        if (disposed) return;
        setMessages(
          (data.messages ?? []).map((m) =>
            mapApiToUi(m, viewerRef.current, fileVariant, variant, timeLocale),
          ),
        );
        setHasOlder(Boolean(data.hasOlder));

        unregister = registerSupportChatWsSession(wsVariant, wsAuth);
        const socket = getOrCreateSharedSupportChatSocket(wsVariant, wsAuth);
        await waitSupportChatSocketConnect(socket);
        if (disposed) return;
        attach(socket);
      } catch (e) {
        unregister?.();
        unregister = null;
        if (!disposed) {
          setError(e instanceof Error ? e.message : 'Не удалось загрузить чат');
          setMessages([]);
          setHasOlder(false);
        }
      } finally {
        if (!disposed) setLoading(false);
      }
    })();

    return () => {
      disposed = true;
      window.removeEventListener(SUPPORT_CHAT_SOCKET_UPDATED_EVENT, onUpdated);
      activeSocket?.emit('leave_support_chat', { conversationId });
      detach();
      unregister?.();
    };
  }, [enabled, conversationId, variant, fileVariant, messagesBase, timeLocale]);

  /** Хвост ленты: markRead и на новые сообщения, пока панель открыта (не только при open). */
  const lastMessageId = messages[messages.length - 1]?.id ?? null;

  /** markRead только когда панель открыта (не при фоне для unread-точки). */
  useEffect(() => {
    if (!enabled || !conversationId || !panelOpen) return;
    let cancelled = false;
    void (async () => {
      await fetch(readBase(conversationId), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      }).catch(() => undefined);
      if (cancelled) return;
      if (variant === 'admin' && typeof document !== 'undefined') {
        document.dispatchEvent(new Event(ADMIN_SUPPORT_CHAT_UNREAD_REFRESH_EVENT));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, conversationId, panelOpen, variant, readBase, lastMessageId]);

  const sendText = useCallback(
    async (text: string): Promise<boolean> => {
      if (!conversationId) return false;
      const body = text.trim();
      const ready = getReadyAttachments();
      if (!body && ready.length === 0) return false;
      if (body.length > SUPPORT_CHAT_POST_BODY_MAX_CHARS) {
        setError(`Сообщение длиннее ${SUPPORT_CHAT_POST_BODY_MAX_CHARS.toLocaleString()} символов`);
        return false;
      }
      let refsPayloadChars = 0;
      for (const r of ready) {
        refsPayloadChars +=
          (r.fileUrl?.length ?? 0) + r.filename.length + (r.mimeType?.length ?? 0);
      }
      if (refsPayloadChars > SUPPORT_CHAT_ATTACHMENT_REFS_PAYLOAD_MAX_CHARS) {
        setError('Слишком большой объём вложений');
        return false;
      }

      const pageUrl =
        typeof window !== 'undefined' ? safeHttpUrl(window.location.href) ?? undefined : undefined;
      const pageTitle = typeof document !== 'undefined' ? document.title : undefined;

      try {
        const res = await fetch(messagesBase(conversationId), {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            body: body || undefined,
            attachments: ready.map((r) => ({
              fileUrl: r.fileUrl,
              filename: r.filename,
              mimeType: r.mimeType,
              kind: r.kind,
            })),
            pageUrl,
            pageTitle,
          }),
        });
        if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
        const created = (await res.json()) as ApiMessage;
        setMessages((prev) => {
          if (prev.some((x) => x.id === created.id)) return prev;
          return [
            ...prev,
            mapApiToUi(created, viewerRef.current, fileVariant, variant, timeLocale),
          ];
        });
        clearPendingAttachments();
        setError(null);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Не удалось отправить');
        return false;
      }
    },
    [
      conversationId,
      getReadyAttachments,
      clearPendingAttachments,
      messagesBase,
      fileVariant,
      variant,
      timeLocale,
    ],
  );

  const loadOlder = useCallback(async () => {
    if (!conversationId || !hasOlder || loadingOlderHistory) return;
    const before = messagesRef.current[0]?.id;
    if (!before) return;
    setLoadingOlderHistory(true);
    setError(null);
    try {
      const res = await fetch(
        `${messagesBase(conversationId)}?limit=${CHAT_MESSAGES_PAGE_DEFAULT}&before=${encodeURIComponent(before)}`,
        { credentials: 'same-origin', cache: 'no-store' },
      );
      if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
      const data = (await res.json()) as { messages?: ApiMessage[]; hasOlder?: boolean };
      const older = (data.messages ?? []).map((m) =>
        mapApiToUi(m, viewerRef.current, fileVariant, variant, timeLocale),
      );
      setMessages((prev) => {
        const ids = new Set(prev.map((p) => p.id));
        return [...older.filter((m) => !ids.has(m.id)), ...prev];
      });
      setHasOlder(Boolean(data.hasOlder));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить историю');
    } finally {
      setLoadingOlderHistory(false);
    }
  }, [
    conversationId,
    hasOlder,
    loadingOlderHistory,
    messagesBase,
    fileVariant,
    variant,
    timeLocale,
  ]);

  const deleteMessage = useCallback(
    async (messageId: string) => {
      if (!conversationId) return;
      setError(null);
      try {
        const res = await fetch(deleteBase(conversationId, messageId), {
          method: 'DELETE',
          credentials: 'same-origin',
        });
        if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? markMessageDeletedLocally(m) : m)),
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Не удалось удалить сообщение');
      }
    },
    [conversationId, deleteBase],
  );

  return {
    messages,
    loading,
    error,
    setError,
    hasOlder,
    loadingOlderHistory,
    loadOlder,
    sendText,
    deleteMessage,
    pendingOutgoingAttachments,
    attachChatFiles,
    removePendingChatAttachment,
    pendingAttachmentsHint,
    uploadBusy,
  };
}
