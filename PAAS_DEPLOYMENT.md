# استقرار روی PaaS Node.js

پروژه دو Runtime مستقل دارد:

- Cloudflare Workers از `dist/server/index.js` و `wrangler.toml` استفاده می‌کند.
- PaaS Node.js از `runtime/node-server.mjs` و دستور `npm start` استفاده می‌کند.

## تنظیمات برنامه

- Runtime: Node.js 24 یا جدیدتر
- Install command: `npm ci`
- Start command: `npm start`
- Health check: `/api/health`
- Port: متغیر `PORT` که PaaS تعیین می‌کند

## دیسک پایدار

Runtime نود از SQLite و فایل‌سیستم محلی برای مدارک استفاده می‌کند. متغیر `DATA_DIR` باید به مسیر یک دیسک پایدار PaaS اشاره کند؛ نمونه:

```text
DATA_DIR=/data
```

اگر PaaS دیسک پایدار ارائه نمی‌کند، این Runtime برای محیط Production مناسب نیست؛ زیرا دیتابیس و مدارک پس از Deploy مجدد از بین می‌روند.

فایل‌های زیر در `DATA_DIR` ساخته می‌شوند:

- `bani-arg.sqlite`: دیتابیس اصلی
- `bani-arg.sqlite-wal` و `bani-arg.sqlite-shm`: فایل‌های عملیاتی SQLite
- `objects/`: مدارک و لوگوهای آپلودشده

از کل `DATA_DIR` باید بکاپ منظم تهیه شود.

## متغیرهای محرمانه

مقادیر نمونه در `.env.paas.example` فهرست شده‌اند. مقدار واقعی فقط باید در بخش Config/Secret سرویس ثبت شود و نباید وارد Git شود.

برای هرکدام یک مقدار تصادفی مستقل با حداقل ۳۲ بایت تعریف کنید:

- `ADMIN_SESSION_SECRET`
- `FUKATIS_SESSION_SECRET`
- `FUKATIS_ADMIN_SESSION_SECRET`
- `OTP_SECRET`
- `RATE_LIMIT_SECRET`
- `INTEGRATIONS_ENCRYPTION_KEY`

تنظیمات پیامک و پرداخت فقط پس از انتخاب شرکت و بررسی مستندات رسمی آن شرکت وارد شوند.

Cron تعریف‌شده در `wrangler.toml` فقط روی Cloudflare Workers اجرا می‌شود. اگر نسخه اصلی روی PaaS ابرهاست، برای اجرای روزانه بکاپ باید Scheduled Job خود PaaS را به Worker منتقل کنید یا یک زمان‌بند خارجی معتبر داشته باشید؛ اجرای هم‌زمان با قفل دیتابیس کنترل می‌شود. بکاپ زیرساختی خود ابرها از دیسک `/data` نیز باید جداگانه فعال بماند.

## بررسی قبل از انتشار

```bash
npm ci
npm run check:node
npm test
npm start
```

پس از اجرا، مسیرهای `/`، `/shahrak/` و `/api/health` باید پاسخ موفق برگردانند.
