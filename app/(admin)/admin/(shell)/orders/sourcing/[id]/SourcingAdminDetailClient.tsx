'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminCompactBtn, AdminCompactBtnLink } from '@/components/AdminCompactBtn/AdminCompactBtn';
import {
  AdminFlashBanner,
  type AdminFlashBannerState,
} from '@/components/admin/AdminFlashBanner/AdminFlashBanner';
import { AdminImageLightbox } from '@/components/admin/AdminImageLightbox/AdminImageLightbox';
import { AdminSelect } from '@/components/AdminTextField/AdminTextField';
import { adminCommonI18n } from '@/lib/admin-i18n/adminCommonI18n';
import { useAdminLocale } from '@/lib/admin-i18n/adminLocaleContext';
import { adminOrderDetailStrings, adminSourcingStrings } from '@/lib/admin-i18n/adminOrdersI18n';
import { adminSourcingKpStrings } from '@/lib/admin-i18n/adminSourcingKpI18n';
import { formatAdminOrderDateTime } from '@/lib/dates/formatAdminOrderDateTime';
import { downloadSourcingCommercialProposalPdf } from '@/lib/commercialProposal/downloadSourcingCommercialProposalPdf';
import { downloadPiExcel } from '@/lib/commercialProposal/piExcelAdmin';
import { sourcingKpLineTotalRub, sourcingKpOrderTotalRub } from '@/lib/sourcingCommercialProposal/kpLineTotals';
import type { SourcingCommercialProposalApi, SourcingCommercialProposalSummaryApi } from '@/lib/sourcingCommercialProposal/types';
import {
  deleteAdminSourcingRequest,
  fetchAdminSourcingRequest,
  patchAdminSourcingRequestStatus,
} from '@/lib/userSourcingRequests/adminClientApi';
import { fetchSourcingKpSummary, fetchSourcingKpPublished } from '@/lib/userSourcingRequests/sourcingKpAdminApi';
import { sourcingStatusLabel } from '@/lib/userSourcingRequests/sourcingStatus';
import type { AdminSourcingRequestDetailApi, SourcingRequestStatus } from '@/lib/userSourcingRequests/types';
import styles from '@/app/(admin)/admin/catalogAdmin.module.css';
import clientsStyles from '../../../clients/clients.module.css';
import pn from '../../../catalog/products/new/productNew.module.css';
import od from '../../[id]/orderAdminDetail.module.css';
import { privateFileHref, privateFileLinkProps } from '@/lib/privateFiles';
import { PRICING_MARKET_META } from '@/lib/pricing/markets';
import { AdminSourcingThumbGallery } from './AdminSourcingThumbGallery';
import { AdminOrdersConfirmModal } from '../../AdminOrdersConfirmModal';
import { AdminSourcingSideChat } from './AdminSourcingSideChat';
import { AdminSourcingProductAccordion } from './AdminSourcingProductAccordion';

const ACTIVE_STATUS_OPTIONS: SourcingRequestStatus[] = ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'];

function notifyAdminSourcingPendingRefresh() {
  document.dispatchEvent(new Event('admin-sourcing-pending-refresh'));
}

function accountDisplayName(user: AdminSourcingRequestDetailApi['user']): string {
  const p = user.profile;
  const n = [p?.firstName, p?.lastName]
    .filter((x): x is string => typeof x === 'string' && Boolean(x.trim()))
    .join(' ')
    .trim();
  if (n) return n;
  return user.email?.trim() || user.phone?.trim() || '—';
}

