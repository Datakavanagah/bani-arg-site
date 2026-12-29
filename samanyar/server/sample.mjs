import {randomUUID,randomBytes,createHash} from 'node:crypto';
export function seed(db,details){
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now());
 db.prepare('UPDATE organizations SET name=? WHERE id=?').run('بانی ارگ مشاغل · دمو','a');
 db.prepare('INSERT INTO meetings VALUES(?,?,?,?,?,?,?,?,?)').run('sample-meeting','a','ceoA','هماهنگی پروژه‌ها',day,'10:00','سالن جلسات','بررسی برنامه اجرایی',JSON.stringify(['ceoA','leadA']));
 db.prepare('INSERT INTO tickets VALUES(?,?,?,?,?,?,?,?)').run('sample-ticket','a','عملیات','expertA','تأیید خرید تجهیزات کارگاه','بررسی پیشنهاد خرید','final',JSON.stringify([{actor:'expertA',stage:'review',at:Date.now()}]));
 for(const [key,title,percent] of [['technology','زیرساخت ارتباطی',64],['commercial','توسعه بازار',42],['technical','توسعه مجتمع تجاری',81]]){
  db.prepare('INSERT INTO projects(id,org,title,progress,details) VALUES(?,?,?,?,?)').run(randomUUID(),'a',title,percent,JSON.stringify({...details(key,'مدیر نمونه',25000,'تهران'),isStrategic:true}));
 }
 for(const [key,kind,title,fields] of [
  ['technical','hse','ایمنی کارگاه',{party:'طبقه دوم',level:'زیاد',action:'کنترل حفاظ'}],
  ['commercial','opportunities','توسعه بازار',{party:'شرکت نمونه',amount:1200,percent:65}],
  ['legal','contracts','پیمان نگهداری',{party:'گروه نمونه',amount:400,ref:'C-001'}]
 ])db.prepare('INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project) VALUES(?,?,?,?,?,?,?,?,0,1,?,?)').run(randomUUID(),'a',key,kind,title,day,'ceoA',JSON.stringify(fields),JSON.stringify([{actor:'ceoA',at:Date.now(),step:0,note:''}]),'p1');
}
export function enter(db,cookie,options,ttl,sessionKey){
 return (req,res)=>{
  const token=randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessions WHERE hash=? OR expiry<=?').run(sessionKey(req),Date.now());
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(createHash('sha256').update(token).digest('hex'),'ceoA',Date.now()+ttl);
  res.cookie(cookie,token,{...options,maxAge:ttl}).sendStatus(204);
 };
}
