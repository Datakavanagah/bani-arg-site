export const clock=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)?+x.slice(0,2)*60+ +x.slice(3):NaN;
export function span(entry,exit){
 const a=clock(entry),b=clock(exit);
 return b-a+(b<a?1440:0);
}
export function night(entry,minutes){
 const a=clock(entry);
 return [0,1440].reduce((n,i)=>n+Math.max(0,Math.min(a+minutes,i+360)-Math.max(i,a))+Math.max(0,Math.min(a+minutes,i+1440)-Math.max(i+1320,a)),0);
}
export function shifts(app,db,{audit,atomic,date,month,rows,profile}){
 db.exec(`CREATE TABLE IF NOT EXISTS shifts(org TEXT,member TEXT,start TEXT,label TEXT,entry TEXT,exit TEXT,rate REAL,PRIMARY KEY(org,member,start)) STRICT;
 CREATE TABLE IF NOT EXISTS quotas(org TEXT,member TEXT,year TEXT,minutes INTEGER,PRIMARY KEY(org,member,year)) STRICT;
 CREATE TABLE IF NOT EXISTS punches(org TEXT,member TEXT,start TEXT,entry TEXT,exit TEXT,PRIMARY KEY(org,member,start,entry,exit)) STRICT;`);
 const active=(o,id)=>rows(db,o,id).filter(f=>!['withdrawn','rejected'].includes(f.state));
 const plan=(p,d)=>db.prepare('SELECT * FROM shifts WHERE org=? AND member=? AND start<=? ORDER BY start DESC LIMIT 1').get(p.org,p.member,d);
 const duration=(p,d)=>{const s=plan(p,d);return s?span(s.entry,s.exit):p.shift};
 function balance(p,year){
 const quota=db.prepare('SELECT minutes FROM quotas WHERE org=? AND member=? AND year=?').get(p.org,p.member,year)?.minutes;
 let used=0,pending=0;
 for(const f of active(p.org,p.member))if([1,4].includes(f.hr.kind))for(const d of f.hr.days)if(month(d).startsWith(year+'/')){
 const n=f.hr.cost?.[d]??p.shift;
 if(f.state==='approved')used+=n;else pending+=n;
 }
 return {year,quota,used,pending};
 }
 function info(p){
 if(!p)return {};
 const args=[p.org,p.member];
 const years=new Set([month(Date.now()).slice(0,4),...db.prepare('SELECT year FROM quotas WHERE org=? AND member=?').all(...args).map(r=>r.year)]);
 return {plans:db.prepare('SELECT * FROM shifts WHERE org=? AND member=? ORDER BY start DESC').all(...args),
 balances:[...years].map(y=>balance(p,y)),
 punches:db.prepare('SELECT * FROM punches WHERE org=? AND member=? ORDER BY start DESC').all(...args).filter(r=>!active(...args).some(f=>f.hr.kind===0&&f.hr.start===r.start))};
 }
 app.post('/api/shifts',(req,res)=>{
 const u=res.locals.user,b=req.body;
 if(u.role!=='ceo')return res.sendStatus(403);
 const p=typeof b.member==='string'&&profile(db,u.org,b.member);
 if(!p)return res.sendStatus(400);
 const args=[u.org,p.member];
 if(b.action==='quota'){
 if(typeof b.year!=='string'||!/^14\d\d$/.test(b.year)||!Number.isInteger(b.minutes)||b.minutes<0||b.minutes>527040)return res.sendStatus(400);
 const a=balance(p,b.year);
 if(b.minutes<a.used+a.pending)return res.sendStatus(409);
 atomic(()=>{db.prepare('INSERT OR REPLACE INTO quotas VALUES(?,?,?,?)').run(...args,b.year,b.minutes);audit(u,'سهمیه مرخصی',p.member)});
 }else{
 if(!date(b.start)||b.start<p.start||typeof b.label!=='string'||!b.label.trim()||b.label.length>50||!(span(b.entry,b.exit)>0)||!Number.isFinite(b.rate)||b.rate<0||b.rate>300)return res.sendStatus(400);
 atomic(()=>{db.prepare('INSERT OR REPLACE INTO shifts VALUES(?,?,?,?,?,?,?)').run(...args,b.start,b.label,b.entry,b.exit,b.rate);audit(u,'شیفت کاری',p.member)});
 }
 res.sendStatus(204);
 });
 app.post('/api/punches',(req,res)=>{
 const u=res.locals.user,r=req.body.rows;
 if(u.role!=='ceo')return res.sendStatus(403);
 if(!Array.isArray(r)||!r.length||r.length>100)return res.sendStatus(400);
 const items=[];
 for(const a of r){
 if(!a||typeof a.code!=='string'||!date(a.start)||!(span(a.entry,a.exit)>0))return res.sendStatus(400);
 const p=db.prepare('SELECT * FROM personnel WHERE org=? AND code=?').get(u.org,a.code);
 if(!p||p.start>a.start)return res.sendStatus(400);
 items.push([u.org,p.member,a.start,a.entry,a.exit]);
 }
 let added=0;
 atomic(()=>{const q=db.prepare('INSERT OR IGNORE INTO punches VALUES(?,?,?,?,?)');for(const a of items)added+=q.run(...a).changes;audit(u,'ورود تردد',String(added))});
 res.json({added,duplicates:r.length-added});
 });
 return {plan,duration,info,balance,active};
}
