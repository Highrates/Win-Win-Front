'use client';

/**
 * Одно Socket.IO-соединение на вариант (site vs admin): TTL JWT (`exp`), восстановление при обрыве
 * (как `orderChatWsShared` — `wireRecovery` + locked recreate).
 */

import { io, type Socket } from 'socket.io-client';
import { readUpstreamJsonErrorMessage } from '@/lib/readUpstreamJsonError';
import { getWsOrigin } from '@/lib/orderChat/wsOrigin';
import {
  SUPPORT_CHAT_SOCKET_NAMESPACE,
  SUPPORT_CHAT_SOCKET_UPDATED_EVENT,
  SUPPORT_CHAT_WS_REFRESH_BUFFER_MS,
  SUPPORT_CHAT_WS_REFRESH_FALLBACK_MS,
} from './constants';

export type SupportChatWsVariant = 'site' | 'admin';

export type SupportChatWsAuth = {
  token: string;
  sub: string | null;
  exp: number | null;
  mode: 'user' | 'visitor';
};

type SharedSlice = { socket: Socket; auth: SupportChatWsAuth } | null;

const sharedByVariant: Record<SupportChatWsVariant, SharedSlice> = {
  site: null,
  admin: null,
};

const refCountByVariant: Record<SupportChatWsVariant, number> = {
  site: 0,
  admin: 0,
};

const ttlTimerByVariant: Record<SupportChatWsVariant, ReturnType<typeof setTimeout> | null> = {
  site: null,
  admin: null,
};

const recreateInFlight: Partial<Record<SupportChatWsVariant, boolean>> = {};

function clearTtl(variant: SupportChatWsVariant) {
  const t = ttlTimerByVariant[variant];
  if (t != null) clearTimeout(t);
  ttlTimerByVariant[variant] = null;
}

function emitUpdated(variant: SupportChatWsVariant, socket: Socket) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(SUPPORT_CHAT_SOCKET_UPDATED_EVENT, { detail: { variant, socket } }),
  );
}

export function disposeSharedSupportChatSocket(variant: SupportChatWsVariant): void {
  const cur = sharedByVariant[variant];
  if (!cur) return;
  cur.socket.removeAllListeners();
  cur.socket.disconnect();
  sharedByVariant[variant] = null;
}

export function teardownSupportChatWs(variant: SupportChatWsVariant): void {
  clearTtl(variant);
  refCountByVariant[variant] = 0;
  recreateInFlight[variant] = false;
  disposeSharedSupportChatSocket(variant);
}

