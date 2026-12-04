import { NextResponse } from 'next/server';
import { MARKET_COOKIE, parsePricingMarket } from '@/lib/pricing/markets';

export async function POST(request: Request) {
  let market = 'RU';
  try {
    const body = (await request.json()) as { market?: string };
    market = parsePricingMarket(body.market);
  } catch {
    market = 'RU';
  }
  const res = NextResponse.json({ market });
  res.cookies.set(MARKET_COOKIE, market, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });
  return res;
}
