import type { Metadata } from 'next';

const SITE_NAME = 'Wupapa';
const PREMIUM_LABEL = 'Премиум';

type BrandSeoInput = {
  name: string;
  slug: string;
  segment?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  shortDescription?: string | null;
  descriptionExcerpt?: string | null;
};

function mentionsPremium(text: string): boolean {
  return /премиум/i.test(text);
}

function withPremiumLabel(text: string, premium: boolean): string {
  if (!premium || mentionsPremium(text)) return text;
  return `${text} — ${PREMIUM_LABEL}`;
}

export function brandPageSeo(
  row: BrandSeoInput,
  opts?: { siteOrigin?: string | null },
): { metadata: Metadata; jsonLd: Record<string, unknown> } {
  const name = row.name.trim() || 'Бренд';
  const premium = row.segment === 'PREMIUM';
  const fallbackTitle = premium
    ? `${name} — ${PREMIUM_LABEL} — Бренд — ${SITE_NAME}`
    : `${name} — Бренд — ${SITE_NAME}`;
  const customTitle = row.seoTitle?.trim();
  const title = customTitle ? withPremiumLabel(customTitle, premium) : fallbackTitle;
  const description = withPremiumLabel(
    row.seoDescription?.trim() ||
      row.shortDescription?.trim() ||
      row.descriptionExcerpt?.trim() ||
      `Страница бренда ${name}`,
    premium,
  );
  const path = `/brands/${encodeURIComponent(row.slug)}`;
  const pageUrl = opts?.siteOrigin ? `${opts.siteOrigin}${path}` : path;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Brand',
    name,
    description,
    url: pageUrl,
  };
  if (premium) {
    jsonLd.additionalProperty = {
      '@type': 'PropertyValue',
      name: 'Сегмент',
      value: PREMIUM_LABEL,
    };
  }

  return {
    metadata: {
      title,
      description,
      openGraph: {
        title,
        description,
        url: pageUrl,
        type: 'website',
      },
    },
    jsonLd,
  };
}

/** Безопасная вставка JSON-LD в `<script>`. */
export function brandPageJsonLdHtml(jsonLd: Record<string, unknown>): string {
  return JSON.stringify(jsonLd).replace(/</g, '\\u003c');
}
