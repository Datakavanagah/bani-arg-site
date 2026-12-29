import {parse} from '@babel/parser';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const src=fileURLToPath(new URL('../src',import.meta.url));
const forms=[];
const attr=(node,key)=>node.openingElement.attributes.find(a=>a.name?.name===key);
const type=node=>node.openingElement.name.name;
const files=readdirSync(src,{recursive:true}).map(f=>f.replaceAll('\\','/')).filter(f=>f.endsWith('.tsx')).sort();
for(const file of files){
  const tree=parse(readFileSync(join(src,file),'utf8'),{sourceType:'module',plugins:['typescript','jsx']});
  function walk(node,form=null){
    if(!node||typeof node!=='object')return;
    if(node.type==='JSXElement'){
      const tag=type(node);
      if(tag==='form'){
        if(form)form.nested=true;
        form={path:file+':'+node.loc.start.line,submit:!!attr(node,'onSubmit'),nested:false,buttons:0,fields:[]};
        forms.push(form);
      }
      if(form&&['input','select','textarea'].includes(tag)){
        form.fields.push(attr(node,'name')?.value?.value||tag);
      }
      if(form&&tag==='button'&&attr(node,'type')?.value?.value!=='button')form.buttons++;
    }
    for(const [k,v] of Object.entries(node))if(!['loc','comments','extra'].includes(k))walk(v,form);
  }
  walk(tree.program);
}
const issues=forms.filter(f=>!f.submit||f.nested||!f.buttons);
console.log({files:files.length,forms:forms.length,issues:issues.map(i=>i.path)});
const lines=['# فهرست فرم‌های JSX','','این فهرست شامل رابط اصلی، دمو و نسخه قدیمی است. هر سطر محل تعریف یک فرم را نشان می‌دهد. وجود کد ثبت به معنی آزمون عملی ارسال اطلاعات نیست. فیلدهای داخل کامپوننت‌های فرزند ممکن است در فهرست نباشند.','','| محل | رویداد ثبت | دکمه احتمالی ثبت | فرم تودرتو | فیلدهای مستقیم |','|---|---|---|---|---|'];
for(const f of forms)lines.push('| '+[f.path,f.submit?'دارد':'بررسی شود',f.buttons,f.nested?'بررسی شود':'خیر',f.fields.join('، ')||'—'].join(' | ')+' |');
writeFileSync(new URL('./form-inventory.md',import.meta.url),lines.join('\n')+'\n');
if(forms.some(f=>f.nested||!f.submit))process.exitCode=1;
