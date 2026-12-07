/**
 * mergeSupportVisitorAfterLogin — cookie JWT required; bare visitorId is ignored.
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

describe('mergeSupportVisitorAfterLogin', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    cookieStore.clear();
    vi.resetModules();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('skips when only visitor id cookie (no JWT) — remint by id forbidden', async () => {
    cookieStore.set('ww_support_vid', 'v_old');
    const { mergeSupportVisitorAfterLogin } = await import('./supportChatServerAuth');
    await mergeSupportVisitorAfterLogin(new Request('http://localhost/'), 'user-jwt');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('skips when no visitor cookies', async () => {
    const { mergeSupportVisitorAfterLogin } = await import('./supportChatServerAuth');
    await mergeSupportVisitorAfterLogin(new Request('http://localhost/'), 'user-jwt');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('POSTs merge-visitor with visitorToken from cookie', async () => {
    cookieStore.set('ww_support_vid', 'v1');
    cookieStore.set('ww_support_vjwt', 'visitor-jwt');
    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ token: 'refreshed', visitorId: 'v1', exp: 9 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ merged: true }), { status: 200 }));

    const { mergeSupportVisitorAfterLogin } = await import('./supportChatServerAuth');
    const req = new Request('http://localhost/', {
      headers: { 'x-forwarded-for': '203.0.113.9' },
    });
    await mergeSupportVisitorAfterLogin(req, 'user-jwt');

    expect(global.fetch).toHaveBeenCalledTimes(2);
    const mintCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(mintCall[1].headers).toMatchObject({
      'x-forwarded-for': '203.0.113.9',
      'x-real-ip': '203.0.113.9',
    });
    const mergeCall = (global.fetch as ReturnType<typeof vi.fn>).mock.calls[1];
    expect(mergeCall[0]).toBe('http://api.test/support-chat/merge-visitor');
    expect(mergeCall[1]).toMatchObject({
      method: 'POST',
      headers: expect.objectContaining({
        Authorization: 'Bearer user-jwt',
        'x-forwarded-for': '203.0.113.9',
      }),
    });
    expect(JSON.parse(mergeCall[1].body as string)).toEqual({ visitorToken: 'refreshed' });
  });

  it('returns false on merge 429 so caller can keep visitor cookies', async () => {
    cookieStore.set('ww_support_vid', 'v1');
    cookieStore.set('ww_support_vjwt', 'visitor-jwt');
    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ token: 'refreshed', visitorId: 'v1', exp: 9 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Throttler' }), { status: 429 }));

    const { mergeSupportVisitorAfterLogin } = await import('./supportChatServerAuth');
    await expect(
      mergeSupportVisitorAfterLogin(new Request('http://localhost/'), 'user-jwt'),
    ).resolves.toBe(false);
  });
});
