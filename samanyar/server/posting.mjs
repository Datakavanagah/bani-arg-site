import {randomUUID} from 'node:crypto';

import {bind} from './chart.mjs';
export function postJournal(db,row,user,at){
 const fields=JSON.parse(row.fields);
 const lines=[];
 function line(account,value){
   if(!value)return;
   if(!Number.isSafeInteger(value))throw Error('Invalid journal line');
   lines.push({account,debit:Math.max(value,0),credit:Math.max(-value,0)});
 }
 const salary=row.kind==='payroll';
 if(salary){
   const {result:r,pay:p}=fields;
   line('هزینه حقوق و مزایا',r.gross);
   line('هزینه بیمه کارفرما',r.company);
   line('حق بیمه پرداختنی',-r.insurance-r.company);
   line('مالیات حقوق پرداختنی',-r.tax);
   line('مساعده کارکنان',-p.advance);
   line('وام کارکنان',-p.loan);
   line('سایر کسورات پرداختنی',-p.otherDeduction);
   if(p.noncash)line('مزایای غیرنقدی تحویل‌شده',-p.noncash);
   line('حقوق پرداختنی',-r.net);
 }else{
   const signed=Math.round(fields.amount*1e6)*(fields.direction==='دریافت'?1:-1);
   line(fields.party,signed);
   line(fields.counter||'حساب واسط خزانه',-signed);
 }
 const debit=lines.reduce((n,l)=>n+l.debit,0);
 if(!debit||debit!==lines.reduce((n,l)=>n+l.credit,0))throw Error('Unbalanced journal');
 const coded=bind(db,row.org,lines,true);
 if(!coded)return false;
 const journal={party:lines.find(l=>l.debit).account,ref:lines.find(l=>l.credit).account,
    amount:debit/1e6,lines:coded,source:row.id,sourceKind:row.kind};
 db.prepare("INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,?,?)")
   .run(randomUUID(),row.org,salary?'سند خودکار حقوق · '+fields.ref:'سند خودکار خزانه · '+row.title,row.deadline,user.id,JSON.stringify(journal),
    JSON.stringify([{actor:user.id,at,step:2,note:'صدور خودکار از سند مبدأ'}]),row.project,row.id);
 return true;
}
