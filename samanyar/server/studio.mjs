export function studio(app,db){
 db.exec(`CREATE TABLE IF NOT EXISTS studio_settings(
 org TEXT, owner TEXT, kind TEXT, name TEXT, rev INTEGER NOT NULL, payload TEXT NOT NULL,
 PRIMARY KEY(org,owner,kind,name)) STRICT`);
 const list=db.prepare("SELECT kind,name,rev,payload FROM studio_settings WHERE org=? AND (owner=? OR kind='brand')");
 const valid=(arr,choices,max)=>Array.isArray(arr)&&arr.length<=max&&new Set(arr).size===arr.length&&arr.every(x=>choices.includes(x));
 const text=(s,n)=>typeof s==='string'&&s.length<=n;
 app.post('/api/studio',(req,res)=>{
  const u=res.locals.user,{kind,name='',rev=0,value}=req.body??{};
  if(req.get('X-Account')!==u.id)return res.sendStatus(401);
  if(!['brand','desk','report'].includes(kind)||!Number.isSafeInteger(rev)||!text(name,50)||(kind==='report'?!name.trim():name!==''))return res.sendStatus(400);
  const owner=kind==='brand'?'':u.id;
  if(kind==='brand'&&u.role!=='ceo'||kind==='report'&&!u.sections.includes('reports'))return res.sendStatus(403);
  const key=[u.org,owner,kind,name];
  const old=db.prepare('SELECT rev FROM studio_settings WHERE org=? AND owner=? AND kind=? AND name=?').get(...key);
  if((old?.rev??0)!==rev)return res.sendStatus(409);
  if(value===null&&old){
   db.prepare('DELETE FROM studio_settings WHERE org=? AND owner=? AND kind=? AND name=?').run(...key);
   return res.sendStatus(204);
  }
  if(!value||typeof value!=='object')return res.sendStatus(400);
  let payload;
  if(kind==='brand'){
   const {title,logo,accent}=value;
   if(!text(title,70)||!text(logo,12000)||logo&&!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(logo)||!['indigo','teal','rose','emerald','amber'].includes(accent))return res.sendStatus(400);
   payload={title,logo,accent};
  }else if(kind==='desk'){
   const {cards,start}=value;
   if(!valid(cards,['projects','meetings','inbox','work','documents','notices'],6)||!['desk','ceo','projects','meetings','inbox','connect'].includes(start)||!['desk','connect'].includes(start)&&!u.sections.includes(start))return res.sendStatus(400);
   payload={cards,start};
  }else{
   const {form,group,columns,state}=value;
   if(!text(form,80)||!['unit','author','state','priority'].includes(group)||!text(state,30)||!valid(columns,Array.from({length:12},(_,i)=>i),12))return res.sendStatus(400);
   if(!old&&list.all(u.org,owner).filter(r=>r.kind==='report').length>=30)return res.sendStatus(409);
   payload={form,group,columns,state};
  }
  db.prepare('INSERT OR REPLACE INTO studio_settings VALUES(?,?,?,?,?,?)').run(...key,rev+1,JSON.stringify(payload));
  res.sendStatus(204);
 });
 return u=>list.all(u.org,u.id).filter(r=>r.kind!=='report'||u.sections.includes('reports')).map(({payload,...r})=>({...r,value:JSON.parse(payload)}));
}
