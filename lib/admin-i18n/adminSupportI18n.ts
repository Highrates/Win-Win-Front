import type { AdminLocale } from '@/lib/admin-i18n/adminChromeI18n';

const pick = <T,>(locale: AdminLocale, ru: T, zh: T): T => (locale === 'zh' ? zh : ru);

export function adminSupportStrings(locale: AdminLocale) {
  return {
    title: pick(locale, 'Обращения', '咨询'),
    statusAria: pick(locale, 'Статус', '状态'),
    statusOpen: pick(locale, 'Открытые', '未关闭'),
    statusClosed: pick(locale, 'Закрытые', '已关闭'),
    statusAll: pick(locale, 'Все', '全部'),
    assigneeAria: pick(locale, 'Ответственный', '负责人'),
    assigneeAll: pick(locale, 'Все', '全部'),
    assigneeMine: pick(locale, 'Мои', '我的'),
    assigneeUnassigned: pick(locale, 'Без ответственного', '未分配'),
    searchPlaceholder: pick(locale, 'Поиск…', '搜索…'),
    searchAria: pick(locale, 'Поиск', '搜索'),
    listRefreshing: pick(locale, 'Обновление…', '刷新中…'),
    listLoadError: pick(locale, 'Не удалось загрузить', '无法加载'),
    noName: pick(locale, 'Без имени', '未留名'),
    needsReplyTitle: pick(locale, 'Нужен ответ', '待回复'),
    emptyPreview: pick(locale, '—', '—'),
    emailMissing: pick(locale, 'Email не указан', '未填写邮箱'),
    userLabel: pick(locale, 'Пользователь', '用户'),
    guestLabel: pick(locale, 'Гость', '访客'),
    pageLabel: pick(locale, 'Страница', '页面'),
    statusLabel: pick(locale, 'Статус', '状态'),
    statusOpenWord: pick(locale, 'открыто', '开启'),
    statusClosedWord: pick(locale, 'закрыто', '已关闭'),
    unassignedWord: pick(locale, 'без ответственного', '未分配'),
    assignMe: pick(locale, 'Назначить на себя', '指派给我'),
    unassign: pick(locale, 'Снять', '取消指派'),
    close: pick(locale, 'Закрыть', '关闭'),
    reopen: pick(locale, 'Открыть снова', '重新打开'),
    erase: pick(locale, 'Удалить обращение', '删除咨询'),
    eraseConfirm: pick(
      locale,
      'Удалить обращение и все вложения безвозвратно? Это действие для GDPR/очистки.',
      '将永久删除该咨询及全部附件。此操作用于 GDPR/清理，不可撤销。',
    ),
    eraseBusy: pick(locale, 'Удаление…', '删除中…'),
    eraseError: pick(locale, 'Не удалось удалить обращение', '无法删除咨询'),
    threadTitle: pick(locale, 'Диалог', '对话'),
    emptyThread: pick(locale, 'Выберите обращение слева', '请选择左侧咨询'),
    threadMissing: pick(
      locale,
      'Обращение не найдено или недоступно',
      '未找到该咨询或无权查看',
    ),
    backToList: pick(locale, 'К списку', '返回列表'),
    messageEmpty: pick(locale, 'Нет сообщений', '暂无消息'),
    loadOlder: pick(locale, 'Показать раньше', '显示更早'),
  };
}
