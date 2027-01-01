import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {analysisIntent,supportAnalysisFallback,SUPPORT_ANALYSIS_GUIDANCE} from '../dist/server/support-analysis.js';
const source=await readFile(new URL('../dist/server/index.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('const SUPPORT_KNOWLEDGE ='),source.indexOf('const DEFAULT_FUKATIS_SITE_CONFIG ='));
function reply(){return vm.runInNewContext(code+';supportChatReply',{SUPPORT_ANALYSIS_GUIDANCE,supportAnalysisFallback,analysisIntent,SUPPORT_AI_MODEL:'@cf/test/default',RETIRED_SUPPORT_MODELS:new Set(),cleanText:(v,n)=>String(v||'').trim().slice(0,n),AbortSignal});}

test('economic questions including Persian spacing are not treated as registration requests',async()=>{
 for(const question of ['این پروژه به صرفه هست؟','سامان به‌صرفه است؟','بصرفه هست؟','میارزه؟','به نظرت سرمایه گذاری کنم؟','چرا مشارکت کنم؟','سود این پروژه چقدر است؟']){
  assert.equal(analysisIntent(question),'value',question);
  const result=await reply()(question,[],{},{});assert.equal(result.mode,'knowledge');assert.match(result.answer,/هزینهٔ نهایی/);assert.match(result.answer,/ریسک/);assert.doesNotMatch(result.answer,/گزینه «شروع ثبت/);
 }
});
test('risk and comparison give useful criteria without inventing investment returns',async()=>{
 for(const [question,intent] of [['سود تضمینی داره؟','risk'],['ریسک سرمایه چیه؟','risk'],['امکان برداشت هست؟','risk'],['با طلا مقایسه کن','compare'],['بانک بهتره یا پروژه؟','compare']]){
  assert.equal(analysisIntent(question),intent);const result=await reply()(question,[],{},{});assert.match(result.answer,/نقدشوندگی/);assert.match(result.answer,/سود نقدی/);
 }
 assert.equal(analysisIntent('چطور ثبت‌نام کنم؟'),null);
 const registration=await reply()('چطور ثبت‌نام کنم؟',[],{},{});assert.equal(registration.mode,'grounded');assert.match(registration.answer,/دریافت کد پیگیری/);
});
test('configured AI receives analysis scope, grounded context and conversation while no private account data is added',async()=>{
 let input;const history=[{role:'user',content:'برای کسب‌وکار می‌خواهم'}];const env={AI:{run:async(model,payload)=>{input=payload;return {response:'برای ارزیابی، هزینه و زمان اجرا را بررسی کنید.'};}}};
 const result=await reply()('این پروژه به صرفه است؟',history,env,{text:'خبر عمومی منتشرشده'});
 assert.equal(result.mode,'cloudflare-ai');assert.match(result.answer,/ارزیابی/);
 assert.ok(input.messages[0].content.includes(SUPPORT_ANALYSIS_GUIDANCE));assert.match(input.messages[0].content,/خبر عمومی منتشرشده/);assert.equal(input.messages[1].content,history[0].content);assert.equal(input.messages.at(-1).content,'این پروژه به صرفه است؟');
});
test('model failure and empty model output both preserve useful economic guidance',async()=>{
 for(const run of [async()=>{throw Error('provider failed');},async()=>({response:''})]){const result=await reply()('پروژه سامان به‌صرفه است؟',[],{AI:{run}},{});assert.equal(result.mode,'knowledge');assert.match(result.answer,/هزینهٔ فرصت/);assert.match(result.answer,/قیمت نهایی/);}
});
test('factual unknown questions do not acquire a fabricated analytic answer',async()=>{
 assert.equal(supportAnalysisFallback('تاریخ دقیق تحویل چه روزی است؟'),'');
 const result=await reply()('آدرس دفتر بانی ارگ کجاست؟',[],{},{});assert.match(result.answer,/استان مرکزی، شهر اراک، عباس آباد، کوچه عضد ۲، ساختمان صدف، طبقه همکف، واحد ۳۶/);
});
