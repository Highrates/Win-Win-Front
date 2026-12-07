import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { forwardClientIpHeaders } from '@/lib/forwardClientIpHeaders';
import { getServerApiBase } from '@/lib/serverApiBase';
import { getUserAccessTokenFromCookies } from '@/lib/userSessionServer';
import { userCookieSecure } from '@/lib/userAuth';
import { SUPPORT_VISITOR_COOKIE, SUPPORT_VISITOR_JWT_COOKIE } from './constants';

type MintResult = { token: string; exp: number; visitorId: string };

const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

/** HTTP/сеть ошибка visitor-session (чтобы отличить 429/5xx от протухшего JWT). */
export class VisitorSessionError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'VisitorSessionError';
  }
}

function isRemintAuthFailure(e: unknown): boolean {
  if (!(e instanceof VisitorSessionError) || e.status == null) return false;
  // Только 401/403 → новая identity. 400/404/422 и т.п. не чеканим visitor (orphan OPEN).
  return e.status === 401 || e.status === 403;
}

function isRemintTransientFailure(e: unknown): boolean {
  if (!(e instanceof VisitorSessionError)) return true; // сеть / abort
  return e.status === 429 || e.status == null || e.status >= 500;
}

function peekJwtExp(token: string): number | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as { exp?: unknown };
    return typeof json.exp === 'number' ? json.exp : null;
  } catch {
    return null;
  }
}

/**
 * Новая сессия или refresh того же visitorId.
 * Remint по id — только с Bearer visitor JWT (Nest отклоняет «голый» visitorId).
 * `forwardClientIpHeaders` — иначе Throttler на Nest видит только IP Next.
 */
async function mintVisitorSession(
  request: Request,
  opts?: {
    visitorId?: string | null;
    visitorToken?: string | null;
  },
): Promise<MintResult> {
  const visitorId = opts?.visitorId?.trim() || null;
  const visitorToken = opts?.visitorToken?.trim() || null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...forwardClientIpHeaders(request),
  };
  if (visitorId && visitorToken) {
    headers.Authorization = `Bearer ${visitorToken}`;
  }
  let res: Response;
  try {
    res = await fetch(`${getServerApiBase()}/support-chat/visitor-session`, {
      method: 'POST',
      headers,
      body: JSON.stringify(visitorId && visitorToken ? { visitorId } : {}),
      cache: 'no-store',
    });
  } catch (e) {
    throw new VisitorSessionError(
      e instanceof Error ? e.message : 'visitor-session network error',
      null,
    );
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new VisitorSessionError(text || 'visitor-session failed', res.status);
  }
  const j = (await res.json()) as MintResult;
  if (!j?.token || !j?.visitorId) throw new VisitorSessionError('visitor-session empty', res.status);
  return j;
}

/**
 * Secure для ww_support_*: через `userCookieSecure` (USER_COOKIE_SECURE / x-forwarded-proto / url).
 * Нельзя смотреть только `request.url` — за TLS-proxy Next часто видит http://.
 */
function setVisitorCookies(res: NextResponse, visitorId: string, token: string, request: Request) {
  const secure = userCookieSecure(request);
  const common = {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure,
    maxAge: VISITOR_COOKIE_MAX_AGE,
  };
  res.cookies.set(SUPPORT_VISITOR_COOKIE, visitorId, common);
  res.cookies.set(SUPPORT_VISITOR_JWT_COOKIE, token, common);
}

/** Сброс visitor cookie (logout / после merge на логине) — общий ПК не должен видеть чужой тред. */
export function clearSupportVisitorCookiesInResponse(res: NextResponse, request: Request): void {
  const secure = userCookieSecure(request);
  const cleared = {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure,
    maxAge: 0,
    value: '',
  };
  res.cookies.set({ name: SUPPORT_VISITOR_COOKIE, ...cleared });
  res.cookies.set({ name: SUPPORT_VISITOR_JWT_COOKIE, ...cleared });
}

/** User JWT если есть, иначе visitor JWT (+ cookies). */
export async function resolveSupportAccess(
  request: Request,
): Promise<{ bearer: string; visitorId: string | null; setCookie?: (res: NextResponse) => void }> {
  const userToken = getUserAccessTokenFromCookies();
  const jar = cookies();
  const existingVid = jar.get(SUPPORT_VISITOR_COOKIE)?.value?.trim() || null;
  const existingJwt = jar.get(SUPPORT_VISITOR_JWT_COOKIE)?.value?.trim() || null;

  if (userToken) {
    return { bearer: userToken, visitorId: existingVid };
  }

  if (existingVid && existingJwt) {
    try {
      const minted = await mintVisitorSession(request, {
        visitorId: existingVid,
        visitorToken: existingJwt,
      });
      return {
        bearer: minted.token,
        visitorId: minted.visitorId,
        setCookie: (res) => setVisitorCookies(res, minted.visitorId, minted.token, request),
      };
    } catch (e) {
      if (isRemintTransientFailure(e)) {
        // 429/5xx/сеть: не чеканим новую identity → orphan OPEN
        return { bearer: existingJwt, visitorId: existingVid };
      }
      if (!isRemintAuthFailure(e)) {
        return { bearer: existingJwt, visitorId: existingVid };
      }
      /* 401/403 — JWT протух: ниже новая сессия */
    }
  }

  const minted = await mintVisitorSession(request);
  return {
    bearer: minted.token,
    visitorId: minted.visitorId,
    setCookie: (res) => setVisitorCookies(res, minted.visitorId, minted.token, request),
  };
}

