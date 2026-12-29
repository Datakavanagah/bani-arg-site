## سامان‌یار RC12 در /app
مسیر سازمانی جدید با همان سرویس Node و Volume فعلی اجرا می‌شود. نصب وابستگی‌ها باید lifecycle postinstall را اجرا کند تا samanyar/dist ساخته شود؛ در غیر این صورت Build برابر npm run postinstall باشد. سپس npm start ریشه اجرا شود. Node 24 و یک Replica و DATA_DIR پایدار حفظ شوند. ساخت خودکار دیتابیس مستقل طبق درخواست مالک فقط یک‌بار در نبود فایل انجام می‌شود؛ رمز در $DATA_DIR/samanyar/initial-admin.txt خصوصی است. جزئیات [راهنمای سامان‌یار](docs/SAMANYAR_APP.md) را بخوانید؛ اجرای Worker جای این استقرار را نمی‌گیرد.

## مدارک و پرداخت — نسخهٔ ۲۰۲۶-۱۲-۱۳
پرداخت جدید فقط پس از تأیید مدارک است. صف پیامک نتیجهٔ بررسی در migration افزایشی 0020 اضافه شده؛ ارسال تا دریافت و تأیید دو قالب مستقل غیرفعال است. راهنمای SMS_DOCUMENTS_API_URL (Secret سرویس Shared)، SMS_DOCUMENTS_APPROVED_TEMPLATE_ID، SMS_DOCUMENTS_REJECTED_TEMPLATE_ID و SMS_DOCUMENTS_ENABLED و متن‌های پیشنهادی در [یادداشت این نسخه](docs/RELEASE_20261213_DOCUMENT_PAYMENT_SMS.md) است. OTP و پیامک اعلام آمادگی جدا باقی‌اند؛ پیش از Deploy از DB/objects بکاپ بگیرید.

## اصلاحات جدید ۲۰۲۶-۱۲-۱۲: مدارک و حداقل شارژ

آخرین نسخه migration افزایشی 0016_document_resubmission.sql دارد؛ قبل از Deploy بکاپ SQLite و objects بگیرید. Node در شروع آن را اعمال می‌کند؛ Worker/D1 به اجرای migration نیاز دارد. حداقل شارژ طبق آخرین دستور مالک ۱۰٬۰۰۰ تومان است؛ سقف ۴۰۰ میلیون و قیمت مشاوره یک میلیون تومان باقی‌اند. تاریخچهٔ پایین مربوط به مراحل قبل است؛ برای رفتار فعلی docs/RELEASE_20261212_NOTIFICATIONS_DOCUMENTS.md را بخوانید.

# استقرار روی PaaS Node.js

## دیپلوی خودکار از GitHub با Webhook

