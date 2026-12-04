/** Контракт API заявок на подбор (ЛК + админка). Согласован с Nest `sourcing-requests` module. */

import type { SourcingCommercialProposalApi } from '@/lib/sourcingCommercialProposal/types';

export type SourcingCommercialProposalOfferApi = {
  oldTotalRub: number;
  newTotalRub: number;
  avgDiscountPercent: number;
};

export type SourcingRequestStatus =
  | 'PENDING_REVIEW'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

/** Референс или вложение заявки без адреса хранилища: `sourcing:<id>` через `privateFileHref`. */
export type SourcingRequestFileApi = {
  id: string;
  filename: string;
  mimeType: string | null;
};

/** Файл заявки без адреса хранилища: открывается по `sourcing:<id>` через `privateFileHref`. */
export type SourcingRequestAttachmentApi = {
  id: string;
  filename: string;
  mimeType: string | null;
  /** Откроется в браузере (PDF, текст); иначе скачается. */
  inline: boolean;
};

export type SourcingRequestUserApi = {
  id: string;
  email: string | null;
  phone: string | null;
  profile: null | { firstName: string | null; lastName: string | null };
};

export type SourcingRequestItemApi = {
  id: string;
  name: string;
  productLink: string | null;
  material: string | null;
  color: string | null;
  size: string | null;
  description: string | null;
  quantity: number;
  unit: string;
  expectedBudget: string | null;
  referenceImages: SourcingRequestFileApi[];
};

export type SourcingRequestCoreApi = {
  id: string;
  kind?: 'SELECTION' | 'DDP_QUOTE';
  market?: 'RU' | 'UZ' | 'KZ' | 'BY' | null;
  title: string;
  deliveryCity: string | null;
  status: SourcingRequestStatus;
  createdAt: string;
  updatedAt: string;
};

export type UserSourcingRequestItemApi = SourcingRequestItemApi;

export type UserSourcingRequestListItemSummaryApi = {
  id: string;
  name: string;
  /** Id референсов для `privateFileHref(\`sourcing:${id}\`)`. */
  referenceImageIds?: string[];
};

export type UserSourcingRequestListItemApi = SourcingRequestCoreApi & {
  /** Сообщения от сотрудника, не просмотренные клиентом (по чату заявки). */
  unreadStaffChatCount?: number;
  commercialProposalOffer?: SourcingCommercialProposalOfferApi | null;
  commercialProposalDeliveryEta?: string | null;
  commercialProposalImageUrls?: string[];
  /** Дата публикации последнего КП (для сортировки ленты). */
  commercialProposalPublishedAt?: string | null;
  hasUnseenCommercialProposal?: boolean;
  hasPublishedCommercialProposal?: boolean;
  publishedCommercialProposalVersion?: number | null;
  items: UserSourcingRequestListItemSummaryApi[];
};

export type UserSourcingRequestsListResponse = {
  items: UserSourcingRequestListItemApi[];
  total: number;
  page: number;
  limit: number;
};

export type UserSourcingRequestDetailApi = SourcingRequestCoreApi & {
  items: SourcingRequestItemApi[];
  attachments: SourcingRequestAttachmentApi[];
  unreadStaffChatCount?: number;
  latestCommercialProposal?: SourcingCommercialProposalApi | null;
  /** Все опубликованные КП, новые первыми. */
  publishedCommercialProposals?: SourcingCommercialProposalApi[];
};

export type AdminSourcingBucket = 'new' | 'active' | 'completed';

export type AdminSourcingRequestListItemSummaryApi = {
  id: string;
  name: string;
};

export type AdminSourcingRequestListItemApi = SourcingRequestCoreApi & {
  hasChatMessages?: boolean;
  unreadCustomerChatCount?: number;
  user: SourcingRequestUserApi;
  items: AdminSourcingRequestListItemSummaryApi[];
};

export type AdminSourcingRequestsListResponse = {
  items: AdminSourcingRequestListItemApi[];
  total: number;
  page: number;
  limit: number;
};

export type AdminSourcingRequestDetailApi = SourcingRequestCoreApi & {
  user: SourcingRequestUserApi;
  items: SourcingRequestItemApi[];
  attachments: SourcingRequestAttachmentApi[];
  product?: { id: string; slug: string; name: string } | null;
  variant?: { id: string; label: string | null } | null;
};

export type AdminSourcingStatusPatchResponse = Pick<
  AdminSourcingRequestDetailApi,
  'id' | 'status' | 'updatedAt'
>;
