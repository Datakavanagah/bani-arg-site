export const regimes={general:'عمومی',region:'بخشودگی ۵۰٪ منطقه مشمول ماده ۹۲',exempt:'معافیت کامل بند ۱۴ ماده ۹۱',academic:'هیئت علمی یا قاضی مشمول نرخ ۱۰٪'};
export const allowances={eid:'عیدی یا پاداش پایان سال از پاداش',noncash:'مزایای غیرنقدی تحویل‌شده از سایر مزایا',travel:'مأموریت شغلی از سایر مزایا',medical:'درمان مستند ماده ۹۱ از سایر مزایا',termination:'پایان خدمت و بازخرید مرخصی از سایر مزایا'};
export function relief(p){
 const regime=p.regime??'general';
 if(!Object.hasOwn(regimes,regime)||typeof regime!=='string')return;
 const evidence=typeof p.evidence==='string'?p.evidence.trim():'';
 const result={regime,evidence};
 let total=0;
 for(const key of Object.keys(allowances)){
   const value=p[key]??0;
   if(!Number.isSafeInteger(value)||value<0)return;
   result[key]=value;
   if(key!=='eid')total+=value;
 }
 if(result.eid>p.bonus||total>p.other||evidence.length>120||
   ((total||result.eid||regime!=='general'||p.additional)&&!evidence))return;
 return result;
}
export function annual(rows,months=12){
 let gross=0,insurance=0,eid=0,noncash=0,other=0,paid=0;
 const modes=new Set();
 for(const {pay:p,result:r} of rows){
   if(!p||!r)return;
   modes.add(p.regime??'general');
   gross+=r.gross;insurance+=r.insurance;paid+=r.tax;
   eid+=p.eid??0;noncash+=p.noncash??0;
   other+=(p.additional??0)+(p.travel??0)+(p.medical??0)+(p.termination??0);
 }
 if(!modes.size||!Number.isInteger(months)||months<1||months>12)return;
 const regime=modes.size===1?[...modes][0]:'mixed';
 const eidUsed=Math.min(eid,40000000),noncashUsed=Math.min(noncash,80000000);
 const base=40000000*months;
 const taxable=Math.max(0,gross-insurance-eidUsed-noncashUsed-other-base);
 let sum=0,low=0;
 for(const [i,limit] of [40,60,80,100,Infinity].entries()){
   const top=limit*1000000*months;
   sum+=Math.max(0,Math.min(top,taxable)-low)*(10+i*5);
   low=top;
 }
 const due=regime==='mixed'?null:regime==='exempt'?0:Math.round(regime==='academic'?taxable/10:sum/(regime==='region'?200:100));
 return {months,gross,insurance,base,eidUsed,noncashUsed,other,taxable,due,paid,balance:due===null?null:due-paid,regime};
}
export function cumulative(prior,current,period){
 const month=Number(period.slice(5));
 prior=prior.filter(f=>!f.external||f.ref<=period);
 if(prior.some(f=>!f.external&&f.ref>=period))return;
 const {input,result}=current;
 const special=relief(input);
 if(!special)return;
 const pay={...input,...special,policy:'1405-cumulative'};
 const ytd=annual([...prior,{pay,result:{...result,tax:0}}],month);
 if(!ytd)return;
 const official=ytd.regime==='mixed'||prior.some(f=>f.external);
 if(official){
   if(!Number.isSafeInteger(input.assigned)||input.assigned<0||typeof input.notice!=='string'||!input.notice.trim()||input.notice.length>120)return;
   Object.assign(pay,{assigned:input.assigned,notice:input.notice.trim()});
 }
 const tax=official?input.assigned:Math.max(0,ytd.balance);
 const deductions=result.deductions-result.tax+tax+special.noncash;
 if(deductions>result.gross)return;
 return {pay,result:{...result,taxable:ytd.taxable,tax,deductions,net:result.gross-deductions,ytd}};
}
