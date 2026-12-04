'use client';

import { useCallback, useState } from 'react';

export type SourcingPromoProductSeed = {
  productName: string;
  productPath: string;
};

export type DdpQuoteRequestSeed = {
  productId: string;
  productSlug: string;
  productName: string;
  variantId: string;
  variantLabel: string;
  market: 'RU' | 'UZ' | 'KZ' | 'BY';
  marketLabel: string;
  destination: string;
};

export function useSourcingPromoFlow() {
  const [modalOpen, setModalOpen] = useState(false);
  const [resumeDraft, setResumeDraft] = useState(false);
  const [draftRefreshKey, setDraftRefreshKey] = useState(0);
  const [productSeed, setProductSeed] = useState<SourcingPromoProductSeed | null>(null);
  const [ddpQuote, setDdpQuote] = useState<DdpQuoteRequestSeed | null>(null);

  const bumpDraftBanner = useCallback(() => {
    setDraftRefreshKey((key) => key + 1);
  }, []);

  const openFreshModal = useCallback((seed?: SourcingPromoProductSeed | DdpQuoteRequestSeed) => {
    if (seed && 'variantId' in seed) {
      setDdpQuote(seed);
      setProductSeed(null);
    } else {
      setDdpQuote(null);
      setProductSeed(seed ?? null);
    }
    setResumeDraft(false);
    setModalOpen(true);
  }, []);

  const openDraftModal = useCallback(() => {
    setProductSeed(null);
    setDdpQuote(null);
    setResumeDraft(true);
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setResumeDraft(false);
    setProductSeed(null);
    setDdpQuote(null);
    bumpDraftBanner();
  }, [bumpDraftBanner]);

  return {
    draftRefreshKey,
    openFreshModal,
    openDraftModal,
    modalProps: {
      open: modalOpen,
      resumeDraft,
      productSeed,
      ddpQuote,
      onClose: closeModal,
      onSubmitted: bumpDraftBanner,
    },
  };
}
