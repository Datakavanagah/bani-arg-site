import {EmptyPanel} from './Interior';
import {Metrics} from './Interior';
import {persianDate} from './PersianField';
import {Module} from './Module';
import {Choices} from './Choices';
import React, { useMemo, useState } from 'react';
import {Lifecycle,Stage,StageFilter,Verify,matches} from './Lifecycle';
import {
  Download,
  Eye,
  FileText,
  Folder,
  Share2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { StatusLabel } from '../components/ui/StatusLabel';
import { Modal } from '../components/ui/Modal';
import { DocumentItem } from '../types';
import { toPersianDigits } from '../utils/format';

const FOLDERS: ('همه' | DocumentItem['folder'])[] = [
  'همه',
  'آیین‌نامه‌ها',
  'قراردادهای نمونه',
  'مستندات فنی',
  'صورت‌جلسات هیئت‌مدیره',
  'گزارش‌های مالی',
];

import {Tree,Inspector,inside,useMatches,type Folder as ArchiveFolder} from './Archive';
export type RemoteDocs={people:{id:string;unit:string;fullName?:string}[];provider?:string;
  documentControl?:boolean;
  folders:ArchiveFolder[];
  documents:(DocumentItem & {filename:string})[];id:string;viewer:boolean;rights:string[];error:string;busy:boolean;
  post:(url:string,data:object)=>Promise<boolean>;
  download:(id:string,name:string)=>Promise<boolean>
}
function NewVersion({doc,remote}:{doc:DocumentItem;remote:RemoteDocs}){
  const [message,setMessage]=useState('');
  const [reading,setReading]=useState(false);
  return <details className="mb-3 rounded-xl bg-indigo-50 p-3 text-xs dark:bg-slate-800">
    <summary className="cursor-pointer font-bold">ثبت نسخه جدید</summary>
    <form className="mt-3 space-y-3" onSubmit={async e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      const file=data.get('file');
      if(!(file instanceof File)||!file.size||file.size>5242880)return setMessage('فایل غیرخالی تا ۵ مگابایت انتخاب کنید.');
      setReading(true);setMessage('');
      try{
        const content=await new Promise<string>((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(String(reader.result).split(',')[1]);
          reader.onerror=()=>reject(reader.error);
          reader.readAsDataURL(file);
        });
        await remote.post('documents/'+doc.id+'/versions',{base:doc.versions[0].rev,note:data.get('note'),filename:file.name,content});
      }catch{setMessage('خواندن یا ثبت فایل انجام نشد.')}
      finally{setReading(false)}
    }}>
      <p>{doc.lifecycle&&doc.lifecycle.state!=='normal'?'نسخه جدید پیش‌نویس می‌شود و دسترسی دریافت‌کنندگان تا انتشار دوباره متوقف می‌شود.':'همکاران دارای دسترسی، فایل جدید را می‌بینند.'} پیوست پرونده‌های قبلی تغییر نمی‌کند.</p>
      <input aria-label="فایل نسخه جدید" className="w-full" name="file" type="file" required/>
      <input className="w-full rounded-lg p-2 dark:bg-slate-900" name="note" required maxLength={300} placeholder="خلاصه تغییرات"/>
      {message&&<p role="alert">{message}</p>}
      <button disabled={reading||remote.busy} className="rounded-lg brand-btn px-4 py-2 text-white">ذخیره نسخه</button>
    </form>
  </details>
}
export const DocumentsPage = ({remote}:{remote?:RemoteDocs}) => {
  const [warning,warn]=useState('');
  const { documents:localDocs, uploadDemoDocument, shareDocument, showToast, currentUserName, settings } = useApp();

  const documents:DocumentItem[]=remote?.documents??localDocs;
  const [foldersOpen,toggleFolders]=useState(false);
  const [selectedFolder, setSelectedFolder] = useState<'همه' | DocumentItem['folder']>('همه');
  const [search, setSearch] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('همه');
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(()=>remote
    ? documents.find(d=>d.id===new URLSearchParams(window.location.search).get('open'))??null : null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState('');

  // Upload form
  const [docTitle, setDocTitle] = useState('');
  const [docFolder, setDocFolder] = useState<DocumentItem['folder']>('آیین‌نامه‌ها');
  const [docClass, setDocClass] = useState<DocumentItem['classification']>('عادی');
  const [docDesc, setDocDesc] = useState('');
  const [docSize, setDocSize] = useState('۱.۸ مگابایت');

  const livePreviewDoc = previewDoc
    ? documents.find((d) => d.id === previewDoc.id) || (remote?null:previewDoc)
    : null;

  const [branch,choose]=useState('');
  const [stage,filterStage]=useState('');
  const {hits,status}=useMatches(remote,search);
  const filtered = useMemo(() => {
    return documents.filter((d) => {
      if(!matches(d,stage,remote?.id))return false;
      if(remote&&!inside(remote.folders,branch,d))return false;
      if (selectedFolder !== 'همه' && d.folder !== selectedFolder) return false;
      if (classificationFilter !== 'همه' && d.classification !== classificationFilter) return false;
      if (search.trim()) {
        if(hits.includes(d.id+'-'+d.versions[0]?.rev))return true;
        const q = search.trim().toLowerCase();
        return [d.title,d.code,d.description,d.owner,...d.versions.flatMap(v=>[v.filename,v.note])].some(value=>value?.toLowerCase().includes(q));
      }
      return true;
    });
  }, [documents, selectedFolder, classificationFilter, search,branch,remote,hits,stage]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return warn('عنوان سند را وارد کنید.');
    if(remote){
      const form=new FormData(e.currentTarget as HTMLFormElement),managed=form.has('managed'),members=form.getAll('recipient');
      const file=(e.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>('input[type=file]')?.files?.[0];
      if(!file?.size||file.size>5242880)return warn('یک فایل غیرخالی تا ۵ مگابایت انتخاب کنید.');
      warn('');
      const reader=new FileReader();
      const content=await new Promise<string>(resolve=>{
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.onerror=()=>resolve('');
        reader.readAsDataURL(file);
      });
      if(!content)return warn('خواندن فایل ممکن نشد.');
      if(!await remote.post('documents',{managed,members,archiveId:branch,filename:file.name,title:docTitle,folder:docFolder,classification:docClass,description:docDesc,content}))return;
    }else uploadDemoDocument({
      title: docTitle.trim(),
      folder: docFolder,
      category: docFolder,
      classification: docClass,
      owner: currentUserName,
      size: docSize,
      sharedWith: ['مدیرعامل'],
      description: docDesc.trim() || `سند بارگذاری‌شده در مخزن رسمی ${settings.organizationName}`,
    });
    setSearch('');setClassificationFilter('همه');filterStage('');setSelectedFolder('همه');warn('');
    setDocTitle('');
    setDocDesc('');
    setDocSize('۱.۸ مگابایت');
    setUploadOpen(false);
  };

  const handleDemoDownload = (doc: DocumentItem) => {
    if(remote)return remote.download(doc.id,remote.documents.find(d=>d.id===doc.id)!.filename);
    const content = `کد سند: ${doc.code}\nعنوان: ${doc.title}\nمالک: ${doc.owner}\nنسخه: ${doc.version}\nتوضیحات: ${doc.description}`;
    const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.code}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'دانلود آزمایشی انجام شد', doc.title);
  };

  return (
    <div className="space-y-6">
      <Module area="documents"
        kicker="آرشیو و مدیریت دانش سازمانی"
        title="اسناد سازمانی"
        hint={remote&&documents.some(d=>matches(d,"mine",remote.id))?"سندهایی منتظر امضای شما هستند. از فیلتر امضا وارد پرونده شوید.":"برای بررسی فایل، تاریخچه یا دسترسی‌ها، پیش‌نمایش و نسخه‌ها را باز کنید."}
        actions={!remote?.viewer &&
          <button
            type="button"
            onClick={() => {warn('');if(selectedFolder!=='همه')setDocFolder(selectedFolder);setUploadOpen(true)}}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6366F1] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#5558E6] transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>{remote?'بارگذاری سند':'بارگذاری سند نمایشی'}</span>
          </button>
        }
      />

      {remote?.documentControl&&<Metrics items={[
        ['Layers3','کل اسناد مجاز',documents.length,()=>{filterStage('');setSearch('');setClassificationFilter('همه');choose('');setSelectedFolder('همه')}],
        ['FileCheck2','در انتظار امضای شما',documents.filter(d=>matches(d,'mine',remote.id)).length,()=>{filterStage('mine');setSearch('');setClassificationFilter('همه');choose('');setSelectedFolder('همه')}],
        ['AlarmClock','نزدیک به انقضا',documents.filter(d=>matches(d,'soon',remote.id)).length,()=>{filterStage('soon');setSearch('');setClassificationFilter('همه');choose('');setSelectedFolder('همه')}]
      ]}/>}
      {remote&&!remote.documentControl&&<p role="status" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
        سرور فعلی از گردش تأیید و امضای اسناد پشتیبانی نمی‌کند. تا راه‌اندازی نسخه جدید، بارگذاری فقط به‌صورت عادی انجام می‌شود.
      </p>}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Folders Sidebar */}
        <Card className="lg:col-span-3 space-y-1.5 h-fit" padding="sm">
          <div className="sy-folders">
            <h2 className="hidden lg:block font-bold">پوشه‌های اسناد</h2>
            <button type="button" className="lg:hidden" aria-expanded={foldersOpen} aria-controls="folder-options" onClick={()=>toggleFolders(!foldersOpen)}><Folder size={18}/> پوشه‌های اسناد
              <span>{remote?.folders.find(f=>f.id===branch)?.name || selectedFolder}</span>
            </button>
            <div id="folder-options" className={'space-y-1.5 pt-3 lg:block '+(foldersOpen?'':'hidden')}>
          {FOLDERS.map((folder) => {
            const count =
              folder === 'همه'
                ? documents.length
                : documents.filter((d) => d.folder === folder).length;
            return (
              <button
                key={folder}
                type="button"
                onClick={() => {choose('');setSelectedFolder(folder);toggleFolders(false)}}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-all ${
                  !branch && selectedFolder === folder
                    ? 'bg-[#6366F1] text-white shadow-xs'
                    : 'text-[#151A2D] hover:bg-[#F5F7FB] dark:text-slate-200 dark:hover:bg-[#171F38]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Folder className="h-4 w-4" />
                  <span>{folder}</span>
                </span>
                <span className="tabular-nums opacity-75">{toPersianDigits(count)}</span>
              </button>
            );
          })}
          {remote?.documentControl&&!remote.viewer&&<Tree remote={remote} value={branch} choose={id=>{choose(id);setSelectedFolder('همه')}}/>}
            </div>
          </div>
        </Card>

        {/* Main Documents List */}
        <div className="lg:col-span-9 space-y-4">
          <Card padding="sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                maxLength={180}
                placeholder="عنوان، کد، نام فایل یا متن استخراج‌شده…"
                className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
              {remote?.documentControl&&<StageFilter value={stage} change={filterStage}/>}
              <select
                value={classificationFilter}
                onChange={(e) => setClassificationFilter(e.target.value)}
                className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="همه">همه سطوح محرمانگی</option>
                <option value="عادی">عادی</option>
                <option value="محرمانه">محرمانه</option>

              </select>
            </div>
          </Card>

          {remote?.documentControl&&<Choices value={stage} onChange={filterStage} items={[["","همه وضعیت‌ها"],["received","اشتراک با من"],["mine","منتظر امضای من"],["soon","نزدیک انقضا"],["expired","منقضی"]].map(([id,label])=>[id,label,documents.filter(d=>matches(d,id,remote.id)).length])}/>}
          {status&&<p role="alert">{status}</p>}
          {filtered.length === 0 ? (
            <EmptyPanel icon="FileCheck2" title={documents.length?'سندی مطابق فیلترهای فعلی یافت نشد':'سندی در دسترس شما نیست'} detail={documents.length?'پوشه، سطح محرمانگی یا عبارت جست‌وجو را تغییر دهید.':remote?.viewer?'پس از اشتراک‌گذاری، اسناد در این قسمت نمایش داده می‌شوند.':'از اینجا فایل جدید را همراه با مشخصات و سطح دسترسی ثبت کنید.'} action={documents.length?'نمایش همه اسناد':remote?.viewer?undefined:'افزودن اولین سند'} run={()=>{if(!documents.length){warn('');if(selectedFolder!=='همه')setDocFolder(selectedFolder);setUploadOpen(true);return}choose('');setSelectedFolder('همه');filterStage('');setClassificationFilter('همه');setSearch('')}}/>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filtered.map((doc) => (
                <Card key={doc.id} className="flex flex-col justify-between gap-4">
                  {hits.includes(doc.id+'-'+doc.versions[0]?.rev)&&<small className="text-teal-600">یافت‌شده در متن فایل</small>}
                  {doc.lifecycle?.pending&&<strong className="sy-sign-label">نیازمند امضای شما</strong>}
                  {remote&&<small>{doc.owner===remote.id?doc.sharedWith.length?'اشتراک با '+doc.sharedWith.length.toLocaleString('fa')+' نفر':'شخصی':'اشتراک با من'}</small>}
                  {doc.lifecycle&&doc.lifecycle.state!=='normal'&&<Stage c={doc.lifecycle}/>}
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span className="font-mono">{doc.code}</span>
                      <StatusLabel label={doc.classification} />
                    </div>
                    <div className="mt-2.5 flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 [overflow-wrap:anywhere]">
                        <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">{doc.title}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#667085] dark:text-slate-400">{doc.description}</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span>مالک: {doc.owner}</span>
                      <span>·</span>
                      <span>نسخه {doc.version}</span>
                      <span>·</span>
                      <span>{doc.size}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6366F1] hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{doc.lifecycle?.pending?'مطالعه و امضا':'مشاهده، نسخه‌ها و اشتراک'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!!remote&&!remote.rights.includes('documents.download')} onClick={() => handleDemoDownload(doc)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EAF2] px-2.5 py-1.5 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>دانلود</span>
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Preview + Versions + Share Modal */}
      <Modal
        open={Boolean(livePreviewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={livePreviewDoc?.title || ''}
        subtitle={livePreviewDoc ? `${livePreviewDoc.code} · مالک سند: ${livePreviewDoc.owner}` : ''}
      >
        {livePreviewDoc && (
          <div className="space-y-5">
            {remote?.documentControl&&<Inspector key={livePreviewDoc.id+livePreviewDoc.version} remote={remote} doc={livePreviewDoc}/>}
            {remote&&livePreviewDoc.lifecycle&&<Lifecycle key={livePreviewDoc.id+livePreviewDoc.version} remote={remote} doc={livePreviewDoc}/>}
            <div className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-4 text-xs leading-relaxed dark:border-[#1E2642] dark:bg-[#0B1020]">
              <div className="mb-2 font-bold">{remote?'توضیحات سند':'پیش‌نمایش محتوای سند'}</div>
              <p>{livePreviewDoc.description}</p>
              <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-[#667085]">
                <span>پوشه: {livePreviewDoc.folder}</span>
                <span>·</span>
                <span>به‌روزرسانی: {livePreviewDoc.updatedAt}</span>
                <span>·</span>
                <span>محرمانگی: {livePreviewDoc.classification}</span>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold">تاریخچه نسخه‌ها</h4>
              {remote&&!remote.viewer&&remote.id===livePreviewDoc.owner&&<NewVersion key={livePreviewDoc.id+livePreviewDoc.version} doc={livePreviewDoc} remote={remote}/>}
              <div className="space-y-2">
                {livePreviewDoc.versions.map((v, i) => (
                  <div key={i} className="rounded-xl border border-[#E7EAF2] p-3 text-xs dark:border-[#1E2642]">
                    <div className="flex justify-between font-semibold">
                      <span>نسخه {v.version}</span>
                      <span className="tabular-nums text-[#667085]">{persianDate(v.date)}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#667085]">
                      ویرایش‌کننده: {v.editor} — {v.note}
                    </div>
                    {remote&&v.signed&&v.rev&&remote.rights.includes('documents.download')&&<Verify key={v.rev} remote={remote} doc={livePreviewDoc} rev={v.rev}/>}
                    {remote&&v.filename&&<div className="mt-2 flex flex-wrap items-center gap-3">
                      <bdi className="me-auto break-all">{v.filename}</bdi>
                      {!i&&<span className="text-teal-600">نسخه جاری</span>}
                      {i>0&&remote.id===livePreviewDoc.owner&&remote.rights.includes('documents.download')&&<>
                        <button className="text-indigo-500" onClick={()=>remote.download(livePreviewDoc.id+'/versions/'+v.rev,v.filename!)}>دانلود نسخه {v.version}</button>
                        {!remote.viewer&&<button disabled={remote.busy} className="text-indigo-500" onClick={()=>{
                          if(window.confirm('نسخه '+v.version+' به عنوان نسخه جدید بازیابی شود؟ اسناد کنترل‌شده دوباره به تأیید نیاز دارند.'))
                            void remote.post('documents/'+livePreviewDoc.id+'/versions',{base:livePreviewDoc.versions[0].rev,restore:v.rev});
                        }}>بازیابی نسخه {v.version}</button>}
                      </>}
                    </div>}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold">اشتراک‌گذاری داخلی</h4>
              <div className="mb-2 text-[11px] text-[#667085]">
                {livePreviewDoc.lifecycle&&!['normal','published'].includes(livePreviewDoc.lifecycle.state)?'گیرندگان پس از تأیید و انتشار دسترسی دارند':'دسترسی فعلی'} · {livePreviewDoc.sharedWith.join('، ')||'فقط خودم'}
              </div>
              {remote&&remote.rights.includes('documents.share')&&remote.id===livePreviewDoc.owner&&livePreviewDoc.sharedWith.map(member=><button key={member} className="text-xs text-red-500 ml-2" onClick={()=>remote.post('documents/'+livePreviewDoc.id+'/share',{member,revoke:true})}>لغو دسترسی {member}</button>)}
              {remote?.error&&<p role="alert">{remote.error}</p>}
              {remote?remote.rights.includes('documents.share')&&remote.id===livePreviewDoc.owner&&<SharePicker key={livePreviewDoc.id} remote={remote} doc={livePreviewDoc.id} shared={livePreviewDoc.sharedWith}/>:<form className="flex gap-2" onSubmit={e=>{e.preventDefault();shareDocument(livePreviewDoc.id,shareTarget);setShareTarget('')}}>
              <input aria-label="نام واحد یا فرد" required value={shareTarget} onChange={e=>setShareTarget(e.target.value)}/><button>اشتراک</button></form>}
            </div>
          </div>
        )}
      </Modal>

      {/* Demo Upload Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="بارگذاری سند جدید در مخزن" maxWidth="sm">
        <form onSubmit={handleUpload} className="space-y-4">
          {remote&&branch&&<p className="brand-soft rounded-xl p-3 text-xs">بایگانی شخصی · {remote.folders.find(f=>f.id===branch)?.name}</p>}
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان سند</label>
            <input
              type="text"
              required
              maxLength={180} pattern=".*\S.*" aria-label="عنوان سند"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">پوشه</label>
              <select
                value={docFolder}
                onChange={(e) => setDocFolder(e.target.value as DocumentItem['folder'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
              >
                {FOLDERS.filter((f) => f !== 'همه').map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">سطح محرمانگی</label>
              <select
                value={docClass}
                onChange={(e) => setDocClass(e.target.value as DocumentItem['classification'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
              >
                <option value="عادی">عادی</option>
                <option value="محرمانه">محرمانه</option>

              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">{remote?'فایل تا ۵ مگابایت':'فایل انتخابی (اختیاری)'}</label>
            <input
              type="file" aria-label="فایل سند" required={!!remote}
              onChange={(e) => {
                const file = e.target.files?.[0];
                warn('');
                if (!file) return;
                if (!docTitle.trim()) {
                  setDocTitle(file.name.replace(/\.[^.]+$/, ''));
                }
                const kb = Math.max(1, Math.round(file.size / 1024));
                setDocSize(
                  kb >= 1024
                    ? `${toPersianDigits((kb / 1024).toFixed(1))} مگابایت`
                    : `${toPersianDigits(kb)} کیلوبایت`
                );
              }}
              className="w-full rounded-xl border border-dashed border-slate-300 p-2 text-xs text-slate-600 file:me-2 file:rounded-lg file:bg-indigo-50 file:px-3 file:py-2 file:text-indigo-700 dark:text-slate-200"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">توضیحات</label>
            <textarea
              rows={2}
              maxLength={2000} aria-label="توضیحات" value={docDesc}
              onChange={(e) => setDocDesc(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1E2642] dark:bg-[#0B1020]"
            />
          </div>
          {remote?.documentControl&&remote.rights.includes('documents.share')&&<label className="flex items-center gap-2 text-xs">
            <input type="checkbox" name="managed"/> امضای مطالعه برای من و همه گیرندگان الزامی است
          </label>}
          {remote?.rights.includes('documents.share')&&<details className="sy-box"><summary>اشتراک هم‌زمان با همکاران</summary>
            {remote.people.filter(p=>p.id!==remote.id).map(p=><label className="flex items-center gap-2 py-2 text-xs" key={p.id}><input type="checkbox" value={p.id} name="recipient"/>{p.fullName||p.id} · {p.unit}</label>)}
            <small>بدون انتخاب گیرنده، سند فقط در مخزن شما ثبت می‌شود.</small></details>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setUploadOpen(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1E2642]">
              انصراف
            </button>
            {(warning||remote?.error)&&<p role="alert" className="text-xs text-red-500">{warning||remote?.error}</p>}
            <button type="submit" disabled={remote?.busy} className="rounded-xl brand-btn px-4 py-2 text-xs font-medium text-white">
              ثبت سند
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

function SharePicker({remote,doc,shared}:{remote:RemoteDocs;doc:string;shared:string[]}){
 const [selection,set]=useState<string[]>([]),[query,search]=useState('');
 const options=remote.people.filter(p=>p.id!==remote.id&&!shared.includes(p.id));
 const chosen=options.filter(p=>selection.includes(p.id));
 const rows=options.filter(p=>[p.id,p.fullName,p.unit].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <form className="mt-3 grid gap-3 text-sm" onSubmit={async e=>{
 e.preventDefault();
 if(chosen.length&&await remote.post('documents/'+doc+'/share',{requireSign:new FormData(e.currentTarget).has('sign'),members:chosen.map(p=>p.id)})){set([]);search('')}
 }}>
 <details className="rounded-xl border border-slate-400/30 p-3">
 <summary className="cursor-pointer">انتخاب همکاران · {chosen.length.toLocaleString('fa')} نفر</summary>
 <input type="search" className="w-full rounded-xl bg-slate-400/10 p-3 my-2" aria-label="جست‌وجوی همکار" placeholder="نام، شناسه یا واحد" value={query} onChange={e=>search(e.target.value)}/>
 <div className="max-h-56 overflow-y-auto">{rows.map(p=><label key={p.id} className="flex gap-2 items-center p-2 rounded-lg hover:bg-slate-400/10">
 <input type="checkbox" checked={selection.includes(p.id)} disabled={chosen.length>=100&&!selection.includes(p.id)} onChange={e=>set(e.target.checked?[...selection,p.id]:selection.filter(id=>id!==p.id))}/>
 <span>{p.fullName||p.id}<small className="block opacity-75">{p.unit} · {p.id}</small></span></label>)}
 {!rows.length&&<p>{query?'نتیجه‌ای پیدا نشد.':'همکار جدیدی برای اشتراک در واحدهای مجاز نیست.'}</p>}</div></details>
 <label><input type="checkbox" name="sign"/> درخواست امضای مطالعه از من و گیرندگان جدید</label>
 {!!chosen.length&&<p className="break-words">{chosen.map(p=>p.fullName||p.id).join('، ')}</p>}
 <button className="brand-btn text-white rounded-xl flex justify-center items-center gap-2 p-3 disabled:opacity-50" disabled={!chosen.length||remote.busy}><Share2 size={16}/>اشتراک با {chosen.length.toLocaleString('fa')} نفر</button>
 </form>
}
