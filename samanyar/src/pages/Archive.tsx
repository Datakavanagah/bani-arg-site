import {apiBase} from '../environment';
import {useEffect,useState} from 'react';
import type {DocumentItem} from '../types';
import type {RemoteDocs} from './DocumentsPage';

export type Folder={id:string;name:string;parent:string};
const input='w-full rounded-lg border border-slate-200 bg-transparent p-2 dark:border-slate-700 dark:bg-slate-900';
const btn='rounded-lg brand-btn px-3 py-2 text-white disabled:opacity-50';
function path(list:Folder[],id=''){
  const chain:Folder[]=[];
  for(let f=list.find(x=>x.id===id);f;f=list.find(x=>x.id===f!.parent))chain.unshift(f);
  return chain;
}
export function inside(list:Folder[],id:string,doc:DocumentItem){
  return !id||path(list,doc.archive).some(f=>f.id===id);
}
function options(list:Folder[],exclude=''){
  return list.map(f=>path(list,f.id)).filter(chain=>!chain.some(f=>f.id===exclude)).map(chain=>
    <option key={chain.at(-1)!.id} value={chain.at(-1)!.id}>{chain.map(f=>f.name).join(' / ')}</option>);
}
export function Tree({remote,value,choose}:{remote:RemoteDocs;value:string;choose:(id:string)=>void}){
  const list=remote.folders;
  const [closed,collapse]=useState<string[]>([]);
  const current=list.find(f=>f.id===value);
  const [edit,mode]=useState('');
  function branch(parent:string):React.ReactNode{
    return list.filter(f=>f.parent===parent).map(f=><div key={f.id}>
      <div className={'flex items-center rounded-lg '+(value===f.id?'bg-indigo-100 text-indigo-800':'')}>
        {list.some(x=>x.parent===f.id)?<button aria-label={'باز و بسته کردن '+f.name} aria-expanded={!closed.includes(f.id)} className="p-2"
          onClick={()=>collapse(closed.includes(f.id)?closed.filter(x=>x!==f.id):[...closed,f.id])}>{closed.includes(f.id)?'◂':'▾'}</button>:<span className="p-2 text-indigo-400">▪</span>}
        <button className="flex-1 text-start py-2 break-words" onClick={()=>{choose(f.id);mode('')}}>{f.name}</button>
      </div>
      {!closed.includes(f.id)&&<div className="ms-2 border-s border-slate-200 ps-1">{branch(f.id)}</div>}
    </div>);
  }
  return <section className="border-t pt-3 text-xs space-y-2 overflow-auto">
    <button className="font-bold p-2" onClick={()=>{choose('');mode('')}}>بایگانی شخصی</button>
    {branch('')}
    {current&&<p className="text-indigo-500">{path(list,value).map(f=>f.name).join(' / ')}</p>}
    <div className="flex gap-2 flex-wrap text-indigo-500">
      <button onClick={()=>mode('add')}>{current?'＋ زیرپوشه':'＋ پوشه'}</button>
      {current&&<><button onClick={()=>mode('edit')}>ویرایش و انتقال</button>
        <button onClick={async()=>{if(confirm('پوشه خالی حذف شود؟')&&await remote.post('archive',{action:'remove',id:value})){choose('');mode('')}}}>حذف پوشه خالی</button></>}
    </div>
    {edit&&<form key={edit+value} className="space-y-2" onSubmit={async e=>{
      e.preventDefault();const d=new FormData(e.currentTarget);
      if(await remote.post('archive',{action:edit,id:value,name:d.get('name'),parent:d.get('parent')})){mode('');collapse([])}
    }}>
      <input className={input} name="name" placeholder="نام پوشه" required maxLength={60} defaultValue={edit==='edit'?current?.name:''}/>
      <select className={input} aria-label="پوشه مادر" name="parent" defaultValue={edit==='edit'?current?.parent:value}>
        <option value="">ریشه بایگانی</option>{options(list,edit==='edit'?value:'')}
      </select>
      <button disabled={remote.busy} className={btn}>ذخیره پوشه</button> <button type="button" onClick={()=>mode('')}>انصراف</button>
    </form>}
    {remote.error&&<p role="alert">{remote.error}</p>}
  </section>
}

