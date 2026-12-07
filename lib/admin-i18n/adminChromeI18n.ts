import {
  adminNavLabel,
  type AdminDashboardLinkKey,
  type AdminNavLabelKey,
} from '@win-win/admin-sections';

export type AdminLocale = 'ru' | 'zh';

export const ADMIN_LOCALE_STORAGE_KEY = 'winwin-admin-locale';

/** Cookie для SSR: та же локаль, что и в сайдбаре, доступна в `getAdminLocale()` на сервере. */
export const ADMIN_LOCALE_COOKIE_NAME = 'winwin-admin-locale';

export const defaultAdminLocale: AdminLocale = 'ru';

/** Строка для `document.cookie` (Path=/admin). */
export function adminLocaleCookieString(locale: AdminLocale): string {
  const maxAge = 60 * 60 * 24 * 365;
  return `${ADMIN_LOCALE_COOKIE_NAME}=${locale}; Path=/admin; Max-Age=${maxAge}; SameSite=Lax`;
}

export function getNavLabel(locale: AdminLocale, labelKey: AdminNavLabelKey): string {
  return adminNavLabel(labelKey, locale);
}

export function adminBrandLine(locale: AdminLocale): string {
  return locale === 'zh' ? 'WIN-WIN · 管理面板' : 'WIN-WIN · АДМИН-ПАНЕЛЬ';
}

import { adminProductQaUnreadBadgeTitle } from '@/lib/admin-i18n/adminProductQaStaffToastI18n';

export function adminProductQaPendingBadgeTitle(locale: AdminLocale): string {
  return locale === 'zh' ? '待审核或待发布' : 'Ожидают модерации или публикации';
}

export function adminNavBadgeTitles(locale: AdminLocale) {
  const pick = (ru: string, zh: string) => (locale === 'zh' ? zh : ru);
  return {
    partnerApps: pick(
      'Необработанные заявки партнёров и переводы в структуру',
      '待处理合作申请与结构转移',
    ),
    ordersPending: pick('Заказы на согласование', '待审批订单'),
    sourcingPending: pick('Новые заявки на подбор', '新采购申请'),
    tourApplicationsPending: pick('Заявки на туры', '旅行申请'),
    tourReviewsPending: pick('Отзывы туров на модерации', '待审旅行评价'),
    ordersChatUnread: pick('Непрочитанные сообщения от клиента', '未读客户消息'),
    supportChatUnread: pick('Обращения, ожидающие ответа', '待回复咨询'),
    productQaUnread: adminProductQaUnreadBadgeTitle(locale),
    productQaPending: adminProductQaPendingBadgeTitle(locale),
  };
}

export function adminChromeStrings(locale: AdminLocale) {
  // Подписи кнопок: на русской раскладке «Русский» и «中文», на китайской — «俄语» и «中文».
  return {
    langHeading: locale === 'zh' ? '语言' : 'Язык',
    langBtnRu: locale === 'zh' ? '俄语' : 'Русский',
    langBtnZh: '中文',
    logout: locale === 'zh' ? '退出' : 'Выйти',
    /** aria-label для основного списка разделов в сайдбаре */
    navAria: locale === 'zh' ? '管理区' : 'Разделы админки',
    expandCollapseChevron: locale === 'zh' ? '展开或折叠' : 'Развернуть или свернуть',
  };
}

export function adminDashboardStrings(locale: AdminLocale) {
  const linkMeta = dashboardLinkMeta(locale);
  if (locale === 'zh') {
    return {
      title: '仪表板',
      lead: '',
      accessDenied: '无权访问此分区。',
      linkMeta,
    };
  }
  return {
    title: 'Дашборд',
    lead: '',
    accessDenied: 'Нет доступа к этому разделу.',
    linkMeta,
  };
}

function dashboardLinkMeta(locale: AdminLocale): Record<
  AdminDashboardLinkKey,
  { label: string; note: string }
> {
  if (locale === 'zh') {
    return {
      catalog: { label: adminNavLabel('catalog', 'zh'), note: '商品与类别' },
      brands: { label: adminNavLabel('brands', 'zh'), note: '网站上的品牌' },
      orders: { label: adminNavLabel('orders', 'zh'), note: '状态与单据' },
      support: { label: adminNavLabel('support', 'zh'), note: '站点咨询' },
      clients: { label: adminNavLabel('clients', 'zh'), note: '用户' },
      blog: { label: adminNavLabel('blog', 'zh'), note: '文章' },
      tours: { label: adminNavLabel('tours', 'zh'), note: '游学与展会' },
      referrals: { label: adminNavLabel('referrals', 'zh'), note: '推荐计划' },
      collections: { label: adminNavLabel('collections', 'zh'), note: '公开精选' },
      productSets: { label: adminNavLabel('productSets', 'zh'), note: '仅商品' },
    };
  }
  return {
    catalog: { label: adminNavLabel('catalog', 'ru'), note: 'Товары и категории' },
    brands: { label: adminNavLabel('brands', 'ru'), note: 'Бренды на сайте' },
    orders: { label: adminNavLabel('orders', 'ru'), note: 'Статусы и документы' },
    support: { label: adminNavLabel('support', 'ru'), note: 'Чат с сайта' },
    clients: { label: adminNavLabel('clients', 'ru'), note: 'Пользователи' },
    blog: { label: adminNavLabel('blog', 'ru'), note: 'Статьи' },
    tours: { label: adminNavLabel('tours', 'ru'), note: 'Туры и выставки' },
    referrals: { label: adminNavLabel('referrals', 'ru'), note: 'Программа' },
    collections: { label: adminNavLabel('collections', 'ru'), note: 'Публичные подборки' },
    productSets: { label: adminNavLabel('productSets', 'ru'), note: 'Только товары' },
  };
}

export function adminObjectsPageStrings(locale: AdminLocale) {
  if (locale === 'zh') {
    return {
      title: adminNavLabel('objects', 'zh'),
      compressLink: '在此压缩',
    };
  }
  return {
    title: adminNavLabel('objects', 'ru'),
    compressLink: 'Сжимать тут',
  };
}
