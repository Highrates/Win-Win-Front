import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ADMIN_ACCESS_TOKEN_COOKIE, adminCookieSecure } from '@/lib/adminAuth';
import { revalidateDesignerPublicPages } from '@/lib/revalidateDesignerPublic';
import { getServerApiBase } from '@/lib/serverApiBase';

/** Сброс ISR страниц дизайнеров после публикации из админки. */
export async function POST(request: Request) {
  const token = cookies().get(ADMIN_ACCESS_TOKEN_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let res: Response;
  try {
    res = await fetch(`${getServerApiBase()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }

  if (!res.ok) {
    const out = NextResponse.json({ ok: false }, { status: 401 });
    out.cookies.set({
      name: ADMIN_ACCESS_TOKEN_COOKIE,
      value: '',
      httpOnly: true,
      secure: adminCookieSecure(request),
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
    return out;
  }

  let slug: string | null = null;
  try {
    const body = (await request.json()) as { slug?: unknown };
    slug = typeof body.slug === 'string' ? body.slug : null;
  } catch {
    slug = null;
  }
  revalidateDesignerPublicPages(slug);
  return NextResponse.json({ ok: true });
}
