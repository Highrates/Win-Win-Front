import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const addOrderPreparationLine = vi.hoisted(() => vi.fn());
const getCachedIsAuthenticated = vi.hoisted(() => vi.fn(async () => true));

vi.mock('@/lib/orderPreparation/clientApi', () => ({
  addOrderPreparationLine,
  deleteOrderPreparationLine: vi.fn(),
  patchOrderPreparationLineQuantity: vi.fn(),
}));

vi.mock('@/lib/userSessionClient', () => ({
  getCachedIsAuthenticated,
  invalidateUserClientCaches: vi.fn(),
}));

vi.mock('@/lib/designerProjects/clientApi', () => ({
  fetchDesignerProjectDetail: vi.fn(),
  fetchDesignerProjectList: vi.fn(async () => ({ projects: [] })),
  updateDesignerProject: vi.fn(),
}));

vi.mock('@/lib/designerProjects/pdpDraft', () => ({
  writePdpProjectDraft: vi.fn(),
}));

import { useProductPdpActions } from './useProductPdpActions';

describe('useProductPdpActions Incoterm', () => {
  beforeEach(() => {
    addOrderPreparationLine.mockReset();
    getCachedIsAuthenticated.mockResolvedValue(true);
    addOrderPreparationLine.mockResolvedValue({
      lines: [
        {
          id: 'line-exw',
          productId: 'p1',
          productVariantId: 'v1',
          quantity: 1,
          incoterm: 'EXW',
          currency: 'CNY',
        },
      ],
    });
  });

  it('POST preparation/lines передаёт выбранный Incoterm EXW', async () => {
    const getOrderIncoterm = vi.fn(() => 'EXW' as const);
    const { result } = renderHook(() =>
      useProductPdpActions({
        productId: 'p1',
        productSlug: 'sofa',
        productName: 'Диван',
        modifications: [],
        elements: [],
        effectiveModificationId: null,
        selections: {},
        matchedVariant: {
          id: 'v1',
          price: 10_000,
          variantLabel: 'A',
        } as never,
        configurationReadyForProject: true,
        galleryImages: [],
        priceMin: 10_000,
        priceMax: 10_000,
        marketCode: 'RU',
        orderIncoterm: 'EXW',
        getOrderIncoterm,
        pushError: vi.fn(),
        onLoginRequired: vi.fn(),
        onOrderAdded: vi.fn(),
        onProjectAdded: vi.fn(),
      }),
    );

    await act(async () => {
      await result.current.handleAddToOrder();
    });

    await waitFor(() => expect(addOrderPreparationLine).toHaveBeenCalled());
    expect(getOrderIncoterm).toHaveBeenCalled();
    expect(addOrderPreparationLine).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 'p1',
        productVariantId: 'v1',
        incoterm: 'EXW',
        market: 'RU',
      }),
    );
  });
});
