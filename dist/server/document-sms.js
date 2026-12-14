const URL_PATTERN=/^https:\/\/console\.melipayamak\.com\/api\/send\/shared\/[A-Za-z0-9]+$/;
export const APPROVED_DOCUMENT_SMS_TEMPLATES=Object.freeze({approved:617485,rejected:617486});
function documentTemplateId(env,decision){
 if(!Object.hasOwn(APPROVED_DOCUMENT_SMS_TEMPLATES,decision))return undefined;
 const id=env[decision==='approved'?'SMS_DOCUMENTS_APPROVED_TEMPLATE_ID':'SMS_DOCUMENTS_REJECTED_TEMPLATE_ID'];
 return id===undefined||id===''?APPROVED_DOCUMENT_SMS_TEMPLATES[decision]:id;
}
export function documentSmsConfigured(env,decision){const id=documentTemplateId(env,decision);return env.SMS_DOCUMENTS_ENABLED==='true'&&URL_PATTERN.test(String(env.SMS_DOCUMENTS_API_URL||''))&&/^[1-9]\d*$/.test(String(id||''))&&Number(id)<=2147483647;}
export function documentSmsIssues(env){
 const issues=[];
 if(env.SMS_DOCUMENTS_ENABLED!=='true')issues.push('disabled');
 if(!URL_PATTERN.test(String(env.SMS_DOCUMENTS_API_URL||'')))issues.push('shared_service_missing');
 for(const decision of ['approved','rejected']){const id=documentTemplateId(env,decision);if(!/^[1-9]\d*$/.test(String(id||''))||Number(id)>2147483647)issues.push(decision+'_template_invalid');}
 return issues;
}
export async function sendDocumentReviewSms(env,eventId,{fetcher=fetch}={}){
 const db=env.DB,now=Math.floor(Date.now()/1000);
 await db.prepare("UPDATE document_sms_outbox SET state='unknown',error_code='delivery_unknown',lock_token='',lock_until=0 WHERE review_event_id=? AND state='sending' AND lock_until<?").bind(eventId,now).run();
 const row=await db.prepare('SELECT o.*,r.phone,r.tracking_code,r.document_version current_version,r.document_review_status,r.archived_at FROM document_sms_outbox o JOIN fukatis_registrations r ON r.id=o.registration_id WHERE o.review_event_id=?').bind(eventId).first();
 if(!row||!['pending','failed'].includes(row.state))return row?.state||'missing';
 if(row.archived_at||row.document_version!==row.current_version||row.decision!==row.document_review_status){await db.prepare("UPDATE document_sms_outbox SET state='cancelled',error_code='review_superseded',updated_at=CURRENT_TIMESTAMP WHERE review_event_id=? AND state IN ('pending','failed')").bind(eventId).run();return 'cancelled';}
 if(!documentSmsConfigured(env,row.decision))return row.state;
 const token=crypto.randomUUID();
 const claim=await db.prepare("UPDATE document_sms_outbox SET state='sending',attempts=attempts+1,lock_token=?,lock_until=?,updated_at=CURRENT_TIMESTAMP WHERE review_event_id=? AND state IN ('pending','failed') AND lock_until<? AND EXISTS(SELECT 1 FROM fukatis_registrations r WHERE r.id=document_sms_outbox.registration_id AND r.archived_at IS NULL AND r.document_version=document_sms_outbox.document_version AND r.document_review_status=document_sms_outbox.decision)").bind(token,now+90,eventId,now).run();
 if(!Number(claim.meta?.changes))return (await db.prepare('SELECT state FROM document_sms_outbox WHERE review_event_id=?').bind(eventId).first())?.state||'pending';
 let state='unknown',error='delivery_unknown',reference='';
 try{const r=await fetcher(env.SMS_DOCUMENTS_API_URL,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'content-type':'application/json'},body:JSON.stringify({to:row.phone,bodyId:Number(documentTemplateId(env,row.decision)),args:[row.tracking_code]})});const body=await r.json();
 if(r.ok&&((typeof body.recId==='string'&&/^[1-9]\d{0,30}$/.test(body.recId))||(Number.isSafeInteger(body.recId)&&body.recId>0))){state='sent';error='';reference=String(body.recId);}else if(r.status>=400&&r.status<500){state='failed';error='provider_rejected';}
 }catch{}
 await db.prepare("UPDATE document_sms_outbox SET state=?,error_code=?,provider_reference=?,sent_at=CASE WHEN ?='sent' THEN CURRENT_TIMESTAMP ELSE sent_at END,lock_token='',lock_until=0,updated_at=CURRENT_TIMESTAMP WHERE review_event_id=? AND lock_token=?").bind(state,error,reference,state,eventId,token).run();return state;
}
// Caller has already checked manager role and Origin. Never exposes provider URL or response.
export async function documentSmsRoute(request,env,url,h){
 if(url.pathname==='/api/fukatis/admin/document-sms'&&request.method==='GET'){
 await env.DB.prepare("UPDATE document_sms_outbox SET state='unknown',error_code='delivery_unknown',lock_token='',lock_until=0 WHERE state='sending' AND lock_until<unixepoch()").run();
 const rows=await env.DB.prepare('SELECT o.review_event_id,o.document_version,o.decision,o.state,o.attempts,o.created_at,r.username FROM document_sms_outbox o JOIN fukatis_registrations r ON r.id=o.registration_id ORDER BY o.created_at DESC,o.rowid DESC LIMIT 100').all();return h.json({ok:true,data:rows.results||[],configuration_issues:documentSmsIssues(env),configured:{approved:documentSmsConfigured(env,'approved'),rejected:documentSmsConfigured(env,'rejected')}});
 }
 const retry=url.pathname.match(/^\/api\/fukatis\/admin\/document-sms\/([a-f0-9-]{36})\/retry$/);
 if(retry&&request.method==='POST'){
 if(!await h.consumeRateLimit(env,request,'document-sms-retry',8,600))return h.json({ok:false,error:'too_many_attempts'},429);
 const row=await env.DB.prepare('SELECT state,decision FROM document_sms_outbox WHERE review_event_id=?').bind(retry[1]).first();if(!row)return h.json({ok:false,error:'not_found'},404);
 const state=await sendDocumentReviewSms(env,retry[1]);return h.json({ok:true,state,configured:documentSmsConfigured(env,row.decision)});
 }return null;
}
