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
  const status=()=>({ready,model,verifiedAt:checked.get(org)?.key===source.token&&checked.get(org)?.account===source.account?checked.get(org)?.at:undefined,cap:db.prepare('SELECT cap FROM ai_policy WHERE org=?').get(org)?.cap??0,
   used:db.prepare('SELECT n FROM ai_meter WHERE day=? AND org=?').get(day,org)?.n??0,
   history:history(),scopes:Object.fromEntries(scopeList.map(k=>[k,units[k]||'عمومی']))});
  if(req.method==='GET')return res.json(status());
  if(req.method!=='POST')return res.sendStatus(405);
  const {action,cap,scope,job}=req.body||{};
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
  const test=action==='test';
  if(test&&u.role!=='ceo')return res.sendStatus(403);
  if(!test&&(action!=='ask'||typeof job!=='string'||!Object.hasOwn(jobs,job)||!scopeList.includes(scope)))return res.sendStatus(400);
  const s=status();
  if(!ready||!s.cap)return res.sendStatus(503);
  const hit=s.history.find(h=>h.job===job&&h.scope===scope&&Date.now()-h.at<3600000);
  if(!test&&hit)return res.json({...s,reply:hit.reply,cached:true});
  if(s.used>=s.cap)return res.sendStatus(429);
  db.prepare('INSERT INTO ai_meter VALUES(?,?,1) ON CONFLICT(day,org) DO UPDATE SET n=n+1').run(day,org);
  active.add(id);
  try{
   const messages=test?[{role:'user',content:'Reply with OK only.'}]:[{role:'system',content:'پاسخ کوتاه فارسی، بدون نام و عدد ساختگی. حوزه '+s.scopes[scope]},{role:'user',content:jobs[job]}];
   const {reply,error}=await generate(source,messages,test);
   if(error){checked.delete(org);return res.sendStatus(error)}
   checked.set(org,{key:source.token,account:source.account,at:Date.now()});
   if(test)return res.json({...status(),tested:true});
   db.prepare('INSERT INTO ai_dialog(org,member,scope,job,reply,at) VALUES(?,?,?,?,?,?)').run(org,id,scope,job,reply,Date.now());
   db.prepare('DELETE FROM ai_dialog WHERE org=? AND member=? AND id NOT IN (SELECT id FROM ai_dialog WHERE org=? AND member=? ORDER BY id DESC LIMIT 20)').run(org,id,org,id);
   res.json({...status(),reply});
  }catch{checked.delete(org);res.sendStatus(503)}finally{active.delete(id)}
 });
}
