import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PricingProfileRow } from '../pricingAdminTypes';
import { PricingSettingsClient } from './PricingSettingsClient';

vi.mock('@/lib/admin-i18n/adminLocaleContext', () => ({
  useAdminLocale: () => ({ locale: 'ru', localeReady: true }),
}));

vi.mock('@/lib/adminConfirm/useAdminConfirm', () => ({
  useAdminConfirm: () => ({ confirm: vi.fn(async () => true) }),
}));

const adminBackendJson = vi.fn();
const adminBackendFetch = vi.fn();
const revalidatePublicCatalogCache = vi.fn().mockResolvedValue(true);

vi.mock('@/lib/adminBackendFetch', () => ({
  adminBackendJson: (...args: unknown[]) => adminBackendJson(...args),
  adminBackendFetch: (...args: unknown[]) => adminBackendFetch(...args),
  revalidatePublicCatalogCache: (...args: unknown[]) => revalidatePublicCatalogCache(...args),
}));

const exwProfile: PricingProfileRow = {
  id: 'pp-exw',
  market: 'RU',
  incoterm: 'EXW',
  name: 'EXW РФ',
  sortOrder: 0,
  isDefault: true,
  containerType: '40',
  containerMaxWeightKg: null,
  containerMaxVolumeM3: null,
  cnyRate: '11.5',
  usdRate: '79',
  eurRate: '91',
  transferCommissionPct: '4',
  customsAdValoremPct: '10',
  customsWeightPct: '8',
  vatPct: '22',
  markupPct: '20',
  agentRub: '50000',
  warehousePortUsd: '950',
  fobUsd: '4000',
  portMskRub: '280000',
  extraLogisticsRub: '141000',
  categoryIds: ['cat-1'],
  updatedAt: new Date().toISOString(),
};

describe('PricingSettingsClient', () => {
  beforeEach(() => {
    adminBackendJson.mockImplementation(async (path: string) => {
      if (path === 'catalog/admin/pricing-profiles') return [exwProfile];
      if (path === 'catalog/admin/categories') {
        return [{ id: 'cat-1', name: 'Мебель', parent: null }];
      }
      return [];
    });
    adminBackendFetch.mockReset();
    revalidatePublicCatalogCache.mockClear();
  });

  it('на edit Incoterm disabled и показывает «нельзя сменить»', async () => {
    render(<PricingSettingsClient />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /EXW РФ/ })).toBeInTheDocument();
    });

    const createIncoterm = screen.getByLabelText('Incoterm');
    expect(createIncoterm).not.toBeDisabled();
    expect(screen.getByText('После создания Incoterm нельзя изменить')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /EXW РФ/ }));

    await waitFor(() => {
      expect(screen.getByText('Редактирование')).toBeInTheDocument();
    });

    const editIncoterm = screen.getByLabelText('Incoterm');
    expect(editIncoterm).toBeDisabled();
    expect(editIncoterm).toHaveValue('EXW');
    expect(screen.getByText('Incoterm нельзя сменить')).toBeInTheDocument();
    expect(screen.getByText(/Витрина берёт только EXW/)).toBeInTheDocument();
    expect(screen.getByText(/Нет EXW-профиля/)).toBeInTheDocument();
  });

  it('после save вызывает revalidatePublicCatalogCache', async () => {
    adminBackendFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ id: 'pp-exw' }),
    });

    render(<PricingSettingsClient />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /EXW РФ/ })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /EXW РФ/ }));

    await waitFor(() => {
      expect(screen.getByText('Редактирование')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => {
      expect(adminBackendFetch).toHaveBeenCalled();
      expect(revalidatePublicCatalogCache).toHaveBeenCalledTimes(1);
    });
  });
});
