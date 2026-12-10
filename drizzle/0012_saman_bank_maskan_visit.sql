INSERT INTO posts (title, excerpt, body, category, content_type, status, source_key, image_key, published_at)
SELECT
  'بازدید معاون بانک مسکن از سایت مجتمع صنفی سامان',
  'گزارش ویدیویی بازدید معاون بانک مسکن از سایت مجتمع صنفی سامان در ۱۸ آذر ۱۴۰۵.',
  'در تاریخ ۱۸ آذر ۱۴۰۵، معاون بانک مسکن از سایت مجتمع صنفی سامان بازدید کرد.

ویدیوی این بازدید در ادامه قابل مشاهده است.',
  'اخبار پروژه', 'news', 'published',
  'saman-bank-maskan-visit-1405-09-18',
  '/assets/saman-bank-maskan-visit-1405-09-18.webp',
  '2026-12-09 08:00:00'
WHERE NOT EXISTS (SELECT 1 FROM posts WHERE source_key='saman-bank-maskan-visit-1405-09-18');

--> statement-breakpoint

-- Only replace the bundled image, never an administrator's uploaded cover.
UPDATE posts SET image_key='/assets/saman-karafarin-agreement.webp'
WHERE source_key='saman-karafarin-agreement' AND image_key='/assets/saman-karafarin-agreement.png';
