'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  PRICING_MARKET_FALLBACK,
  parsePricingMarket,
  type PricingMarketCode,
  type PublicPricingMarket,
} from '@/lib/pricing/markets';

type PricingMarketValue = {
  market: PricingMarketCode;
  markets: PublicPricingMarket[];
  current: PublicPricingMarket;
  setMarket: (code: PricingMarketCode) => Promise<void>;
};

const PricingMarketContext = createContext<PricingMarketValue | null>(null);

export function PricingMarketProvider({
  initialMarket,
  markets,
  children,
}: {
  initialMarket: PricingMarketCode;
  markets: PublicPricingMarket[];
  children: ReactNode;
}) {
  const router = useRouter();
  const [market, setMarketState] = useState(initialMarket);
  const [seenInitial, setSeenInitial] = useState(initialMarket);
  if (initialMarket !== seenInitial) {
    setSeenInitial(initialMarket);
    setMarketState(initialMarket);
  }
  const list = markets.length ? markets : PRICING_MARKET_FALLBACK;

  const value = useMemo<PricingMarketValue>(() => {
    const current = list.find((row) => row.code === market) ?? list[0];
    return {
      market,
      markets: list,
      current,
      setMarket: async (code) => {
        const next = parsePricingMarket(code);
        setMarketState(next);
        await fetch('/api/market', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ market: next }),
        });
        router.refresh();
      },
    };
  }, [list, market, router]);

  return <PricingMarketContext.Provider value={value}>{children}</PricingMarketContext.Provider>;
}

export function usePricingMarket(): PricingMarketValue {
  const ctx = useContext(PricingMarketContext);
  if (!ctx) {
    const current = PRICING_MARKET_FALLBACK[0];
    return {
      market: 'RU',
      markets: PRICING_MARKET_FALLBACK,
      current,
      setMarket: async () => {},
    };
  }
  return ctx;
}
