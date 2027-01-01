import {TOTP,Secret} from 'otpauth';
import QRCode from 'qrcode';
import {randomBytes,timingSafeEqual,scrypt,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const hash=v=>createHash('sha256').update(v).digest('hex');
const device=(id,key)=>new TOTP({issuer:'Samanyar',label:id,secret:Secret.fromBase32(key),period:30,digits:6});
const deferLimit=15;
export function deferred(db,id,sid){
 return !!db.prepare('SELECT 1 FROM factor_deferrals WHERE member=? AND sid=?').get(id,sid);
}
export function factors(app,db,sessionKey,sample){
 db.exec(`CREATE TABLE IF NOT EXISTS factors(member TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,secret TEXT NOT NULL,last INTEGER NOT NULL,recovery TEXT NOT NULL) STRICT`);
 db.exec(`CREATE TABLE IF NOT EXISTS factor_deferrals(
   member TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
   sid TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(member,sid)
 ) STRICT`);
 const left=id=>Math.max(0,deferLimit-db.prepare('SELECT count(*) n FROM factor_deferrals WHERE member=?').get(id).n);
 const pending=new Map(),limits=new Map();
 const read=db.prepare('SELECT * FROM factors WHERE member=?');
 function consume(row,token){
  if(typeof token!=='string')return false;
  const code=token.trim().toUpperCase();
  if(/^[0-9A-F]{20}$/.test(code)){
   const list=JSON.parse(row.recovery),i=list.indexOf(hash(code));
   if(i<0)return false;
   list.splice(i,1);
   return db.prepare('UPDATE factors SET recovery=? WHERE member=? AND recovery=?').run(JSON.stringify(list),row.member,row.recovery).changes===1;
  }
  if(!/^\d{6}$/.test(code))return false;
  const now=Date.now(),offset=device(row.member,row.secret).validate({token:code,window:1,timestamp:now});
  if(offset===null)return false;
  const tick=Math.floor(now/30000)+offset;
  return db.prepare('UPDATE factors SET last=? WHERE member=? AND last<?').run(tick,row.member,tick).changes===1;
 }
 app.get('/api/factor',(req,res)=>{
  const row=read.get(res.locals.user.id);
  res.json({required:res.locals.required,deferrals:res.locals.required&&!row?left(res.locals.user.id):0,enabled:!!row,remaining:row?JSON.parse(row.recovery).length:0});
 });
 app.post('/api/factor',async(req,res)=>{
  if(sample)return res.sendStatus(403);
  const id=res.locals.user.id,{action,password,token}=req.body??{};
  const sid=sessionKey(req),now=Date.now();
  let limit=limits.get(id);
  if(!limit||limit.until<=now)limits.set(id,limit={until:now+60000,count:0});
  if(++limit.count>8)return res.sendStatus(429);
  if(action==='defer'){
   if(!res.locals.required||read.get(id))return res.sendStatus(403);
   if(deferred(db,id,sid))return res.json({deferrals:left(id)});
   db.exec('BEGIN IMMEDIATE');
   try{
    if(!left(id)){db.exec('ROLLBACK');return res.sendStatus(409)}
    db.prepare('INSERT INTO factor_deferrals VALUES(?,?,?)').run(id,sid,now);
    db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(res.locals.user.org,id,'تعویق راه‌اندازی ورود دومرحله‌ای',String(left(id)),now);
    db.exec('COMMIT');
   }catch(error){db.exec('ROLLBACK');throw error}
   if(pending.get(id)?.sid===sid)pending.delete(id);
   return res.json({deferrals:left(id)});
  }
  if(action==='disable'&&res.locals.required)return res.sendStatus(403);
  if(action==='confirm'){
   const setup=pending.get(id);
   if(!setup||setup.sid!==sid||setup.until<now||read.get(id))return res.sendStatus(409);
   const delta=typeof token==='string'&&/^\d{6}$/.test(token)?device(id,setup.key).validate({token,window:1,timestamp:now}):null;
   if(delta===null)return res.sendStatus(422);
   const codes=Array.from({length:8},()=>randomBytes(10).toString('hex').toUpperCase());
   db.prepare('INSERT INTO factors VALUES(?,?,?,?)').run(id,setup.key,Math.floor(now/30000)+delta,JSON.stringify(codes.map(hash)));
   db.prepare('INSERT INTO events VALUES(?,?,?,?,?)').run(res.locals.user.org,id,'فعال‌سازی ورود دومرحله‌ای','',now);
   pending.delete(id);
   db.prepare('DELETE FROM sessions WHERE member=? AND hash<>?').run(id,sid);
   return res.json({codes});
  }
  if(typeof password!=='string'||!password||password.length>256)return res.sendStatus(400);
  const c=db.prepare('SELECT salt,digest FROM credentials WHERE member=?').get(id);
  if(!c||!timingSafeEqual(c.digest,await derive(password,c.salt,64))||!db.prepare('SELECT 1 FROM sessions WHERE member=? AND hash=? AND expiry>?').get(id,sid,Date.now()))return res.sendStatus(403);
  const row=read.get(id);
  if(action==='disable'&&row){
    if(!consume(row,token))return res.sendStatus(422);
    db.prepare('DELETE FROM factors WHERE member=?').run(id);
    db.prepare('DELETE FROM sessions WHERE member=? AND hash<>?').run(id,sid);
    return res.json({enabled:false});
  }
  if(action!=='start'||row)return res.sendStatus(409);
  const key=new Secret({size:20}).base32;
  pending.set(id,{key,sid,until:now+300000});
  res.json({key,qr:await QRCode.toDataURL(device(id,key).toString())});
 });
 return (id,token)=>{
  const row=read.get(id);
  if(!row)return 0;
  if(!token)return 428;
  return consume(row,token)?0:422;
 };
}
