import 'server-only';

import type { PublicBrandDetailPayload } from '@/lib/brandsPublic';
import { dedupeById } from '@/lib/dedupeById';
import { readRequestPricingMarket } from '@/lib/pricing/readRequestPricingMarket';
import { getServerApiBase } from '@/lib/serverApiBase';
import { publicFetchInitWithOptionalUserAuth } from '@/lib/server/publicFetchInit';

export async function fetchPublicBrandBySlug(
  slug: string,
  options?: { categoryId?: string | null; market?: string },
): Promise<PublicBrandDetailPayload | null> {
  const base = getServerApiBase();
  const categoryId = options?.categoryId?.trim();
  const qs = new URLSearchParams({
    market: options?.market?.trim() || readRequestPricingMarket(),
  });
  if (categoryId) qs.set('categoryId', categoryId);
  try {
    const res = await fetch(
      `${base}/brands/${encodeURIComponent(slug)}?${qs}`,
      await publicFetchInitWithOptionalUserAuth(),
    );
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const data = (await res.json()) as PublicBrandDetailPayload | null;
    if (!data?.slug) return null;
    if (data.products?.length) {
      return { ...data, products: dedupeById(data.products) };
    }
    return data;
  } catch {
    return null;
  }
}
