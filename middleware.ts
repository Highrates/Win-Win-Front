import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ADMIN_ACCESS_TOKEN_COOKIE, buildAdminLoginHref } from '@/lib/adminAuth';
import { MARKET_COOKIE, MARKET_REQUEST_HEADER, marketFromCountryHeader, parsePricingMarket } from '@/lib/pricing/markets';
import { USER_ACCESS_TOKEN_COOKIE } from '@/lib/userAuth';

const HERO_ROTATION_COOKIE = 'winwin-hero-idx';

/**
 * Абсолютные URL медиа с бэкенда (uploads) часто идут как http://127.0.0.1:3001/...
 * В CSP `https:` их не покрывает; `'self'` — только origin фронта (Next).
 * Собираем origin из тех же переменных, что и API, плюс типичные dev-хосты.
 */
function backendOriginsForCsp(): string {
  const origins = new Set<string>();
  for (const key of ['NEXT_PUBLIC_API_URL', 'API_URL', 'BACKEND_INTERNAL_URL'] as const) {
    const v = process.env[key];
    if (!v?.trim()) continue;
    try {
      origins.add(new URL(v.trim()).origin);
    } catch {
      /* ignore */
    }
  }
  if (process.env.NODE_ENV === 'development') {
    origins.add('http://127.0.0.1:3001');
    origins.add('http://localhost:3001');
  }
  return Array.from(origins).join(' ');
}

function publicVitrineCsp(): string {
  const extra = backendOriginsForCsp();
  const img = extra
    ? `img-src 'self' https: data: blob: ${extra}`
    : "img-src 'self' https: data: blob:";
  const media = extra ? `media-src 'self' https: ${extra}` : "media-src 'self' https:";
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    img,
    media,
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "connect-src 'self' https:",
  ].join('; ');
}

function hasAuthCookie(request: NextRequest, name: string): boolean {
  return !!request.cookies.get(name)?.value?.trim();
}

const MARKET_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Кука, если выбор уже сохранён. Иначе страна по IP-заголовку прокси. */
function resolveMarket(request: NextRequest): { code: string; persist: boolean } {
  const existing = request.cookies.get(MARKET_COOKIE)?.value?.trim();
  if (existing) return { code: parsePricingMarket(existing), persist: false };
  const country =
    request.headers.get('cf-ipcountry') ||
    request.headers.get('x-vercel-ip-country') ||
    request.headers.get('x-country-code');
  return { code: marketFromCountryHeader(country), persist: true };
}

function headersWithMarket(request: NextRequest, code: string): Headers {
  const headers = new Headers(request.headers);
  headers.set(MARKET_REQUEST_HEADER, code);
  return headers;
}

function persistMarketCookie(res: NextResponse, code: string, persist: boolean): NextResponse {
  if (!persist) return res;
  res.cookies.set(MARKET_COOKIE, code, {
    path: '/',
    maxAge: MARKET_COOKIE_MAX_AGE,
    sameSite: 'lax',
  });
  return res;
}

function redirectToLoginWithCallback(request: NextRequest, pathname: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = '/login/email';
  url.search = '';
  const returnTo = `${pathname}${request.nextUrl.search}`;
  url.searchParams.set('callbackUrl', returnTo);
  return NextResponse.redirect(url);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const market = resolveMarket(request);

  if (pathname.startsWith('/designers') || pathname.startsWith('/projects')) {
    const res = NextResponse.next({
      request: { headers: headersWithMarket(request, market.code) },
    });
    res.headers.set('Content-Security-Policy', publicVitrineCsp());
    return persistMarketCookie(res, market.code, market.persist);
  }

  if (pathname === '/') {
    const curRaw = request.cookies.get(HERO_ROTATION_COOKIE)?.value ?? '0';
    const cur = Number.parseInt(curRaw, 10);
    const next = Number.isFinite(cur) && cur >= 0 ? cur + 1 : 1;
    const res = NextResponse.next({
      request: { headers: headersWithMarket(request, market.code) },
    });
    res.cookies.set(HERO_ROTATION_COOKIE, String(next), {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
    return persistMarketCookie(res, market.code, market.persist);
  }

  if (pathname.startsWith('/account')) {
    if (!hasAuthCookie(request, USER_ACCESS_TOKEN_COOKIE)) {
      return redirectToLoginWithCallback(request, pathname);
    }
    const res = NextResponse.next({
      request: { headers: headersWithMarket(request, market.code) },
    });
    return persistMarketCookie(res, market.code, market.persist);
  }

  // Уже авторизованных с login/register уводит RSC `redirectIfUserAuthenticated` (проверка JWT).
  // Редирект здесь только по наличию cookie давал цикл с layout ЛК при протухшем токене.

  if (pathname.startsWith('/admin')) {
    const requestHeaders = headersWithMarket(request, market.code);
    requestHeaders.set('x-pathname', pathname);
    const forward = () => NextResponse.next({ request: { headers: requestHeaders } });

    if (pathname === '/admin/login') {
      return forward();
    }
    if (!hasAuthCookie(request, ADMIN_ACCESS_TOKEN_COOKIE)) {
      return NextResponse.redirect(new URL(buildAdminLoginHref(pathname), request.url));
    }
    return persistMarketCookie(forward(), market.code, market.persist);
  }

  const res = NextResponse.next({
    request: { headers: headersWithMarket(request, market.code) },
  });
  return persistMarketCookie(res, market.code, market.persist);
}

export const config = {
  // Весь сайт. API, служебные файлы Next и статика из public не трогаем.
  matcher: ['/((?!api(?:/|$)|_next(?:/|$)|.*\\..*).*)'],
};
