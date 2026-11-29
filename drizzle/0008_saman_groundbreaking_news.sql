INSERT INTO posts (id,title,excerpt,category,status,published_at,body,content_type,source_key)
VALUES (
  (SELECT MAX(COALESCE(MAX(id),0),3)+1 FROM posts),
  'مراسم کلنگ‌زنی پروژه مجتمع صنفی سامان',
  'مراسم کلنگ‌زنی پروژه مجتمع صنفی سامان با حضور استاندار محترم استان مرکزی و هیئت همراه در ۷ آذر ۱۴۰۵ برگزار شد.',
  'رویداد پروژه',
  'published',
  '2026-11-28 08:00:00',
  'مراسم کلنگ‌زنی پروژه مجتمع صنفی سامان با حضور استاندار محترم استان مرکزی و هیئت همراه برگزار شد.

این مراسم در تاریخ ۷ آذر ۱۴۰۵ برگزار شد.',
  'news',
  'saman-groundbreaking-1405'
);
