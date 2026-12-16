export type PricingMarketCode = 'RU' | 'UZ' | 'KZ' | 'BY';
export type PricingIncotermCode = 'EXW' | 'DDP';

export type PricingProfileRow = {
  id: string;
  market?: PricingMarketCode;
  incoterm?: PricingIncotermCode;
  name: string;
  sortOrder: number;
  isDefault: boolean;
  containerType: string;
  containerMaxWeightKg: string | null;
  containerMaxVolumeM3: string | null;
  cnyRate: string;
  usdRate: string;
  eurRate: string;
  transferCommissionPct: string;
  customsAdValoremPct: string;
  customsWeightPct: string;
  vatPct: string;
  markupPct: string;
  agentRub: string;
  warehousePortUsd: string;
  fobUsd: string;
  portMskRub: string;
  extraLogisticsRub: string;
  categoryIds: string[];
  updatedAt: string;
};

export function profileIncoterm(p: PricingProfileRow): PricingIncotermCode {
  const raw = String(p.incoterm ?? 'DDP').toUpperCase();
  if (raw === 'FCA' || raw === 'EXW') return 'EXW';
  if (raw === 'DDP') return 'DDP';
  return 'DDP';
}

export function isShortPricingIncoterm(incoterm: PricingIncotermCode): boolean {
  return incoterm === 'EXW';
}
