import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Bot,
  Cpu,
  FileSpreadsheet,
  HardDrive,
  LifeBuoy,
  Plus,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { CustomChartTooltip, formatPersianTick } from '../../../components/charts/ChartTooltip';
import { TechAsset, TechService } from '../../types';
import { downloadCsv, toPersianDigits } from '../../utils/format';
import {useDashboard,type Inputs} from './centralDashboard';
export function TechnologyDashboard(props:Inputs){
const {hero,board,theme,settings,rows,projects,go,model,select,isCustomSetup}=useDashboard(props);
const openAssistantWithPrompt=go.ask;
const [usageMetric,setUsageMetric]=useState('users'),techServices=rows('it').map(r=>({...r,name:r.title,status:go.status(r),uptime:r.fields.percent+'٪'})),supportTickets=rows('support').filter(r=>r.step<2).map(r=>({...r,status:go.status(r)})),securityAlerts=supportTickets.filter(r=>['زیاد','بحرانی'].includes(r.fields.level)).map(r=>({...r,action:r.fields.action,level:r.fields.level})),digitalProjects=projects,USAGE_DATA=go.months([...techServices,...supportTickets]).map(day=>({day,users:techServices.filter(r=>r.deadline.startsWith(day)).length,requests:supportTickets.filter(r=>r.deadline.startsWith(day)).length})),setServiceModal=()=>go.create('it');
return (<div className="space-y-6">
          {hero}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm" onClick={go.link("it")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">سرویس‌های پایدار</div>
              <div className="mt-2 text-2xl font-extrabold text-[#1E9E75] dark:text-[#34C99A] tabular-nums">
                {toPersianDigits(techServices.filter((s) => s.step===2).length)} از {toPersianDigits(techServices.length)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">بر اساس وضعیت تحویل</div>
            </Card>
            <Card padding="sm" onClick={go.link("support")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">تیکت‌های باز پشتیبانی</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(supportTickets.filter((t) => t.status !== 'حل‌شده').length)} تیکت
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">درخواست‌های باز</div>
            </Card>
            <Card padding="sm" onClick={go.link("portfolio")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">پروژه‌های تحول دیجیتال</div>
              <div className="mt-2 text-2xl font-extrabold text-[#6366F1] tabular-nums">
                {toPersianDigits(isCustomSetup ? digitalProjects.length : digitalProjects.length + 2)} پروژه
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">
                {isCustomSetup ? 'پروژه‌های ثبت‌شده معاونت فناوری' : 'استقرار سامان‌یار ۸۲٪ پیشرفت'}
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("support")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">هشدارهای امنیتی</div>
              <div className="mt-2 text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {toPersianDigits(securityAlerts.length)} هشدار
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">تحت پایش SOC داخلی</div>
            </Card>
          </div>

          {board}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    میزان استفاده روزانه کارکنان از سامانه سامان‌یار
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    {usageMetric === 'users'
                      ? 'تعداد کاربران فعال روزانه در هفته جاری'
                      : 'درخواست پشتیبانی و تراکنش‌های ثبت‌شده در سامانه'}
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                  <button
                    type="button"
                    onClick={() => setUsageMetric('users')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      usageMetric === 'users'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    سرویس
                  </button>
                  <button
                    type="button"
                    onClick={() => setUsageMetric('requests')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      usageMetric === 'requests'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    درخواست پشتیبانی
                  </button>
                </div>
              </div>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                  <AreaChart data={USAGE_DATA}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                      tickFormatter={(v) => formatPersianTick(v)}
                    />
                    <Tooltip
                      content={
                        <CustomChartTooltip
                          valueType="count"
                          unit={usageMetric === 'users' ? 'کاربر' : 'عملیات'}
                        />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey={usageMetric}
                      name={usageMetric === 'users' ? 'سرویس' : 'درخواست پشتیبانی'}
                      stroke={usageMetric === 'users' ? '#6366F1' : '#18B6A4'}
                      strokeWidth={2.2}
                      fill={usageMetric === 'users' ? '#6366F1' : '#18B6A4'}
                      fillOpacity={0.18}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 space-y-4">
              <div>
                <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                  هشدارهای امنیتی و زیرساخت
                </h3>
                <div className="space-y-2.5">
                  {securityAlerts.length === 0 ? (
                    <p className="rounded-xl border border-[#E7EAF2] py-5 text-center text-xs text-[#667085] dark:border-[#1D2642] dark:text-slate-400">
                      هشدار امنیتی فعالی ثبت نشده است.
                    </p>
                  ) : (
                    securityAlerts.map((sa) => (
                      <div key={sa.id} role="link" tabIndex={0} style={{cursor:"pointer"}} onClick={()=>go.open('support',sa.id)} onKeyDown={e=>{if(e.key==="Enter")go.open('support',sa.id)}} className="rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                            <ShieldAlert className="h-4 w-4 text-[#F26B6B]" />
                            {sa.title}
                          </span>
                          <StatusLabel label={sa.level} />
                        </div>
                        <p className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">{sa.action}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-[#6366F1]/8 p-4">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold brand-text">
                  <Bot className="h-4 w-4" />
                  <span>پیشنهاد هوش مصنوعی فناوری</span>
                </div>
                <p className="text-xs leading-relaxed text-[#151A2D] dark:text-slate-200">
                  برای تحلیل وضعیت سرویس‌ها، درخواست‌های پشتیبانی را بررسی کنید.
                </p>
                <button
                  type="button"
                  onClick={() => openAssistantWithPrompt('خلاصه وضعیت امروز سازمان')}
                  className="mt-2.5 text-xs font-semibold brand-text hover:underline"
                >
                  باز کردن دستیار هوشمند
                </button>
              </div>
            </Card>
          </div>

          {/* Services Status */}
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                وضعیت سرویس‌های فناوری اطلاعات
              </h3>
              <button
                type="button"
                onClick={() => setServiceModal()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن سرویس</span>
              </button>
            </div>
            {techServices.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#667085] dark:text-slate-400">
                هنوز سرویسی برای پایش ثبت نشده است.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {techServices.map((srv) => (
                  <div key={srv.id} className="rounded-xl border border-[#E7EAF2] p-3.5 dark:border-[#1D2642]">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-[#151A2D] dark:text-white">{srv.name}</span>
                      <div className="flex items-center gap-1">
                        <StatusLabel label={srv.status} />
                        
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#667085] dark:text-slate-400 tabular-nums">
                      <span>
                        آپتایم: {srv.uptime}
                      </span>
                      <button className="brand-text" onClick={()=>select(srv)}>جزئیات سرویس</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>);
}