export async function fetchSupportChatWsToken(
  variant: SupportChatWsVariant = 'site',
): Promise<SupportChatWsAuth> {
  if (variant === 'admin') {
    const res = await fetch('/api/admin/ws-token', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
    const j = (await res.json()) as { token?: string; sub?: string | null; exp?: number | null };
    const token = j.token?.trim();
    if (!token) throw new Error('Нет токена для чата');
    return {
      token,
      sub: j.sub == null || j.sub === '' ? null : String(j.sub),
      exp: typeof j.exp === 'number' && Number.isFinite(j.exp) ? j.exp : null,
      mode: 'user',
    };
  }

  const res = await fetch('/api/support-chat/session', {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(await readUpstreamJsonErrorMessage(res));
  const j = (await res.json()) as {
    mode?: string;
    token?: string;
    sub?: string | null;
    exp?: number | null;
  };
  const token = j.token?.trim();
  if (!token) throw new Error('Нет токена для чата');
  return {
    token,
    sub: j.sub == null || j.sub === '' ? null : String(j.sub),
    exp: typeof j.exp === 'number' && Number.isFinite(j.exp) ? j.exp : null,
    mode: j.mode === 'user' ? 'user' : 'visitor',
  };
}

export function waitSupportChatSocketConnect(socket: Socket, ms = 12000): Promise<void> {
  if (socket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Нет соединения с чатом')), ms);
    socket.once('connect', () => {
      clearTimeout(t);
      resolve();
    });
    socket.once('connect_error', (err: Error) => {
      clearTimeout(t);
      reject(err instanceof Error ? err : new Error(String(err)));
    });
  });
}

function wireRecovery(socket: Socket, variant: SupportChatWsVariant) {
  socket.on('connect_error', () => void runRecreateLocked(variant, 'connect_error'));
  socket.on('disconnect', (reason: string) => {
    if (reason === 'io client disconnect') return;
    void runRecreateLocked(variant, `disconnect:${reason}`);
  });
}

function delayUntilNextRefresh(expSeconds: number | null): number {
  if (expSeconds == null) return SUPPORT_CHAT_WS_REFRESH_FALLBACK_MS;
  const expMs = expSeconds * 1000;
  const left = expMs - Date.now() - SUPPORT_CHAT_WS_REFRESH_BUFFER_MS;
  return Math.min(Math.max(left, 10_000), 24 * 60 * 60_000);
}

function scheduleTtlRefresh(variant: SupportChatWsVariant, auth?: SupportChatWsAuth): void {
  clearTtl(variant);
  if (refCountByVariant[variant] <= 0) return;
  const a = auth ?? sharedByVariant[variant]?.auth;
  if (!a) return;
  ttlTimerByVariant[variant] = setTimeout(() => {
    ttlTimerByVariant[variant] = null;
    if (refCountByVariant[variant] <= 0) return;
    void runRecreateLocked(variant, 'jwt-ttl-or-fallback');
  }, delayUntilNextRefresh(a.exp));
}

async function runRecreateLocked(variant: SupportChatWsVariant, reason: string): Promise<void> {
  if (refCountByVariant[variant] <= 0 || recreateInFlight[variant]) return;
  recreateInFlight[variant] = true;
  try {
    await recreateSharedInner(variant, reason);
  } finally {
    recreateInFlight[variant] = false;
  }
}

async function recreateSharedInner(variant: SupportChatWsVariant, reason: string): Promise<void> {
  if (refCountByVariant[variant] <= 0) return;
  try {
    disposeSharedSupportChatSocket(variant);
    const auth = await fetchSupportChatWsToken(variant);
    const socket = connectNewSharedSocket(variant, auth);
    await waitSupportChatSocketConnect(socket);
    clearTtl(variant);
    scheduleTtlRefresh(variant, auth);
    emitUpdated(variant, socket);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (typeof console !== 'undefined') {
      console.warn(`[support-chat-ws] reconnect (${reason}) failed:`, msg);
    }
    clearTtl(variant);
    ttlTimerByVariant[variant] = setTimeout(() => {
      ttlTimerByVariant[variant] = null;
      if (refCountByVariant[variant] > 0) {
        void runRecreateLocked(variant, 'retry-after-failure');
      }
    }, 8000);
  }
}

function connectNewSharedSocket(variant: SupportChatWsVariant, auth: SupportChatWsAuth): Socket {
  const socket = io(`${getWsOrigin()}${SUPPORT_CHAT_SOCKET_NAMESPACE}`, {
    auth: { token: auth.token },
    transports: ['websocket', 'polling'],
    path: '/socket.io',
  });
  wireRecovery(socket, variant);
  sharedByVariant[variant] = { socket, auth };
  return socket;
}

export function getOrCreateSharedSupportChatSocket(
  variant: SupportChatWsVariant,
  auth: SupportChatWsAuth,
): Socket {
  const existing = sharedByVariant[variant];
  if (existing && existing.auth.token === auth.token) return existing.socket;
  disposeSharedSupportChatSocket(variant);
  return connectNewSharedSocket(variant, auth);
}

export function registerSupportChatWsSession(
  variant: SupportChatWsVariant,
  auth: SupportChatWsAuth,
): () => void {
  refCountByVariant[variant] += 1;
  if (refCountByVariant[variant] === 1) {
    scheduleTtlRefresh(variant, auth);
  }

  return () => {
    refCountByVariant[variant] = Math.max(0, refCountByVariant[variant] - 1);
    if (refCountByVariant[variant] === 0) {
      clearTtl(variant);
      disposeSharedSupportChatSocket(variant);
    }
  };
}
