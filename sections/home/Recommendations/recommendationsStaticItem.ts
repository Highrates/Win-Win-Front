export type RecommendationsStaticItem = {
  slug: string;
  name: string;
  price: number;
  /** Первое превью; если задано вместе с `imageUrls` — поведение как у витрины бренда */
  imageUrl?: string;
  imageUrls?: string[];
  variantId?: string;
  productId?: string;
  collections?: number;
  likes?: number;
  qaMessageCount?: number;
  likedByMe?: boolean;
  /** EXW ¥. null — нет себеса, карточка показывает прочерк. */
  exwCny?: number | null;
};
