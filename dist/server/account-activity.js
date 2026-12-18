export async function recordSecurity(db,kind,id,action){await db.prepare('INSERT INTO security_events(actor_kind,actor_id,action) VALUES(?,?,?)').bind(kind,String(id),action).run();}
export async function activityRoute(request,env,url,h){
 const admin=url.pathname.startsWith('/api/fukatis/admin/');
 const user=admin?null:await h.currentFukatisUser(request,env);
 if(!admin&&!user)return h.json({ok:false,error:'authentication_required'},401);
 if(url.pathname.endsWith('/security-events')){
  if(request.method!=='GET')return h.json({ok:false,error:'method_not_allowed'},405);
  const rows=admin?await env.DB.prepare('SELECT id,actor_kind,actor_id,action,created_at FROM security_events ORDER BY id DESC LIMIT 100').all():await env.DB.prepare("SELECT id,action,created_at FROM security_events WHERE actor_kind='user' AND actor_id=? ORDER BY id DESC LIMIT 50").bind(String(user.id)).all();return h.json({ok:true,data:rows.results||[]});
 }
 if(admin){
  if(request.method!=='GET')return h.json({ok:false,error:'method_not_allowed'},405);
  const docs=await env.DB.prepare("SELECT COUNT(*) n FROM fukatis_registrations WHERE signed_at IS NOT NULL AND archived_at IS NULL AND document_review_status='pending'").first();
  const support=await env.DB.prepare("SELECT COUNT(*) n FROM support_messages m WHERE m.sender='user' AND m.id=(SELECT MAX(id) FROM support_messages WHERE registration_id=m.registration_id)").first();
  return h.json({ok:true,documents:Number(docs.n),support:Number(support.n)});
 }
 const read=await env.DB.prepare('SELECT notification_id,support_id FROM notification_reads WHERE username=?').bind(user.username).first()||{};
 if(request.method==='POST'){
  const input=await h.bodyJson(request);const kind=input?.kind;
  if(!['notifications','support'].includes(kind)||!Number.isSafeInteger(input.through)||input.through<0)return h.json({ok:false,error:'invalid_request'},422);
  const latest=kind==='notifications'?await env.DB.prepare('SELECT MAX(id) id FROM fukatis_notifications WHERE target_username IS NULL OR target_username=?').bind(user.username).first():await env.DB.prepare("SELECT MAX(id) id FROM support_messages WHERE registration_id=? AND sender='admin'").bind(user.id).first();
  const through=Math.min(Number(latest.id||0),input.through),column=kind==='notifications'?'notification_id':'support_id';
  await env.DB.prepare(`INSERT INTO notification_reads(username,${column}) VALUES(?,?) ON CONFLICT(username) DO UPDATE SET ${column}=MAX(${column},excluded.${column})`).bind(user.username,through).run();return h.json({ok:true});
 }
 if(request.method!=='GET')return h.json({ok:false,error:'method_not_allowed'},405);
 const notes=await env.DB.prepare('SELECT COUNT(*) n,MAX(id) latest FROM fukatis_notifications WHERE (target_username IS NULL OR target_username=?) AND id>?').bind(user.username,read.notification_id||0).first();
 const support=await env.DB.prepare("SELECT COUNT(*) n,MAX(id) latest FROM support_messages WHERE registration_id=? AND sender='admin' AND id>?").bind(user.id,read.support_id||0).first();
 return h.json({ok:true,notifications:Number(notes.n),notification_latest:Number(notes.latest||0),support:Number(support.n),support_latest:Number(support.latest||0)});
}
