import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubmitOrderConfirmationModal } from './SubmitOrderConfirmationModal';

vi.mock('@/components/AccountProductList/AccountDetailedProductRow', () => ({
  AccountDetailedProductRow: ({ product }: { product: { name: string } }) => (
    <div>{product.name}</div>
  ),
}));

describe('SubmitOrderConfirmationModal EXW', () => {
  it('показывает пояснение Incoterm при смешанном / EXW заказе', () => {
    render(
      <SubmitOrderConfirmationModal
        open
        onClose={vi.fn()}
        onConfirm={vi.fn()}
        loading={false}
        selectedUnitsTotal={3}
        totalLabel="10 000 ₽ + 2 400 ¥"
        incotermNote="EXW — в юанях (¥), DDP — в рублях. Суммы не складываются в одну валюту."
        previewLines={
          [
            {
              id: 'l1',
              productId: 'p1',
              productVariantId: null,
              name: 'Диван EXW',
              quantity: 2,
              unit: 'шт',
              price: '1 200 ¥',
              currency: 'CNY',
              incoterm: 'EXW',
              metaRows: [],
              snapshot: { productName: 'Диван EXW', priceCurrency: 'CNY', incoterm: 'EXW' },
            },
          ] as never
        }
        orderComment=""
      />,
    );

    expect(screen.getByText(/EXW — в юанях/)).toBeInTheDocument();
    expect(screen.getByText(/10\s*000\s*₽ \+ 2\s*400\s*¥/)).toBeInTheDocument();
  });
});
