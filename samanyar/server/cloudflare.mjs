import {execFileSync} from 'node:child_process';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {existsSync,statSync} from 'node:fs';
export const model='@cf/meta/llama-3.3-70b-instruct-fp8-fast';
let saved,stamp;
export function credentials(){
 const account=process.env.CF_ACCOUNT_ID||process.env.CLOUDFLARE_ACCOUNT_ID;
 const token=process.env.CF_AI_TOKEN||process.env.CLOUDFLARE_API_TOKEN||process.env.CLOUDFLARE_AI_API_TOKEN;
 if(account||token)return {account:account?.trim(),token:token?.trim()};
 if(process.platform!=='win32')return {};
 const file=join(homedir(),'.samanyar-workers-ai.xml');
 if(!existsSync(file)){saved=stamp=undefined;return {}}
 try{
  const time=statSync(file).mtimeMs;
  if(time!==stamp){
   const ps=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
   const raw=execFileSync(ps,['-NoProfile','-NonInteractive','-Command',`$ErrorActionPreference='Stop'; $c=Import-Clixml -LiteralPath (Join-Path $HOME '.samanyar-workers-ai.xml'); @{account=$c.UserName;token=$c.GetNetworkCredential().Password}|ConvertTo-Json -Compress`],{env:{...process.env,PSModulePath:join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','Modules')},windowsHide:true,timeout:5000,stdio:['ignore','pipe','ignore']});
   saved=JSON.parse(raw.toString());stamp=time;
  }
  return saved;
 }catch{return {}}
}
export async function generate({account,token,send=fetch},messages,test){
 const r=await send('https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+model,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({max_tokens:test?16:480,messages})});
 if(!r.ok)return {error:r.status===429?429:[401,403].includes(r.status)?424:502};
 const data=await r.json();
 const reply=typeof data.result?.response==='string'?data.result.response.trim().slice(0,5000):'';
 return !reply||data.success===false?{error:502}:{reply};
}
