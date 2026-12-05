import { NextRequest, NextResponse } from 'next/server';
import { readRequestPricingMarket } from '@/lib/pricing/readRequestPricingMarket';
import { getServerApiBase } from '@/lib/serverApiBase';
import { publicFetchInitWithOptionalUserAuth } from '@/lib/server/publicFetchInit';

export const runtime = 'nodejs';

/** Прокси публичного `GET /catalog/products/search` для клиента ЛК (без секрета бэкенда). */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const base = getServerApiBase();
  const upstream = new URL(`${base}/catalog/products/search`);
  for (const key of [
    'q',
    'page',
    'limit',
    'categoryId',
    'brandId',
    'tag',
    'sort',
    'priceFrom',
    'priceTo',
    'widthFrom',
    'widthTo',
    'heightFrom',
    'heightTo',
    'materialId',
    'hasCase',
    'has3d',
    'hasDrawing',
    'market',
  ]) {
    const v = url.searchParams.get(key);
    if (v != null && v !== '') upstream.searchParams.set(key, v);
  }
  if (!upstream.searchParams.has('market')) {
    upstream.searchParams.set('market', readRequestPricingMarket());
  }
  const res = await fetch(upstream.toString(), await publicFetchInitWithOptionalUserAuth());
  const ct = res.headers.get('content-type') ?? 'application/json';
  return new NextResponse(res.body, { status: res.status, headers: { 'content-type': ct } });
}
