/** @vitest-environment jsdom */
/** panelOpen=false: история/WS могут грузиться, markRead не вызывается (точка unread). */
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const socket = {
  on: vi.fn(),
  off: vi.fn(),
  emit: vi.fn(),
};

vi.mock('@/lib/supportChat/supportChatWsShared', () => ({
  fetchSupportChatWsToken: vi.fn().mockResolvedValue({
    sub: 'v1',
    token: 'ws',
    exp: Math.floor(Date.now() / 1000) + 3600,
  }),
  registerSupportChatWsSession: vi.fn().mockReturnValue(() => undefined),
  getOrCreateSharedSupportChatSocket: vi.fn(() => socket),
  waitSupportChatSocketConnect: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useChatAttachments', () => ({
  useChatAttachments: () => ({
    pendingOutgoingAttachments: [],
    attachChatFiles: vi.fn(),
    removePendingChatAttachment: vi.fn(),
    getReadyAttachments: () => [],
    clearPendingAttachments: vi.fn(),
    pendingAttachmentsHint: null,
    uploadBusy: false,
  }),
}));

describe('useSupportChat panelOpen / markRead', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockImplementation(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes('/messages')) {
        return new Response(JSON.stringify({ messages: [], hasOlder: false }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/read')) {
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('does not POST /read when panelOpen is false', async () => {
    const { useSupportChat } = await import('./useSupportChat');
    renderHook(() =>
      useSupportChat({
        enabled: true,
        conversationId: 'c1',
        variant: 'site',
        panelOpen: false,
      }),
    );

    await waitFor(() => {
      const calls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
      expect(calls.some((u) => u.includes('/messages'))).toBe(true);
    });

    const readCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.filter(
      (c) => String(c[0]).includes('/read') && c[1]?.method === 'POST',
    );
    expect(readCalls).toHaveLength(0);
  });

  it('POSTs /read when panelOpen is true', async () => {
    const { useSupportChat } = await import('./useSupportChat');
    renderHook(() =>
      useSupportChat({
        enabled: true,
        conversationId: 'c1',
        variant: 'site',
        panelOpen: true,
      }),
    );

    await waitFor(() => {
      const readCalls = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.filter(
        (c) => String(c[0]).includes('/read') && c[1]?.method === 'POST',
      );
      expect(readCalls.length).toBeGreaterThan(0);
    });
  });

  it('POSTs /read again when a new WS message arrives while panelOpen', async () => {
    const { useSupportChat } = await import('./useSupportChat');
    renderHook(() =>
      useSupportChat({
        enabled: true,
        conversationId: 'c1',
        variant: 'site',
        panelOpen: true,
      }),
    );

    await waitFor(() => {
      expect(socket.on.mock.calls.some((c) => c[0] === 'support_chat_message')).toBe(true);
    });
    const readCount = () =>
      (global.fetch as ReturnType<typeof vi.fn>).mock.calls.filter(
        (c) => String(c[0]).includes('/read') && c[1]?.method === 'POST',
      ).length;
    await waitFor(() => {
      expect(readCount()).toBeGreaterThan(0);
    });
    const before = readCount();

    const onCreated = socket.on.mock.calls.find((c) => c[0] === 'support_chat_message')?.[1] as (
      payload: Record<string, unknown>,
    ) => void;
    act(() => {
      onCreated({
        id: 'm-new',
        conversationId: 'c1',
        authorUserId: 'staff1',
        authorVisitorId: null,
        authorRole: 'STAFF',
        authorLabel: 'Manager',
        authorAvatarUrl: null,
        body: 'live',
        deletedAt: null,
        createdAt: new Date().toISOString(),
        attachments: [],
      });
    });

    await waitFor(() => {
      expect(readCount()).toBeGreaterThan(before);
    });
  });
});