async function read(remote:RemoteDocs,data:object,signal?:AbortSignal){
  const res=await fetch(apiBase+'archive/read',{method:'POST',signal,headers:{'Content-Type':'application/json','X-Samanyar':'projects','X-Account':remote.id},body:JSON.stringify(data)});
  if(!res.ok)throw Error(res.status===429?'پردازشگر مشغول است. دوباره تلاش کنید.':res.status===409?'نسخه تغییر کرده است. صفحه را تازه کنید.':'پردازش انجام نشد. دسترسی، نوع فایل و محدودیت صفحات را بررسی کنید.');
  return res.json();
}
export function useMatches(remote:RemoteDocs|undefined,query:string){
  const [hits,set]=useState<string[]>([]);
  const [status,show]=useState('');
  const allowed=remote?.documentControl&&remote.rights.includes('documents.download');
  useEffect(()=>{
    set([]);show('');
    if(!remote||!allowed||!query.trim())return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const result:{doc:string;rev:number}[]=await read(remote,{action:'search',q:query.trim()},controller.signal);
        if(!controller.signal.aborted)set(result.map(r=>r.doc+'-'+r.rev));
      }catch{if(!controller.signal.aborted)show('جست‌وجوی متن فایل انجام نشد.')}
    },300);
    return ()=>{clearTimeout(timer);controller.abort()};
  },[remote?.id,remote?.documents,allowed,query]);
  return {hits,status};
}

export function Inspector({remote,doc}:{remote:RemoteDocs;doc:DocumentItem}){
  const [view,set]=useState<{image:string;pages:number;page:number}>();
  const [busy,wait]=useState('');
  const [message,show]=useState('');
  const [source,index]=useState(doc.indexSource);
  const file=doc.versions[0];
  const preview=/\.(pdf|png|jpe?g|webp)$/i.test(file.filename??'');
  async function run(action:string,page=1){
    wait(action);show('');
    try{
      const data=await read(remote,{action,page,doc:doc.id,base:file.rev});
      if(action==='preview')set({...data,page});
      else {index(data.source);show('متن نسخه جاری برای جست‌وجو آماده شد.')}
    }catch(e){show((e as Error).message)}finally{wait('')}
  }
  return <section className="space-y-3 text-xs">
    {!remote.viewer&&!!remote.folders.length&&<label className="block">محل سند در بایگانی شخصی
      <select className={input} value={doc.archive??''} disabled={remote.busy} onChange={e=>remote.post('archive',{action:'file',doc:doc.id,parent:e.target.value})}>
        <option value="">بدون پوشه شخصی</option>{options(remote.folders)}
      </select>
    </label>}
    {remote.rights.includes('documents.download')&&<>
      <div className="flex flex-wrap gap-3 items-center">
        {preview&&<button className={btn} disabled={!!busy} onClick={()=>view?set(undefined):run('preview')}>{view?'بستن تصویر':'پیش‌نمایش فایل'}</button>}
        {source?<span className="text-teal-600">قابل جست‌وجو · {source}</span>:!remote.viewer&&remote.id===doc.owner&&(preview||/\.(txt|csv|md)$/i.test(file.filename??''))&&
          <button className="text-indigo-500" disabled={!!busy} onClick={()=>run('index')}>استخراج متن و OCR</button>}
      </div>
      <p role="status">{busy?'در حال پردازش…':message}</p>
      {view&&<div className="space-y-2">
        {view.pages>1&&<div className="flex items-center justify-between">
          <button disabled={!!busy||view.page===1} onClick={()=>run('preview',view.page-1)}>قبلی</button>
          <span>{view.page.toLocaleString('fa')} از {view.pages.toLocaleString('fa')}</span>
          <button disabled={!!busy||view.page===view.pages} onClick={()=>run('preview',view.page+1)}>بعدی</button>
        </div>}
        <img className="rounded-xl mx-auto" src={'data:image/jpeg;base64,'+view.image} alt={'پیش‌نمایش '+doc.title}/>
      </div>}
      {preview&&!source&&<p className="opacity-70">استخراج محلی فارسی و انگلیسی برای تصاویر و PDF تا ۵۰ صفحه شامل حداکثر ۱۰ صفحه اسکن‌شده</p>}
    </>}
  </section>
}
