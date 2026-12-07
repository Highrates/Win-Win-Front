export const SUPPORT_VISITOR_COOKIE = 'ww_support_vid';
/** HttpOnly JWT гостя (`typ: support_visitor`) — доказательство для remint/merge. */
export const SUPPORT_VISITOR_JWT_COOKIE = 'ww_support_vjwt';
export const SUPPORT_CHAT_SOCKET_NAMESPACE = '/support-chat';
export const SUPPORT_CHAT_SOCKET_UPDATED_EVENT = 'support-chat-socket-updated';
export const SUPPORT_CHAT_WS_REFRESH_BUFFER_MS = 60_000;
export const SUPPORT_CHAT_WS_REFRESH_FALLBACK_MS = 6 * 60 * 60 * 1000;

export const CHAT_MESSAGES_PAGE_DEFAULT = 50;
export const SUPPORT_CHAT_POST_BODY_MAX_CHARS = 12000;
export const SUPPORT_CHAT_ATTACHMENTS_MAX = 12;
export const SUPPORT_CHAT_ATTACHMENT_REFS_PAYLOAD_MAX_CHARS = 65536;
export const SUPPORT_CHAT_UPLOAD_MAX_FILE_BYTES = 35 * 1024 * 1024;

/** Синхрон с Nest `SUPPORT_CHAT_DELETE_WITHIN_MS`: окно удаления сообщения. */
export const SUPPORT_CHAT_DELETE_WITHIN_MS = 24 * 60 * 60 * 1000;

export function isSupportChatMessageWithinDeleteWindow(
  createdAtIso: string,
  nowMs = Date.now(),
): boolean {
  const t = Date.parse(createdAtIso);
  if (!Number.isFinite(t)) return false;
  return nowMs - t <= SUPPORT_CHAT_DELETE_WITHIN_MS;
}

export const ADMIN_SUPPORT_CHAT_UNREAD_REFRESH_EVENT = 'admin-support-chat-unread-refresh';
