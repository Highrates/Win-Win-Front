import type { AccountOrderWorkCardProps } from '@/components/AccountOrders/AccountOrderWorkCard';
import { formatOrderDisplayId } from '@/lib/orders/formatOrderDisplayId';
import { CUSTOMER_IN_WORK_STATUSES, orderStatusLabel } from '@/lib/orders/orderStatus';
import { formatDesignerOwnExpectedBonusLabel, type OrderProgramPublic } from '@/lib/orderProgram/publicOrderProgram';
import { resolveMediaUrlForClient } from '@/lib/publicMediaUrl';
import { formatExpectedOrderTotal } from './formatExpectedOrderTotal';
import { kpDecisionNotice } from './orderNextStepHint';
import type { UserOrderListItemApi } from './types';

const COMPLETED_ORDER_CHAT_NOTICE = 'Переписка доступна 90 дней после завершения заказа';

function orderItemThumbSrcs(item: UserOrderListItemApi['items'][number]): string[] {
  const s = item.snapshot && typeof item.snapshot === 'object' ? (item.snapshot as Record<string, unknown>) : null;
  const urls: string[] = [];
  if (s && typeof s.imageUrl === 'string' && s.imageUrl.trim()) {
    urls.push(s.imageUrl.trim());
  }
  for (const img of item.product?.images ?? []) {
    if (typeof img.url === 'string' && img.url.trim()) urls.push(img.url.trim());
  }
  const unique = Array.from(new Set(urls));
  return unique.map((url) => resolveMediaUrlForClient(url));
}

function formatOrderDate(iso: string): string {
  try {
    const d = new Date(iso);
    const datePart = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' }).format(d);
    return `Заказ от ${datePart}`;
  } catch {
    return 'Заказ';
  }
}

function formatTotalRub(amount: string | number, currency: string): string {
  const n = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: currency || 'RUB',
    maximumFractionDigits: 0,
  }).format(n);
}

/** Заказы для вкладки «В работе» (не черновик, не завершён). */
export function filterInWorkOrders(orders: UserOrderListItemApi[]): UserOrderListItemApi[] {
  return orders.filter((o) => CUSTOMER_IN_WORK_STATUSES.has(o.status));
}

/** Самые свежие по `updatedAt` — первыми в списке (fallback на `createdAt`). */
export function sortUserOrdersByUpdatedDesc(orders: UserOrderListItemApi[]): UserOrderListItemApi[] {
  return [...orders].sort((a, b) => {
    const ua = a.updatedAt ? Date.parse(a.updatedAt) : NaN;
    const ub = b.updatedAt ? Date.parse(b.updatedAt) : NaN;
    const na = Number.isFinite(ua) ? ua : Date.parse(a.createdAt);
    const nb = Number.isFinite(ub) ? ub : Date.parse(b.createdAt);
    const fa = Number.isFinite(na) ? na : 0;
    const fb = Number.isFinite(nb) ? nb : 0;
    return fb - fa;
  });
}

export function mapUserOrderToWorkCard(
  order: UserOrderListItemApi,
  opts?: { onOpenDetails?: () => void; orderProgram?: OrderProgramPublic | null },
): AccountOrderWorkCardProps {
  const thumbs = order.items.flatMap(orderItemThumbSrcs);
  const skuCount = order.items.length;
  const shortNo = formatOrderDisplayId(order.id);

  const sumLabel =
    order.status === 'PENDING_APPROVAL' ? 'Ожидаемая сумма заказа' : 'Сумма';

  const etaRaw = order.commercialProposalDeliveryEta?.trim();
  const etaDisplay = etaRaw && etaRaw.length ? etaRaw : 'по согласованию';

  const kp = order.commercialProposalOffer;
  const offer =
    kp &&
    (kp.newTotalRub > 0 ||
      kp.oldTotalRub > 0 ||
      (kp.newTotalCny ?? 0) > 0 ||
      (kp.oldTotalCny ?? 0) > 0)
      ? (() => {
          const pct =
            kp.avgDiscountPercent != null ? Math.round(kp.avgDiscountPercent * 10) / 10 : null;
          const newR = Math.round(kp.newTotalRub * 100) / 100;
          const oldR = Math.round(kp.oldTotalRub * 100) / 100;
          const newC = Math.round((kp.newTotalCny ?? 0) * 100) / 100;
          const oldC = Math.round((kp.oldTotalCny ?? 0) * 100) / 100;
          const hasDiscount = (pct != null && pct > 0) || newR !== oldR || newC !== oldC;
          const formatMixed = (rub: number, cny: number) => {
            const parts: string[] = [];
            if (rub > 0) parts.push(formatTotalRub(rub, order.currency));
            if (cny > 0) parts.push(formatTotalRub(cny, 'CNY'));
            return parts.length ? parts.join(' + ') : formatExpectedOrderTotal(0, order.currency, order.items);
          };
          return {
            discountLabel: pct != null && pct > 0 ? `−${pct}%` : '—',
            finalPrice: formatMixed(kp.newTotalRub, kp.newTotalCny ?? 0),
            oldPrice: formatMixed(kp.oldTotalRub, kp.oldTotalCny ?? 0),
            expectedBonus: formatDesignerOwnExpectedBonusLabel(kp.newTotalRub, opts?.orderProgram),
            showDiscountStrip: hasDiscount,
          };
        })()
      : undefined;

  const metaRows = offer
    ? [
        { label: 'Номер', value: shortNo, valueTitle: order.id },
        { label: 'Позиций', value: String(skuCount) },
        { label: 'Срок доставки', value: etaDisplay },
      ]
    : [
        { label: 'Номер', value: shortNo, valueTitle: order.id },
        { label: 'Позиций', value: String(skuCount) },
        {
          label: sumLabel,
          value: formatExpectedOrderTotal(order.totalAmount, order.currency, order.items),
        },
      ];

  const canRespond = order.canRespondToCommercialProposal ?? false;
  const decision = order.customerKpDecision ?? null;
  const decisionNotice = kpDecisionNotice(canRespond, decision);

  return {
    orderId: order.id,
    statusLabel: orderStatusLabel(order.status, 'ru'),
    dateLine: formatOrderDate(order.createdAt),
    chatTitle: `Чат · ${shortNo}`,
    metaRows,
    productThumbSrcs: thumbs,
    hideMoreMenu: order.status === 'PENDING_APPROVAL',
    statusRejected: !canRespond && decision === 'REJECTED',
    statusNotice:
      order.status === 'COMPLETED'
        ? COMPLETED_ORDER_CHAT_NOTICE
        : decisionNotice,
    onOpenDetails: opts?.onOpenDetails,
    detailHref: opts?.onOpenDetails ? undefined : `/account/orders/${order.id}`,
    offer,
    staffUnreadCount: order.unreadStaffChatCount ?? 0,
    hasUnseenCommercialProposal: order.hasUnseenCommercialProposal ?? false,
    canRespondToCommercialProposal: canRespond,
    commercialProposalVersion: order.commercialProposalVersion ?? null,
    canDownloadCommercialProposalPdf:
      (order.commercialProposalVersion != null && order.commercialProposalVersion >= 1) ||
      Boolean(order.commercialProposalOffer),
  };
}
