import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProductPdpPurchaseBlock } from './ProductPdpPurchaseBlock';

const openFreshModal = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('@/components/SourcingRequest/useSourcingPromoFlow', () => ({
  useSourcingPromoFlow: () => ({
    openFreshModal,
    modalProps: { open: false, onClose: vi.fn() },
  }),
}));

vi.mock('@/components/SourcingRequest/SourcingRequestModal', () => ({
  SourcingRequestModal: () => null,
}));

vi.mock('@/components/PricingMarket/MarketSwitcher', () => ({
  MarketSwitcher: () => <span>Страна</span>,
}));

vi.mock('./ProductOrderSplit', () => ({
  ProductOrderSplit: () => <button type="button">Добавить к заказу</button>,
}));

const orderSplitProps = {} as never;

const base = {
  exwText: 'от 50 485 ₽',
  destination: 'Алматы',
  orderSplitProps,
  productId: 'p1',
  productName: 'Диван «Эталон»',
  productSlug: 'divan-etalon',
  variantId: 'v1',
  variantLabel: '2400×1200',
  marketCode: 'KZ' as const,
  marketLabel: 'Казахстан',
};

describe('ProductPdpPurchaseBlock', () => {
  it('показывает EXW и DDP, кнопка расчёта скрыта', () => {
    render(<ProductPdpPurchaseBlock {...base} ddpText="от 1 326 578 ₸" />);
    expect(screen.getByText('50 485 ₽')).toBeInTheDocument();
    expect(screen.getByText('1 326 578 ₸')).toBeInTheDocument();
    expect(screen.getByText('EXW Фошань')).toBeInTheDocument();
    expect(screen.getByText('DDP Алматы')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /DDP Алматы/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /EXW Фошань/ })).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('button', { name: 'Запросить расчёт DDP' })).not.toBeInTheDocument();
    expect(screen.getByText(/DDP Алматы:/)).toBeInTheDocument();
  });

  it('переключает полоску на EXW и сразу сообщает Incoterm', () => {
    const onSelectedIncotermChange = vi.fn();
    render(
      <ProductPdpPurchaseBlock
        {...base}
        ddpText="от 1 326 578 ₸"
        onSelectedIncotermChange={onSelectedIncotermChange}
      />,
    );
    expect(onSelectedIncotermChange).toHaveBeenCalledWith('DDP');
    fireEvent.click(screen.getByRole('radio', { name: /EXW Фошань/ }));
    expect(screen.getByRole('radio', { name: /EXW Фошань/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: /DDP Алматы/ })).toHaveAttribute('aria-checked', 'false');
    expect(onSelectedIncotermChange).toHaveBeenLastCalledWith('EXW');
  });

  it('без DDP сразу сообщает EXW', () => {
    const onSelectedIncotermChange = vi.fn();
    render(
      <ProductPdpPurchaseBlock {...base} ddpText={null} onSelectedIncotermChange={onSelectedIncotermChange} />,
    );
    expect(onSelectedIncotermChange).toHaveBeenCalledWith('EXW');
  });

  it('без DDP открывает запрос с товаром, вариантом, страной и городом', () => {
    openFreshModal.mockClear();
    render(<ProductPdpPurchaseBlock {...base} ddpText={null} />);
    fireEvent.click(screen.getByRole('button', { name: 'Запросить расчёт DDP' }));
    expect(openFreshModal).toHaveBeenCalledWith({
      productId: 'p1',
      productSlug: 'divan-etalon',
      productName: 'Диван «Эталон»',
      variantId: 'v1',
      variantLabel: '2400×1200',
      market: 'KZ',
      marketLabel: 'Казахстан',
      destination: 'Алматы',
    });
  });

  it('без варианта кнопка расчёта недоступна', () => {
    render(<ProductPdpPurchaseBlock {...base} ddpText={null} variantId="" />);
    expect(screen.getByRole('button', { name: 'Запросить расчёт DDP' })).toBeDisabled();
  });
});
