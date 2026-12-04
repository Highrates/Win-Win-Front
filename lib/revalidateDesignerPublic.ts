import { revalidatePath, revalidateTag } from 'next/cache';
import { DESIGNER_PUBLIC_CACHE_TAG, designerPublicCacheTags } from '@/lib/designersPublicShared';

/** Сброс ISR списка и карточки дизайнера сразу после смены `isPublic`. */
export function revalidateDesignerPublicPages(slug?: string | null) {
  revalidatePath('/designers');
  const s = slug?.trim();
  if (s) revalidatePath(`/designers/${s}`);
  for (const tag of s ? designerPublicCacheTags(s) : [DESIGNER_PUBLIC_CACHE_TAG]) {
    revalidateTag(tag);
  }
}
