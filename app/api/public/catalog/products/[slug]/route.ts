import { NextRequest, NextResponse } from 'next/server';
import { fetchPublicProductBySlug } from '@/lib/server/catalogAuthFetch';
import { parsePricingMarket } from '@/lib/pricing/markets';

export const runtime = 'nodejs';

/** Тот же товар с DDP выбранной страны, без полного обновления страницы. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  if (!slug?.trim()) {
    return NextResponse.json({ message: 'Bad Request' }, { status: 400 });
  }
  const market = parsePricingMarket(request.nextUrl.searchParams.get('market'));
  const raw = await fetchPublicProductBySlug(slug, { market });
  if (!raw) {
    return NextResponse.json({ message: 'Not Found' }, { status: 404 });
  }
  return NextResponse.json(raw);
}
