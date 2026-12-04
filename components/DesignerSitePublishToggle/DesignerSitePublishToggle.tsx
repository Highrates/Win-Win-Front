'use client';

import { AccountCheckbox } from '@/components/AccountProductList/AccountCheckbox';

type Props = {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  ariaLabel: string;
  rowClassName?: string;
  checkboxClassName?: string;
  labelClassName?: string;
};

/** Общий переключатель публикации страницы дизайнера (ЛК и админка). */
export function DesignerSitePublishToggle({
  checked,
  disabled,
  onChange,
  label,
  ariaLabel,
  rowClassName,
  checkboxClassName,
  labelClassName,
}: Props) {
  return (
    <label className={rowClassName}>
      <AccountCheckbox
        className={checkboxClassName}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-label={ariaLabel}
      />
      <span className={labelClassName}>{label}</span>
    </label>
  );
}
