import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileSpreadsheet,
  HardHat,
  Layers,
  Package,
  Plus,
  Ruler,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { CustomChartTooltip, formatPersianTick } from '../../../components/charts/ChartTooltip';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../../utils/format';
import {useDashboard,type Inputs} from './centralDashboard';
export function TechnicalDashboard(props:Inputs){
const {hero,board,theme,settings,rows,projects,go,model,select,isCustomSetup}=useDashboard(props);
const techProjects=projects,delayedProjects=projects.filter(p=>p.status==='عقب‌افتاده'),totalBudget=projects.reduce((n,p)=>n+p.budgetTotal,0),spentBudget=projects.reduce((n,p)=>n+p.budgetSpent,0),avgProgress=projects.length?Math.round(projects.reduce((n,p)=>n+p.progress,0)/projects.length):0;
const progressChartData=projects.map(p=>({id:p.id,name:p.code,پیشرفت:p.progress,بودجه_مصرفی:Math.round(p.budgetSpent*100/Math.max(1,p.budgetTotal))})),navigate=go.navigate;
const hseAlerts=rows('hse').filter(r=>r.step<2).map(r=>({...r,site:r.fields.party,level:r.fields.level})),todayActivities=rows('site').filter(r=>r.fields.ref===go.today).map(r=>r.title),CONTRACTORS=rows('contractors').map(r=>({id:r.id,name:r.title,status:go.status(r),field:r.fields.party,score:r.fields.percent}));
return (<div className="space-y-6">
          {hero}

          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm" onClick={go.link("portfolio")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">پروژه‌های فعال فنی</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(techProjects.length)} پروژه
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">میانگین پیشرفت {formatPercent(avgProgress)}</div>
            </Card>
            <Card padding="sm" onClick={go.link("portfolio?late=1")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">پروژه‌های عقب‌افتاده</div>
              <div className="mt-2 text-2xl font-extrabold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                {toPersianDigits(delayedProjects.length)} پروژه
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                {delayedProjects.length > 0 ? delayedProjects[0].title : 'بدون پروژه عقب‌افتاده'}
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("projects")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">بودجه مصرف‌شده فنی</div>
              <div className="mt-2 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(spentBudget, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                از کل {formatCurrency(totalBudget, settings.currencyUnit)}
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("hse")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">هشدارهای فعال HSE</div>
              <div className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {toPersianDigits(hseAlerts.filter((h) => h.level !== 'کم').length)} مورد
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">پایش روزانه ایمنی کارگاه‌ها</div>
            </Card>
          </div>

          {board}

          {/* Chart + Milestones */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    نمودار پیشرفت پروژه‌ها در برابر مصرف بودجه
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    برای مشاهده جزئیات پروژه روی ستون آن کلیک کنید
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-[#667085] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#6366F1]" />
                    پیشرفت فیزیکی
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#18B6A4]" />
                    مصرف بودجه
                  </span>
                </div>
              </div>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                  <BarChart
                    data={progressChartData}
                    onClick={(state) => {
                      const target = progressChartData.find((item) => item.name === state?.activeLabel);
                      if (target) navigate(`/projects/${target.id}`);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                      tickFormatter={(v) => formatPersianTick(v, '٪')}
                    />
                    <Tooltip content={<CustomChartTooltip valueType="percent" />} />
                    <Bar dataKey="پیشرفت" name="پیشرفت فیزیکی" fill="#6366F1" radius={[6, 6, 0, 0]} className="cursor-pointer" />
                    <Bar dataKey="بودجه_مصرفی" name="مصرف بودجه" fill="#18B6A4" radius={[6, 6, 0, 0]} className="cursor-pointer" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                نقاط عطف پیش رو
              </h3>
              <div className="space-y-3">
                {techProjects.flatMap((p) => p.milestones).slice(0, 5).map((ms) => (
                  <div
                    key={ms.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100 truncate">
                        {ms.title}
                      </div>
                      <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                        موعد: {ms.dueDate}
                      </div>
                    </div>
                    <StatusLabel label={ms.completed ? 'تکمیل‌شده' : `${formatPercent(ms.progress)} در حال انجام`} />
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Contractors + Today Activities + HSE Alerts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                وضعیت پیمانکاران اجرایی
              </h3>
              <div className="space-y-2.5">
                {CONTRACTORS.map((c) => (
                  <div key={c.id} className="rounded-xl bg-[#F5F7FB] p-3 dark:bg-[#080C18]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{c.name}</span>
                      <StatusLabel label={c.status} />
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span>{c.field}</span>
                      <span>·</span>
                      <span>ارزیابی: {c.score}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                فعالیت‌های امروز کارگاه‌ها
              </h3>
              <ul className="space-y-2.5">
                {todayActivities.map((act, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E7EAF2] p-3 text-xs text-[#151A2D] dark:border-[#1D2642] dark:text-slate-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#18B6A4]" />
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                هشدارهای ایمنی و HSE
              </h3>
              <div className="space-y-2.5">
                {hseAlerts.map((h) => (
                  <div
                    key={h.id} role="link" tabIndex={0} style={{cursor:"pointer"}} onClick={()=>go.open('hse',h.id)} onKeyDown={e=>{if(e.key==="Enter")go.open('hse',h.id)}}
                    className="rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-[#667085] dark:text-slate-400">
                        {h.site}
                      </span>
                      <StatusLabel label={h.level} />
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                      {h.title}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>);
}
