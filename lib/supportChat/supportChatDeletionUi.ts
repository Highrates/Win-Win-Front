import { isSupportChatMessageWithinDeleteWindow } from '@/lib/supportChat/constants';

export function computeSupportChatMessageDeletableInUi(opts: {
  variant: 'site' | 'admin';
  viewerSub: string | null;
  deleted: boolean;
  authorUserId: string | null;
  authorVisitorId: string | null;
  authorRole: 'CUSTOMER' | 'STAFF';
  createdAtIso: string;
}): boolean {
  const {
    variant,
    viewerSub,
    deleted,
    authorUserId,
    authorVisitorId,
    authorRole,
    createdAtIso,
  } = opts;
  if (deleted) return false;
  if (!isSupportChatMessageWithinDeleteWindow(createdAtIso)) return false;
  if (variant === 'admin') return true;
  if (authorRole !== 'CUSTOMER' || !viewerSub) return false;
  return (
    (authorUserId != null && authorUserId === viewerSub) ||
    (authorVisitorId != null && authorVisitorId === viewerSub)
  );
}
