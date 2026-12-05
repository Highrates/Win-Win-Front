import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PricingMarketProvider } from '@/components/PricingMarket/PricingMarketContext';
import { PRICING_MARKET_FALLBACK } from '@/lib/pricing/markets';
import { MarketSwitcher } from './MarketSwitcher';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

function renderSwitcher() {
  return render(
    <PricingMarketProvider initialMarket="RU" markets={PRICING_MARKET_FALLBACK}>
      <MarketSwitcher />
    </PricingMarketProvider>,
  );
}

describe('MarketSwitcher', () => {
  it('открывает список стрелкой и возвращает фокус по Escape', () => {
    renderSwitcher();
    const trigger = screen.getByRole('button', { name: 'Страна: Россия' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    trigger.focus();
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });

    const list = screen.getByRole('listbox', { name: 'Страна' });
    expect(list).toBeInTheDocument();
    const current = screen.getByRole('option', { name: 'Россия' });
    expect(current).toHaveFocus();

    fireEvent.keyDown(current, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: 'Узбекистан' })).toHaveFocus();

    fireEvent.keyDown(screen.getByRole('option', { name: 'Узбекистан' }), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('в caption показывает страну (FCA), если профиль заполнен', () => {
    const markets = PRICING_MARKET_FALLBACK.map((row) =>
      row.code === 'RU' ? { ...row, hasFca: true } : row,
    );
    render(
      <PricingMarketProvider initialMarket="RU" markets={markets}>
        <MarketSwitcher caption />
      </PricingMarketProvider>,
    );
    expect(screen.getByText('Россия (FCA)')).toBeInTheDocument();
  });
});
