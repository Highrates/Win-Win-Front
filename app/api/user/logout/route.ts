import { NextResponse } from 'next/server';
import { clearSupportVisitorCookiesInResponse } from '@/lib/supportChat/supportChatServerAuth';
import { clearUserSessionCookieInResponse } from '@/lib/userSessionServer';

export async function POST(request: Request) {
  const res = NextResponse.json({ ok: true });
  clearUserSessionCookieInResponse(res, request);
  clearSupportVisitorCookiesInResponse(res, request);
  return res;
}
