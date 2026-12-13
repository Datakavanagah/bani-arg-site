// Called only after the shared admin authentication and origin checks.
export async function handleAdminAccounts(request,env,url,h){
 const match=url.pathname.match(/^\/api\/fukatis\/admin\/accounts\/(\d+)(?:\/(wallet|archive|restore))?$/);if(!match)return null;
 const id=Number(match[1]),action=match[2],db=env.DB;
 const fail=(error,status=422)=>h.json({ok:false,error},status);
 const user=await db.prepare('SELECT id,username,full_name,phone,national_id,license_number,bank_loan,profile_version,archived_at,archive_reason FROM fukatis_registrations WHERE id=?').bind(id).first();if(!user)return fail('not_found',404);
 const balance=()=>db.prepare('SELECT COALESCE(SUM(amount_rial),0) balance_rial FROM wallet_entries WHERE registration_id=?').bind(id).first();
 if(request.method==='GET'&&!action){const [wallet,entries,pending,events,profileEvents]=await Promise.all([balance(),db.prepare('SELECT amount_rial,kind,reason,created_at FROM wallet_entries WHERE registration_id=? ORDER BY created_at_epoch DESC,id DESC LIMIT 50').bind(id).all(),db.prepare("SELECT COUNT(*) total FROM payment_transactions WHERE registration_id=? AND provider='zibal' AND status IN ('created','redirected')").bind(id).first(),db.prepare('SELECT action,reason,actor,created_at FROM account_admin_events WHERE registration_id=? ORDER BY id DESC LIMIT 50').bind(id).all(),db.prepare('SELECT previous_version,reason,actor,created_at,phone_verification FROM account_profile_events WHERE registration_id=? ORDER BY previous_version DESC LIMIT 50').bind(id).all()]);return h.json({ok:true,user,wallet,profile_history:profileEvents.results||[],account_history:events.results||[],history:entries.results||[],pending_payments:pending.total});}
 if(request.method!=='POST'||!action)return fail('method_not_allowed',405);
 if(!await h.consumeRateLimit(env,request,'admin-account-write',20,60))return fail('too_many_attempts',429);
 const input=await h.bodyJson(request),reason=String(input.reason||'').trim();
 if(reason.length<8||reason.length>500||String(input.confirm_username)!==user.username)return fail('confirmation_required');
 if(action==='wallet'){
  const target=Number(input.target_toman),expected=Number(input.expected_balance_rial),key=String(input.request_key||'');
  if(!/^\d+$/.test(String(input.target_toman))||!/^[a-f0-9-]{36}$/.test(key)||!Number.isSafeInteger(target)||target<0||!Number.isSafeInteger(expected)||expected<=0||!Number.isSafeInteger(target*10)||target*10>=expected)return fail('invalid_adjustment');
  const delta=target*10-expected,old=await db.prepare('SELECT * FROM wallet_adjustments WHERE request_key=?').bind(key).first();
  if(old)return old.registration_id===id&&old.amount_rial===delta&&old.expected_balance_rial===expected&&old.reason===reason?h.json({ok:true,replayed:true}):fail('request_changed',409);
  try{await db.prepare('INSERT INTO wallet_adjustments(registration_id,request_key,amount_rial,expected_balance_rial,reason,actor) VALUES(?,?,?,?,?,?)').bind(id,key,delta,expected,reason,await h.actor()).run();}
  catch{return fail('wallet_adjustment_conflict',409);}
  return h.json({ok:true,wallet:await balance()});
 }
 const archived=action==='archive';
 if(Boolean(user.archived_at)===archived)return h.json({ok:true,replayed:true});
 try{await db.prepare('UPDATE fukatis_registrations SET archived_at=?,archive_reason=?,archive_actor=?,session_version=session_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND archived_at IS ?').bind(archived?new Date().toISOString():null,reason,await h.actor(),id,user.archived_at).run();}
 catch{return fail('account_has_balance_or_pending_payment',409);}
 return h.json({ok:true});
}
