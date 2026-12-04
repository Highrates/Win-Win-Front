import { adminBackendJson } from '@/lib/adminBackendFetch';
import {
  parseAdminSourcingRequestDetail,
  parseAdminSourcingRequestsList,
  parseAdminSourcingStatusPatch,
} from './apiSchema';
import type {
  AdminSourcingBucket,
  AdminSourcingRequestDetailApi,
  AdminSourcingRequestsListResponse,
  AdminSourcingStatusPatchResponse,
  SourcingRequestStatus,
} from './types';

export type FetchAdminSourcingListParams = {
  page: number;
  limit: number;
  bucket?: AdminSourcingBucket | 'all';
  status?: SourcingRequestStatus | '';
  q?: string;
  productId?: string;
  from?: string;
  to?: string;
};

export async function fetchAdminSourcingRequestsList(
  params: FetchAdminSourcingListParams,
): Promise<AdminSourcingRequestsListResponse> {
  const qs = new URLSearchParams({
    page: String(params.page),
    limit: String(params.limit),
  });
  if (params.bucket && params.bucket !== 'all') qs.set('bucket', params.bucket);
  if (params.status?.trim()) qs.set('status', params.status.trim());
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.productId?.trim()) qs.set('productId', params.productId.trim());
  if (params.from?.trim() && params.to?.trim()) {
    qs.set('from', params.from.trim());
    qs.set('to', params.to.trim());
  }
  const raw = await adminBackendJson<unknown>(`sourcing-requests/admin?${qs}`);
  return parseAdminSourcingRequestsList(raw);
}

export async function fetchAdminSourcingRequest(id: string): Promise<AdminSourcingRequestDetailApi> {
  const raw = await adminBackendJson<unknown>(`sourcing-requests/admin/${id}`);
  return parseAdminSourcingRequestDetail(raw);
}

export async function patchAdminSourcingRequestStatus(
  id: string,
  status: SourcingRequestStatus,
): Promise<AdminSourcingStatusPatchResponse> {
  const raw = await adminBackendJson<unknown>(`sourcing-requests/admin/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  return parseAdminSourcingStatusPatch(raw);
}

export async function deleteAdminSourcingRequest(id: string): Promise<void> {
  await adminBackendJson<void>(`sourcing-requests/admin/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
