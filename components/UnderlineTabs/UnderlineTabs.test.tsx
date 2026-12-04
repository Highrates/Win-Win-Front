import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { UnderlineTabs } from './UnderlineTabs';

beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  Element.prototype.scrollIntoView = () => {};
});

function Harness() {
  const [active, setActive] = useState('all');
  return (
    <UnderlineTabs
      ariaLabel="Сегмент брендов"
      panelId="brands-list-panel"
      activeId={active}
      onSelect={setActive}
      tabs={[
        { id: 'all', label: 'Все бренды' },
        { id: 'premium', label: 'Премиум' },
      ]}
    />
  );
}

describe('UnderlineTabs', () => {
  it('связывает вкладки с панелью и переключает их стрелками', () => {
    render(<Harness />);
    const all = screen.getByRole('tab', { name: 'Все бренды' });
    const premium = screen.getByRole('tab', { name: 'Премиум' });
    expect(all).toHaveAttribute('aria-controls', 'brands-list-panel');
    expect(all).toHaveAttribute('aria-selected', 'true');
    expect(premium).toHaveAttribute('aria-selected', 'false');
    all.focus();
    fireEvent.keyDown(all, { key: 'ArrowRight' });
    expect(premium).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(premium);
    fireEvent.keyDown(premium, { key: 'ArrowLeft' });
    expect(all).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(all);
  });
});
