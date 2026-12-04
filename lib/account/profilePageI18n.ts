const pick = <T,>(locale: 'ru' | 'zh', ru: T, zh: T): T => (locale === 'zh' ? zh : ru);

/** Тексты вкладки профиля и публикации страницы дизайнера. Язык ЛК — ru. */
export function profilePageStrings(locale: 'ru' | 'zh' = 'ru') {
  return {
    cityMissing: pick(locale, 'Город: Не указан', '城市：未填写'),
    servicesMissing: pick(locale, 'Услуги: Не указаны', '服务：未填写'),
    editProfile: pick(locale, 'Редактировать профиль', '编辑资料'),
    published: pick(locale, 'Опубликована', '已发布'),
    unpublished: pick(locale, 'Не опубликована', '未发布'),
    publishedOpenSettings: pick(locale, 'Страница опубликована — открыть настройки', '资料已发布 — 打开设置'),
    unpublishedOpenSettings: pick(
      locale,
      'Страница не опубликована — открыть настройки',
      '资料未发布 — 打开设置',
    ),
    applicationPending: pick(locale, 'Заявка на рассмотрении', '申请审核中'),
    applicationRejected: pick(locale, 'Заявка отклонена', '申请已拒绝'),
    becomePartner: pick(locale, 'Стать партнёром Wupapa', '成为 Wupapa 合作方'),
    requests: pick(locale, 'Запросы', '请求'),
    projectsCount: (n: number) => pick(locale, `Проектов: ${n}`, `项目：${n}`),
    likesCount: (n: number) => pick(locale, `Лайков: ${n}`, `赞：${n}`),
    editCollage: pick(locale, 'Редактировать коллаж обложки профиля', '编辑资料封面拼贴'),
    coverPrimaryAlt: pick(locale, 'Основное фото обложки', '封面主图'),
    coverSecondaryAlt: pick(locale, 'Второе фото обложки', '封面第二张图'),
    coverFromCase: pick(locale, 'На сайте подставим обложку кейса', '网站将使用案例封面'),
    addPrimaryPhoto: pick(locale, 'Добавьте основное фото', '请添加主图'),
    addCollage: pick(locale, 'Добавить коллаж обложки', '添加封面拼贴'),
    aboutSection: pick(locale, 'Подробнее о вас', '更多介绍'),
    editAbout: pick(locale, 'Редактировать раздел подробнее о вас', '编辑更多介绍'),
    publishSection: pick(locale, 'Публикация профиля на сайте', '在网站上发布资料'),
    publishTitle: pick(locale, 'Публикация профиля на сайте', '在网站上发布资料'),
    publishHelp: pick(
      locale,
      'Включите, если хотите, чтобы ваш профиль отображался на сайте в разделе «Дизайнеры».',
      '开启后，您的资料将显示在网站「设计师」栏目。',
    ),
    publicAddressLabel: pick(locale, 'Публичный адрес:', '公开地址：'),
    publishLabel: pick(locale, 'Опубликовать', '发布'),
    publishAria: pick(locale, 'Показывать страницу дизайнера на сайте', '在网站上显示设计师页面'),
    hiddenByAdmin: pick(locale, 'Скрыто администратором', '已被管理员隐藏'),
    saveError: pick(locale, 'Не удалось сохранить. Попробуйте позже.', '保存失败，请稍后再试。'),
  };
}
