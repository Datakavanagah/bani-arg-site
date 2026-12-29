export const extras={daily:'مزد روزانه',spouse:'حق تأهل',increment:'پایه سنوات روزانه',continuous:'مزایای مستمر',variable:'مزایای غیرمستمر',unemployment:'بیمه بیکاری',employerOnly:'سهم کارفرما بدون بیکاری'};
export const labels={
 keep:'حفظ مقدار قالب',zero:'صفر',national:'کد ملی',insurance:'شماره بیمه',party:'کد پرسنلی',
 year:'سال چهاررقمی',shortYear:'سال دو رقمی',month:'ماه',period:'سال و ماه بدون جداکننده',count:'تعداد کارکنان',
 worked:'روز کارکرد',base:'حقوق پایه ماه',earned:'حقوق کارکرد',gross:'ناخالص',benefits:'جمع مزایا',premium:'بیمه سهم کارمند',
 company:'سهم کارفرما با بیکاری',extra:'اضافه‌کاری',net:'خالص',tax:'مالیات فیش',deductions:'جمع کسورات',
 insured:'مبنای بیمه',food:'بن',housing:'مسکن',family:'اولاد و تأهل با هم',seniority:'سنوات دوره',bonus:'پاداش',other:'سایر مزایا',eid:'عیدی در پاداش',noncash:'مزایای غیرنقدی',...extras
};
const identity=['national','insurance','party'];
const money=Object.keys(labels).slice(Object.keys(labels).indexOf('base'));
const ascii=bytes=>Array.from(bytes,b=>String.fromCharCode(b)).join('');
const bytes=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
function check(ok,msg){if(!ok)throw Error(msg)}
export function parseTemplate(input,role,delimiter=','){
 const raw=new Uint8Array(input);
 check(raw.length&&raw.length<=8000000,'اندازه قالب باید بین یک بایت و ۸ مگابایت باشد.');
 if(role==='WP'||role==='WH'){
   const bom=raw[0]===239&&raw[1]===187&&raw[2]===191;
   const source=ascii(raw.subarray(bom?3:0));
   check(!source.includes('\0'),'قالب متنی با بایت صفر پشتیبانی نمی‌شود.');
   const sep=source.includes('\r\n')?'\r\n':'\n';
   const lines=source.split(sep);
   const trailing=lines.at(-1)==='';
   if(trailing)lines.pop();
   check(lines.length<=30000&&lines.every(r=>r.length<=64000),'تعداد یا طول ردیف‌های فایل متنی بیشتر از حد پشتیبانی است.');
   const cells=lines.map(r=>r.split(delimiter));
   const width=cells[0]?.length;
   check(width>=2&&width<=250&&cells.every(r=>r.length===width&&r.every(c=>!c.includes('\r')&&(!c.includes('"')||/^"[^"]*"$/.test(c)))),'جداکننده یا تعداد ستون‌های فایل متنی معتبر نیست.');
   return {role,signature:role+':'+width+':'+delimiter.charCodeAt(0),columns:cells[0].map((_,i)=>String(i+1)),cells,
    write(rows){
     const result=rows.map(({index,values})=>values.map((v,j)=>{
       const old=cells[index][j];
       return v===null?old:old.startsWith('"')?'"'+v+'"':v;
     }).join(delimiter)).join(sep);
     return bytes((bom?'\xef\xbb\xbf':'')+result+(trailing?sep:''));
    }};
 }
 const view=new DataView(raw.buffer,raw.byteOffset,raw.length);
 check(raw.length>64&&[3,131].includes(raw[0]),'فایل DBF سازگار با dBase III انتخاب کنید.');
 const count=view.getUint32(4,true),head=view.getUint16(8,true),length=view.getUint16(10,true);
 check(count>0&&count<=30000&&head>=65&&head+count*length<=raw.length&&raw[head-1]===13&&(head-33)%32===0,'ساختار DBF ناقص است.');
 const defs=[];let offset=1;
 for(let i=32;i<head-1;i+=32){
   const name=ascii(raw.slice(i,i+11)).split('\0')[0].trim();
   const size=raw[i+16],type=ascii(raw.slice(i+11,i+12));
   check(/^\w+$/.test(name)&&size>0&&['C','N','D','L','F'].includes(type),'نوع ستون DBF پشتیبانی نمی‌شود.');
   defs.push({name,size,type,offset,decimal:raw[i+17]});offset+=size;
 }
 check(offset===length&&defs.length<=250&&defs.some(d=>d.name.startsWith(role==='DSKKAR'?'DSK_':'DSW_')),'نوع فایل یا طول ستون‌ها اشتباه است.');
 if(role==='DSKKAR')check(count===1,'برای هر کارگاه یک قالب تک‌ردیفی انتخاب کنید.');
 const cells=Array.from({length:count},(_,i)=>{
   const start=head+i*length;
   check(raw[start]===32,'رکورد حذف‌شده در قالب وجود دارد.');
   return defs.map(d=>ascii(raw.subarray(start+d.offset,start+d.offset+d.size)));
 });
 return {role,signature:role+':'+defs.map(d=>d.name+':'+d.type+d.size+'.'+d.decimal).join(','),columns:defs.map(d=>d.name),cells,
  write(rows){
   const out=new Uint8Array(head+length*rows.length+1);
   out.set(raw.subarray(0,head));
   const now=new Date();
   out.set([now.getFullYear()-1900,now.getMonth()+1,now.getDate()],1);
   new DataView(out.buffer).setUint32(4,rows.length,true);
   rows.forEach(({index,values},i)=>{
     const pos=head+i*length;
     out.set(raw.subarray(head+index*length,head+(index+1)*length),pos);
     values.forEach((value,j)=>{
       if(value===null)return;
       const d=defs[j];
       check(['C','N'].includes(d.type)&&!d.decimal&&value.length<=d.size,'مقدار یا نوع ناسازگار در ستون '+d.name);
       out.set(bytes(d.type==='N'?value.padStart(d.size):value.padEnd(d.size)),pos+d.offset);
     });
   });out[out.length-1]=26;return out;
  }};
}
export function generatePair(templates,layouts,staff,period,unit=10){
 check(staff.length&&staff.every(s=>!s.blocked),'فیش باز یا فاقد محاسبه در دوره وجود دارد.');
 check(/^1405\/(0[1-9]|1[012])$/.test(period)&&[1,10].includes(unit),'دوره یا واحد نامعتبر است.');
 const sso=templates[0].role==='DSKKAR';
 check(templates.length===2&&templates[1].role===(sso?'DSKWOR':'WH'),'جفت قالب کامل نیست.');
 check(staff.every(s=>s.national&&(!sso||s.insurance)),'شناسه‌های پرسنل را تکمیل کنید.');
 const [year,month]=period.split('/');
 const covered=new Set();
 const files=templates.map((t,i)=>{
   const {mapping,signature}=layouts[i];
   check(signature===t.signature&&mapping.length===t.columns.length&&mapping.every(k=>Object.hasOwn(labels,k)), 'همه ستون‌ها را تعیین تکلیف کنید.');
   const header=t.role==='DSKKAR';
   const ids=mapping.filter(k=>identity.includes(k));
   check(header?!ids.length:ids.length>0,'ستون شناسایی کارکنان را مشخص کنید.');
   const key=ids[0],source=new Map();
   if(!header)t.cells.forEach((r,index)=>{
     const value=r[mapping.indexOf(key)].replaceAll('"','').trim();
     check(value&&!source.has(value),'شناسه خالی یا تکراری در '+t.role);source.set(value,index);
   });
   const rows=(header?[{}]:staff).map(s=>{
     const index=header?0:source.get(s[key]);
     check(index!==undefined,'ردیف متناظر با کد پرسنلی '+s.party+' در '+t.role+' پیدا نشد.');
     const values=mapping.map((k,j)=>{
       if(k==='keep')return null;
       if(identity.includes(k)){
         check(s[k]&&t.cells[index][j].replaceAll('"','').trim()===s[k],'شناسه‌های قالب با پرسنل مطابقت ندارند.');
         return null;
       }
       if(!header)covered.add(k);
       const fixed={year,shortYear:year.slice(-2),month,period:year+month,count:String(staff.length),zero:'0'};
       if(Object.hasOwn(fixed,k))return fixed[k];
       if(Object.hasOwn(extras,k))check(staff.every(p=>Number.isSafeInteger(p[k])&&p[k]>=0),'مبلغ تکمیلی را وارد کنید · '+labels[k]);
       const value=(header?staff.reduce((n,x)=>n+x[k],0):s[k])*(money.includes(k)?unit:1);
       check(Number.isSafeInteger(value)&&value>=0,'مقدار نامعتبر در '+labels[k]);return String(value);
     });
     return {index,values};
   });
   if(header)check(mapping.includes('count')&&mapping.includes('insured')&&mapping.includes('premium'),'تعداد، جمع مشمول و بیمه کارمند را در کارگاه مشخص کنید.');
   if(sso)check(mapping.includes('month')&&(mapping.includes('year')||mapping.includes('shortYear')),'سال و ماه بیمه را تعیین کنید.');
   return {name:t.role+(sso?'00.dbf':year+month+'.txt'),data:t.write(rows)};
 });
 check(covered.has('worked')&&(sso?covered.has('insured')&&covered.has('premium'):covered.has('gross')&&covered.has('tax')),'ستون روز کارکرد و مبالغ اصلی بیمه یا حقوق و مالیات را مشخص کنید.');
 return files;
}
