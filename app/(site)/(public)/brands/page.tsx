import type { Metadata } from 'next';
import { brandListSegmentFromQuery, fetchPublicBrands } from '@/lib/brandsPublic';
import { BrandsPageClient } from './BrandsPageClient';

type BrandsSearchParams = { segment?: string };

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<BrandsSearchParams>;
}): Promise<Metadata> {
  const sp = await searchParams;
  const premium = brandListSegmentFromQuery(sp.segment) === 'premium';
  const path = premium ? '/brands?segment=premium' : '/brands';
  return {
    title: premium ? 'Премиум-бренды — Wupapa' : 'Бренды — Wupapa',
    description: premium ? 'Премиальные бренды Wupapa' : 'Каталог брендов Wupapa',
    alternates: { canonical: path },
    openGraph: {
      title: premium ? 'Премиум-бренды — Wupapa' : 'Бренды — Wupapa',
      description: premium ? 'Премиальные бренды Wupapa' : 'Каталог брендов Wupapa',
      url: path,
    },
  };
}

export default async function BrandsPage({
  searchParams,
}: {
  searchParams: Promise<BrandsSearchParams>;
}) {
  const sp = await searchParams;
  const initialBrands = await fetchPublicBrands();
  return (
    <BrandsPageClient
      initialBrands={initialBrands}
      initialSegment={brandListSegmentFromQuery(sp.segment)}
    />
  );
}
