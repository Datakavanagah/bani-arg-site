const formats=new Map(['persian','gregory'].map(calendar=>[calendar,new Intl.DateTimeFormat('sv-SE',{calendar,timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'})]));
export function projectSignals(p,now=new Date()){
 if(p.status==='تکمیل‌شده')return [];
 const reasons=[];
 if(p.status==='عقب‌افتاده')reasons.push('تأخیر ثبت‌شده');
 if(p.status==='توقف موقت')reasons.push('توقف موقت');
 if(p.budgetTotal>0&&p.budgetSpent>p.budgetTotal)reasons.push('عبور از بودجه');
 const raw=String(p.endDate).replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
 const parts=raw.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
 if(parts){
  const [,y,m,d]=parts;
  const day=formats.get(+y<1700?'persian':'gregory').formatToParts(now);
  const date=Object.fromEntries(day.map(v=>[v.type,v.value]));
  if(y+m.padStart(2,'0')+d.padStart(2,'0')<date.year+date.month+date.day)reasons.push('عبور از موعد پایان');
 }
 for(const risk of p.risks??[])if(risk.severity==='بحرانی')reasons.push(risk.title);
 return reasons;
}
