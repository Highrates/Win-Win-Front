/**
 * Тихий boot: hasUnreadStaffReply → точка; openPanel сбрасывает unread.
 * После close last=STAFF не должен снова включать точку (только новое STAFF).
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

type Msg = { id: string; ocAuthorRole: 'STAFF' | 'CUSTOMER'; body: string };

const chatHarness = vi.hoisted(() => {
  let messages: Msg[] = [];
  let loading = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  return {
    getMessages: () => messages,
    get loading() {
      return loading;
    },
    setMessages(next: Msg[]) {
      messages = next;
      notify();
    },
    setLoading(next: boolean) {
      loading = next;
      notify();
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    reset() {
      messages = [];
      loading = false;
      listeners.clear();
    },
  };
});

vi.mock('@/hooks/useSupportChat', () => ({
  useSupportChat: () => {
    const [, bump] = useState(0);
    useEffect(() => chatHarness.subscribe(() => bump((n) => n + 1)), []);
    return {
      messages: chatHarness.getMessages(),
      loading: chatHarness.loading,
      error: null,
      setError: vi.fn(),
      hasOlder: false,
      loadingOlderHistory: false,
      loadOlder: vi.fn(),
      sendText: vi.fn(),
      deleteMessage: vi.fn(),
      pendingOutgoingAttachments: [],
      attachChatFiles: vi.fn(),
      removePendingChatAttachment: vi.fn(),
      pendingAttachmentsHint: null,
      uploadBusy: false,
    };
  },
}));

vi.mock('@/components/ChatWindow/ChatWindow', () => ({
  ChatWindow: (props: { open: boolean; onClose?: () => void }) =>
    props.open ? (
      <div data-testid="chat-open">
        chat
        <button type="button" data-testid="chat-close" onClick={() => props.onClose?.()}>
          close
        </button>
      </div>
    ) : null,
}));

describe('SupportChatWidget unread', () => {
  const originalFetch = global.fetch;
  let meUnread = true;

  beforeEach(() => {
    vi.clearAllMocks();
    chatHarness.reset();
    meUnread = true;
    global.fetch = vi.fn().mockImplementation(async (input: RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/support-chat/session')) {
        return new Response(JSON.stringify({ mode: 'visitor' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/support-chat/me') && (!init?.method || init.method === 'GET')) {
        return new Response(
          JSON.stringify({
            conversation: {
              id: 'c1',
              status: 'OPEN',
              contactName: 'Ann',
              contactEmail: 'a@b.c',
              contactPhone: null,
              userId: null,
              pageUrl: null,
              pageTitle: null,
              hasUnreadStaffReply: meUnread,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 200 });
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('shows unread after silent boot, clears on open', async () => {
    const { SupportChatWidget } = await import('./SupportChatWidget');
    render(<SupportChatWidget />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /есть ответ/i })).toBeTruthy();
    });
    expect(screen.getByTestId('support-unread-dot')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /есть ответ/i }));

    await waitFor(() => {
      expect(screen.getByTestId('chat-open')).toBeTruthy();
    });
    expect(screen.queryByTestId('support-unread-dot')).toBeNull();
  });

  it('does not reflag unread on close when last STAFF was already seen', async () => {
    chatHarness.setMessages([{ id: 'm-staff-1', ocAuthorRole: 'STAFF', body: 'hi' }]);
    const { SupportChatWidget } = await import('./SupportChatWidget');
    render(<SupportChatWidget />);

    await waitFor(() => {
      expect(screen.getByTestId('support-unread-dot')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /есть ответ/i }));
    await waitFor(() => {
      expect(screen.getByTestId('chat-open')).toBeTruthy();
    });
    expect(screen.queryByTestId('support-unread-dot')).toBeNull();

    fireEvent.click(screen.getByTestId('chat-close'));
    await waitFor(() => {
      expect(screen.queryByTestId('chat-open')).toBeNull();
    });
    // last=STAFF уже видели при open — точки нет
    expect(screen.queryByTestId('support-unread-dot')).toBeNull();

    await act(async () => {
      chatHarness.setMessages([
        { id: 'm-staff-1', ocAuthorRole: 'STAFF', body: 'hi' },
        { id: 'm-staff-2', ocAuthorRole: 'STAFF', body: 'again' },
      ]);
    });
    await waitFor(() => {
      expect(screen.getByTestId('support-unread-dot')).toBeTruthy();
    });
  });

  it('sets unread on live STAFF without opening panel (silent boot lastSeen=null)', async () => {
    meUnread = false;
    chatHarness.setLoading(true);
    chatHarness.setMessages([]);
    const { SupportChatWidget } = await import('./SupportChatWidget');
    render(<SupportChatWidget />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /открыть чат поддержки/i })).toBeTruthy();
    });

    await act(async () => {
      chatHarness.setMessages([{ id: 'm0', ocAuthorRole: 'CUSTOMER', body: 'q' }]);
      chatHarness.setLoading(false);
    });
    expect(screen.queryByTestId('support-unread-dot')).toBeNull();

    await act(async () => {
      chatHarness.setMessages([
        { id: 'm0', ocAuthorRole: 'CUSTOMER', body: 'q' },
        { id: 'm-staff-live', ocAuthorRole: 'STAFF', body: 'reply' },
      ]);
    });
    await waitFor(() => {
      expect(screen.getByTestId('support-unread-dot')).toBeTruthy();
    });
  });
});
