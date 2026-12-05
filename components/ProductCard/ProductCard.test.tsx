import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PricingMarketProvider } from '@/components/PricingMarket/PricingMarketContext';
import type { PublicPricingMarket } from '@/lib/pricing/markets';
import { ProductCard } from './ProductCard';
import { ProductCardSmall } from '@/components/ProductCardSmall/ProductCardSmall';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
  }: {
    children: ReactNode;
    href: string;
    prefetch?: boolean;
  }) => <a href={href}>{children}</a>,
}));

const kz: PublicPricingMarket = {
  code: 'KZ',
  label: 'Казахстан',
  shortLabel: 'КЗ',
  currency: 'KZT',
  destination: 'Алматы',
  cnyRate: 70,
  hasFca: false,
};

function renderCard(exwCny?: number | null) {
  return render(
    <PricingMarketProvider initialMarket="KZ" markets={[kz]}>
      <ProductCard slug="divan" name="Диван" price={200000} exwCny={exwCny} />
      <ProductCardSmall slug="divan-small" name="Диван малый" price={200000} exwCny={exwCny} />
    </PricingMarketProvider>,
  );
}

describe('ProductCard EXW', () => {
  it('показывает EXW в валюте страны', () => {
    renderCard(1000);
    expect(screen.getByText((text) => text.replace(/\s/g, '') === '~70000₸')).toBeInTheDocument();
    expect(screen.getByText((text) => text.replace(/\s/g, '') === 'от70000₸')).toBeInTheDocument();
  });

  it('без юаней ставит прочерк, а не рубли', () => {
    renderCard(undefined);
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.queryByText(/₽/)).not.toBeInTheDocument();
  });
});
