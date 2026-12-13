export async function reviewDocuments(db,id,input,actor){
 const version=Number(input.document_version),decision=input.document_review_status,reason=String(input.rejection_reason||'').trim();
 if(!Number.isSafeInteger(version)||version<1||!['approved','rejected'].includes(decision))return {error:'invalid_document_review',status:422};
 if(decision==='rejected'&&(reason.length<8||reason.length>500))return {error:'rejection_reason_required',status:422};
 const eventId=crypto.randomUUID();
 try{await db.prepare('INSERT INTO document_review_events(id,registration_id,document_version,decision,reason,actor) VALUES(?,?,?,?,?,?)').bind(eventId,id,version,decision,decision==='rejected'?reason:'',actor).run();return {ok:true,event_id:eventId};}
 catch{return {error:'document_review_conflict',status:409};}
}
export async function resubmitDocuments(request,env,user,h){
 const fail=(error,status=422)=>h.json({ok:false,error},status);
 if(!user.signed_at)return fail('registration_not_verified',409);
 if(!await h.consumeNamedRateLimit(env,'document-resubmit',user.id,8,3600))return fail('too_many_attempts',429);
 const form=await request.formData(),key=String(form.get('request_id')||''),version=Number(form.get('document_version'));
 if(!/^[a-f0-9-]{36}$/.test(key)||!Number.isSafeInteger(version)||version<1)return fail('invalid_request');
 const old=await env.DB.prepare('SELECT registration_id FROM document_upload_revisions WHERE id=?').bind(key).first();
 if(old)return old.registration_id===user.id?h.json({ok:true,replayed:true}):fail('document_upload_conflict',409);
 if(user.document_review_status!=='rejected'||user.document_version!==version)return fail('document_upload_conflict',409);
 const identity=form.get('identity_file'),license=form.get('license_file');
 const hasIdentity=identity instanceof File&&identity.size>0,hasLicense=license instanceof File&&license.size>0;
 if(!hasIdentity&&!hasLicense)return fail('document_required');
 const uploaded=[],prefix=crypto.randomUUID();let committed=false;
 try{
  let identityKey=user.identity_object_key,licenseKey=user.license_object_key;
  if(hasIdentity){identityKey=await h.upload(env,identity,'identity',prefix);uploaded.push(identityKey);}
  if(hasLicense){licenseKey=await h.upload(env,license,'license',prefix);uploaded.push(licenseKey);}
  await env.DB.prepare('INSERT INTO document_upload_revisions(id,registration_id,previous_version,old_identity_key,old_license_key,new_identity_key,new_license_key) VALUES(?,?,?,?,?,?,?)').bind(key,user.id,version,user.identity_object_key,user.license_object_key,identityKey,licenseKey).run();committed=true;
  return h.json({ok:true,document_version:version+1});
 }catch(error){if(error.message==='storage_unavailable')return fail('storage_unavailable',503);if(['invalid_document','invalid_document_type','invalid_document_content'].includes(error.message))return fail(error.message);return fail('document_upload_conflict',409);}
 finally{if(!committed){const stored=await env.DB.prepare('SELECT new_identity_key,new_license_key FROM document_upload_revisions WHERE id=?').bind(key).first();await Promise.all(uploaded.filter(k=>k!==stored?.new_identity_key&&k!==stored?.new_license_key).map(k=>env.FUKATIS_DOCUMENTS.delete(k).catch(()=>{})));}}
}
