/**
 * proxySupportChat пробрасывает client IP — иначе все гости в одном throttle bucket.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({
  cookies: () => ({ get: () => undefined }),
}));

vi.mock('@/lib/serverApiBase', () => ({
  getServerApiBase: () => 'http://api.test',
}));

vi.mock('@/lib/userSessionServer', () => ({
  getUserAccessTokenFromCookies: () => 'user-jwt',
}));

describe('proxySupportChat IP forward', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.resetModules();
    global.fetch = vi.fn().mockResolvedValue(
      new Response('{"ok":true}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('adds x-forwarded-for / x-real-ip from the incoming request', async () => {
    const { proxySupportChat } = await import('./supportChatServerAuth');
    const req = new Request('http://localhost/api/support-chat/me', {
      headers: { 'x-forwarded-for': '198.51.100.7, 10.0.0.1' },
    });
    await proxySupportChat(req, 'support-chat/me', 'GET');

    expect(global.fetch).toHaveBeenCalledWith(
      'http://api.test/support-chat/me',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer user-jwt',
          'x-forwarded-for': '198.51.100.7',
          'x-real-ip': '198.51.100.7',
        }),
      }),
    );
  });
});
