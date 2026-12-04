import type { MetadataRoute } from 'next';
import { fetchChinaToursList } from '@/lib/chinaTours/publicApi';
import { DESIGNER_PUBLIC_CACHE_TAG } from '@/lib/designersPublicShared';
import { getPublicSiteOriginFromEnv, getServerRequestOrigin } from '@/lib/serverRequestOrigin';
import { getServerApiBase } from '@/lib/serverApiBase';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin =
    getPublicSiteOriginFromEnv() ?? (await getServerRequestOrigin()).replace(/\/+$/, '');

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${origin}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${origin}/catalog`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${origin}/tours`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${origin}/blog`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${origin}/brands`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${origin}/brands?segment=premium`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${origin}/designers`, changeFrequency: 'weekly', priority: 0.6 },
    { url: `${origin}/projects`, changeFrequency: 'weekly', priority: 0.6 },
  ];

  let designerEntries: MetadataRoute.Sitemap = [];
  try {
    const slugs = await fetchPublishedDesignerSlugs();
    designerEntries = slugs.map((slug) => ({
      url: `${origin}/designers/${encodeURIComponent(slug)}`,
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }));
  } catch {
    /* Nest недоступен при сборке — отдаём static */
  }

  let tourEntries: MetadataRoute.Sitemap = [];
  try {
    const tours = (await fetchChinaToursList()) ?? [];
    tourEntries = tours.map((t) => ({
      url: `${origin}/tours/${encodeURIComponent(t.slug)}`,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));
  } catch {
    /* Nest недоступен при сборке — отдаём static */
  }

  return [...staticEntries, ...designerEntries, ...tourEntries];
}

async function fetchPublishedDesignerSlugs(): Promise<string[]> {
  const base = getServerApiBase();
  const slugs: string[] = [];
  const limit = 100;
  for (let page = 1; page <= 20; page += 1) {
    const res = await fetch(`${base}/designers?page=${page}&limit=${limit}`, {
      next: { revalidate: 3600, tags: [DESIGNER_PUBLIC_CACHE_TAG] },
    });
    if (!res.ok) break;
    const data = (await res.json()) as { items?: { slug?: string }[]; total?: number };
    const items = data.items ?? [];
    for (const item of items) {
      const slug = item.slug?.trim();
      if (slug) slugs.push(slug);
    }
    if (items.length < limit) break;
    if (typeof data.total === 'number' && slugs.length >= data.total) break;
  }
  return slugs;
}
