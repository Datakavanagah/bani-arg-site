export const PROJECT_UNITS=200;
export const DECLARATION_VERSION='saman-readiness-2026-12-12-v2';
export const DECLARATION_BODY='اینجانب با تأیید صحت اطلاعات و مدارک ثبت‌شده، آمادگی خود را برای مشارکت در پروژه مجتمع صنفی سامان اعلام می‌کنم. ثبت این فرم پیش‌ثبت‌نام و اعلام آمادگی است و به‌تنهایی به معنای خرید، رزرو یا تخصیص واحد مشخص نیست. تخصیص واحد در مراحل بعد، بر اساس ضوابط اعلام‌شده پروژه، واریزی‌های تأییدشده و امتیاز مشارکت بررسی می‌شود. از خرید الزامی خدمات مشاوره‌ای به مبلغ ۱٬۰۰۰٬۰۰۰ تومان، مستقل از موجودی کیف پول، مطلع هستم. نام، امتیاز مشارکت و موجودی تأییدشده کیف پول من در رتبه‌بندی برای اعضای واردشده قابل مشاهده است؛ شماره تماس، کد ملی و مدارک هویتی در این فهرست منتشر نمی‌شوند. برداشت آنلاین در این نسخه فعال نیست. امضای زیر مربوط به همین نسخه از فرم اعلام آمادگی است.';
export const READINESS_MESSAGE='متقاضی گرامی فرم اعلام آمادگی مشارکت شما در پروژه صنفی سامان ثبت گردید .\nکدپیگیری:';
export const POINT_RIAL_DAY=500000000n*86400n;
export const WALLET_LIMIT_RIAL=100000000000000;
export const walletEligible=u=>Boolean(!u?.archived_at&&u?.verified_at&&u?.signed_at&&u?.document_review_status==='approved')&&['completed','reviewing','approved'].includes(u.status);

// Exact integer Rial-seconds; decimal rendering never changes ranking or balances.
export function scoreWallet(entries,now=Math.floor(Date.now()/1000)){
  let balance=0n,weighted=0n;
  for(const entry of entries){const amount=BigInt(entry.amount_rial);balance+=amount;weighted+=amount*BigInt(Math.max(0,now-Number(entry.created_at_epoch)));}
  const scaled=weighted*1000000n/POINT_RIAL_DAY;
  return {balance_rial:Number(balance),points:`${scaled/1000000n}.${String(scaled%1000000n).padStart(6,'0')}`,weighted};
}
export const APPROVED_READINESS_TEMPLATE_ID=615349;
const readinessTemplateId=env=>env.SMS_READINESS_TEMPLATE_ID===undefined||env.SMS_READINESS_TEMPLATE_ID===''?APPROVED_READINESS_TEMPLATE_ID:env.SMS_READINESS_TEMPLATE_ID;
export function readinessSmsConfigured(env){return /^https:\/\/console\.melipayamak\.com\/api\/send\/shared\/[A-Za-z0-9]+$/.test(String(env.SMS_READINESS_API_URL||''))&&/^[1-9]\d*$/.test(String(readinessTemplateId(env)))&&Number(readinessTemplateId(env))<=2147483647&&env.SMS_READINESS_ENABLED==='true';}
export async function sendReadinessSms(env,user,{fetcher=fetch}={}){
  const db=env.DB;
  await db.prepare("UPDATE readiness_sms_outbox SET state='unknown',error_code='delivery_unknown',lock_token='',lock_until=0 WHERE registration_id=? AND state='sending' AND lock_until<?").bind(user.id,Math.floor(Date.now()/1000)).run();
  const previous=await db.prepare('SELECT state FROM readiness_sms_outbox WHERE registration_id=?').bind(user.id).first();
  if(!previous||['sent','unknown','sending'].includes(previous.state))return previous?.state||'pending';
  if(!readinessSmsConfigured(env))return previous.state;
  const token=crypto.randomUUID(),now=Math.floor(Date.now()/1000);
  const claim=await db.prepare("UPDATE readiness_sms_outbox SET state='sending',attempts=attempts+1,lock_token=?,lock_until=?,updated_at=CURRENT_TIMESTAMP WHERE registration_id=? AND state IN ('pending','failed') AND lock_until<?").bind(token,now+90,user.id,now).run();
  if(!Number(claim.meta?.changes))return (await db.prepare('SELECT state FROM readiness_sms_outbox WHERE registration_id=?').bind(user.id).first())?.state||'pending';
  let state='unknown',error='delivery_unknown',reference='';
  try{
    const r=await fetcher(env.SMS_READINESS_API_URL,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'content-type':'application/json'},body:JSON.stringify({to:user.phone,bodyId:Number(readinessTemplateId(env)),args:[user.tracking_code]})});
    const body=await r.json();
    if(r.ok&&((typeof body.recId==='string'&&/^[1-9]\d{0,30}$/.test(body.recId))||(Number.isSafeInteger(body.recId)&&body.recId>0))){state='sent';error='';reference=String(body.recId);}
    else if(r.status>=400&&r.status<500){state='failed';error='provider_rejected';}
  }catch{}
  await db.prepare("UPDATE readiness_sms_outbox SET state=?,error_code=?,provider_reference=?,sent_at=CASE WHEN ?='sent' THEN CURRENT_TIMESTAMP ELSE sent_at END,lock_token='',lock_until=0,updated_at=CURRENT_TIMESTAMP WHERE registration_id=? AND lock_token=?").bind(state,error,reference,state,user.id,token).run();
  return state;
}

