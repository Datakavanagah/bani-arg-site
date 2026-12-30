import {randomUUID} from 'node:crypto';
const matrix={
 supply:['read','create','edit','approve'],
 projects:['read','create','edit'],meetings:['read','create','edit'],inbox:['read','create','approve'],
 documents:['read','create','share','download','approve'],assistant:['read'],reports:['read'],
 payroll:['read','create','edit','approve','export']
};
const actions=['read','create','edit','approve','cancel'];
const valid=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n;
const clean=(s,n)=>typeof s==='string'&&s.length<=n;
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now());
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function initOrganization(db,units){
 db.exec(`CREATE TABLE IF NOT EXISTS org_nodes(
 id TEXT PRIMARY KEY, org TEXT NOT NULL REFERENCES organizations(id),name TEXT NOT NULL,parent TEXT REFERENCES org_nodes(id),kind TEXT NOT NULL,department TEXT,UNIQUE(org,name)) STRICT;
 CREATE TABLE IF NOT EXISTS communication_units(member TEXT REFERENCES members(id) ON DELETE CASCADE,node TEXT REFERENCES org_nodes(id) ON DELETE CASCADE,PRIMARY KEY(member,node)) STRICT;
 CREATE TABLE IF NOT EXISTS personal_permissions(member TEXT PRIMARY KEY REFERENCES members(id) ON DELETE CASCADE,rights TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS staff_profiles(
 member TEXT PRIMARY KEY REFERENCES members(id),fullName TEXT NOT NULL,position TEXT NOT NULL,email TEXT NOT NULL,phone TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS org_roles(id TEXT PRIMARY KEY,org TEXT NOT NULL REFERENCES organizations(id),name TEXT NOT NULL,rights TEXT NOT NULL,UNIQUE(org,name)) STRICT;
 CREATE TABLE IF NOT EXISTS staff_roles(member TEXT REFERENCES members(id),role TEXT REFERENCES org_roles(id),PRIMARY KEY(member,role)) STRICT;
 CREATE TABLE IF NOT EXISTS cover_scope(leader TEXT PRIMARY KEY REFERENCES cover(leader) ON DELETE CASCADE, scope TEXT NOT NULL) STRICT;
 CREATE TABLE IF NOT EXISTS cover(org TEXT NOT NULL,leader TEXT PRIMARY KEY REFERENCES members(id),substitute TEXT NOT NULL REFERENCES members(id),start TEXT NOT NULL,finish TEXT NOT NULL) STRICT;`);
 for(const [key,name] of Object.entries(units))matrix[key]=actions;
 for(const {id} of db.prepare('SELECT id FROM organizations').all()){
   const fresh=!db.prepare('SELECT 1 FROM org_nodes WHERE org=?').get(id);
   for(const {unit} of db.prepare('SELECT DISTINCT unit FROM members WHERE org=?').all(id))ensureUnit(db,id,unit,units);
   if(fresh)seedDepartments(db,id,units);
   const titles=nodes(db,id).map(n=>n.name);
   for(const name of ['منابع انسانی','دبیرخانه',...(titles.includes('مدیریت')?[]:['مدیرعامل'])])ensureUnit(db,id,name,units);
 }
}
function seedDepartments(db,id,units){
 for(const [key,name] of Object.entries(units)){
   if(!db.prepare('SELECT 1 FROM org_nodes WHERE org=? AND department=?').get(id,key))ensureUnit(db,id,name,units);
 }
}
export function ensureUnit(db,org,name,units){
 const key=name==='معاونت مالی'?'finance':Object.keys(units).find(k=>[k,units[k],units[k].replace('معاونت ','')].includes(name));
 db.prepare('INSERT OR IGNORE INTO org_nodes VALUES(?,?,?,NULL,?,?)').run(randomUUID(),org,name,key?'معاونت':'واحد',key??null);
}
function nodes(db,org){
 return db.prepare('SELECT id,name,parent,kind,department FROM org_nodes WHERE org=? ORDER BY name').all(org);
}
export function contacts(db,u){
 return db.prepare(`SELECT m.id,m.unit,m.role,p.fullName,p.position FROM members m
 LEFT JOIN staff_profiles p ON p.member=m.id
 WHERE m.org=? AND m.active=1 AND m.id<>? AND (?='ceo' OR EXISTS(
 SELECT 1 FROM communication_units c JOIN org_nodes n ON n.id=c.node
 WHERE c.member=? AND n.org=m.org AND n.name=m.unit)) ORDER BY m.unit,m.id`).all(u.org,u.id,u.role,u.id);
}
export function validPermissions(db,org,b){
 const chart=nodes(db,org);
 if(b.contactUnits!==undefined&&(!Array.isArray(b.contactUnits)||b.contactUnits.some(id=>!chart.some(n=>n.id===id))))return false;
 if(b.personal!==undefined&&b.personal!==null){
   const keys=Object.entries(matrix).flatMap(([k,list])=>list.map(a=>k+'.'+a));
   if(!Array.isArray(b.personal)||b.personal.length>keys.length||b.personal.some(r=>!keys.includes(r)||!b.personal.includes(r.split('.')[0]+'.read')))return false;
 }
 return true;
}
export function savePermissions(db,member,b){
 if(b.contactUnits!==undefined){
   db.prepare('DELETE FROM communication_units WHERE member=?').run(member);
   for(const id of new Set(b.contactUnits))db.prepare('INSERT INTO communication_units VALUES(?,?)').run(member,id);
 }
 if(b.personal!==undefined){
   db.prepare('DELETE FROM personal_permissions WHERE member=?').run(member);
   if(b.personal!==null)db.prepare('INSERT INTO personal_permissions VALUES(?,?)').run(member,JSON.stringify([...new Set(b.personal)]));
 }
}
function getRoles(db,id){
 return db.prepare('SELECT r.id,r.name,r.rights FROM staff_roles s JOIN org_roles r ON r.id=s.role JOIN members m ON m.id=s.member AND m.org=r.org WHERE m.id=?').all(id);
}
export function access(db,user,sections,deputies){
 const individual=db.prepare('SELECT rights FROM personal_permissions WHERE member=?').get(user.id);
 const roles=individual?[{name:'دسترسی فردی',rights:individual.rights}]:getRoles(db,user.id);
 const root=user.role==='ceo';
 const chart=nodes(db,user.org);
 let current=chart.find(n=>n.name===user.unit);
 if(!root&&current){
   while(current&&!current.department)current=chart.find(n=>n.id===current.parent);
   deputies=current?[current.department]:[];
 }
 const profile=db.prepare('SELECT fullName,position FROM staff_profiles WHERE member=?').get(user.id);
 const rights=new Set(roles.flatMap(r=>JSON.parse(r.rights)));
 const custom=!root&&roles.length>0;
 if(custom){
   sections=['desk','password',...Object.keys(matrix).filter(k=>rights.has(k+'.read')&&k!=='payroll')];
   deputies=Object.keys(matrix).filter(k=>matrix[k]===actions&&rights.has(k+'.read'));
 }else{
   sections=sections.filter(k=>matrix[k]!==actions);
   sections.push(...deputies);
   for(const [k,list] of Object.entries(matrix))if(sections.includes(k)||k==='payroll'&&deputies.includes('finance')&&['ceo','unit_manager'].includes(user.role)){
     for(const a of list)rights.add(k+'.'+a);
   }
 }
 if(!custom&&user.role!=='viewer'){
 sections.push('supply');rights.add('supply.read');rights.add('supply.create');
 if(root||user.role==='unit_manager'&&deputies.includes('commercial'))rights.add('supply.edit');
 if(root||user.role==='unit_manager'&&deputies.includes('finance'))rights.add('supply.approve');
 }
 sections.push('organization');
 if(user.role!=='viewer'&&sections.includes('inbox'))sections.push('hr');
 if(user.role==='viewer'||(!custom&&!['ceo','unit_manager'].includes(user.role)))rights.delete('documents.approve');
 const acting=user.role==='viewer'||!sections.includes('inbox')||!rights.has('inbox.approve')?[]:
 db.prepare(`SELECT c.leader,m.unit,c.finish,coalesce(s.scope,'all') scope FROM cover c LEFT JOIN cover_scope s ON s.leader=c.leader JOIN members m ON m.id=c.leader AND m.org=c.org
 WHERE c.org=? AND c.substitute=? AND m.active=1 AND m.role='unit_manager' AND c.start<=? AND c.finish>=? AND m.unit=?`).all(user.org,user.id,today(),today(),user.unit);
 return {...user,...profile,custom,sections:[...new Set(sections)],deputies,rights:[...rights],assigned:roles.map(r=>r.name),acting};
}
export function can(user,key,action){
 return user.rights.includes(key+'.read')&&user.rights.includes(key+'.'+action);
}
export function authorize(req,res,next){
 const u=res.locals.user;
 const [path,id]=req.path.toLowerCase().split('/').filter(Boolean);
 const write=!['GET','HEAD'].includes(req.method);
 const allow=(key,action)=>can(u,key,action)?next():res.sendStatus(403);
 switch(path){
   case 'lifecycle':return allow('documents','read');
   case 'archive':return allow('documents',id==='read'?'download':'create');
   case 'projects':return allow(path,!write?'read':id?'edit':'create');
   case 'agenda':return allow('meetings',!write?'read':req.path.split('/').filter(Boolean).length>2?'edit':'create');
   case 'inbox':return allow(path,!write?'read':id?'approve':'create');
   case 'documents':return allow(path,!write?'download':id&&!req.path.endsWith('/versions')?'share':'create');
   case 'pay-files':case 'tax-cases':case 'annual-tax':
     if(!u.deputies.includes('finance'))return res.sendStatus(403);
     return allow('payroll',path==='pay-files'?'export':'edit');
   default:return next();
 }
}
export function adminData(db,org){
 const roles=db.prepare('SELECT * FROM org_roles WHERE org=? ORDER BY name').all(org).map(r=>({...r,rights:JSON.parse(r.rights)}));
 const users=db.prepare('SELECT m.id,m.role,m.unit,m.active,p.fullName,p.position,p.email,p.phone FROM members m LEFT JOIN staff_profiles p ON p.member=m.id WHERE m.org=? ORDER BY m.rowid DESC').all(org)
   .map(m=>({...m,contactUnits:db.prepare('SELECT node FROM communication_units WHERE member=?').all(m.id).map(r=>r.node),
     personal:JSON.parse(db.prepare('SELECT rights FROM personal_permissions WHERE member=?').get(m.id)?.rights??'null'),roles:getRoles(db,m.id).map(r=>r.id)}));
 return {users,roles,matrix,cover:db.prepare("SELECT c.*,coalesce(s.scope,'all') scope FROM cover c LEFT JOIN cover_scope s ON s.leader=c.leader WHERE c.org=?").all(org)};
}
export function organization(app,db,units,{audit,atomic,password,passwordOK}){
 db.exec('CREATE TABLE IF NOT EXISTS company_profile(org TEXT PRIMARY KEY REFERENCES organizations(id),rev INTEGER NOT NULL,payload TEXT NOT NULL) STRICT');
 const company=org=>{
  const row=db.prepare('SELECT rev,payload FROM company_profile WHERE org=?').get(org);
  return row?{rev:row.rev,...JSON.parse(row.payload)}:{rev:0};
 };
 const revoke=id=>db.prepare('DELETE FROM sessions WHERE member=?').run(id);
 const cancel=id=>db.prepare('DELETE FROM cover WHERE leader=? OR substitute=?').run(id,id);
 app.get('/api/organization',(req,res)=>{
   const u=res.locals.user;
   const people=u.role!=='ceo'?contacts(db,u):db.prepare('SELECT m.id,m.unit,m.role,p.fullName,p.position FROM members m LEFT JOIN staff_profiles p ON p.member=m.id WHERE m.org=? AND m.active=1 ORDER BY m.id').all(u.org);
   res.json({nodes:nodes(db,u.org),people,company:u.role==='ceo'?company(u.org):undefined,profile:db.prepare('SELECT * FROM staff_profiles WHERE member=?').get(u.id)});
 });
 app.post('/api/organization',(req,res)=>{
   const u=res.locals.user,b=req.body;
   if(u.role!=='ceo'&&b.action!=='contact')return res.sendStatus(403);
   const org=u.org;
   const chart=nodes(db,org);
   const member=id=>typeof id==='string'&&db.prepare('SELECT * FROM members WHERE id=? AND org=?').get(id,org);
   const fail=(status=400)=>res.sendStatus(status);
   const done=(title,target,change)=>{
     atomic(()=>{change();audit(u,title,target)});
     res.sendStatus(204);
   };
   const name=typeof b.name==='string'?b.name.trim():'';
   if(b.action==='company'){
     if(!valid(name,100))return fail();
     if(b.rev!==company(org).rev||b.previousName!==u.name)return fail(409);
     const data={};
     for(const [key,max] of Object.entries({national:11,registration:40,economic:24,postal:10,address:450,email:150,phone:30,website:200,manager:100})){
       const v=b[key]??'';
       if(typeof v!=='string'||v.length>max)return fail();
       data[key]=v.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
     }
     if(data.national&&!/^\d{11}$/.test(data.national)||data.postal&&!/^\d{10}$/.test(data.postal)||
       data.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)||data.phone&&!/^[+0-9() -]{5,30}$/.test(data.phone))return fail();
     if(data.website){
       try{const site=new URL(data.website);if(!['http:','https:'].includes(site.protocol)||site.username||site.password)return fail()}catch{return fail()}
     }
     return done('ویرایش اطلاعات شرکت',name,()=>{
      db.prepare('UPDATE organizations SET name=? WHERE id=?').run(name,org);
      db.prepare('INSERT OR REPLACE INTO company_profile VALUES(?,?,?)').run(org,b.rev+1,JSON.stringify(data));
     });
   }
   if(b.action==='rename'&&valid(name,100))return done('ویرایش نام سازمان',name,()=>db.prepare('UPDATE organizations SET name=? WHERE id=?').run(name,org));
   if(b.action==='createOrg'){
     if(!valid(name,100)||!valid(b.id,40)||!(/^[a-zA-Z][a-zA-Z0-9._-]{2,39}$/).test(b.id)||!passwordOK(b.value))return fail();
     if(db.prepare('SELECT 1 FROM members WHERE id=? COLLATE NOCASE').get(b.id))return fail(409);
     return done('ایجاد سازمان مستقل',name,()=>{
       const id=randomUUID();
       db.prepare('INSERT INTO organizations VALUES(?,?)').run(id,name);
       ensureUnit(db,id,'مدیریت',units);
       seedDepartments(db,id,units);
       db.prepare("INSERT INTO members(id,org,unit,role) VALUES(?,?,'مدیریت','ceo')").run(b.id,id);
       password(b.id,b.value);
     });
   }
   if(b.action==='node'){
     const row=chart.find(n=>n.id===b.id);
     if(typeof (b.department??"")!=="string"||!valid(name,60)||!['معاونت','مدیریت','اداره','واحد','تیم'].includes(b.kind)||
        (b.id&&!row)||(b.department&&!Object.hasOwn(units,b.department)))return fail();
     if(chart.some(n=>n.id!==b.id&&n.name===name))return fail(409);
     let parent=chart.find(n=>n.id===b.parent);
     if(b.parent&&!parent)return fail();
     while(parent){
       if(parent.id===b.id)return fail();
       parent=chart.find(n=>n.id===parent.parent);
     }
     return done('ویرایش چارت',name,()=>{
       if(!row)db.prepare('INSERT INTO org_nodes VALUES(?,?,?,?,?,?)').run(randomUUID(),org,name,b.parent||null,b.kind,b.department||null);
       else{
         db.prepare('UPDATE org_nodes SET name=?,parent=?,kind=?,department=? WHERE id=?').run(name,b.parent||null,b.kind,b.department||null,row.id);
         db.prepare('UPDATE members SET unit=? WHERE org=? AND unit=?').run(name,org,row.name);
         db.prepare('UPDATE tickets SET unit=? WHERE org=? AND unit=?').run(name,org,row.name);
         db.prepare(`WITH RECURSIVE tree(id) AS (SELECT ? UNION SELECT n.id FROM org_nodes n JOIN tree t ON t.id=n.parent)
           DELETE FROM sessions WHERE member IN (SELECT m.id FROM members m JOIN org_nodes n ON m.org=n.org AND m.unit=n.name WHERE m.org=? AND m.role!='ceo' AND n.id IN (SELECT id FROM tree))`).run(row.id,org);
       }
     });
   }
   if(b.action==='removeNode'){
     const row=chart.find(n=>n.id===b.id);
     if(!row)return fail(404);
     if(chart.some(n=>n.parent===row.id)||db.prepare('SELECT 1 FROM members WHERE org=? AND unit=? UNION SELECT 1 FROM tickets WHERE org=? AND unit=?').get(org,row.name,org,row.name))return fail(409);
     return done('حذف واحد خالی',row.name,()=>db.prepare('DELETE FROM org_nodes WHERE id=?').run(row.id));
   }
   if(b.action==='role'||b.action==='removeRole'){
     const all=db.prepare('SELECT * FROM org_roles WHERE org=?').all(org);
     const role=all.find(r=>r.id===b.id);
     if(b.id&&!role)return fail(404);
     const assigned=role?db.prepare('SELECT member FROM staff_roles WHERE role=?').all(role.id):[];
     if(b.action==='removeRole'){
       if(!role||assigned.length)return fail(409);
       return done('حذف نقش',role.name,()=>db.prepare('DELETE FROM org_roles WHERE id=?').run(role.id));
     }
     const keys=Object.entries(matrix).flatMap(([k,list])=>list.map(a=>k+'.'+a));
     if(!valid(name,60)||!Array.isArray(b.rights)||b.rights.length>keys.length||b.rights.some(r=>!keys.includes(r)||!b.rights.includes(r.split('.')[0]+'.read')))return fail();
     if(all.some(r=>r.name===name&&r.id!==b.id))return fail(409);
     return done('تنظیم نقش',name,()=>{
       db.prepare('INSERT INTO org_roles VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,rights=excluded.rights').run(role?.id??randomUUID(),org,name,JSON.stringify([...new Set(b.rights)]));
       for(const r of assigned){revoke(r.member);cancel(r.member)}
     });
   }
   if(b.action==='contact'||b.action==='profile'){
     const m=member(b.action==='contact'?u.id:b.id);
     if(!m)return fail(404);
     if(!clean(b.email,120)||!clean(b.phone,30))return fail();
     const self=b.action==='contact';
     const prev=db.prepare('SELECT * FROM staff_profiles WHERE member=?').get(m.id);
     if(!self){
       if(!clean(b.fullName,80)||!clean(b.position,80)||!chart.some(n=>n.name===b.unit))return fail();
       if(m.role==='ceo'?(b.role!=='ceo'||b.roles?.length):!['expert','unit_manager','viewer','project_manager'].includes(b.role))return fail();
       if(m.role!=='ceo'&&!validPermissions(db,org,b))return fail();
       const available=db.prepare('SELECT id FROM org_roles WHERE org=?').all(org);
       if(!Array.isArray(b.roles)||b.roles.some(id=>!available.some(r=>r.id===id)))return fail();
     }
     return done(self?'اطلاعات تماس':'تغییر مشخصات و دسترسی',m.id,()=>{
       db.prepare('INSERT OR REPLACE INTO staff_profiles VALUES(?,?,?,?,?)').run(m.id,self?prev?.fullName??'':b.fullName,self?prev?.position??'':b.position,b.email,b.phone);
       if(self)return;
       if(m.role!=='ceo')savePermissions(db,m.id,b);
       db.prepare('UPDATE members SET unit=?,role=? WHERE id=?').run(b.unit,b.role,m.id);
       db.prepare('DELETE FROM staff_roles WHERE member=?').run(m.id);
       for(const id of new Set(b.roles))db.prepare('INSERT INTO staff_roles VALUES(?,?)').run(m.id,id);
       if(m.id!==u.id){cancel(m.id);revoke(m.id)}
     });
   }
   if(b.action==='cover'){
     const scope=b.scope??'all';
     if(!['all','flows','tickets'].includes(scope))return fail();
     const leader=member(b.leader),sub=member(b.substitute);
     if(!leader||leader.role!=='unit_manager'||!leader.active)return fail();
     if(sub){
       const personal=db.prepare('SELECT rights FROM personal_permissions WHERE member=?').get(sub.id);const rules=personal?[personal]:getRoles(db,sub.id);
       if(rules.length&&!rules.some(r=>JSON.parse(r.rights).includes('inbox.approve')))return fail();
     }
     if(b.substitute&&(!sub||sub.id===leader.id||!sub.active||sub.unit!==leader.unit||!['expert','project_manager'].includes(sub.role)||!date(b.start)||!date(b.finish)||b.finish<b.start))return fail();
     return done('جانشینی کارتابل',leader.id+' '+(sub?.id??''),()=>{
       db.prepare('DELETE FROM cover WHERE leader=?').run(leader.id);
       if(sub){db.prepare('INSERT INTO cover VALUES(?,?,?,?,?)').run(org,leader.id,sub.id,b.start,b.finish);
         db.prepare('INSERT OR REPLACE INTO cover_scope VALUES(?,?)').run(leader.id,scope)}
     });
   }
   return fail();
 });
}

