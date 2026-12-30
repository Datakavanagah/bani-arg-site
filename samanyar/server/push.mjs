import webpush from 'web-push'

function allowed(endpoint){
 try{
  const u=new URL(endpoint)
  return endpoint.length<2048&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&u.pathname.length>1&&
   (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname)||u.hostname.endsWith('.notify.windows.com')||u.hostname.endsWith('.push.apple.com'))
 }catch{return false}
}
export function push(app,db,sessionKey,resolveUser,send=webpush.sendNotification.bind(webpush)){
 db.exec(`CREATE TABLE IF NOT EXISTS push_identity (id INTEGER PRIMARY KEY CHECK(id=1),publicKey TEXT,privateKey TEXT);
 CREATE TABLE IF NOT EXISTS push_devices(endpoint TEXT PRIMARY KEY,session TEXT NOT NULL REFERENCES sessions(hash) ON DELETE CASCADE,
 seen TEXT NOT NULL,retry INTEGER DEFAULT 0,attempt INTEGER DEFAULT 0,tested INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS push_session ON push_devices(session);`)
 let pair=db.prepare('SELECT publicKey,privateKey FROM push_identity').get()
 if(!pair){
  pair=webpush.generateVAPIDKeys()
  db.prepare('INSERT INTO push_identity VALUES(1,?,?)').run(pair.publicKey,pair.privateKey)
 }
 const options={TTL:300,urgency:'high',timeout:8000,vapidDetails:{subject:'https://app.bamarak.com',...pair}}
 const ids=u=>app.locals.noticeList(u).filter(n=>!n.read&&!n.muted&&n.until<=Date.now()).slice(0,200).map(n=>n.id)
 const drop=db.prepare('DELETE FROM push_devices WHERE endpoint=? AND session=?')
 let stopped=false,running=false
 async function deliver(d,seen){
  try{
   await send({endpoint:d.endpoint},null,options)
   if(!stopped&&seen)db.prepare('UPDATE push_devices SET seen=?,retry=0,attempt=0 WHERE endpoint=? AND session=?').run(seen,d.endpoint,d.session)
   return true
  }catch(e){
   if(!stopped){
    if([404,410].includes(e.statusCode))drop.run(d.endpoint,d.session)
    else db.prepare('UPDATE push_devices SET retry=?,attempt=attempt+1 WHERE endpoint=? AND session=?').run(Date.now()+Math.min(900000,15000*2**d.attempt),d.endpoint,d.session)
   }
   return false
  }
 }
 app.post('/api/device-push',async(req,res)=>{
  const {action,endpoint}=req.body||{},session=sessionKey(req),u=res.locals.user
  const d=typeof endpoint==='string'?db.prepare('SELECT * FROM push_devices WHERE session=? AND endpoint=?').get(session,endpoint):null
  if(action==='status')return res.json({key:pair.publicKey,enabled:!!d})
  if(typeof endpoint!=='string'||!allowed(endpoint))return res.sendStatus(400)
  if(action==='off'){drop.run(endpoint,session);return res.sendStatus(204)}
  if(action==='test'&&d){
   if(Date.now()-d.tested<30000)return res.sendStatus(429)
   db.prepare('UPDATE push_devices SET tested=? WHERE endpoint=?').run(Date.now(),endpoint)
   return res.sendStatus(await deliver(d)?204:502)
  }
  if(action!=='on')return res.sendStatus(400)
  if(!d&&db.prepare('SELECT count(*) n FROM push_devices WHERE session=?').get(session).n>=5)return res.sendStatus(429)
  db.prepare('INSERT INTO push_devices(endpoint,session,seen) VALUES(?,?,?) ON CONFLICT(endpoint) DO UPDATE SET session=excluded.session,seen=excluded.seen,retry=0,attempt=0').run(endpoint,session,JSON.stringify(ids(u)))
  res.sendStatus(204)
 })
 async function tick(){
  if(stopped||running)return
  running=true
  try{
   const now=Date.now()
   db.prepare('DELETE FROM push_devices WHERE NOT EXISTS(SELECT 1 FROM sessions s JOIN members m ON s.member=m.id WHERE s.hash=push_devices.session AND s.expiry>? AND m.active=1)').run(now)
   const devices=db.prepare('SELECT * FROM push_devices WHERE retry<=?').all(now)
   const cache=new Map()
   for(let i=0;i<devices.length&&!stopped;i+=8){
    await Promise.all(devices.slice(i,i+8).map(async d=>{
     const u=resolveUser(d.session)
     if(!u||!db.prepare('SELECT 1 FROM push_devices WHERE session=? AND endpoint=?').get(d.session,d.endpoint))return
     if(!cache.has(u.id))cache.set(u.id,ids(u))
     const next=cache.get(u.id),seen=JSON.stringify(next)
     if(seen===d.seen)return
     const previous=new Set(JSON.parse(d.seen))
     if(next.some(id=>!previous.has(id)))await deliver(d,seen)
     else db.prepare('UPDATE push_devices SET seen=? WHERE endpoint=?').run(seen,d.endpoint)
    }))
   }
  }catch{console.error('Push refresh failed')}finally{running=false}
 }
 const timer=setInterval(tick,15000)
 timer.unref()
 app.locals.stopPush=()=>{stopped=true;clearInterval(timer)}
 return tick
}
