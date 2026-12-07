import { NextResponse, type NextRequest } from 'next/server';
import { forwardClientIpHeaders } from '@/lib/forwardClientIpHeaders';
import { getServerApiBase } from '@/lib/serverApiBase';
import { resolveSupportAccess } from '@/lib/supportChat/supportChatServerAuth';

const PASS_HEADERS = [
  'content-type',
  'content-disposition',
  'content-length',
  'cache-control',
  'x-content-type-options',
] as const;

/** Вложение SUPPORT-чата: user JWT или visitor JWT из cookie. */
export async function GET(request: NextRequest, { params }: { params: { ref: string } }) {
  let access: Awaited<ReturnType<typeof resolveSupportAccess>>;
  try {
    access = await resolveSupportAccess(request);
  } catch (e) {
    console.error('[api/support-chat/files] session', e);
    return new NextResponse('Нет сессии чата', { status: 401 });
  }

  const url = `${getServerApiBase()}/support-chat/files/${encodeURIComponent(params.ref)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${access.bearer}`,
        ...forwardClientIpHeaders(request),
      },
      cache: 'no-store',
      redirect: 'manual',
    });
  } catch (e) {
    console.error('[api/support-chat/files] fetch failed', url, e);
    return new NextResponse('Сервис недоступен', { status: 502 });
  }

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get('location');
    if (location) {
      const out = NextResponse.redirect(location, 302);
      access.setCookie?.(out);
      return out;
    }
  }

  if (!res.ok || !res.body) {
    const status = res.status === 404 ? 404 : res.status === 401 ? 401 : res.ok ? 502 : res.status;
    const out = new NextResponse(status === 404 ? 'Файл не найден' : 'Не удалось открыть файл', {
      status,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
    access.setCookie?.(out);
    return out;
  }

  const headers = new Headers({ 'cache-control': 'private, no-store' });
  const encoded = res.headers.has('content-encoding');
  for (const name of PASS_HEADERS) {
    if (name === 'content-length' && encoded) continue;
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  const out = new NextResponse(res.body, { status: 200, headers });
  access.setCookie?.(out);
  return out;
}
