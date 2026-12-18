export async function readSmsDeliveryResponse(response,{list=false}={}){
 if(response.status===401)throw Error('نشست مدیریت معتبر نیست یا منقضی شده است؛ دوباره وارد پنل مدیریت شوید.');
 if(response.status===403)throw Error('دسترسی به استعلام پیامک مجاز نیست؛ ورود مدیریت و نشانی دامنهٔ پنل را بررسی کنید.');
 if(response.status===404)throw Error('API استعلام روی این نسخهٔ سرور در دسترس نیست؛ دیپلوی نسخهٔ جدید را بررسی کنید.');
 if(!/application\/(?:[a-z0-9.-]+\+)?json\b/i.test(response.headers.get('content-type')||''))throw Error('سرور پاسخ JSON نداد (HTTP '+response.status+'). وضعیت دیپلوی و مسیر API را بررسی کنید.');
 let data;try{data=await response.json();}catch{throw Error('پاسخ API استعلام ناقص یا نامعتبر است؛ دوباره تلاش کنید.');}
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('ساختار پاسخ API استعلام معتبر نیست.');
 if(!response.ok||data.ok!==true){
 const messages={delivery_not_configured:'آدرس سرویس استعلام تنظیم نشده یا معتبر نیست؛ Secret با نام SMS_DELIVERY_STATUS_API_URL را بررسی کنید.',receipt_missing:'برای این پیامک رسید ارسال ثبت نشده است.',invalid_receipt:'رسید ذخیره‌شده برای استعلام معتبر نیست؛ این پیامک به بررسی پشتیبانی نیاز دارد.',too_many_attempts:'تعداد استعلام‌ها زیاد است؛ چند دقیقه بعد دوباره تلاش کنید.',delivery_schema_required:'ساختار دیتابیس گزارش پیامک به‌روز نیست؛ اجرای migration 0022 در دیپلوی باید بررسی شود.',delivery_storage_unavailable:'خواندن گزارش پیامک از دیتابیس ناموفق بود؛ لاگ سرور باید بررسی شود.',delivery_unavailable:'استعلام از ملی‌پیامک موفق نشد؛ اتصال سرور، آدرس سرویس و دسترسی پنل پیامکی را بررسی کنید.'};
 throw Error(messages[data.error]||'API استعلام درخواست را نپذیرفت (HTTP '+response.status+'). لاگ سرور را بررسی کنید.');
 }
 if(list&&(!Array.isArray(data.data)||typeof data.configured!=='boolean'||data.data.some(r=>!r||!['document','readiness'].includes(r.kind)||!['string','number'].includes(typeof r.id)||typeof r.username!=='string')))throw Error('فهرست گزارش پیامک ساختار معتبری ندارد؛ هم‌خوانی نسخهٔ سرور و پنل را بررسی کنید.');
 return data;
}
