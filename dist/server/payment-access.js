export async function participationAccess(db,user){
 const row=await db.prepare("SELECT COUNT(*) unpaid,MIN(due_at) due_at,SUM(CASE WHEN due_at IS NOT NULL AND due_at<=CURRENT_TIMESTAMP THEN 1 ELSE 0 END) expired FROM payment_invoices WHERE registration_id=? AND status='open' AND purpose<>'wallet_topup'").bind(user.id).first();
 const restricted=Boolean(user.payment_hold||Number(row.unpaid));
 return {restricted,manual_hold:Boolean(user.payment_hold),unpaid:Number(row.unpaid),due_at:user.document_review_status==='approved'?(row.due_at||null):null,expired:user.document_review_status==='approved'&&Boolean(row.expired),allocation_eligible:!restricted&&user.status==='approved'&&user.document_review_status==='approved'};
}
export async function paymentAccessRoute(request,env,url,h){
 const admin=url.pathname.startsWith('/api/fukatis/admin/');
 if(!admin){const u=await h.currentFukatisUser(request,env);if(!u)return h.json({ok:false,error:'authentication_required'},401);if(request.method!=='GET')return h.json({ok:false,error:'method_not_allowed'},405);return h.json({ok:true,data:await participationAccess(env.DB,u)});}
 if(request.method==='GET'){const rows=await env.DB.prepare('SELECT id,username,full_name,payment_hold FROM fukatis_registrations WHERE archived_at IS NULL ORDER BY id DESC LIMIT 300').all();return h.json({ok:true,data:rows.results||[]});}
 if(request.method!=='POST')return h.json({ok:false,error:'method_not_allowed'},405);
 if(!await h.consumeRateLimit(env,request,'payment-access-admin',20,60))return h.json({ok:false,error:'too_many_attempts'},429);
 const input=await h.bodyJson(request);if(!Number.isSafeInteger(input?.id)||typeof input.hold!=='boolean'||typeof input.reason!=='string'||input.reason.trim().length<5||input.reason.length>500)return h.json({ok:false,error:'invalid_request'},422);
 const user=await env.DB.prepare('SELECT id FROM fukatis_registrations WHERE id=? AND archived_at IS NULL').bind(input.id).first();if(!user)return h.json({ok:false,error:'not_found'},404);
 await env.DB.batch([env.DB.prepare('UPDATE fukatis_registrations SET payment_hold=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(input.hold?1:0,input.id),env.DB.prepare('INSERT INTO account_admin_events(registration_id,action,reason,actor) VALUES(?,?,?,?)').bind(input.id,input.hold?'payment_hold':'payment_release',input.reason.trim(),h.actor)]);
 return h.json({ok:true});
}
