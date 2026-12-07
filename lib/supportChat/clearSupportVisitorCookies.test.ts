import { NextResponse } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SUPPORT_VISITOR_COOKIE, SUPPORT_VISITOR_JWT_COOKIE } from './constants';

vi.mock('@/lib/userSessionServer', () => ({
  getUserAccessTokenFromCookies: () => null,
}));

vi.mock('next/headers', () => ({
  cookies: () => ({ get: () => undefined }),
}));

vi.mock('@/lib/serverApiBase', () => ({
  getServerApiBase: () => 'http://api.test',
}));

function setCookieHeaders(res: NextResponse): string[] {
  const getSetCookie = res.headers.getSetCookie?.bind(res.headers);
  if (getSetCookie) return getSetCookie();
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

describe('clearSupportVisitorCookiesInResponse', () => {
  afterEach(() => {
    delete process.env.USER_COOKIE_SECURE;
  });

  it('expires ww_support_vid and ww_support_vjwt', async () => {
    const { clearSupportVisitorCookiesInResponse } = await import('./supportChatServerAuth');
    const res = NextResponse.json({ ok: true });
    clearSupportVisitorCookiesInResponse(res, new Request('http://localhost/'));
    expect(res.cookies.get(SUPPORT_VISITOR_COOKIE)?.value).toBe('');
    expect(res.cookies.get(SUPPORT_VISITOR_JWT_COOKIE)?.value).toBe('');
  });

  it('sets Secure when x-forwarded-proto=https even if request.url is http', async () => {
    delete process.env.USER_COOKIE_SECURE;
    const { clearSupportVisitorCookiesInResponse } = await import('./supportChatServerAuth');
    const res = NextResponse.json({ ok: true });
    clearSupportVisitorCookiesInResponse(
      res,
      new Request('http://localhost/', {
        headers: { 'x-forwarded-proto': 'https' },
      }),
    );
    const headers = setCookieHeaders(res);
    expect(headers.length).toBeGreaterThan(0);
    for (const h of headers) {
      if (h.includes(SUPPORT_VISITOR_COOKIE) || h.includes(SUPPORT_VISITOR_JWT_COOKIE)) {
        expect(h.toLowerCase()).toMatch(/;\s*secure/i);
      }
    }
  });

  it('omits Secure when request is plain http without XFP', async () => {
    delete process.env.USER_COOKIE_SECURE;
    const { clearSupportVisitorCookiesInResponse } = await import('./supportChatServerAuth');
    const res = NextResponse.json({ ok: true });
    clearSupportVisitorCookiesInResponse(res, new Request('http://localhost/'));
    const headers = setCookieHeaders(res);
    expect(headers.length).toBeGreaterThan(0);
    for (const h of headers) {
      if (h.includes(SUPPORT_VISITOR_COOKIE) || h.includes(SUPPORT_VISITOR_JWT_COOKIE)) {
        expect(h.toLowerCase()).not.toMatch(/;\s*secure/i);
      }
    }
  });
});
