export const TERMS_VERSION='saman-2026-12-13-v1';
export async function supportRoute(request,env,url,h){
 const admin=url.pathname==='/api/fukatis/admin/support';if(!admin&&url.pathname!=='/api/fukatis/support')return null;
 const fail=(error,status=422)=>h.json({ok:false,error},status);
 const user=admin?null:await h.currentFukatisUser(request,env);if(!admin&&!user)return fail('authentication_required',401);
 const id=admin?Number(url.searchParams.get('user')):user.id;
 if(admin&&request.method==='GET'&&!id){const rows=await env.DB.prepare('SELECT r.id,r.full_name,r.username,MAX(m.id) last_id FROM support_messages m JOIN fukatis_registrations r ON r.id=m.registration_id GROUP BY r.id ORDER BY last_id DESC LIMIT 100').all();return h.json({ok:true,data:rows.results||[]});}
 if(!Number.isSafeInteger(id)||id<1)return fail('invalid_user');
 if(request.method==='GET'){const rows=await env.DB.prepare('SELECT id,sender,body,created_at FROM support_messages WHERE registration_id=? ORDER BY id DESC LIMIT 100').bind(id).all();return h.json({ok:true,data:(rows.results||[]).reverse()});}
 if(request.method!=='POST')return fail('method_not_allowed',405);
 if(!await h.consumeRateLimit(env,request,admin?'support-admin':'support-user',20,60))return fail('too_many_attempts',429);
 const input=await h.bodyJson(request),body=String(input.message||'').trim(),key=String(input.request_id||'');if(!body||body.length>2000||!/^[a-f0-9-]{36}$/.test(key))return fail('invalid_message');
 const owner=await env.DB.prepare('SELECT id FROM fukatis_registrations WHERE id=? AND archived_at IS NULL').bind(id).first();if(!owner)return fail('not_found',404);
 const sender=admin?'admin':'user',old=await env.DB.prepare('SELECT registration_id,sender,body FROM support_messages WHERE request_key=?').bind(key).first();if(old)return old.registration_id===id&&old.sender===sender&&old.body===body?h.json({ok:true,replayed:true}):fail('request_changed',409);
 await env.DB.prepare('INSERT INTO support_messages(registration_id,sender,body,request_key) VALUES(?,?,?,?) ON CONFLICT(request_key) DO NOTHING').bind(id,sender,body,key).run();
 const saved=await env.DB.prepare('SELECT registration_id,sender,body FROM support_messages WHERE request_key=?').bind(key).first();if(saved.registration_id!==id||saved.sender!==sender||saved.body!==body)return fail('request_changed',409);
 return h.json({ok:true},201);
}
