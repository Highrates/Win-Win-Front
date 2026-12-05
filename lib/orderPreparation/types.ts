export type OrderPreparationLineApi = {
  id: string;
  productId: string;
  productSlug: string;
  name: string;
  price: string;
  metaRows: { label: string; value: string }[];
  quantity: number;
  unit: string;
  productVariantId: string | null;
  imageUrl: string | null;
  /** EXW → ¥; DDP → ₽. */
  incoterm?: 'EXW' | 'DDP';
  currency?: 'RUB' | 'CNY';
  priceRubPerUnit: number | null;
  priceCnyPerUnit?: number | null;
  lineTotalRub: number | null;
  lineTotalCny?: number | null;
};

export type OrderPreparationDraftApi = {
  orderId: string;
  customerName: string;
  deliveryAddress: string;
  comment: string;
  totalRub: number;
  /** Сумма EXW-строк в ¥ (не входит в totalRub). */
  totalCny?: number;
  lines: OrderPreparationLineApi[];
};

export type AddOrderPreparationLineBody = {
  productId: string;
  productVariantId?: string | null;
  quantity?: number;
  unit?: string;
  market?: 'RU' | 'UZ' | 'KZ' | 'BY';
  /** EXW — зафиксировать ¥; DDP (по умолчанию) — ₽. */
  incoterm?: 'EXW' | 'DDP';
  snapshot?: Record<string, unknown>;
};