export async function ensureSupportVisitorSessionResponse(request: Request): Promise<NextResponse> {
  const userToken = getUserAccessTokenFromCookies();
  const jar = cookies();
  const existingVid = jar.get(SUPPORT_VISITOR_COOKIE)?.value?.trim() || null;
  const existingJwt = jar.get(SUPPORT_VISITOR_JWT_COOKIE)?.value?.trim() || null;

  if (userToken) {
    let visitorId = existingVid;
    let visitorToken = existingJwt;
    let exp: number | null = existingJwt ? peekJwtExp(existingJwt) : null;
    let clearVisitor = false;

    if (existingVid && existingJwt) {
      try {
        const minted = await mintVisitorSession(request, {
          visitorId: existingVid,
          visitorToken: existingJwt,
        });
        visitorId = minted.visitorId;
        visitorToken = minted.token;
        exp = minted.exp;
      } catch (e) {
        if (isRemintTransientFailure(e) || !isRemintAuthFailure(e)) {
          visitorId = existingVid;
          visitorToken = existingJwt;
          exp = peekJwtExp(existingJwt);
        } else {
          // протухший JWT — не mint новой identity под залогиненным user
          visitorId = null;
          visitorToken = null;
          exp = null;
          clearVisitor = true;
        }
      }
    }

    const { orderChatWsMetaFromAccessTokenJwt } = await import(
      '@/lib/orderChat/parseJwtPayloadUnverified'
    );
    const meta = orderChatWsMetaFromAccessTokenJwt(userToken);
    const out = NextResponse.json({
      mode: 'user' as const,
      token: userToken,
      sub: meta.sub,
      exp: meta.exp,
      visitorId,
      visitorToken,
      visitorExp: exp,
    });
    if (clearVisitor) clearSupportVisitorCookiesInResponse(out, request);
    else if (visitorId && visitorToken) setVisitorCookies(out, visitorId, visitorToken, request);
    return out;
  }

  if (existingVid && existingJwt) {
    try {
      const minted = await mintVisitorSession(request, {
        visitorId: existingVid,
        visitorToken: existingJwt,
      });
      const out = NextResponse.json({
        mode: 'visitor' as const,
        token: minted.token,
        sub: minted.visitorId,
        exp: minted.exp,
        visitorId: minted.visitorId,
      });
      setVisitorCookies(out, minted.visitorId, minted.token, request);
      return out;
    } catch (e) {
      if (isRemintTransientFailure(e) || !isRemintAuthFailure(e)) {
        const out = NextResponse.json({
          mode: 'visitor' as const,
          token: existingJwt,
          sub: existingVid,
          exp: peekJwtExp(existingJwt),
          visitorId: existingVid,
        });
        return out;
      }
      /* auth fail — новая сессия ниже */
    }
  }

  const minted = await mintVisitorSession(request);
  const out = NextResponse.json({
    mode: 'visitor' as const,
    token: minted.token,
    sub: minted.visitorId,
    exp: minted.exp,
    visitorId: minted.visitorId,
  });
  setVisitorCookies(out, minted.visitorId, minted.token, request);
  return out;
}

/**
 * Merge guest → user.
 * `true` только при HTTP OK merge — тогда вызывающий чистит ww_support_* cookies.
 * При 429/5xx/сети — `false`, cookies оставляем (иначе orphan guest).
 */
export async function mergeSupportVisitorAfterLogin(
  request: Request,
  accessToken: string,
): Promise<boolean> {
  const jar = cookies();
  let visitorToken = jar.get(SUPPORT_VISITOR_JWT_COOKIE)?.value?.trim() || null;
  const visitorId = jar.get(SUPPORT_VISITOR_COOKIE)?.value?.trim() || null;
  if (!accessToken) return false;

  if (!visitorToken && visitorId) {
    /* Старая cookie без JWT: remint по id больше нельзя — merge пропускаем. */
    return false;
  }
  if (!visitorToken) return false;

  if (visitorId) {
    try {
      const minted = await mintVisitorSession(request, { visitorId, visitorToken });
      visitorToken = minted.token;
    } catch (e) {
      if (isRemintAuthFailure(e)) return false;
      /* transient — пробуем текущий JWT cookie */
    }
  }

  try {
    const res = await fetch(`${getServerApiBase()}/support-chat/merge-visitor`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...forwardClientIpHeaders(request),
      },
      body: JSON.stringify({ visitorToken }),
      cache: 'no-store',
    });
    return res.ok;
  } catch (e) {
    console.warn('[support-chat] merge-visitor failed', e);
    return false;
  }
}

export async function proxySupportChat(
  request: Request,
  backendPath: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: string | ArrayBuffer | null,
  contentType?: string | null,
): Promise<NextResponse> {
  const access = await resolveSupportAccess(request);
  const path = backendPath.replace(/^\//, '');
  const url = `${getServerApiBase()}/${path}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${access.bearer}`,
    Accept: 'application/json',
    ...forwardClientIpHeaders(request),
  };
  if (contentType) headers['Content-Type'] = contentType;
  else if (typeof body === 'string' && body.length > 0) {
    headers['Content-Type'] = 'application/json';
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      ...(body != null && (typeof body === 'string' ? body.length > 0 : body.byteLength > 0)
        ? { body }
        : {}),
      cache: 'no-store',
    });
  } catch (e) {
    console.error('[proxySupportChat] fetch failed', url, e);
    return NextResponse.json({ message: 'API unreachable' }, { status: 502 });
  }

  const text = await res.text();
  const out = new NextResponse(text, { status: res.status });
  const ct = res.headers.get('content-type');
  if (ct) out.headers.set('content-type', ct);
  access.setCookie?.(out);
  return out;
}
