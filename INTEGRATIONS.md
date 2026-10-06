# اتصال سرویس‌های تجاری

همه اتصال‌ها در نبود تنظیمات، به‌صورت امن غیرفعال می‌مانند. مقادیر محرمانه را در Git قرار ندهید و با `wrangler secret put` ثبت کنید.

## پیامک

آداپتور عمومی یک درخواست JSON با فیلدهای `receptor`، `sender`، `message` و `template` به `SMS_API_URL` می‌فرستد و کلید را در هدر `Authorization: Bearer` قرار می‌دهد. با تنظیم متغیرهای `SMS_*`، OTP شش‌رقمی ثبت‌نام و بازیابی رمز بدون تغییر کد فعال می‌شود.

## درگاه پرداخت

درخواست ایجاد پرداخت شامل `merchant_id`، `amount`، `callback_url`، `description` و `mobile` است. پاسخ باید `authority` یا `token` و همچنین `payment_url` یا `url` داشته باشد. پاسخ verify باید `verified` یا `success` برگرداند؛ قالب‌های رایج `data.code=100` نیز پشتیبانی می‌شوند.

## اینماد

پس از صدور نماد، URL تصویر و صفحه اعتبارسنجی را در `ENAMAD_LOGO_URL` و `ENAMAD_VERIFY_URL` قرار دهید. وضعیت سه سرویس از `/api/integrations/status` قابل بررسی است.
