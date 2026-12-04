'use client';

import { Button } from '@/components/Button';
import btnStyles from '@/components/Button/Button.module.css';
import { profilePageStrings } from '@/lib/account/profilePageI18n';
import { displayName, parseStringArray } from './profileFormUtils';
import type { ProfileDto } from './profileTypes';
import styles from './page.module.css';

const t = profilePageStrings('ru');

type Props = {
  profile: ProfileDto;
  onOpenProfileEdit: () => void;
  onOpenAboutEdit: () => void;
  onOpenPartnerApply: () => void;
  onOpenSettings: () => void;
};

export function ProfileInfoTab({
  profile,
  onOpenProfileEdit,
  onOpenAboutEdit,
  onOpenPartnerApply,
  onOpenSettings,
}: Props) {
  const winWinPartnerApproved = Boolean(profile.winWinPartnerApproved);
  const avatarSrc = profile.avatarUrl?.trim() || '/images/placeholder.svg';
  const cityLine = profile.city?.trim() || t.cityMissing;
  const services = parseStringArray(profile.services);
  const servicesLine = services.length > 0 ? services.join(', ') : t.servicesMissing;
  const aboutHtml = profile.aboutHtml ?? '';
  const hasAbout = !!aboutHtml.trim();
  const coverUrls = parseStringArray(profile.coverImageUrls)
    .map((u) => u.trim())
    .filter(Boolean);
  const collagePrimaryUrl = coverUrls[0] || null;
  const collageSecondaryUrl =
    coverUrls[1] || (avatarSrc !== '/images/placeholder.svg' ? avatarSrc : null);
  const showCollage = Boolean(collagePrimaryUrl || collageSecondaryUrl);

  const partnerApplicationPending = Boolean(
    profile.partnerApplicationSubmittedAt &&
      !winWinPartnerApproved &&
      !profile.partnerApplicationRejectedAt,
  );
  const partnerApplicationRejected = Boolean(
    profile.partnerApplicationSubmittedAt &&
      profile.partnerApplicationRejectedAt &&
      !winWinPartnerApproved,
  );

  return (
    <>
      <div className={styles.previewPageTitlesOuter}>
        <div className={styles.previewPageTitlesRow}>
          <img
            src={avatarSrc}
            alt={displayName(profile.firstName ?? null, profile.lastName ?? null)}
            className={styles.profileAvatar}
            width={82}
            height={82}
          />
          <div className={styles.profileTitlesCol}>
            <span className={styles.profileCity}>{cityLine}</span>
            <div className={styles.profileNameRow}>
              <h1 className={styles.profileName}>
                {displayName(profile.firstName ?? null, profile.lastName ?? null)}
              </h1>
              <button
                type="button"
                className={styles.editButton}
                aria-label={t.editProfile}
                onClick={onOpenProfileEdit}
              >
                <img src="/icons/edit.svg" alt="" width={20} height={20} className={styles.iconBlack} aria-hidden />
              </button>
            </div>
            <span className={styles.profileServices}>{servicesLine}</span>
          </div>
          <div className={styles.previewPageTitlesActions}>
            {winWinPartnerApproved ? (
              <button
                type="button"
                className={`${styles.publishChip} ${
                  profile.designerSiteVisible ? styles.publishChipOn : styles.publishChipOff
                }`}
                onClick={onOpenSettings}
                aria-label={
                  profile.designerSiteVisible
                    ? t.publishedOpenSettings
                    : profile.designerSiteHiddenByAdmin
                      ? t.hiddenByAdmin
                      : t.unpublishedOpenSettings
                }
              >
                {profile.designerSiteVisible
                  ? t.published
                  : profile.designerSiteHiddenByAdmin
                    ? t.hiddenByAdmin
                    : t.unpublished}
              </button>
            ) : partnerApplicationPending ? (
              <span className={styles.profileApplicationPendingLabel}>{t.applicationPending}</span>
            ) : partnerApplicationRejected ? (
              <span className={styles.profileApplicationRejectedLabel}>{t.applicationRejected}</span>
            ) : (
              <button
                type="button"
                className={`${btnStyles.btn} ${btnStyles.btnPrimary} ${styles.profilePartnerCta}`}
                onClick={onOpenPartnerApply}
              >
                {t.becomePartner}
              </button>
            )}
          </div>
        </div>

        <div className={styles.interactWrapper}>
          <Button
            type="button"
            variant="secondary"
            iconLeft="/icons/message.svg"
            className={styles.requestsBtn}
            aria-label={t.requests}
          >
            {t.requests}
          </Button>
          <div
            className={styles.interactItem}
            aria-label={t.projectsCount(Math.max(0, profile.designerCasesCount ?? 0))}
          >
            <img
              src="/icons/collections.svg"
              alt=""
              width={20}
              height={20}
              className={styles.interactIcon}
              aria-hidden
            />
            <span aria-hidden>{Math.max(0, profile.designerCasesCount ?? 0)}</span>
          </div>
          <div
            className={styles.interactItem}
            aria-label={t.likesCount(Math.max(0, profile.designerLikesUserCount ?? 0))}
          >
            <img
              src="/icons/heart.svg"
              alt=""
              width={20}
              height={20}
              className={styles.interactIcon}
              aria-hidden
            />
            <span aria-hidden>{Math.max(0, profile.designerLikesUserCount ?? 0)}</span>
          </div>
        </div>
      </div>

      {showCollage ? (
        <div
          className={`${styles.previewCollageWrap} ${styles.previewImagesEditable}`}
          role="button"
          tabIndex={0}
          onClick={onOpenProfileEdit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenProfileEdit();
            }
          }}
          aria-label={t.editCollage}
        >
          <div className={styles.previewCollage}>
            {collagePrimaryUrl ? (
              <img
                src={collagePrimaryUrl}
                alt={t.coverPrimaryAlt}
                className={styles.previewCollagePrimary}
              />
            ) : (
              <div className={styles.previewCollagePlaceholder}>
                <span>
                  {(profile.designerCasesCount ?? 0) > 0 ? t.coverFromCase : t.addPrimaryPhoto}
                </span>
              </div>
            )}
            {collageSecondaryUrl ? (
              <img
                src={collageSecondaryUrl}
                alt={t.coverSecondaryAlt}
                className={styles.previewCollageSecondary}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={styles.previewCollageEmptyBtn}
          onClick={onOpenProfileEdit}
        >
          {t.addCollage}
        </button>
      )}

      <section
        className={`${styles.aboutSection} ${!hasAbout ? styles.aboutSectionHeaderOnly : ''}`}
        aria-label={t.aboutSection}
      >
        <div className={styles.aboutHeaderRow}>
          <h2 className={styles.aboutTitle}>{t.aboutSection}</h2>
          <button
            type="button"
            className={styles.aboutEditButton}
            aria-label={t.editAbout}
            onClick={onOpenAboutEdit}
          >
            <img src="/icons/edit.svg" alt="" width={20} height={20} className={styles.iconBlack} aria-hidden />
          </button>
        </div>

        {hasAbout ? (
          <div
            className={`rich-content ${styles.aboutRichContent}`}
            dangerouslySetInnerHTML={{ __html: aboutHtml }}
          />
        ) : null}
      </section>
    </>
  );
}
