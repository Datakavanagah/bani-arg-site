INSERT INTO posts (title, excerpt, body, category, content_type, status, source_key, published_at)
SELECT
  'آماده‌سازی پروژه مجتمع صنفی سامان',
  'گزارش ویدیویی از روند آماده‌سازی پروژه مجتمع صنفی سامان در ۲۱ آبان ۱۴۰۵.',
  'عملیات آماده‌سازی پروژه مجتمع صنفی سامان با هدف مهیاکردن بستر اجرای مراحل بعدی پروژه ادامه دارد.\n\nاین گزارش ویدیویی، بخشی از فعالیت‌های انجام‌شده در تاریخ ۲۱ آبان ۱۴۰۵ را نمایش می‌دهد.',
  'گزارش پیشرفت پروژه',
  'news',
  'published',
  'saman-site-preparation-1405-08-21',
  '2026-11-12 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM posts WHERE source_key = 'saman-site-preparation-1405-08-21');

--> statement-breakpoint

INSERT INTO posts (title, excerpt, body, category, content_type, status, source_key, published_at)
SELECT
  'خاک‌برداری مجتمع صنفی سامان',
  'گزارش ویدیویی دو بخشی از عملیات خاک‌برداری مجتمع صنفی سامان در ۲۸ آبان ۱۴۰۵.',
  'عملیات خاک‌برداری مجتمع صنفی سامان در ادامه آماده‌سازی زمین و اجرای برنامه عمرانی پروژه انجام شد.\n\nاین خبر شامل دو ویدیو از روند عملیات در تاریخ ۲۸ آبان ۱۴۰۵ است.',
  'گزارش پیشرفت پروژه',
  'news',
  'published',
  'saman-excavation-1405-08-28',
  '2026-11-19 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM posts WHERE source_key = 'saman-excavation-1405-08-28');
