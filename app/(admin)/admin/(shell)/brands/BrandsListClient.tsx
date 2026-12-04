'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AccountCheckbox } from '@/components/AccountProductList/AccountCheckbox';
import { AdminCompactBtn, AdminCompactBtnLink } from '@/components/AdminCompactBtn/AdminCompactBtn';
import { AdminListPagination } from '@/components/admin/AdminListPagination/AdminListPagination';
import { AdminListShell } from '@/components/admin/AdminListShell/AdminListShell';
import { AdminSearchBox } from '@/components/SearchBox/SearchBox';
import { adminBackendJson } from '@/lib/adminBackendFetch';
import { useAdminLocale } from '@/lib/admin-i18n/adminLocaleContext';
import { adminBrandsListStrings } from '@/lib/admin-i18n/adminBrandsListI18n';
import { adminCommonI18n } from '@/lib/admin-i18n/adminCommonI18n';
import { useAdminConfirm } from '@/lib/adminConfirm/useAdminConfirm';
import {
  adminQueryKeys,
  useAdminList,
  useAdminListSearch,
  useInvalidateAdminQueries,
} from '@/lib/adminQuery';
import styles from '@/app/(admin)/admin/catalogAdmin.module.css';
import type { AdminBrandRow } from './adminBrandTypes';

export function BrandsListClient() {
  const { locale } = useAdminLocale();
  const s = useMemo(() => adminBrandsListStrings(locale), [locale]);
  const c = useMemo(() => adminCommonI18n(locale), [locale]);
  const invalidate = useInvalidateAdminQueries();
  const { confirm } = useAdminConfirm();

  const { q, setQ, debouncedQ, page, setPage } = useAdminListSearch();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const { rows, total, limit, loading, isFetching, error: listError, refetch } = useAdminList<AdminBrandRow>({
    queryKey: adminQueryKeys.brands.list({ q: debouncedQ, page }),
    path: 'catalog/admin/brands',
    page,
    q: debouncedQ,
    errorFallback: c.errLoad,
  });

  const error = mutationError ?? listError;

  useEffect(() => {
    setSelected(new Set());
  }, [debouncedQ]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selected.size === rows.length) setSelected(new Set());
    else setSelected(new Set(rows.map((r) => r.id)));
  }

  const allSelected = rows.length > 0 && selected.size === rows.length;

  async function removeSelected() {
    if (!selected.size) return;
    if (!(await confirm({ title: s.confirmDelete(selected.size) }))) return;
    setDeleting(true);
    setMutationError(null);
    try {
      const res = await adminBackendJson<{ deleted: string[]; skipped: string[] }>(
        'catalog/admin/brands/bulk-delete',
        {
          method: 'POST',
          body: JSON.stringify({ ids: Array.from(selected) }),
        },
      );
      if (res.skipped.length) {
        setMutationError(s.partialDelete(res.skipped.length, res.deleted.length));
      }
      setSelected(new Set());
      await invalidate(adminQueryKeys.brands.all);
    } catch (e) {
      setMutationError(e instanceof Error ? e.message : c.errDelete);
    } finally {
      setDeleting(false);
    }
  }

  return (
      <AdminListShell
      loading={loading}
      error={error}
      onRetry={() => void refetch()}
      loadingLabel={c.loading}
      empty={s.empty}
      isEmpty={!loading && !error && rows.length === 0}
      isFetching={isFetching}
      toolbar={
        <div className={styles.toolbar}>
          <AdminSearchBox
            className={styles.searchBoxToolbar}
            placeholder={s.searchPlaceholder}
            ariaLabel={s.searchAria}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <AdminCompactBtnLink href="/admin/brands/new">{s.addBrand}</AdminCompactBtnLink>
          <div className={styles.bulkGroup} role="group" aria-label={s.bulkAria}>
            {rows.length > 0 ? (
              <>
                <AdminCompactBtn
                  type="button"
                  variant="outline"
                  onClick={() => setSelected(new Set(rows.map((r) => r.id)))}
                >
                  {s.selectAll}
                </AdminCompactBtn>
                <AdminCompactBtn type="button" variant="outline" onClick={() => setSelected(new Set())}>
                  {s.clearSelection}
                </AdminCompactBtn>
              </>
            ) : null}
            <AdminCompactBtn
              type="button"
              variant="danger"
              disabled={!selected.size || deleting}
              onClick={removeSelected}
            >
              {deleting ? s.deleteBusy : s.deleteWithCount(selected.size)}
            </AdminCompactBtn>
          </div>
        </div>
      }
      pagination={
        <AdminListPagination
          page={page}
          total={total}
          limit={limit}
          onPageChange={setPage}
          disabled={isFetching}
        />
      }
    >
      <table className={styles.table}>
            <thead>
              <tr>
                <th style={{ width: 44 }}>
                  <AccountCheckbox
                    id="brand-select-all"
                    className={styles.adminCheckboxInTable}
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label={s.selectAllBrandsAria}
                  />
                </th>
                <th>{s.colName}</th>
                <th>{s.colProducts}</th>
                <th>{s.colSegment}</th>
                <th>{s.colVisibility}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={!r.isActive ? styles.rowInactive : undefined}>
                  <td>
                    <AccountCheckbox
                      id={`brand-select-${r.id}`}
                      className={styles.adminCheckboxInTable}
                      checked={selected.has(r.id)}
                      onChange={() => toggle(r.id)}
                      aria-label={s.selectBrandAria(r.name)}
                    />
                  </td>
                  <td>
                    <Link href={`/admin/brands/${r.id}`}>{r.name}</Link>
                  </td>
                  <td>{r._count.products}</td>
                  <td>{r.segment === 'PREMIUM' ? s.segmentPremium : '—'}</td>
                  <td>
                    <span className={r.isActive ? `${styles.badge} ${styles.badgeOn}` : `${styles.badge} ${styles.badgeOff}`}>
                      {r.isActive ? s.published : s.hidden}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
    </AdminListShell>
  );
}
