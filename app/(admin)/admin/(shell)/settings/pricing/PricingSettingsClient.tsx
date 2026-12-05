'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminCategoryRow } from '../../catalog/categories/adminCategoryTypes';
import type { PricingIncotermCode, PricingProfileRow } from '../pricingAdminTypes';
import { isShortPricingIncoterm, profileIncoterm } from '../pricingAdminTypes';
import { AccountCheckbox } from '@/components/AccountProductList/AccountCheckbox';
import { AdminCompactBtn } from '@/components/AdminCompactBtn/AdminCompactBtn';
import { AdminPillBadge, AdminPillChip, AdminPillChipList } from '@/components/AdminPillChip/AdminPillChip';
import { AdminSelect, AdminTextField } from '@/components/AdminTextField/AdminTextField';
import { adminBackendFetch, adminBackendJson, revalidatePublicCatalogCache } from '@/lib/adminBackendFetch';
import { adminPricingStrings } from '@/lib/admin-i18n/adminPricingI18n';
import { useAdminLocale } from '@/lib/admin-i18n/adminLocaleContext';
import { useAdminConfirm } from '@/lib/adminConfirm/useAdminConfirm';
import catalogStyles from '@/app/(admin)/admin/catalogAdmin.module.css';
import styles from './pricingSettings.module.css';

const ALL_CATEGORIES_VALUE = '__ALL__';

const INCOTERM_OPTIONS: PricingIncotermCode[] = ['EXW', 'FCA', 'DDP'];

type FormState = {
  name: string;
  incoterm: PricingIncotermCode;
  containerType: '40' | '20';
  containerMaxWeightKg: string;
  containerMaxVolumeM3: string;
  cnyRate: string;
  usdRate: string;
  eurRate: string;
  transferCommissionPct: string;
  customsAdValoremPct: string;
  customsWeightPct: string;
  vatPct: string;
  markupPct: string;
  agentRub: string;
  warehousePortUsd: string;
  fobUsd: string;
  portMskRub: string;
  extraLogisticsRub: string;
  categoryIds: Set<string>;
};

function emptyForm(): FormState {
  return {
    name: '',
    incoterm: 'DDP',
    containerType: '40',
    containerMaxWeightKg: '',
    containerMaxVolumeM3: '',
    cnyRate: '11.5',
    usdRate: '79',
    eurRate: '91',
    transferCommissionPct: '4',
    customsAdValoremPct: '10',
    customsWeightPct: '8',
    vatPct: '22',
    markupPct: '0',
    agentRub: '50000',
    warehousePortUsd: '950',
    fobUsd: '4000',
    portMskRub: '280000',
    extraLogisticsRub: '141000',
    categoryIds: new Set(),
  };
}

function profileToForm(p: PricingProfileRow): FormState {
  return {
    name: p.name,
    incoterm: profileIncoterm(p),
    containerType: p.containerType === '20' ? '20' : '40',
    containerMaxWeightKg: p.containerMaxWeightKg != null ? String(p.containerMaxWeightKg) : '',
    containerMaxVolumeM3: p.containerMaxVolumeM3 != null ? String(p.containerMaxVolumeM3) : '',
    cnyRate: p.cnyRate,
    usdRate: p.usdRate,
    eurRate: p.eurRate,
    transferCommissionPct: p.transferCommissionPct,
    customsAdValoremPct: p.customsAdValoremPct,
    customsWeightPct: p.customsWeightPct,
    vatPct: p.vatPct,
    markupPct: p.markupPct,
    agentRub: p.agentRub,
    warehousePortUsd: p.warehousePortUsd,
    fobUsd: p.fobUsd,
    portMskRub: p.portMskRub,
    extraLogisticsRub: p.extraLogisticsRub,
    categoryIds: new Set(p.categoryIds),
  };
}

