import {credentials,generate,model} from './cloudflare.mjs';
const jobs={
 letter:'یک نامه اداری رسمی با جای‌خالی [گیرنده] و [موضوع] بنویس.',
 follow:'نامه پیگیری مصوبات جلسه با [موضوع] و درخواست اعلام نتیجه بنویس.',
 report:'ساختار گزارش هفتگی مدیرعامل شامل ریسک و تصمیم‌های لازم را پیشنهاد بده.',
 risk:'برای کاهش ریسک تأخیر پروژه سه اقدام قابل اندازه‌گیری پیشنهاد کن.',
 ideas:'سه پیشنهاد عملی برای بهبود بهره‌وری با شاخص سنجش بده.',
 english:'نامه رسمی انگلیسی برای درخواست جلسه درباره [موضوع] بنویس.'
};
export function copilot(app,db,units,provider){
 const checked=new Map();
 db.exec(`CREATE TABLE IF NOT EXISTS ai_policy(org TEXT PRIMARY KEY,cap INTEGER);
 CREATE TABLE IF NOT EXISTS ai_chat_policy(org TEXT PRIMARY KEY,enabled INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS ai_meter(day TEXT,org TEXT,n INTEGER,PRIMARY KEY(day,org));
 CREATE TABLE IF NOT EXISTS ai_dialog(id INTEGER PRIMARY KEY,org TEXT,member TEXT,scope TEXT,job TEXT,reply TEXT,at INTEGER);`);
 const active=new Set();
 app.all('/api/copilot',async(req,res)=>{
  const u=res.locals.user,{org,id}=u;
  if(!u.sections.includes('assistant')||req.get('X-Account')!==id)return res.sendStatus(403);
  res.set('Cache-Control','no-store');
  const source=provider??credentials();
  const ready=/^[\da-f]{32}$/i.test(source.account||'')&&!!source.token;
  const day=new Date().toISOString().slice(0,10);
  const scopeList=['general',...u.deputies];
  const history=()=>db.prepare('SELECT * FROM ai_dialog WHERE org=? AND member=? ORDER BY id DESC LIMIT 20').all(org,id).filter(v=>scopeList.includes(v.scope));
  const chatEnabled=()=>!!db.prepare('SELECT enabled FROM ai_chat_policy WHERE org=?').get(org)?.enabled;
  const status=()=>({ready,model,chatEnabled:chatEnabled(),verifiedAt:checked.get(org)?.key===source.token&&checked.get(org)?.account===source.account?checked.get(org)?.at:undefined,cap:db.prepare('SELECT cap FROM ai_policy WHERE org=?').get(org)?.cap??0,
   used:db.prepare('SELECT n FROM ai_meter WHERE day=? AND org=?').get(day,org)?.n??0,
   history:history(),scopes:Object.fromEntries(scopeList.map(k=>[k,units[k]||'عمومی']))});
  if(req.method==='GET')return res.json(status());
  if(req.method!=='POST')return res.sendStatus(405);
  const {action,cap,scope,job}=req.body||{};
  if(action==='chat-policy'){
   if(u.role!=='ceo')return res.sendStatus(403);
   if(typeof req.body.enabled!=='boolean')return res.sendStatus(400);
   db.prepare('INSERT OR REPLACE INTO ai_chat_policy VALUES(?,?)').run(org,Number(req.body.enabled));
   return res.json(status());
  }
  if(action==='policy'){
   if(u.role!=='ceo')return res.sendStatus(403);
   if(!Number.isInteger(cap)||cap<0||cap>100)return res.sendStatus(400);
   db.prepare('INSERT OR REPLACE INTO ai_policy VALUES(?,?)').run(org,cap);
   return res.json(status());
  }
  if(active.has(id))return res.sendStatus(409);
  if(action==='clear'){
   db.prepare('DELETE FROM ai_dialog WHERE org=? AND member=?').run(org,id);
   return res.json(status());
  }
  const test=action==='test',chat=action==='chat';
  const {question,turns=[]}=req.body||{};
  if(chat){
   if(!chatEnabled()||req.body.confirm!==true)return res.sendStatus(403);
   const valid=(text,max)=>typeof text==='string'&&text.trim().length>0&&text.length<=max;
   if(!valid(question,1800)||!Array.isArray(turns)||turns.length>3||
      !turns.every(t=>valid(t?.question,500)&&valid(t?.reply,700)))return res.sendStatus(400);
  }
  if(test&&u.role!=='ceo')return res.sendStatus(403);
  if(!test&&!chat&&(action!=='ask'||typeof job!=='string'||!Object.hasOwn(jobs,job)||!scopeList.includes(scope)))return res.sendStatus(400);
  const s=status();
  if(!ready||!s.cap)return res.sendStatus(503);
  const hit=s.history.find(h=>h.job===job&&h.scope===scope&&Date.now()-h.at<3600000);
  if(!test&&!chat&&hit)return res.json({...s,reply:hit.reply,cached:true});
  if(s.used>=s.cap)return res.sendStatus(429);
  db.prepare('INSERT INTO ai_meter VALUES(?,?,1) ON CONFLICT(day,org) DO UPDATE SET n=n+1').run(day,org);
  active.add(id);
  try{
   const messages=chat?[
    {role:'system',content:'دستیار سازمانی سامان‌یار هستی. به زبان کاربر و روشن پاسخ بده. فقط متن همین گفتگو را داری. دسترسی به سامانه، اسناد، ابزار یا امکان اجرای عملیات نداری. اطلاعات سازمان و اعداد را حدس نزن. رمز و اطلاعات حساس درخواست نکن. برای درخواست اداری، پیش‌نویس قابل بازبینی ارائه کن.'},
    ...turns.flatMap(t=>[{role:'user',content:t.question},{role:'assistant',content:t.reply}]),
    {role:'user',content:question.trim()}
   ]:test?[{role:'user',content:'Reply with OK only.'}]:[{role:'system',content:'پاسخ کوتاه فارسی، بدون نام و عدد ساختگی. حوزه '+s.scopes[scope]},{role:'user',content:jobs[job]}];
   const {reply,error}=await generate(source,messages,test);
   if(error){checked.delete(org);return res.sendStatus(error)}
   checked.set(org,{key:source.token,account:source.account,at:Date.now()});
   if(chat)return res.json({reply,used:s.used+1,cap:s.cap});
   if(test)return res.json({...status(),tested:true});
   db.prepare('INSERT INTO ai_dialog(org,member,scope,job,reply,at) VALUES(?,?,?,?,?,?)').run(org,id,scope,job,reply,Date.now());
   db.prepare('DELETE FROM ai_dialog WHERE org=? AND member=? AND id NOT IN (SELECT id FROM ai_dialog WHERE org=? AND member=? ORDER BY id DESC LIMIT 20)').run(org,id,org,id);
   res.json({...status(),reply});
  }catch{checked.delete(org);res.sendStatus(503)}finally{active.delete(id)}
 });
}
