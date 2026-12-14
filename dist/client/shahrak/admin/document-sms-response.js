export async function readDocumentSmsResponse(response){
 if(response.status===401||response.status===403)throw Error('نشست مدیریت منقضی شده یا دسترسی کافی نیست؛ دوباره وارد پنل شوید.');
 if(!/application\/(?:[a-z0-9.-]+\+)?json\b/i.test(response.headers.get('content-type')||''))throw Error('سرور به درخواست پیامک پاسخ JSON نداد (HTTP '+response.status+'). وضعیت دیپلوی و مسیر API را بررسی کنید.');
 let data;try{data=await response.json();}catch{throw Error('پاسخ API پیامک ناقص یا نامعتبر است؛ دوباره تلاش کنید.');}
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('ساختار پاسخ API پیامک معتبر نیست.');
 if(!response.ok||data.ok!==true)throw Error(data.error==='too_many_attempts'?'درخواست‌ها زیاد است؛ کمی بعد تلاش کنید.':'API پیامک درخواست را نپذیرفت (HTTP '+response.status+').');
 return data;
}
