import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileText,
  Folder,
  Share2,
  Trash2,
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

export const DocumentsPage: React.FC = () => {
  const { documents, uploadDemoDocument, shareDocument, deleteDocument, showToast, currentUserName, settings } = useApp();

  const [selectedFolder, setSelectedFolder] = useState<'همه' | DocumentItem['folder']>('همه');
  const [search, setSearch] = useState('');
  const [classificationFilter, setClassificationFilter] = useState('همه');
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Upload form
  const [docTitle, setDocTitle] = useState('');
  const [docFolder, setDocFolder] = useState<DocumentItem['folder']>('آیین‌نامه‌ها');
  const [docClass, setDocClass] = useState<DocumentItem['classification']>('عادی');
  const [docDesc, setDocDesc] = useState('');
  const [docSize, setDocSize] = useState('۱.۸ مگابایت');

  const livePreviewDoc = previewDoc
    ? documents.find((d) => d.id === previewDoc.id) || previewDoc
    : null;

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      if (selectedFolder !== 'همه' && d.folder !== selectedFolder) return false;
      if (classificationFilter !== 'همه' && d.classification !== classificationFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return d.title.toLowerCase().includes(q) || d.code.toLowerCase().includes(q);
      }
      return true;
    });
  }, [documents, selectedFolder, classificationFilter, search]);

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    uploadDemoDocument({
      title: docTitle.trim(),
      folder: docFolder,
      category: docFolder,
      classification: docClass,
      owner: currentUserName,
      size: docSize,
      sharedWith: ['مدیرعامل'],
      description: docDesc.trim() || `سند بارگذاری‌شده در مخزن رسمی ${settings.organizationName}`,
    });
    setDocTitle('');
    setDocDesc('');
    setDocSize('۱.۸ مگابایت');
    setUploadOpen(false);
  };

  const handleDemoDownload = (doc: DocumentItem) => {
    const content = `کد سند: ${doc.code}\nعنوان: ${doc.title}\nمالک: ${doc.owner}\nنسخه: ${doc.version}\nتوضیحات: ${doc.description}`;
    const blob = new Blob(['\uFEFF' + content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.code}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'سند با موفقیت دانلود شد', doc.title);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="آرشیو و مدیریت دانش سازمانی"
        title="اسناد سازمانی"
        subtitle="مخزن متمرکز اسناد، پوشه‌بندی، کنترل نسخه، سطوح محرمانگی و اشتراک‌گذاری داخلی"
        actions={
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl brand-btn px-4 py-2 text-xs font-semibold"
          >
            <Upload className="h-4 w-4" />
            <span>بارگذاری سند جدید</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Folders Sidebar */}
        <Card className="lg:col-span-3 space-y-1.5 h-fit" padding="sm">
          <div className="px-2 pb-2 text-xs font-bold text-[#667085] dark:text-slate-400">پوشه‌های اسناد</div>
          {FOLDERS.map((folder) => {
            const count =
              folder === 'همه'
                ? documents.length
                : documents.filter((d) => d.folder === folder).length;
            return (
              <button
                key={folder}
                type="button"
                onClick={() => setSelectedFolder(folder)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition-all ${
                  selectedFolder === folder
                    ? 'bg-[var(--accent-primary)] text-white shadow-xs'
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
        </Card>

        {/* Main Documents List */}
        <div className="lg:col-span-9 space-y-4">
          <Card padding="sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جست‌وجوی نام یا کد سند..."
                className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3.5 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              />
              <select
                value={classificationFilter}
                onChange={(e) => setClassificationFilter(e.target.value)}
                className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs focus:border-[var(--accent-primary)] focus:outline-none dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="همه">همه سطوح محرمانگی</option>
                <option value="عادی">عادی</option>
                <option value="محرمانه">محرمانه</option>
                <option value="خیلی محرمانه">خیلی محرمانه</option>
              </select>
            </div>
          </Card>

          {filtered.length === 0 ? (
            <Card className="py-12 text-center">
              <p className="text-sm font-bold text-[#151A2D] dark:text-white">
                سندی مطابق فیلترهای فعلی یافت نشد
              </p>
              <p className="mt-1 text-xs text-[#667085] dark:text-slate-400">
                می‌توانید جست‌وجو یا پوشه را تغییر دهید یا سند جدید بارگذاری کنید.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedFolder('همه');
                  setClassificationFilter('همه');
                  setSearch('');
                }}
                className="mt-4 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
              >
                نمایش همه اسناد
              </button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filtered.map((doc) => (
                <Card key={doc.id} className="flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span className="font-mono">{doc.code}</span>
                      <StatusLabel label={doc.classification} />
                    </div>
                    <div className="mt-2.5 flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div>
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
                    <div className="flex items-center justify-between gap-2 border-t border-[#E7EAF2] pt-3 dark:border-[#1D2642]">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold brand-text hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>پیش‌نمایش و نسخه‌ها</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDemoDownload(doc)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7EAF2] px-2.5 py-1.5 text-xs font-medium hover:bg-[#F5F7FB] dark:border-[#1D2642] dark:hover:bg-[#171F38]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>دانلود</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmDeleteId === doc.id) {
                              deleteDocument(doc.id);
                              setConfirmDeleteId(null);
                            } else {
                              setConfirmDeleteId(doc.id);
                              setTimeout(() => setConfirmDeleteId((cur) => (cur === doc.id ? null : cur)), 3500);
                            }
                          }}
                          title={confirmDeleteId === doc.id ? 'تأیید حذف سند' : 'حذف سند'}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                            confirmDeleteId === doc.id
                              ? 'border-[#F26B6B] bg-[#F26B6B] text-white'
                              : 'border-[#E7EAF2] text-[#667085] hover:bg-[#F26B6B]/10 hover:text-[#D64545] dark:border-[#1D2642] dark:text-slate-400 dark:hover:text-[#F26B6B]'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {confirmDeleteId === doc.id && <span>تأیید</span>}
                        </button>
                      </div>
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
            <div className="rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-4 text-xs leading-relaxed dark:border-[#1D2642] dark:bg-[#080C18]">
              <div className="mb-2 font-bold">پیش‌نمایش محتوای سند</div>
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
              <div className="space-y-2">
                {livePreviewDoc.versions.map((v, i) => (
                  <div key={i} className="rounded-xl border border-[#E7EAF2] p-3 text-xs dark:border-[#1D2642]">
                    <div className="flex justify-between font-semibold">
                      <span>نسخه {v.version}</span>
                      <span className="tabular-nums text-[#667085]">{v.date}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#667085]">
                      ویرایش‌کننده: {v.editor} — {v.note}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold">اشتراک‌گذاری داخلی</h4>
              <div className="mb-2 text-[11px] text-[#667085]">
                دسترسی فعلی: {livePreviewDoc.sharedWith.join('، ')}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  shareDocument(livePreviewDoc.id, shareTarget);
                  setShareTarget('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={shareTarget}
                  onChange={(e) => setShareTarget(e.target.value)}
                  placeholder="نام واحد یا فرد (مثال: معاونت بازرگانی)"
                  className="flex-1 rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-medium text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>اشتراک</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </Modal>

      {/* Demo Upload Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="بارگذاری سند جدید در مخزن" maxWidth="sm">
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">عنوان سند</label>
            <input
              type="text"
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">پوشه</label>
              <select
                value={docFolder}
                onChange={(e) => setDocFolder(e.target.value as DocumentItem['folder'])}
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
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
                className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
              >
                <option value="عادی">عادی</option>
                <option value="محرمانه">محرمانه</option>
                <option value="خیلی محرمانه">خیلی محرمانه</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">فایل انتخابی (اختیاری)</label>
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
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
              className="w-full text-xs text-[#667085]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">توضیحات</label>
            <textarea
              rows={2}
              value={docDesc}
              onChange={(e) => setDocDesc(e.target.value)}
              className="w-full rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] px-3 py-2 text-xs dark:border-[#1D2642] dark:bg-[#080C18]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUploadOpen(false)} className="rounded-xl border border-[#E7EAF2] px-4 py-2 text-xs dark:border-[#1D2642]">
              انصراف
            </button>
            <button type="submit" className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-medium text-white">
              ثبت سند
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
