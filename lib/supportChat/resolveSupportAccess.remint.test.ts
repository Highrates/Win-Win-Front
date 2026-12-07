/**
 * Remint 429/5xx не должен чеканить новую visitor identity (orphan OPEN).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const cookieStore = new Map<string, string>();

vi.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) => {
      const v = cookieStore.get(name);
      return v ? { value: v } : undefined;
    },
  }),
}));

vi.mock('@/lib/serverApiBase', () => ({
  getServerApiBase: () => 'http://api.test',
}));

vi.mock('@/lib/userSessionServer', () => ({
  getUserAccessTokenFromCookies: () => null,
}));

vi.mock('@/lib/userAuth', () => ({
  userCookieSecure: () => false,
}));

describe('resolveSupportAccess remint failures', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    cookieStore.clear();
    vi.resetModules();
    cookieStore.set('ww_support_vid', 'v_keep');
    cookieStore.set('ww_support_vjwt', 'existing-jwt');
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('on 429 reuses existing JWT instead of minting a new visitor', async () => {
    global.fetch = vi.fn().mockResolvedValue(
      new Response('Too Many Requests', { status: 429 }),
    );
    const { resolveSupportAccess } = await import('./supportChatServerAuth');
    const access = await resolveSupportAccess(new Request('http://localhost/'));
    expect(access.bearer).toBe('existing-jwt');
    expect(access.visitorId).toBe('v_keep');
    expect(access.setCookie).toBeUndefined();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('on 503 reuses existing JWT', async () => {
    global.fetch = vi.fn().mockResolvedValue(new Response('down', { status: 503 }));
    const { resolveSupportAccess } = await import('./supportChatServerAuth');
    const access = await resolveSupportAccess(new Request('http://localhost/'));
    expect(access).toMatchObject({ bearer: 'existing-jwt', visitorId: 'v_keep' });
  });

  it('on 401 falls through to a new visitor session', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('unauthorized', { status: 401 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ token: 'new-jwt', visitorId: 'v_new', exp: 9 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    const { resolveSupportAccess } = await import('./supportChatServerAuth');
    const access = await resolveSupportAccess(new Request('http://localhost/'));
    expect(access.bearer).toBe('new-jwt');
    expect(access.visitorId).toBe('v_new');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('on 400 keeps existing JWT (not a new identity)', async () => {
    global.fetch = vi.fn().mockResolvedValue(new Response('bad request', { status: 400 }));
    const { resolveSupportAccess } = await import('./supportChatServerAuth');
    const access = await resolveSupportAccess(new Request('http://localhost/'));
    expect(access).toMatchObject({ bearer: 'existing-jwt', visitorId: 'v_keep' });
    expect(access.setCookie).toBeUndefined();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
