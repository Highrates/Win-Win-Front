/** Нормализация PDF-каталогов бренда: массив или legacy `catalogPdfUrl`. */
export function brandCatalogPdfUrls(brand: {
  catalogPdfUrls?: unknown;
  catalogPdfUrl?: string | null;
}): string[] {
  const raw = brand.catalogPdfUrls;
  if (Array.isArray(raw)) {
    const urls = Array.from(
      new Set(
        raw
          .filter((u): u is string => typeof u === 'string')
          .map((u) => u.trim())
          .filter(Boolean),
      ),
    );
    if (urls.length) return urls.slice(0, 10);
  }
  const one = brand.catalogPdfUrl?.trim();
  return one ? [one] : [];
}