export async function participationSummary(db,user,now=Math.floor(Date.now()/1000)){
  await db.prepare("UPDATE readiness_sms_outbox SET state='unknown',error_code='delivery_unknown',lock_token='',lock_until=0 WHERE registration_id=? AND state='sending' AND lock_until<?").bind(user.id,now).run();
  const [declaration,message,entries]=await Promise.all([
    db.prepare('SELECT version,body,accepted_at FROM participation_declarations WHERE registration_id=?').bind(user.id).first(),
    db.prepare('SELECT state,error_code,sent_at,attempts FROM readiness_sms_outbox WHERE registration_id=?').bind(user.id).first(),
    db.prepare('SELECT amount_rial,created_at_epoch,created_at,payment_transaction_id,kind,reason FROM wallet_entries WHERE registration_id=? ORDER BY created_at_epoch DESC,id DESC LIMIT 100').bind(user.id).all()
  ]);
  // All credits are aggregated for the balance/score; only history is paginated.
  const all=await db.prepare('SELECT amount_rial,created_at_epoch FROM wallet_entries WHERE registration_id=?').bind(user.id).all();
  const {weighted,...wallet}=scoreWallet(all.results||[],now);
  return {declaration,sms:message||null,wallet:{...wallet,history:entries.results||[],score_per_toman_day:50000000,as_of:now,rule:'amount_time_fractional',withdrawals_available:false}};
}

export async function leaderboard(db,user,{offset=0,limit=10,now=Math.floor(Date.now()/1000)}={}){
  const all=await db.prepare("SELECT w.registration_id,w.amount_rial,w.created_at_epoch,r.full_name FROM wallet_entries w JOIN fukatis_registrations r ON r.id=w.registration_id WHERE r.archived_at IS NULL AND r.status IN ('completed','reviewing','approved') ORDER BY w.id").all();
  const grouped=new Map();
  for(const e of all.results||[]){if(!grouped.has(e.registration_id))grouped.set(e.registration_id,{id:e.registration_id,name:e.full_name,entries:[]});grouped.get(e.registration_id).entries.push(e);}
  const ranked=[...grouped.values()].map(g=>({...g,...scoreWallet(g.entries,now)})).sort((a,b)=>a.weighted===b.weighted?a.id-b.id:a.weighted>b.weighted?-1:1);
  const me=ranked.findIndex(r=>r.id===user.id);
  return {total:ranked.length,own_rank:me<0?null:me+1,offset,limit,as_of:now,data:ranked.slice(offset,offset+limit).map((r,index)=>({rank:offset+index+1,name:r.name,points:r.points,balance_rial:r.balance_rial,is_self:r.id===user.id}))};
}
