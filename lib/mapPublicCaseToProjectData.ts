import type { ProjectData } from '@/app/(site)/(public)/designers/DesignerProjectsSection';
import { resolveMediaUrlForServer } from '@/lib/publicMediaUrl';

export function parseCoverUrls(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim());
}

/** Массив строк помещений из JSON кейса; порядок, без дублей. */
export function parseRoomTypesArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of v) {
    if (typeof x !== 'string') continue;
    const t = x.trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

export type PublicCaseProduct = {
  id: string;
  slug: string;
  name: string;
  price: number;
  exwCnyMin?: number | null;
  imageUrl: string | null;
  casesLinkedCount: number;
  qaMessageCountPublic: number;
  likesDisplayCount: number;
};

export type PublicCasePayload = {
  id: string;
  title: string;
  shortDescription: string | null;
  placesLine: string | null;
  /** Метки помещений из кейса (для фильтра на /projects); с бэка или из parseRoomTypesArray */
  roomTypes?: string[];
  descriptionHtml: string | null;
  coverLayout: '4:3' | '16:9' | '9:16';
  coverImageUrls: string[];
  products: PublicCaseProduct[];
  likesDisplayCount: number;
};

export function mapPublicCaseToProjectData(
  c: PublicCasePayload,
  opts?: {
    designer?: { slug: string; name: string; photoUrl: string | null };
    brand?: { slug: string; name: string; logoUrl: string | null };
  },
): ProjectData {
  const layout = c.coverLayout;
  const singleCover = layout === '16:9' || layout === '9:16';
  const rawUrls = c.coverImageUrls;
  const urls = singleCover ? rawUrls.slice(0, 1) : rawUrls.slice(0, 2);
  const coverImage = urls[0]?.trim()
    ? resolveMediaUrlForServer(urls[0])
    : '/images/placeholder.svg';
  const coverImage2 =
    singleCover
      ? undefined
      : urls[1]?.trim()
        ? resolveMediaUrlForServer(urls[1])
        : undefined;
  const gridCoverImage = urls[0]?.trim() ? resolveMediaUrlForServer(urls[0]) : coverImage;
  const out: ProjectData = {
    id: c.id,
    title: c.title,
    places: c.placesLine?.trim() ?? '',
    roomTypes: c.roomTypes?.length ? [...c.roomTypes] : [],
    description: c.shortDescription?.trim() ?? '',
    descriptionHtml: c.descriptionHtml,
    coverLayout: layout,
    products: c.products
      .filter((p) => p.slug.trim().length > 0)
      .map((p) => ({
        productId: p.id,
        slug: p.slug,
        name: p.name,
        price: p.price,
        exwCny: p.exwCnyMin,
        imageUrl: p.imageUrl ? resolveMediaUrlForServer(p.imageUrl) : undefined,
        collections: p.casesLinkedCount,
        likes: p.likesDisplayCount,
        qaMessageCount: p.qaMessageCountPublic,
      })),
    coverImage,
    coverImage2,
    gridCoverImage,
    likesDisplayCount: c.likesDisplayCount,
  };
  const designer = opts?.designer;
  if (designer) {
    out.designer = {
      slug: designer.slug,
      name: designer.name,
      avatarSrc: designer.photoUrl?.trim()
        ? resolveMediaUrlForServer(designer.photoUrl)
        : '/images/placeholder.svg',
    };
  }
  const brand = opts?.brand;
  if (brand) {
    out.brand = {
      slug: brand.slug,
      name: brand.name,
      avatarSrc: brand.logoUrl?.trim()
        ? resolveMediaUrlForServer(brand.logoUrl)
        : '/images/placeholder.svg',
    };
  }
  return out;
}
