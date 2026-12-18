export async function receiveDeliveryStatus(env,reference,{fetcher=fetch}={}){
 const endpoint=String(env.SMS_DELIVERY_STATUS_API_URL||'');
 if(!/^https:\/\/console\.melipayamak\.com\/api\/receive\/status\/[A-Za-z0-9]+$/.test(endpoint))throw Error('delivery_not_configured');
 if(!/^[1-9]\d*$/.test(String(reference))||!Number.isSafeInteger(Number(reference)))throw Error('invalid_receipt');
 const r=await fetcher(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'content-type':'application/json'},body:JSON.stringify({recIds:[Number(reference)]})});
 let body;try{body=await r.json();}catch{throw Error('delivery_unavailable');}
 if(!r.ok||!body||body.status||!Array.isArray(body.results)||body.results.length!==1||!Array.isArray(body.resultsAsCode)||body.resultsAsCode.length!==1||typeof body.results[0]!=='string'||!body.results[0].trim()||!Number.isSafeInteger(body.resultsAsCode[0]))throw Error('delivery_unavailable');
 return {text:body.results[0].trim().slice(0,160),code:body.resultsAsCode[0]};
}
function storageFailure(error,h){
 const missing=/no such (?:column|table)|has no column named/i.test(String(error?.message||''));
 return h.json({ok:false,error:missing?'delivery_schema_required':'delivery_storage_unavailable'},503);
}
// All routes are behind the existing manager authentication and Origin guard.
export async function smsDeliveryRoute(request,env,url,h){
 if(url.pathname!=='/api/fukatis/admin/sms-delivery')return null;
 if(request.method==='GET'){
 try{
 const rows=await env.DB.prepare("SELECT 'document' kind,o.review_event_id id,o.state,o.provider_reference,o.delivery_status,o.delivery_code,o.delivery_checked_at,o.created_at,r.username FROM document_sms_outbox o JOIN fukatis_registrations r ON r.id=o.registration_id UNION ALL SELECT 'readiness' kind,CAST(o.registration_id AS TEXT) id,o.state,o.provider_reference,o.delivery_status,o.delivery_code,o.delivery_checked_at,o.created_at,r.username FROM readiness_sms_outbox o JOIN fukatis_registrations r ON r.id=o.registration_id ORDER BY created_at DESC LIMIT 100").all();return h.json({ok:true,data:rows.results||[],configured:/^https:\/\/console\.melipayamak\.com\/api\/receive\/status\/[A-Za-z0-9]+$/.test(String(env.SMS_DELIVERY_STATUS_API_URL||''))});
 }catch(error){return storageFailure(error,h);}
 }
 if(request.method!=='POST')return h.json({ok:false,error:'method_not_allowed'},405);
 if(!await h.consumeRateLimit(env,request,'sms-delivery-status',12,600))return h.json({ok:false,error:'too_many_attempts'},429);
 let input;try{input=await h.bodyJson(request);}catch{return h.json({ok:false,error:'invalid_request'},422);}if(!input||typeof input!=='object')return h.json({ok:false,error:'invalid_request'},422);const table=input.kind==='document'?'document_sms_outbox':input.kind==='readiness'?'readiness_sms_outbox':null;
 if(!table)return h.json({ok:false,error:'invalid_request'},422);
 const key=input.kind==='document'?'review_event_id':'registration_id';const id=String(input.id||'');
 if(input.kind==='document'?!/^[a-f0-9-]{36}$/.test(id):!/^[1-9]\d*$/.test(id))return h.json({ok:false,error:'invalid_request'},422);
 let row;try{row=await env.DB.prepare(`SELECT provider_reference FROM ${table} WHERE ${key}=?`).bind(id).first();}catch(error){return storageFailure(error,h);}
 if(!row?.provider_reference)return h.json({ok:false,error:'receipt_missing'},409);
 let result;try{result=await receiveDeliveryStatus(env,row.provider_reference,{fetcher:h.fetcher||fetch});}
 catch(e){return h.json({ok:false,error:['delivery_not_configured','invalid_receipt'].includes(e.message)?e.message:'delivery_unavailable'},503);}
 try{await env.DB.prepare(`UPDATE ${table} SET delivery_status=?,delivery_code=?,delivery_checked_at=CURRENT_TIMESTAMP WHERE ${key}=? AND provider_reference=?`).bind(result.text,result.code,id,row.provider_reference).run();}
 catch(error){return storageFailure(error,h);}
 return h.json({ok:true,delivery:result});
}
