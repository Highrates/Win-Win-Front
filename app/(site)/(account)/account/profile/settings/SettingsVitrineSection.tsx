'use client';

import { useState } from 'react';
import { DesignerSitePublishToggle } from '@/components/DesignerSitePublishToggle/DesignerSitePublishToggle';
import { profilePageStrings } from '@/lib/account/profilePageI18n';
import { readApiErrorMessage } from '@/lib/readApiErrorMessage';
import type { ProfileDto } from '../profileTypes';
import styles from '../profileSettings.module.css';

type Props = {
  profile: ProfileDto;
  onProfileUpdated: (patch: Partial<ProfileDto>) => void;
  onAfterSave?: () => void;
};

const t = profilePageStrings('ru');

export function SettingsVitrineSection({ profile, onProfileUpdated, onAfterSave }: Props) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!profile.winWinPartnerApproved) return null;

  const onVisibleChange = async (visible: boolean) => {
    setErr(null);
    const prevVisible = profile.designerSiteVisible;
    const prevHidden = profile.designerSiteHiddenByAdmin;
    onProfileUpdated({
      designerSiteVisible: visible,
      designerSiteHiddenByAdmin: false,
    });
    setBusy(true);
    try {
      const res = await fetch('/api/user/designer-site-visibility', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ visible }),
      });
      if (!res.ok) {
        onProfileUpdated({
          designerSiteVisible: prevVisible,
          designerSiteHiddenByAdmin: prevHidden,
        });
        setErr(await readApiErrorMessage(res));
        return;
      }
      const p = (await res.json()) as {
        designerSlug?: string | null;
        designerSiteVisible?: boolean;
        designerSiteHiddenByAdmin?: boolean;
      };
      onProfileUpdated({
        designerSlug: p.designerSlug ?? profile.designerSlug ?? null,
        designerSiteVisible:
          typeof p.designerSiteVisible === 'boolean' ? p.designerSiteVisible : visible,
        designerSiteHiddenByAdmin: p.designerSiteHiddenByAdmin === true,
      });
      onAfterSave?.();
    } catch {
      onProfileUpdated({
        designerSiteVisible: prevVisible,
        designerSiteHiddenByAdmin: prevHidden,
      });
      setErr(t.saveError);
    } finally {
      setBusy(false);
    }
  };

  const slug = profile.designerSlug?.trim();

  return (
    <section
      className={`${styles.settingsSection} ${styles.page_settingsSection}`}
      aria-label={t.publishSection}
    >
      <h2 className={styles.settingsBlockTitle}>{t.publishTitle}</h2>
      <p className={styles.settingsHelp}>
        {t.publishHelp}
        {slug ? (
          <>
            {' '}
            {t.publicAddressLabel} <strong>/designers/{slug}</strong>.
          </>
        ) : null}
      </p>
      {profile.designerSiteHiddenByAdmin && !profile.designerSiteVisible ? (
        <p className={styles.settingsMuted}>{t.hiddenByAdmin}</p>
      ) : null}
      {err ? (
        <p className={styles.settingsInlineError} role="alert">
          {err}
        </p>
      ) : null}
      <DesignerSitePublishToggle
        checked={Boolean(profile.designerSiteVisible)}
        disabled={busy}
        onChange={(checked) => {
          void onVisibleChange(checked);
        }}
        label={t.publishLabel}
        ariaLabel={t.publishAria}
        rowClassName={`${styles.settingsSwitchRow} ${styles.page_settingsSwitchRow}`}
        checkboxClassName={`${styles.settingsSwitchCheckbox} ${styles.page_settingsSwitchCheckbox}`}
        labelClassName={styles.settingsSwitchLabel}
      />
    </section>
  );
}
