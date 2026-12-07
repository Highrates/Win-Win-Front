import { adminBackendPath } from '@/lib/adminBackendFetch';

/**
 * Составной id персонального файла: вложение чата, файл заявки на подбор или документ заказа.
 * Совпадает с id в ленте /account/docs.
 */
export type PrivateFileRef = `chat:${string}` | `sourcing:${string}` | `order-doc:${string}`;

/**
 * Ссылка на файл через прокси с проверкой доступа.
 * `support` — visitor или user JWT через `/api/support-chat/files` (виджет обращений).
 */
export function privateFileHref(
  ref: PrivateFileRef,
  variant: 'account' | 'admin' | 'support' = 'account',
): string {
  const encoded = encodeURIComponent(ref);
  if (variant === 'admin') return adminBackendPath(`files/${encoded}`);
  if (variant === 'support') return `/api/support-chat/files/${encoded}`;
  return `/api/user/files/${encoded}`;
}

/** Атрибуты ссылки на файл: inline-типы открываются во вкладке, остальные скачиваются без пустой вкладки. */
export function privateFileLinkProps(inline: boolean): {
  target?: '_blank';
  rel?: string;
  download?: true;
} {
  return inline ? { target: '_blank', rel: 'noopener noreferrer' } : { download: true };
}
