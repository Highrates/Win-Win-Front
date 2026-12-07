import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_ACCESS_TOKEN_COOKIE } from '@/lib/adminAuth';
import { forwardClientIpHeaders } from '@/lib/forwardClientIpHeaders';
import { getServerApiBase } from '@/lib/serverApiBase';

export const runtime = 'nodejs';

/**
 * Undici при следовании 301/302 часто шлёт второй запрос GET без тела → Nest: «Cannot GET …/upload».
 * `redirect: 'manual'`, затем повтор POST/PUT/PATCH с копией тела (после первого fetch буфер может быть недействителен).
 */
async function fetchUpstream(
  target: string,
  method: string,
  init: RequestInit,
  bodyBackup: ArrayBuffer | null,
): Promise<Response> {
  let res = await fetch(target, { ...init, redirect: 'manual' });

  const hasBody =
    init.body != null &&
    (method === 'POST' || method === 'PUT' || method === 'PATCH');
  const loc = res.headers.get('location');
  const retryPost =
    hasBody &&
    loc != null &&
    [301, 302, 307, 308].includes(res.status);

  if (retryPost) {
    try {
      await res.arrayBuffer();
    } catch {
      /* ignore */
    }
    const nextUrl = new URL(loc, target).href;
    const retryBody =
      bodyBackup != null && bodyBackup.byteLength > 0
        ? bodyBackup.slice(0)
        : init.body;
    res = await fetch(nextUrl, {
      ...init,
      body: retryBody,
      redirect: 'manual',
    });
  }

  return res;
}

function isAllowed(segments: string[]): boolean {
  if (segments.length < 2) return false;
  if (segments[0] === 'catalog' && segments[1] === 'admin') return true;
  if (segments[0] === 'audit' && segments[1] === 'admin') return true;
  if (segments[0] === 'orders' && segments[1] === 'admin') return true;
  if (segments[0] === 'support-chat' && segments[1] === 'admin') return true;
  if (segments[0] === 'sourcing-requests' && segments[1] === 'admin') return true;
  if (segments[0] === 'blog' && segments[1] === 'admin') return true;
  if (segments[0] === 'china-tours' && segments[1] === 'admin') return true;
  if (segments[0] === 'users' && segments[1] === 'admin') return true;
  if (segments[0] === 'settings' && segments[1] === 'admin') return true;
  /** Реферальная программа: `referrals/admin/program` */
  if (segments[0] === 'referrals' && segments[1] === 'admin') return true;
  /** Проекты ЛК (комплектация): `designer-projects/admin`, `designer-projects/admin/:id` */
  if (segments[0] === 'designer-projects' && segments[1] === 'admin') return true;
  /** Кейсы клиентов: `cases/admin/users/:userId`, `cases/admin/:caseId`, … */
  if (segments[0] === 'cases' && segments[1] === 'admin') return true;
  if (segments[0] === 'assistant' && segments[1] === 'admin') return true;
  /** Персональные файлы (вложения чатов и заявок): `files/:ref`, доступ проверяет бэкенд. */
  if (segments[0] === 'files' && segments.length === 2) return true;
  return false;
}

const PASS_RESPONSE_HEADERS = [
  'content-type',
  'content-disposition',
  'content-length',
  'cache-control',
  'x-content-type-options',
] as const;

async function proxy(request: NextRequest, segments: string[], method: string) {
  if (!isAllowed(segments)) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }
  const token = cookies().get(ADMIN_ACCESS_TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const path = segments.join('/');
  const url = new URL(request.url);
  const target = `${getServerApiBase()}/${path}${url.search}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...forwardClientIpHeaders(request),
  };
  const init: RequestInit = { method, headers, cache: 'no-store' };

  let bodyBackup: ArrayBuffer | null = null;

  if (!['GET', 'HEAD'].includes(method)) {
    const ct = request.headers.get('content-type') ?? '';
    /**
     * Multipart: парсим FormData и пересобираем на стороне Node fetch.
     * Иначе `arrayBuffer()` у NextRequest часто даёт пустое/битое тело → Nest/Multer: «Файл не передан».
     */
    if (ct.includes('multipart/form-data')) {
      /**
       * Не вызываем `request.formData()` — лимит парсера multipart ~1 МБ → 413.
       * Сырое тело через `arrayBuffer()` (до лимита бэкенда 100 МБ).
       */
      const buf = await request.arrayBuffer();
      if (buf.byteLength === 0) {
        return NextResponse.json({ message: 'Пустое тело запроса' }, { status: 400 });
      }
      headers['Content-Type'] = ct;
      headers['Content-Length'] = String(buf.byteLength);
      init.body = buf;
      bodyBackup = buf.slice(0);
    } else {
      const body = await request.arrayBuffer();
      if (body.byteLength > 0) {
        if (ct) headers['Content-Type'] = ct;
        init.body = body;
        bodyBackup = body.slice(0);
      }
    }
  }

  let res: Response;
  try {
    res = await fetchUpstream(target, method, init, bodyBackup);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[admin/backend proxy] upstream fetch failed', target, msg);
    return NextResponse.json(
      { message: `Не удалось связаться с API: ${msg}` },
      { status: 502 },
    );
  }
  const location = res.headers.get('location');
  if (method === 'GET' && location && res.status >= 300 && res.status < 400) {
    return NextResponse.redirect(new URL(location, target).href, 302);
  }
  const out = new NextResponse(res.body, { status: res.status });
  const encoded = res.headers.has('content-encoding');
  for (const name of PASS_RESPONSE_HEADERS) {
    if (name === 'content-length' && encoded) continue;
    const value = res.headers.get(name);
    if (value) out.headers.set(name, value);
  }
  return out;
}

type Ctx = { params: { segments: string[] } };

export async function GET(request: NextRequest, { params }: Ctx) {
  return proxy(request, params.segments, 'GET');
}

export async function POST(request: NextRequest, { params }: Ctx) {
  return proxy(request, params.segments, 'POST');
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  return proxy(request, params.segments, 'PATCH');
}

export async function PUT(request: NextRequest, { params }: Ctx) {
  return proxy(request, params.segments, 'PUT');
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  return proxy(request, params.segments, 'DELETE');
}