function parseNum(s: string): number {
  const n = Number(String(s).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

/** Max вес (кг) и объём (м³) до 90% — соответствуют стандартам 40'/20' в расчёте. */
function defaultContainerMaxLimits(containerType: '40' | '20'): { kg: string; m3: string } {
  if (containerType === '20') return { kg: '28230', m3: '33' };
  return { kg: '26700', m3: '67' };
}

export function PricingSettingsClient() {
  const { locale } = useAdminLocale();
  const s = useMemo(() => adminPricingStrings(locale), [locale]);
  const { confirm } = useAdminConfirm();
  const sortLocale = locale === 'zh' ? 'zh' : 'ru';

  const [profiles, setProfiles] = useState<PricingProfileRow[]>([]);
  const [market, setMarket] = useState<'RU' | 'UZ' | 'KZ' | 'BY'>('RU');
  const [categories, setCategories] = useState<AdminCategoryRow[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm());
  const [catPick, setCatPick] = useState('');
  const [containerModalOpen, setContainerModalOpen] = useState(false);
  const [modalWeight, setModalWeight] = useState('');
  const [modalVolume, setModalVolume] = useState('');

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [profs, cats] = await Promise.all([
        adminBackendJson<PricingProfileRow[]>('catalog/admin/pricing-profiles'),
        adminBackendJson<AdminCategoryRow[]>('catalog/admin/categories'),
      ]);
      setProfiles(profs);
      setCategories(cats);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : s.errLoad);
    }
  }, [s]);

  useEffect(() => {
    void load();
  }, [load]);

  const sortedCategories = useMemo(() => {
    return [...categories].sort((a, b) => {
      const la = a.parent ? `${a.parent.name} ${a.name}` : a.name;
      const lb = b.parent ? `${b.parent.name} ${b.name}` : b.name;
      return la.localeCompare(lb, sortLocale);
    });
  }, [categories, sortLocale]);

  function categoryLabel(c: AdminCategoryRow): string {
    return c.parent ? `${c.parent.name} → ${c.name}` : c.name;
  }

  const categoriesAvailableToAdd = useMemo(() => {
    const chosen = form.categoryIds;
    const allIds = new Set(sortedCategories.map((c) => c.id));
    const hasAll = sortedCategories.length > 0 && sortedCategories.every((c) => chosen.has(c.id));
    if (hasAll) return [];
    return sortedCategories.filter((c) => !chosen.has(c.id));
  }, [sortedCategories, form.categoryIds]);

  function startNew() {
    setEditingId(null);
    setForm(emptyForm());
    setSaveError(null);
    setCatPick('');
  }

  function startEdit(p: PricingProfileRow) {
    setEditingId(p.id);
    setForm(profileToForm(p));
    setSaveError(null);
    setCatPick('');
  }

  const visibleProfiles = useMemo(
    () => profiles.filter((p) => (p.market ?? 'RU') === market),
    [profiles, market],
  );
  const moneyUnit = market === 'UZ' ? 'сум' : market === 'KZ' ? '₸' : market === 'BY' ? 'Br' : '₽';
  const destination =
    market === 'UZ' ? 'Ташкент' : market === 'KZ' ? 'Алматы' : market === 'BY' ? 'Минск' : 'Москва';
  const legendRates =
    market === 'RU'
      ? s.legendRates
      : locale === 'zh'
        ? `汇率（每 1 单位兑 ${moneyUnit}）`
        : `Курсы (${moneyUnit} за 1 единицу валюты)`;
  const legPortLabel =
    market === 'RU'
      ? s.legPortMsk
      : locale === 'zh'
        ? `港口—${destination}仓，${moneyUnit}`
        : `Порт — склад ${destination}, ${moneyUnit}`;
  const legOtherLabel =
    market === 'RU'
      ? s.legOtherRub
      : locale === 'zh'
        ? `其他物流费用，${moneyUnit}`
        : `Прочие логистические расходы, ${moneyUnit}`;
  const agencyLabel =
    market === 'RU'
      ? s.agency
      : locale === 'zh'
        ? `代理费（每柜），${moneyUnit}`
        : `Агентские (на контейнер), ${moneyUnit}`;

  const editingProfile = useMemo(
    () => (editingId ? profiles.find((p) => p.id === editingId) ?? null : null),
    [editingId, profiles],
  );

  function addCategoryFromDropdown(raw: string) {
    if (!raw) return;
    if (raw === ALL_CATEGORIES_VALUE) {
      setForm((prev) => ({
        ...prev,
        categoryIds: new Set(sortedCategories.map((c) => c.id)),
      }));
    } else {
      setForm((prev) => {
        const next = new Set(prev.categoryIds);
        next.add(raw);
        return { ...prev, categoryIds: next };
      });
    }
    setCatPick('');
  }

  function removeCategoryChip(id: string) {
    setForm((prev) => {
      const next = new Set(prev.categoryIds);
      next.delete(id);
      return { ...prev, categoryIds: next };
    });
  }

  function openContainerModal() {
    const w = form.containerMaxWeightKg.trim();
    const v = form.containerMaxVolumeM3.trim();
    if (w && v) {
      setModalWeight(w);
      setModalVolume(v);
    } else {
      const d = defaultContainerMaxLimits(form.containerType);
      setModalWeight(d.kg);
      setModalVolume(d.m3);
    }
    setContainerModalOpen(true);
  }

  function applyContainerModal() {
    const std = defaultContainerMaxLimits(form.containerType);
    const mw = modalWeight.trim();
    const mv = modalVolume.trim();
    const nw = parseNum(mw);
    const nv = parseNum(mv);
    const sw = parseNum(std.kg);
    const sv = parseNum(std.m3);
    if (mw === '' && mv === '') {
      setForm((f) => ({ ...f, containerMaxWeightKg: '', containerMaxVolumeM3: '' }));
    } else if (Number.isFinite(nw) && Number.isFinite(nv) && nw === sw && nv === sv) {
      setForm((f) => ({ ...f, containerMaxWeightKg: '', containerMaxVolumeM3: '' }));
    } else {
      setForm((f) => ({
        ...f,
        containerMaxWeightKg: mw,
        containerMaxVolumeM3: mv,
      }));
    }
    setContainerModalOpen(false);
  }

  const formIncoterm = form.incoterm;
  const shortForm = isShortPricingIncoterm(formIncoterm);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    const categoryIds = Array.from(form.categoryIds);
    if (!categoryIds.length) {
      setSaveError(s.pickCategory);
      return;
    }

    const short = isShortPricingIncoterm(form.incoterm);
    let containerMaxWeightKg: number | null = null;
    let containerMaxVolumeM3: number | null = null;
    if (!short) {
      const wt = form.containerMaxWeightKg.trim();
      const vol = form.containerMaxVolumeM3.trim();
      if (wt || vol) {
        const nw = parseNum(wt);
        const nv = parseNum(vol);
        if (!Number.isFinite(nw) || nw <= 0 || !Number.isFinite(nv) || nv <= 0) {
          setSaveError(s.containerRule);
          return;
        }
        containerMaxWeightKg = nw;
        containerMaxVolumeM3 = nv;
      }
    }

    const shortNums = {
      cnyRate: parseNum(form.cnyRate),
      usdRate: parseNum(form.usdRate),
      eurRate: parseNum(form.eurRate),
      markupPct: parseNum(form.markupPct),
    };
    for (const [k, v] of Object.entries(shortNums)) {
      if (!Number.isFinite(v) || v < 0) {
        setSaveError(s.badNumber(k));
        return;
      }
    }

    const ddpNums = short
      ? null
      : {
          transferCommissionPct: parseNum(form.transferCommissionPct),
          customsAdValoremPct: parseNum(form.customsAdValoremPct),
          customsWeightPct: parseNum(form.customsWeightPct),
          vatPct: parseNum(form.vatPct),
          agentRub: parseNum(form.agentRub),
          warehousePortUsd: parseNum(form.warehousePortUsd),
          fobUsd: parseNum(form.fobUsd),
          portMskRub: parseNum(form.portMskRub),
          extraLogisticsRub: parseNum(form.extraLogisticsRub),
        };
    if (ddpNums) {
      for (const [k, v] of Object.entries(ddpNums)) {
        if (!Number.isFinite(v) || v < 0) {
          setSaveError(s.badNumber(k));
          return;
        }
      }
    }

    const body = {
      name: form.name.trim(),
      cnyRate: shortNums.cnyRate,
      usdRate: shortNums.usdRate,
      eurRate: shortNums.eurRate,
      markupPct: shortNums.markupPct,
      categoryIds,
      ...(editingId == null ? { market, incoterm: form.incoterm } : {}),
      ...(short
        ? {}
        : {
            containerType: form.containerType,
            containerMaxWeightKg,
            containerMaxVolumeM3,
            ...ddpNums!,
          }),
    };

    setSaving(true);
    try {
      const path =
        editingId != null
          ? `catalog/admin/pricing-profiles/${editingId}`
          : 'catalog/admin/pricing-profiles';
      const res = await adminBackendFetch(path, {
        method: editingId != null ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setSaveError(typeof j.message === 'string' ? j.message : s.saveErr);
        return;
      }
      await revalidatePublicCatalogCache();
      await load();
      startNew();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : s.saveErr);
    } finally {
      setSaving(false);
    }
  }

  async function makePrimary() {
    if (!editingId || editingProfile?.isDefault) return;
    setSaving(true);
    setSaveError(null);
    try {
      await adminBackendJson(`catalog/admin/pricing-profiles/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify({ setAsPrimary: true }),
      });
      await revalidatePublicCatalogCache();
      await load();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : s.saveErr);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    const row = profiles.find((p) => p.id === id);
    if (row?.isDefault) return;
    if (!(await confirm({ title: s.confirmDeleteProfile }))) return;
    setSaveError(null);
    try {
      await adminBackendJson(`catalog/admin/pricing-profiles/${id}`, { method: 'DELETE' });
      if (editingId === id) startNew();
      await revalidatePublicCatalogCache();
      await load();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : s.deleteErr);
    }
  }

  const hasCustomContainer =
    form.containerMaxWeightKg.trim() !== '' || form.containerMaxVolumeM3.trim() !== '';

  return (
      <div className={styles.layout}>
      {loadError ? <p className={catalogStyles.error}>{loadError}</p> : null}

      {containerModalOpen ? (
        <div
          className={styles.modalOverlay}
          role="presentation"
          onClick={() => setContainerModalOpen(false)}
        >
          <div
            className={styles.modalCard}
            role="dialog"
            aria-labelledby="container-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="container-modal-title" className={`${catalogStyles.groupHeading} ${styles.panelHeading}`}>
              {s.containerParams}
            </h3>
            <AdminTextField
              label={s.maxWeight}
              inputMode="decimal"
              value={modalWeight}
              onChange={(e) => setModalWeight(e.target.value)}
            />
            <AdminTextField
              label={s.maxVol}
              inputMode="decimal"
              value={modalVolume}
              onChange={(e) => setModalVolume(e.target.value)}
            />
            <div className={catalogStyles.formActions}>
              <AdminCompactBtn variant="accent" type="button" onClick={applyContainerModal}>
                {s.save}
              </AdminCompactBtn>
              <AdminCompactBtn
                type="button"
                variant="outline"
                onClick={() => {
                  setModalWeight('');
                  setModalVolume('');
                }}
              >
                {s.clearFields}
              </AdminCompactBtn>
              <AdminCompactBtn type="button" variant="outline" onClick={() => setContainerModalOpen(false)}>
                {s.cancel}
              </AdminCompactBtn>
            </div>
          </div>
        </div>
      ) : null}

      <div className={styles.marketTabs} role="tablist" aria-label={s.marketTabsAria}>
        {s.marketTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={market === tab.id}
            className={market === tab.id ? styles.marketTabActive : styles.marketTab}
            onClick={() => {
              setMarket(tab.id);
              startNew();
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {market !== 'RU' ? <p className={catalogStyles.muted}>{s.nonRuMarketNotice}</p> : null}

      <div className={styles.grid}>
        <section className={styles.listPanel}>
          <div className={styles.listHeader}>
            <h2 className={`${catalogStyles.groupHeading} ${styles.panelHeading}`}>{s.profiles}</h2>
            <AdminCompactBtn type="button" onClick={startNew}>
              {s.newProfile}
            </AdminCompactBtn>
          </div>
          <ul className={styles.profileList}>
            {visibleProfiles.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={`${styles.profileItem} ${editingId === p.id ? styles.profileItemActive : ''}`}
                  onClick={() => startEdit(p)}
                >
                  <span className={styles.profileName}>
                    {p.name.trim() || s.unnamed}
                    {' '}
                    <AdminPillBadge>{profileIncoterm(p)}</AdminPillBadge>
                    {p.isDefault ? (
                      <>
                        {' '}
                        <AdminPillBadge>{s.primaryBadge}</AdminPillBadge>
                      </>
                    ) : null}
                  </span>
                  <span className={styles.profileMeta}>
                    {isShortPricingIncoterm(profileIncoterm(p))
                      ? s.profileMetaShort(profileIncoterm(p), p.categoryIds.length)
                      : s.containerBit(p.containerType, p.categoryIds.length)}
                  </span>
                </button>
                {!p.isDefault ? (
                  <AdminCompactBtn
                    type="button"
                    variant="danger"
                    className={styles.btnDelete}
                    onClick={() => remove(p.id)}
                  >
                    {s.delete}
                  </AdminCompactBtn>
                ) : null}
              </li>
            ))}
          </ul>
          {visibleProfiles.length === 0 ? <p className={catalogStyles.muted}>{s.noProfiles}</p> : null}
        </section>

        <section className={styles.formPanel}>
          <h2 className={`${catalogStyles.groupHeading} ${styles.panelHeading}`}>
            {editingId ? s.editTitle : s.newTitle}
          </h2>
          {saveError ? <p className={catalogStyles.error}>{saveError}</p> : null}

          <form className={styles.form} onSubmit={save}>
            <AdminSelect
              label={s.incoterm}
              value={form.incoterm}
              disabled={editingId != null}
              onChange={(e) => {
                const next = e.target.value.toUpperCase();
                const incoterm =
                  next === 'EXW' || next === 'FCA' || next === 'DDP' ? next : 'DDP';
                setForm((f) => ({ ...f, incoterm }));
              }}
            >
              {INCOTERM_OPTIONS.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </AdminSelect>
            <p className={catalogStyles.muted} style={{ margin: 0 }}>
              {editingId != null ? s.incotermLockedHint : s.incotermHint}
            </p>
            {formIncoterm === 'EXW' || formIncoterm === 'FCA' ? (
              <p className={catalogStyles.muted} style={{ margin: 0 }}>
                {s.storefrontExwHint}
              </p>
            ) : null}

            <AdminTextField
              label={s.nameAdmin}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder={s.namePh}
            />

            <div className={styles.formSection}>
              <h3 className={`${catalogStyles.groupHeading} ${styles.sectionHeading}`}>{s.legendCats}</h3>
              <div className={styles.catsWrap}>
                <AdminSelect
                  label={s.addCat}
                  aria-label={s.addCatAria}
                  value={catPick}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v) addCategoryFromDropdown(v);
                    else setCatPick('');
                  }}
                >
                  <option value="">{s.choose}</option>
                  {sortedCategories.length > 0 ? (
                    <option value={ALL_CATEGORIES_VALUE}>{s.allCats}</option>
                  ) : null}
                  {categoriesAvailableToAdd.map((c) => (
                    <option key={c.id} value={c.id}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </AdminSelect>
                {form.categoryIds.size > 0 ? (
                  <AdminPillChipList aria-label={s.selectedCatsAria}>
                    {Array.from(form.categoryIds).map((id) => {
                      const c = categories.find((x) => x.id === id);
                      if (!c) return null;
                      const label = categoryLabel(c);
                      return (
                        <AdminPillChip
                          key={id}
                          onRemove={() => removeCategoryChip(id)}
                          removeAriaLabel={s.removeAria(label)}
                        >
                          {label}
                        </AdminPillChip>
                      );
                    })}
                  </AdminPillChipList>
                ) : (
                  <p className={catalogStyles.muted} style={{ margin: 0 }}>
                    {s.noCatsSelected}
                  </p>
                )}
              </div>
            </div>

            {!shortForm ? (
              <>
                <div className={styles.containerTypeRow}>
                  <AdminSelect
                    className={styles.containerTypeSelect}
                    label={s.containerType}
                    value={form.containerType}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        containerType: e.target.value === '20' ? '20' : '40',
                      }))
                    }
                  >
                    <option value="40">40&apos; Standard</option>
                    <option value="20">20&apos; Standard</option>
                  </AdminSelect>
                  <button
                    type="button"
                    className={styles.containerParamsLink}
                    onClick={openContainerModal}
                  >
                    {s.changeContainer}
                  </button>
                </div>
                {hasCustomContainer ? (
                  <p className={catalogStyles.muted} style={{ margin: 0 }}>
                    {s.customLimits(
                      form.containerMaxWeightKg.trim() || '—',
                      form.containerMaxVolumeM3.trim() || '—',
                    )}
                  </p>
                ) : null}
              </>
            ) : null}

            <div className={styles.formSection}>
              <h3 className={`${catalogStyles.groupHeading} ${styles.sectionHeading}`}>{legendRates}</h3>
              <div className={styles.row3}>
                <AdminTextField
                  label={s.rateCny}
                  inputMode="decimal"
                  value={form.cnyRate}
                  onChange={(e) => setForm((f) => ({ ...f, cnyRate: e.target.value }))}
                />
                <AdminTextField
                  label={s.rateUsd}
                  inputMode="decimal"
                  value={form.usdRate}
                  onChange={(e) => setForm((f) => ({ ...f, usdRate: e.target.value }))}
                />
                <AdminTextField
                  label={s.rateEur}
                  inputMode="decimal"
                  value={form.eurRate}
                  onChange={(e) => setForm((f) => ({ ...f, eurRate: e.target.value }))}
                />
              </div>
            </div>

            {!shortForm ? (
              <>
                <div className={styles.formSection}>
                  <h3 className={`${catalogStyles.groupHeading} ${styles.sectionHeading}`}>
                    {s.legendLogistics}
                  </h3>
                  <div className={styles.row2}>
                    <AdminTextField
                      label={s.legChinaUsd}
                      inputMode="decimal"
                      value={form.warehousePortUsd}
                      onChange={(e) => setForm((f) => ({ ...f, warehousePortUsd: e.target.value }))}
                    />
                    <AdminTextField
                      label={s.legFobUsd}
                      inputMode="decimal"
                      value={form.fobUsd}
                      onChange={(e) => setForm((f) => ({ ...f, fobUsd: e.target.value }))}
                    />
                    <AdminTextField
                      label={legPortLabel}
                      inputMode="decimal"
                      value={form.portMskRub}
                      onChange={(e) => setForm((f) => ({ ...f, portMskRub: e.target.value }))}
                    />
                    <AdminTextField
                      label={legOtherLabel}
                      inputMode="decimal"
                      value={form.extraLogisticsRub}
                      onChange={(e) => setForm((f) => ({ ...f, extraLogisticsRub: e.target.value }))}
                    />
                  </div>
                </div>

                <div className={styles.formSection}>
                  <h3 className={`${catalogStyles.groupHeading} ${styles.sectionHeading}`}>
                    {s.legendPercents}
                  </h3>
                  <div className={styles.row2}>
                    <AdminTextField
                      label={s.feeTransfer}
                      inputMode="decimal"
                      value={form.transferCommissionPct}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, transferCommissionPct: e.target.value }))
                      }
                    />
                    <AdminTextField
                      label={s.dutyAdval}
                      inputMode="decimal"
                      value={form.customsAdValoremPct}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, customsAdValoremPct: e.target.value }))
                      }
                    />
                    <AdminTextField
                      label={s.dutyWeight}
                      inputMode="decimal"
                      value={form.customsWeightPct}
                      onChange={(e) => setForm((f) => ({ ...f, customsWeightPct: e.target.value }))}
                    />
                    <AdminTextField
                      label={s.vat}
                      inputMode="decimal"
                      value={form.vatPct}
                      onChange={(e) => setForm((f) => ({ ...f, vatPct: e.target.value }))}
                    />
                    <AdminTextField
                      label={agencyLabel}
                      inputMode="decimal"
                      value={form.agentRub}
                      onChange={(e) => setForm((f) => ({ ...f, agentRub: e.target.value }))}
                    />
                  </div>
                </div>
              </>
            ) : null}

            <AdminTextField
              className={styles.markupBlock}
              label={shortForm ? s.markupExw : s.markup}
              inputMode="decimal"
              value={form.markupPct}
              onChange={(e) => setForm((f) => ({ ...f, markupPct: e.target.value }))}
            />
            {shortForm ? (
              <p className={catalogStyles.muted} style={{ margin: 0 }}>
                {s.markupNoExwHint}
              </p>
            ) : null}

            {editingProfile ? (
              <div className={catalogStyles.labelCheckboxRow}>
                <AccountCheckbox
                  id="pricing-profile-primary"
                  className={catalogStyles.adminCheckboxForm}
                  checked={editingProfile.isDefault}
                  disabled={editingProfile.isDefault || saving}
                  onChange={() => void makePrimary()}
                />
                <label htmlFor="pricing-profile-primary">{s.primaryForUngrouped}</label>
              </div>
            ) : null}

            <div className={catalogStyles.formActions}>
              <AdminCompactBtn type="submit" variant="accent" disabled={saving}>
                {saving ? s.saving : s.saveProfile}
              </AdminCompactBtn>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
