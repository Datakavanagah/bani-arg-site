// Caller enforces manager role and same-origin; no self-service identity mutation.
export async function editAccountProfile(request,env,url,h){
 const match=url.pathname.match(/^\/api\/fukatis\/admin\/accounts\/(\d+)\/profile(?:\/(phone-code))?$/);if(!match)return null;
 const fail=(error,status=422)=>h.json({ok:false,error},status),db=env.DB,id=Number(match[1]);
 if(request.method!=='POST')return fail('method_not_allowed',405);
 if(!await h.consumeRateLimit(env,request,'admin-profile-write',12,900))return fail('too_many_attempts',429);
 const input=await h.bodyJson(request),user=await db.prepare('SELECT * FROM fukatis_registrations WHERE id=?').bind(id).first();
 if(!user||user.archived_at)return fail('not_found',404);
 const digits=v=>String(v??'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c));
 const phone=digits(input.phone).replace(/[\s()-]/g,''),version=Number(input.profile_version),key=String(input.request_key||''),reason=String(input.reason||'').trim();
 const subject=id+':'+version+':'+phone;
 if(!/^09\d{9}$/.test(phone)||!Number.isSafeInteger(version)||version<1)return fail('invalid_profile_fields');
 if(match[2]){
  if(version!==user.profile_version)return fail('profile_edit_conflict',409);
  if(phone===user.phone)return fail('phone_unchanged');
  if(await db.prepare('SELECT id FROM fukatis_registrations WHERE phone=? AND id<>?').bind(phone,id).first())return fail('profile_duplicate',409);
  if(!await h.smsConfigured(env))return fail('sms_not_configured',503);
  if(!await h.consumeNamedRateLimit(env,'admin-profile-phone',id,3,900))return fail('too_many_attempts',429);
  try{await h.issueChallenge(env,'admin_profile_phone',subject,phone);}catch{return fail('sms_delivery_failed',503);}return h.json({ok:true});
 }
 const next={full_name:String(input.full_name||'').trim(),phone,national_id:digits(input.national_id).trim(),license_number:digits(input.license_number).trim(),bank_loan:Number(input.bank_loan)};
 if(!/^[a-f0-9-]{36}$/.test(key)||reason.length<8||reason.length>500||String(input.confirm_username)!==user.username)return fail('confirmation_required');
 if(next.full_name.length<3||next.full_name.length>160||/[\u0000-\u001f<>]/.test(next.full_name)||!/^\d{10}$/.test(next.national_id)||!next.license_number||next.license_number.length>64||![0,1].includes(next.bank_loan))return fail('invalid_profile_fields');
 const serialized=JSON.stringify(next),old=await db.prepare('SELECT * FROM account_profile_events WHERE id=?').bind(key).first();
 if(old)return old.registration_id===id&&old.previous_version===version&&old.new_data===serialized&&old.reason===reason?h.json({ok:true,replayed:true}):fail('request_changed',409);
 if(version!==user.profile_version)return fail('profile_edit_conflict',409);
 const previous=Object.fromEntries(Object.keys(next).map(k=>[k,user[k]]));
 if(JSON.stringify(previous)===serialized)return fail('profile_unchanged');
 if(await db.prepare('SELECT id FROM fukatis_registrations WHERE id<>? AND (phone=? OR national_id=?)').bind(id,phone,next.national_id).first())return fail('profile_duplicate',409);
 if(next.license_number!==user.license_number){const policy=await db.prepare("SELECT COUNT(*) total,SUM(CASE WHEN license_code=? AND status='active' THEN 1 ELSE 0 END) matched FROM fukatis_license_codes").bind(next.license_number.replace(/\s+/g,'')).first();if(Number(policy?.total)>0&&!Number(policy?.matched))return fail('invalid_license_code');}
 if(await db.prepare("SELECT id FROM payment_transactions WHERE registration_id=? AND provider='zibal' AND status IN ('created','redirected') LIMIT 1").bind(id).first()||await db.prepare('SELECT id FROM payment_invoices WHERE registration_id=? AND request_lock_until>unixepoch() LIMIT 1').bind(id).first())return fail('profile_edit_conflict',409);
 let verification='unchanged';
 if(phone!==user.phone){
  if(input.skip_phone_verification===true){if(input.confirm_phone_override!==true)return fail('phone_override_confirmation');verification='admin_override';}
  else{const code=digits(input.phone_code).trim();if(!/^\d{4,12}$/.test(code)||!await h.consumeChallenge(env,'admin_profile_phone',subject,code))return fail('verification_failed');verification='otp';}
 }
 try{await db.prepare('INSERT INTO account_profile_events(id,registration_id,previous_version,old_data,new_data,reason,actor,phone_verification) VALUES(?,?,?,?,?,?,?,?)').bind(key,id,version,JSON.stringify(previous),serialized,reason,await h.actor(),verification).run();}
 catch{return fail('profile_edit_conflict',409);}
 return h.json({ok:true});
}