طبق [مستند رسمی پارس‌پک](https://docs.parspack.com/paas/app-management/dev-automation/webhook/) این قابلیت برای اپلیکیشنی است که هنگام ایجاد به Git متصل شده باشد. مالک URL پنل همین برنامه را ارائه کرده است؛ در پیام پنل صریحاً Secret لازم نیست. تنظیم GitHub برای این اتصال Secret خالی، رویداد push و content type برابر JSON است؛ نتیجه ایجاد اتصال در گزارش اجرای چت ثبت می‌شود. Push موفق، دریافت Hook و Deploy موفق سه وضعیت متفاوت‌اند.

1. در برنامه موجود پارس‌پک، بخش «وب‌هوک» را باز کنید؛ فعال‌سازی و شاخه هدف `main` را ذخیره کنید.
2. Payload URL و در صورت ارائه Secret را از همان پنل بگیرید؛ این مقادیر را در کد، چت عمومی یا فایل مخزن نگذارید.
3. در مخزن `Datakavanagah/bani-arg-site` مسیر Settings > Webhooks > Add webhook، همان URL/Secret و content type مطابق پنل را وارد کنید؛ رویداد فقط **Just the push event** باشد.
4. یک انتشار کنترل‌شده را در Recent deliveries گیت‌هاب و نسخه/لاگ ساخت پارس‌پک بررسی کنید؛ صرف دریافت Webhook به معنای سالم بودن برنامه بعد از ساخت نیست.

Volume قبلی، `DATA_DIR`، Secrets و یک Replica را حفظ کنید؛ Webhook نباید دیتابیس/objects را از مخزن بازسازی یا reset کند. قبل از انتشار شامل migration بکاپ قابل‌بازیابی لازم است. اگر برنامه هنگام ساخت به Git متصل نبوده، راه تبدیل سرویس موجود را با پشتیبانی بررسی کنید؛ سرویس جدید را با دیتابیس خالی جای سرویس قبلی نگذارید. مستند Webhook وعده اجرای تست‌های GitHub قبل از هر Deploy نمی‌دهد؛ trigger مستقیم push را با فرایند CI شرطی اشتباه نگیرید.

## نسخه ۲۰۲۶-۱۲-۱۲: مهاجرت به اعلام آمادگی و کیف پول

قبل از Deploy از SQLite و objects بکاپ قابل‌بازیابی بگیرید؛ دیسک `/data` و یک Replica را حفظ کنید. migration جدید `0014_saman_participation_wallet.sql` افزایشی است و سوابق قدیمی را حذف نمی‌کند. در Node هنگام شروع اجرا می‌شود؛ برای Worker/D1 باید migration از روش همان محیط اعمال شود. از پاک‌کردن فایل DB، reset یا seed روی Production استفاده نکنید.

تنظیم زیبال قبلی حفظ شده است؛ `PAYMENT_REGISTRATION_PREPAY_TOMAN` دیگر صدور پیش‌پرداخت ثابت ایجاد نمی‌کند و مسیر قدیمی 410 می‌دهد. برای شارژ کیف پول، `PAYMENT_MAX_AMOUNT_RIAL` باید مطابق سقف پذیرنده و سیاست شما تعیین شود. مقدار نمونه قبلی ۱۰٬۰۰۰٬۰۰۰ ریال فقط ۱ میلیون تومان بود؛ برای واریز یک‌جای ۵۰ میلیون تومان حداقل ۵۰۰٬۰۰۰٬۰۰۰ ریال لازم است. افزایش سقف را در Secret/Environment سرور انجام دهید؛ کد سقف عملیاتی را خودکار بالا نمی‌برد. تا تست staging و پذیرنده واقعی، `PAYMENT_ENABLED=false` باقی بماند. تراکنش آزمایشی موجودی و امتیاز واقعی نمی‌سازد.

پیامک نهایی تا تأیید قالب غیرفعال بماند:

```dotenv
SMS_READINESS_ENABLED=false
SMS_READINESS_API_URL=
SMS_READINESS_TEMPLATE_ID=
```

بعد از تأیید متن درج‌شده در `INTEGRATIONS.md`، URL توکن‌دار سرویس Shared را به‌عنوان Secret و شناسه قالب را در محیط تنظیم و ارسال را فعال کنید. تنظیمات موجود OTP را عوض نکنید. اگر پیامک خطا داد، فرم/امضا/کد پیگیری باید همچنان در پروفایل باقی بمانند؛ sent تنها پذیرش ارسال است. برای نتیجه unknown سرویس را بررسی کنید و کورکورانه resend نکنید.

پیش از انتشار عمومی، یک پیش‌ثبت‌نام با امضای فرم، دریافت کد، یک شارژ کنترل‌شده توسط مالک، برگشت/Verify، یک credit در ledger و نمایش امتیاز/رتبه را بررسی کنید. هیچ پول واقعی از ابزار تست خودکار ارسال نمی‌شود. برداشت، انتقال، refund و تخصیص واحد در این نسخه وجود ندارند؛ این قابلیت‌ها به طراحی مستقل بعدی نیاز دارند. بکاپ شامل جداول ledger/declaration/outbox است، ولی فایل امضا/مدارک همچنان فقط با بکاپ objects/Volume حفظ می‌شود.

## تنظیمات پایه زیبال — با اصلاحات کیف پول در بخش بالا

قبل از مهاجرت، از SQLite با روش سازگار با WAL و از فایل‌های مدارک جداگانه بکاپ قابل‌بازیابی بگیرید. Node در شروع migration افزایشی `0013_zibal_invoices.sql` را یک بار و داخل تراکنش اجرا می‌کند؛ کاربران/تراکنش‌های قبلی حذف نمی‌شوند. در Worker/D1 مهاجرت را از فرایند migrations همان محیط اعمال کنید. Volume پایدار و یک Replica همچنان الزامی‌اند. Node اکنون `synchronous=FULL` دارد؛ این جای دیسک سالم و تست بازیابی بکاپ نیست.

متغیرهای غیرمحرمانه:

```dotenv
PAYMENT_PROVIDER=zibal
PAYMENT_ENABLED=false
PAYMENT_MODE=test
PAYMENT_CALLBACK_URL=https://bamarak.com/api/fukatis/payment/callback
PAYMENT_MAX_AMOUNT_RIAL=10000000
PAYMENT_REGISTRATION_PREPAY_TOMAN=
```

`ZIBAL_MERCHANT_ID` را در Secret محیط بگذارید. برای تست مقدار `zibal` با `PAYMENT_MODE=test`؛ برای واقعی مقدار پذیرنده تأییدشدهٔ خودتان با `PAYMENT_MODE=live`. هیچ مقدار واقعی را در Git نگذارید. کلیدهای قدیمی `PAYMENT_REQUEST_URL`، `PAYMENT_VERIFY_URL`، `PAYMENT_API_KEY` و `PAYMENT_MERCHANT_ID` در این آداپتور مصرف نمی‌شوند. تغییر فیلدهای قدیمی پنل سرویس‌ها نیز جای Secret زیبال را نمی‌گیرد.

سقف بالا ۱۰٬۰۰۰٬۰۰۰ **ریال** (۱٬۰۰۰٬۰۰۰ تومان) و مناسب محصول مشاوره است؛ سقف اقساط بزرگ‌تر را اپراتور صریحاً تعیین کند. `PAYMENT_REGISTRATION_PREPAY_TOMAN` در نسخه جاری بازنشسته است و پیش‌پرداخت ملک ایجاد نمی‌کند؛ خرید مشاوره و شارژ کیف پول مستقل‌اند.

ابتدا در محیط staging با دامنه و callback مطابق تنظیم پذیرنده تست کنید. Callback باید HTTPS و دقیقاً مسیر فوق باشد؛ آدرس لوکال برای بازگشت بانک مناسب نیست. برای آغاز تست صریحاً `PAYMENT_ENABLED=true` بگذارید؛ تراکنش تست صورتحساب واقعی را پرداخت‌شده نمی‌کند. پس از تأیید پذیرنده واقعی، mode/secret صحیح و سقف مصوب را تنظیم و یک پرداخت واقعی کنترل‌شده توسط مالک انجام دهید و Verify/مرجع/تسویه را بررسی کنید. در این تغییر هیچ پرداخت بانکی واقعی یا Deploy سرور انجام نشده است.

برای توقف ایجاد پرداخت جدید `PAYMENT_ENABLED=false` کافی است؛ mode، secret و callback قبلی را نگه دارید تا تراکنش‌های در جریان همچنان قابل استعلام باشند. تا تعیین تکلیف تراکنش‌های باز، پذیرنده/mode را عوض نکنید؛ آداپتور برای تراکنش متعلق به تنظیمات دیگر fail closed می‌کند. callback نامشخص را با استعلام پنل پیگیری کنید؛ تسویه از روی رسید کاربر یا querystring انجام نشود. صفحه `/api/integrations/status` و بخش مالی مدیر وضعیت تنظیم‌شده/فعال را بدون افشای Merchant نشان می‌دهند.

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

تنظیم متغیر به‌تنهایی کافی نیست. قبل از Deploy باید در پنل PaaS یک **Persistent Volume / Disk** بسازید و Mount Path آن را دقیقاً `/data` قرار دهید. سپس سه متغیر `DATA_DIR=/data`، `PERSISTENT_VOLUME_MOUNTED=true` و `PAAS_SINGLE_REPLICA=true` را ثبت کنید. مقدار `PERSISTENT_VOLUME_MOUNTED=true` را فقط بعد از مشاهده Mount فعال در پنل وارد کنید. از این نسخه به بعد، برنامه در حالت `NODE_ENV=production` بدون این تنظیمات اصلاً اجرا نمی‌شود تا به‌جای حذف خاموش اطلاعات، خطای واضح تنظیمات بدهد.

پس از استقرار، پاسخ `GET /api/health` باید شامل مقادیر زیر باشد:

```json
{
  "storage": "configured-data-dir",
  "durable_storage": true,
  "persistent_volume": "confirmed",
  "single_replica": "confirmed",
  "production_ready": true
}
```

اگر `durable_storage` یا `production_ready` برابر `false` بود، ثبت‌نام واقعی را شروع نکنید. اگر در نسخه فعلی هنوز کاربر یا فایل مهمی وجود دارد، **پیش از Deploy بعدی** ابتدا فایل‌های دیتابیس و پوشه `objects` را از کانتینر فعلی به Volume منتقل یا بکاپ کامل تهیه کنید؛ دیپلوی جدید نمی‌تواند داده‌ای را که کانتینر قبلی از قبل حذف کرده بازیابی کند.

## تعویض سرویس OTP به ملی‌پیامک

برای استفاده از OTP ملی‌پیامک، در پنل PaaS این متغیرها را تنظیم کنید:

```env
SMS_PROVIDER=melipayamak
SMS_API_URL=https://console.melipayamak.com/api/send/otp/TOKEN_NEW
SMS_API_KEY=
SMS_IR_TEMPLATE_ID=
```

`SMS_API_URL` باید همان آدرس کامل OTP پنل ملی‌پیامک باشد و توکن داخل آن قرار دارد؛ آن را در Secret/Environment پنل وارد کنید و هرگز در GitHub نگذارید. API ملی‌پیامک کد را خودش تولید می‌کند و برنامه کد برگشتی از `code` را برای اعتبارسنجی ذخیره می‌کند. پس از تعویض، با یک شماره آزمایشی ثبت‌نام کنید و کد واقعی پیامک‌شده را وارد کنید.

اگر PaaS دیسک پایدار ارائه نمی‌کند، این Runtime برای محیط Production مناسب نیست؛ زیرا دیتابیس و مدارک پس از Deploy مجدد از بین می‌روند.

فایل‌های زیر در `DATA_DIR` ساخته می‌شوند:

- `bani-arg.sqlite`: دیتابیس اصلی
- `bani-arg.sqlite-wal` و `bani-arg.sqlite-shm`: فایل‌های عملیاتی SQLite
- `objects/`: مدارک و لوگوهای آپلودشده

تصاویر شاخصی که مدیر از بخش محتوا بارگذاری می‌کند نیز در `objects/` ذخیره می‌شوند. بکاپ رمزنگاری‌شده داخل داشبورد شامل جدول‌های پایگاه داده است و محتوای فایل‌های `objects/` را در بر نمی‌گیرد؛ برای بازیابی تصاویر و مدارک باید از کل دیسک پایدار `DATA_DIR` هم نسخه پشتیبان تهیه و بازیابی آن را آزمایش کنید. در Cloudflare، فایل‌ها در KV ذخیره می‌شوند و بکاپ D1 به‌تنهایی فایل‌های KV را بازیابی نمی‌کند.

از کل `DATA_DIR` باید بکاپ منظم تهیه شود.

## تعداد Replica و IP واقعی

این Runtime از SQLite محلی استفاده می‌کند و باید فقط با **یک Replica** اجرا شود. در تنظیمات PaaS تعداد Pod/Replica را روی `1` ثابت کنید و متغیر زیر را ثبت کنید:

```text
PAAS_SINGLE_REPLICA=true
```

برای Rate Limit، نام هدر IP را فقط زمانی تنظیم کنید که Reverse Proxy سرویس آن هدر را بازنویسی می‌کند. نمونه متداول:

```text
TRUST_PROXY_IP_HEADER=x-forwarded-for
TRUST_PROXY_HOPS=1
```

اگر درباره رفتار Proxy مطمئن نیستید، این دو متغیر را خالی بگذارید؛ برنامه در این حالت آدرس اتصال مستقیم را استفاده می‌کند و هدر ارسالی کاربر را نمی‌پذیرد.

## متغیرهای محرمانه

مقادیر نمونه در `.env.paas.example` فهرست شده‌اند. مقدار واقعی فقط باید در بخش Config/Secret سرویس ثبت شود و نباید وارد Git شود.

برای فعال‌شدن ورود مرکز مدیریت (`/admin/login`) این سه مقدار باید در همان بخش ثبت شوند:

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `ADMIN_SESSION_SECRET`

برای ورود مدیر سامانه شهرک (`/shahrak/login/?admin=1`) این مقادیر لازم‌اند:

- `FUKATIS_ADMIN_USERNAME`
- `FUKATIS_ADMIN_PASSWORD_HASH`
- `ADMIN_SESSION_SECRET`

پیام «ورود مدیریت هنوز پیکربندی نشده است» یعنی `ADMIN_SESSION_SECRET` در محیط PaaS تعریف نشده است. این مقادیر نباید در GitHub یا فایل‌های عمومی قرار بگیرند؛ پس از افزودن آن‌ها، سرویس را Redeploy یا Restart کنید.

برای تولید Hash سازگار با سامانه شهرک در PowerShell از دستورهای زیر استفاده کنید؛ مقدار خروجی را در `FUKATIS_ADMIN_PASSWORD_HASH` قرار دهید:

```powershell
$env:PASSWORD_TO_HASH = "رمز-دلخواه-حداقل-۱۰-کاراکتر"
npm run hash:password
Remove-Item Env:PASSWORD_TO_HASH
```

برای هرکدام یک مقدار تصادفی مستقل با حداقل ۳۲ بایت تعریف کنید:

- `ADMIN_SESSION_SECRET`
- `FUKATIS_SESSION_SECRET`
- `OTP_SECRET`
- `RATE_LIMIT_SECRET`
- `INTEGRATIONS_ENCRYPTION_KEY`

تنظیمات پیامک و پرداخت فقط پس از انتخاب شرکت و بررسی مستندات رسمی آن شرکت وارد شوند.

Cron تعریف‌شده در `wrangler.toml` فقط روی Cloudflare Workers اجرا می‌شود. Runtime نود یک زمان‌بند داخلی نیز دارد که هر روز ساعت ۰۰:۳۰ UTC اجرا می‌شود و پس از Restart، اجرای ازدست‌رفته همان روز را جبران می‌کند. ثبت موفقیت روزانه در دیتابیس مانع ارسال تکراری توسط زمان‌بند داخلی، Cloudflare یا Scheduled Job بیرونی می‌شود. بکاپ زیرساختی خود ابرها از دیسک `/data` نیز باید جداگانه فعال بماند.

برای اجرای افزونه و مانیتورینگ بکاپ از طریق Scheduled Job بیرونی، مقدار تصادفی حداقل ۳۲ بایتی `BACKUP_CRON_SECRET` را در Secretها ثبت کنید و درخواست زیر را روزانه بفرستید. این Job اختیاری است و اگر بکاپ همان روز قبلاً موفق شده باشد، پاسخ موفق با `skipped: true` می‌دهد:

```text
POST https://bamarak.com/api/internal/daily-backup
Authorization: Bearer <BACKUP_CRON_SECRET>
```

این بکاپ ایمیلی فقط داده‌های ساختاریافته دیتابیس را شامل می‌شود. مدارک، امضاها و تصاویر داخل `DATA_DIR/objects` هستند؛ بنابراین بکاپ زیرساختی کل دیسک `/data` باید هم‌زمان فعال باشد و بازیابی هر دو بخش دوره‌ای آزمایش شود.

## بررسی قبل از انتشار

```bash
npm ci
npm run check:node
npm test
npm start
```

پس از اجرا، مسیرهای `/`، `/shahrak/` و `/api/health` باید پاسخ موفق برگردانند.