function formatMoneyInt(n: number, numberLocale: string): string {
  return new Intl.NumberFormat(numberLocale, {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(n);
}

function formatQtyUnit(qty: number, unit: string): string {
  return `${qty} ${unit}`;
}

export function SourcingAdminDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const { locale } = useAdminLocale();
  const c = adminCommonI18n(locale);
  const s = useMemo(() => adminSourcingStrings(locale), [locale]);
  const d = useMemo(() => adminOrderDetailStrings(locale), [locale]);
  const kp = useMemo(() => adminSourcingKpStrings(locale), [locale]);
  const numberLocale = locale === 'zh' ? 'zh-CN' : 'ru-RU';

  const [detail, setDetail] = useState<AdminSourcingRequestDetailApi | null>(null);
  const [kpSummary, setKpSummary] = useState<SourcingCommercialProposalSummaryApi | null>(null);
  const [expandedKpVersion, setExpandedKpVersion] = useState<number | null>(null);
  const [publishedKpByVersion, setPublishedKpByVersion] = useState<
    Record<number, SourcingCommercialProposalApi | 'loading' | 'error'>
  >({});
  const [kpSummaryLoading, setKpSummaryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<SourcingRequestStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [pdfBusyById, setPdfBusyById] = useState<Record<string, string>>({});
  const [excelBusyById, setExcelBusyById] = useState<Record<string, boolean>>({});
  const [flash, setFlash] = useState<AdminFlashBannerState>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const clearFlash = useCallback(() => setFlash(null), []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const row = await fetchAdminSourcingRequest(id);
      setDetail(row);
      if (row.status !== 'PENDING_REVIEW' && row.status !== 'CANCELLED') {
        setKpSummaryLoading(true);
        try {
          setKpSummary(await fetchSourcingKpSummary(id));
        } catch {
          setKpSummary(null);
        } finally {
          setKpSummaryLoading(false);
        }
      } else {
        setKpSummary(null);
        setKpSummaryLoading(false);
      }
    } catch (e) {
      setDetail(null);
      setKpSummary(null);
      setLoadError(e instanceof Error ? e.message : s.errLoadDetail);
    } finally {
      setLoading(false);
    }
  }, [id, s.errLoadDetail]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setDraftStatus(null);
  }, [detail?.id, detail?.status]);

  useEffect(() => {
    if (typeof window === 'undefined' || !detail) return;
    if (window.location.hash !== '#order-chat') return;
    requestAnimationFrame(() => {
      document.getElementById('order-chat')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [detail]);

  useEffect(() => {
    const st = detail?.status;
    const showBlock = st === 'IN_PROGRESS' || st === 'COMPLETED' || st === 'CANCELLED';
    if (!showBlock || !kpSummary?.published.length) {
      setExpandedKpVersion(null);
      setPublishedKpByVersion({});
      return;
    }
    setExpandedKpVersion(kpSummary.published[0]!.versionNumber);
    setPublishedKpByVersion({});
  }, [detail?.status, kpSummary?.published]);

  const loadPublishedVersion = useCallback(
    async (version: number) => {
      let skip = false;
      setPublishedKpByVersion((prev) => {
        if (prev[version] && prev[version] !== 'error') {
          skip = true;
          return prev;
        }
        return { ...prev, [version]: 'loading' };
      });
      if (skip) return;
      try {
        const row = await fetchSourcingKpPublished(id, version);
        setPublishedKpByVersion((prev) => ({ ...prev, [version]: row }));
      } catch {
        setPublishedKpByVersion((prev) => ({ ...prev, [version]: 'error' }));
      }
    },
    [id],
  );

  useEffect(() => {
    const st = detail?.status;
    const showBlock = st === 'IN_PROGRESS' || st === 'COMPLETED' || st === 'CANCELLED';
    if (!showBlock || expandedKpVersion == null) return;
    void loadPublishedVersion(expandedKpVersion);
  }, [detail?.status, expandedKpVersion, loadPublishedVersion]);

  async function updateStatus(status: SourcingRequestStatus) {
    setSaving(true);
    setMutationError(null);
    try {
      const updated = await patchAdminSourcingRequestStatus(id, status);
      setDetail((prev) => (prev ? { ...prev, status: updated.status, updatedAt: updated.updatedAt } : prev));
      setDraftStatus(null);
      notifyAdminSourcingPendingRefresh();
      if (updated.status === 'IN_PROGRESS') {
        try {
          setKpSummary(await fetchSourcingKpSummary(id));
        } catch {
          setKpSummary(null);
        }
      }
    } catch (e) {
      setMutationError(e instanceof Error ? e.message : c.errSave);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    setCancelLoading(true);
    setMutationError(null);
    try {
      await deleteAdminSourcingRequest(id);
      setCancelOpen(false);
      notifyAdminSourcingPendingRefresh();
      router.push('/admin/orders?section=sourcing&bucket=new');
    } catch (e) {
      setMutationError(e instanceof Error ? e.message : 'Не удалось удалить заявку');
    } finally {
      setCancelLoading(false);
    }
  }

  if (loading) return <p className={styles.muted}>Загрузка…</p>;
  if (loadError) return <p className={styles.error}>{loadError}</p>;
  if (!detail) return null;

  const isImageAttachment = (a: (typeof detail.attachments)[number]) =>
    a.inline && (a.mimeType ?? '').toLowerCase().startsWith('image/');
  const imageAttachments = detail.attachments.filter(isImageAttachment);
  const fileAttachments = detail.attachments.filter((a) => !isImageAttachment(a));

  const isPendingReview = detail.status === 'PENDING_REVIEW';
  const isActive = detail.status === 'IN_PROGRESS';
  const isTerminal = detail.status === 'COMPLETED' || detail.status === 'CANCELLED';
  const selectedActiveStatus = draftStatus ?? detail.status;
  const statusDirty = isActive && selectedActiveStatus !== detail.status;
  const kpEnabled = isActive;
  const showPublishedKpBlock = isActive || isTerminal;

  return (
    <>
      {mutationError ? <p className={styles.error}>{mutationError}</p> : null}
      <AdminFlashBanner flash={flash} onClear={clearFlash} dismissLabel={d.flashDismiss} />

      <div className={`${pn.productFormGrid} ${od.orderDetailGrid}`}>
        <div className={pn.productFormMain}>
          {isPendingReview ? (
            <div className={od.statusRow}>
              <AdminSelect
                label={d.labelStatus}
                className={od.statusSelect}
                value={detail.status}
                disabled
              >
                <option value={detail.status}>{sourcingStatusLabel(detail.status)}</option>
              </AdminSelect>
              <AdminCompactBtn
                type="button"
                variant="accent"
                disabled={saving}
                onClick={() => void updateStatus('IN_PROGRESS')}
              >
                {saving ? c.saving : 'Взять в работу'}
              </AdminCompactBtn>
            </div>
          ) : null}

          {isActive ? (
            <div className={od.statusRow}>
              <AdminSelect
                label={d.labelStatus}
                className={od.statusSelect}
                value={selectedActiveStatus}
                onChange={(e) => setDraftStatus(e.target.value as SourcingRequestStatus)}
              >
                {ACTIVE_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {sourcingStatusLabel(st)}
                  </option>
                ))}
              </AdminSelect>
              <AdminCompactBtn
                type="button"
                variant="accent"
                disabled={!statusDirty || saving}
                onClick={() => void updateStatus(selectedActiveStatus)}
              >
                {saving ? c.saving : c.save}
              </AdminCompactBtn>
            </div>
          ) : null}

          {isTerminal ? (
            <div className={od.statusRow}>
              <AdminSelect label={d.labelStatus} className={od.statusSelect} value={detail.status} disabled>
                <option value={detail.status}>{sourcingStatusLabel(detail.status)}</option>
              </AdminSelect>
            </div>
          ) : null}

          <dl className={clientsStyles.detailList}>
            <div>
              <dt>{d.labelCreated}</dt>
              <dd>{formatAdminOrderDateTime(detail.createdAt, locale)}</dd>
            </div>
            <div>
              <dt>{d.labelUpdated}</dt>
              <dd>{formatAdminOrderDateTime(detail.updatedAt, locale)}</dd>
            </div>
            <div>
              <dt>Название заявки</dt>
              <dd>{detail.title}</dd>
            </div>
            {detail.kind === 'DDP_QUOTE' ? (
              <div>
                <dt>Тип</dt>
                <dd>{s.kindQuote}</dd>
              </div>
            ) : null}
            {detail.market ? (
              <div>
                <dt>Страна</dt>
                <dd>{PRICING_MARKET_META[detail.market].label}</dd>
              </div>
            ) : null}
            {detail.variant?.label ? (
              <div>
                <dt>Вариант</dt>
                <dd>{detail.variant.label}</dd>
              </div>
            ) : null}
            {detail.product ? (
              <div>
                <dt>Товар</dt>
                <dd>
                  <Link
                    href={`/product/${encodeURIComponent(detail.product.slug)}${detail.variant ? `?v=${encodeURIComponent(detail.variant.id)}` : ''}`}
                    className={styles.backLink}
                  >
                    {s.productLink}
                  </Link>
                  {' · '}
                  <Link
                    href={`/admin/catalog/products/${encodeURIComponent(detail.product.id)}`}
                    className={styles.backLink}
                  >
                    {s.adminProductLink}
                  </Link>
                </dd>
              </div>
            ) : null}
            <div>
              <dt>{d.labelAccount}</dt>
              <dd>
                <Link href={`/admin/clients/${encodeURIComponent(detail.user.id)}`} className={styles.backLink}>
                  {accountDisplayName(detail.user)}
                </Link>
              </dd>
            </div>
            <div>
              <dt>{d.labelEmail}</dt>
              <dd>{detail.user.email || '—'}</dd>
            </div>
            <div>
              <dt>{d.labelPhone}</dt>
              <dd>{detail.user.phone || '—'}</dd>
            </div>
            {detail.deliveryCity?.trim() ? (
              <div>
                <dt>Город доставки</dt>
                <dd>{detail.deliveryCity}</dd>
              </div>
            ) : null}
          </dl>

          <div className={styles.section}>
            <h2 className={styles.groupHeading}>{s.sectionProducts(detail.items.length)}</h2>
            <AdminSourcingProductAccordion items={detail.items} requestTitle={detail.title} />
          </div>

          {detail.attachments.length > 0 ? (
            <div className={styles.section}>
              <h2 className={styles.groupHeading}>{s.sectionAttachments}</h2>
              {imageAttachments.length > 0 ? (
                <AdminSourcingThumbGallery
                  images={imageAttachments.map((a) => ({
                    id: a.id,
                    src: privateFileHref(`sourcing:${a.id}`, 'admin'),
                    alt: a.filename,
                  }))}
                />
              ) : null}
              {fileAttachments.length > 0 ? (
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {fileAttachments.map((a) => (
                    <li key={a.id}>
                      <a
                        href={privateFileHref(`sourcing:${a.id}`, 'admin')}
                        {...privateFileLinkProps(a.inline)}
                        className={styles.backLink}
                      >
                        {a.filename}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {showPublishedKpBlock ? (
            <div className={styles.section}>
              <h2 className={styles.groupHeading}>{kp.sectionPublished}</h2>
              {kpSummaryLoading ? (
                <p className={styles.muted}>{kp.kpPublishedLoading}</p>
              ) : kpSummary && kpSummary.published.length === 0 ? (
                <p className={styles.muted}>{kp.kpPublishedNone}</p>
              ) : (
                <div className={od.kpPublishedStack}>
                  {(kpSummary?.published ?? []).map((meta) => {
                    const open = expandedKpVersion === meta.versionNumber;
                    const cached = publishedKpByVersion[meta.versionNumber];
                    const proposal = typeof cached === 'object' ? cached : null;
                    const dateStr = meta.publishedAt
                      ? formatAdminOrderDateTime(meta.publishedAt, locale)
                      : '—';
                    const pdfBusyLabel = pdfBusyById[meta.id];
                    return (
                      <div key={meta.id} className={od.kpVersionAccordion}>
                        <div className={od.kpVersionCaptionRow}>
                          <button
                            type="button"
                            className={od.kpVersionToggle}
                            aria-expanded={open}
                            onClick={() =>
                              setExpandedKpVersion((cur) =>
                                cur === meta.versionNumber ? null : meta.versionNumber,
                              )
                            }
                          >
                            <img
                              src="/icons/arrow.svg"
                              alt=""
                              width={18}
                              height={18}
                              className={`${od.kpVersionArrow} ${open ? od.kpVersionArrowOpen : ''}`}
                              aria-hidden
                            />
                            <p className={`${styles.cardNote} ${od.kpVersionCaption}`}>
                              {kp.kpPublishedVersionCaption(
                                meta.versionNumber,
                                dateStr,
                                kp.itemsCount(meta.lineCount),
                              )}
                            </p>
                          </button>
                          <div className={od.kpVersionActions}>
                            <AdminCompactBtn
                              type="button"
                              variant="outline"
                              disabled={Boolean(pdfBusyLabel) || meta.lineCount === 0}
                              onClick={() => {
                                if (pdfBusyById[meta.id]) return;
                                const run = async () => {
                                  let full = proposal;
                                  if (!full) {
                                    setPublishedKpByVersion((prev) => ({
                                      ...prev,
                                      [meta.versionNumber]: 'loading',
                                    }));
                                    try {
                                      full = await fetchSourcingKpPublished(id, meta.versionNumber);
                                      setPublishedKpByVersion((prev) => ({
                                        ...prev,
                                        [meta.versionNumber]: full!,
                                      }));
                                    } catch {
                                      setPublishedKpByVersion((prev) => ({
                                        ...prev,
                                        [meta.versionNumber]: 'error',
                                      }));
                                      setFlash({ kind: 'error', text: kp.kpPublishedDetailError });
                                      return;
                                    }
                                  }
                                  if (!full.lines.length) return;
                                  setPdfBusyById((prev) => ({ ...prev, [meta.id]: d.actionPdfBusy }));
                                  try {
                                    const r = await downloadSourcingCommercialProposalPdf({
                                      requestId: id,
                                      proposal: full,
                                      onProgress: (p) =>
                                        setPdfBusyById((prev) => ({
                                          ...prev,
                                          [meta.id]: p.label || d.actionPdfBusy,
                                        })),
                                    });
                                    if (r.failedImageCount > 0) {
                                      setFlash({
                                        kind: 'ok',
                                        text: d.pdfSavedWithImageWarnings(r.failedImageCount),
                                      });
                                    }
                                  } catch (e) {
                                    setFlash({
                                      kind: 'error',
                                      text: e instanceof Error ? e.message : d.errPdf,
                                    });
                                  } finally {
                                    setPdfBusyById((prev) => {
                                      const next = { ...prev };
                                      delete next[meta.id];
                                      return next;
                                    });
                                  }
                                };
                                void run();
                              }}
                            >
                              {pdfBusyLabel ?? d.actionPdf}
                            </AdminCompactBtn>
                            <AdminCompactBtn
                              type="button"
                              variant="outline"
                              disabled={Boolean(excelBusyById[meta.id]) || meta.lineCount === 0}
                              title={d.excelSheetProtectHint}
                              onClick={() => {
                                if (excelBusyById[meta.id]) return;
                                setExcelBusyById((prev) => ({ ...prev, [meta.id]: true }));
                                void downloadPiExcel(
                                  `sourcing-requests/admin/${encodeURIComponent(id)}/commercial-proposals/excel?source=published&version=${meta.versionNumber}`,
                                  `PI-sourcing-v${meta.versionNumber}.xlsx`,
                                )
                                  .catch((e) => {
                                    setFlash({
                                      kind: 'error',
                                      text: e instanceof Error ? e.message : d.errExcelExport,
                                    });
                                  })
                                  .finally(() => {
                                    setExcelBusyById((prev) => {
                                      const next = { ...prev };
                                      delete next[meta.id];
                                      return next;
                                    });
                                  });
                              }}
                            >
                              {excelBusyById[meta.id]
                                ? d.excelBusy
                                : d.actionExcelVersion(meta.versionNumber)}
                            </AdminCompactBtn>
                          </div>
                        </div>
                        {open ? (
                          <div className={od.kpVersionPanel}>
                            {cached === 'loading' || cached == null ? (
                              <p className={styles.muted}>{kp.kpPublishedLoading}</p>
                            ) : cached === 'error' ? (
                              <p className={styles.error}>{kp.kpPublishedDetailError}</p>
                            ) : proposal!.lines.length === 0 ? (
                              <p className={styles.muted}>{kp.noItems}</p>
                            ) : (
                              <div className={styles.tableWrap}>
                                <table className={styles.table}>
                                  <thead>
                                    <tr>
                                      <th>{kp.thProduct}</th>
                                      <th>{kp.thQtyUnit}</th>
                                      <th>{kp.thPriceRub}</th>
                                      <th>{kp.thDelivery}</th>
                                      <th>{kp.thLineTotal}</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {proposal!.lines.map((ln) => (
                                      <tr key={ln.id}>
                                        <td>
                                          <div className={styles.cardTitle}>{ln.productName}</div>
                                          {ln.description?.trim() ? (
                                            <p
                                              className={styles.cardNote}
                                              style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0' }}
                                            >
                                              {ln.description}
                                            </p>
                                          ) : null}
                                          {(ln.imageUrls ?? []).length > 0 ? (
                                            <div
                                              style={{
                                                display: 'flex',
                                                flexWrap: 'wrap',
                                                gap: 8,
                                                marginTop: 8,
                                              }}
                                            >
                                              {(ln.imageUrls ?? []).map((url, idx) => (
                                                <button
                                                  key={`${url}-${idx}`}
                                                  type="button"
                                                  className={od.thumbBtn}
                                                  onClick={() =>
                                                    setLightbox({
                                                      src: url,
                                                      alt: ln.productName || 'Фото',
                                                    })
                                                  }
                                                  aria-label={`Открыть фото: ${ln.productName || 'позиция'}`}
                                                >
                                                  <img
                                                    src={url}
                                                    alt=""
                                                    loading="lazy"
                                                    style={{
                                                      width: 56,
                                                      height: 56,
                                                      objectFit: 'cover',
                                                      borderRadius: 6,
                                                      display: 'block',
                                                    }}
                                                  />
                                                </button>
                                              ))}
                                            </div>
                                          ) : null}
                                        </td>
                                        <td>{formatQtyUnit(ln.quantity, ln.unit)}</td>
                                        <td>{formatMoneyInt(ln.offerUnitPrice, numberLocale)}</td>
                                        <td>{ln.deliveryEta?.trim() || '—'}</td>
                                        <td>
                                          {formatMoneyInt(sourcingKpLineTotalRub(ln), numberLocale)}
                                        </td>
                                      </tr>
                                    ))}
                                    <tr>
                                      <td colSpan={4} style={{ textAlign: 'right', fontWeight: 600 }}>
                                        {kp.footerSumLabel}
                                      </td>
                                      <td style={{ fontWeight: 600 }}>
                                        {formatMoneyInt(
                                          sourcingKpOrderTotalRub(proposal!.lines),
                                          numberLocale,
                                        )}
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          <div className={styles.section}>
            {d.actionsHintPrepareCp.trim() ? (
              <p className={`${styles.cardNote} ${od.actionsHint}`}>{d.actionsHintPrepareCp}</p>
            ) : null}
            {kpSummary?.draft ? (
              <p className={`${styles.cardNote} ${od.draftHint}`}>
                {d.kpDraftLineCount(kpSummary.draft.lineCount)}
              </p>
            ) : null}
            <div className={styles.formActions}>
              {kpEnabled ? (
                <AdminCompactBtnLink
                  href={`/admin/orders/sourcing/${encodeURIComponent(detail.id)}/kp`}
                  variant="accent"
                >
                  {d.actionPrepareCp}
                </AdminCompactBtnLink>
              ) : isPendingReview ? (
                <AdminCompactBtn
                  type="button"
                  variant="accent"
                  disabled
                  title={s.takeInWorkFirst}
                >
                  {d.actionPrepareCp}
                </AdminCompactBtn>
              ) : null}
              {isPendingReview ? (
                <AdminCompactBtn type="button" variant="danger" onClick={() => setCancelOpen(true)}>
                  {d.actionCancelOrder}
                </AdminCompactBtn>
              ) : null}
            </div>
          </div>
        </div>

        <aside
          id="order-chat"
          className={`${pn.productFormPlacement} ${od.orderDetailPlacement}`}
          aria-label={s.chatAsideAria}
        >
          <AdminSourcingSideChat sourcingRequestId={detail.id} />
        </aside>
      </div>

      <AdminOrdersConfirmModal
        open={cancelOpen}
        title="Удалить заявку на подбор?"
        confirmLabel={d.cancelModalConfirm}
        cancelLabel={d.cancelModalCancel}
        loading={cancelLoading}
        onClose={() => !cancelLoading && setCancelOpen(false)}
        onConfirm={confirmDelete}
      >
        <p className={styles.muted} style={{ margin: 0 }}>
          Заявка будет удалена без возможности восстановления.
        </p>
      </AdminOrdersConfirmModal>

      <AdminImageLightbox
        open={Boolean(lightbox)}
        src={lightbox?.src ?? null}
        alt={lightbox?.alt}
        onClose={() => setLightbox(null)}
      />
    </>
  );
}
