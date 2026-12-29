import {credentials,generate,model} from './cloudflare.mjs';
const source=credentials();
if(!/^[a-f0-9]{32}$/i.test(source.account??'')||!source.token){
 console.error('Missing Workers AI Account ID or token. Use Setup-WorkersAI.cmd or set CF_ACCOUNT_ID and CF_AI_TOKEN on the server.');
 process.exitCode=2;
}else{
 try{
  const result=await generate(source,[{role:'user',content:'Reply with OK only.'}],true);
  if(result.reply)console.log('Workers AI responded successfully:',model);
  else{
   console.error(result.error===424?'Account ID or token permissions rejected.':result.error===429?'Workers AI limit reached.':'No valid model response. Check account, model and provider status.');
   process.exitCode=1;
  }
 }catch{
  console.error('No response from Cloudflare. Check outbound HTTPS to api.cloudflare.com.');
  process.exitCode=1;
 }
}
