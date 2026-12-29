import React, { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Briefcase,
  Building,
  FileSpreadsheet,
  Globe2,
  Plus,
  Trash2,
  TrendingUp,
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
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { ClientCompany, RealEstateItem } from '../../types';
import { CustomChartTooltip, formatPersianTick } from '../../../components/charts/ChartTooltip';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../../utils/format';
import {useDashboard,type Inputs} from './centralDashboard';
export function CommercialDashboard(props:Inputs){
const {hero,board,theme,settings,rows,projects,go,model,select,isCustomSetup}=useDashboard(props);
const [chartView,setChartView]=useState('forecast'),opportunities=rows('opportunities').map(r=>({...r,client:r.fields.party,owner:r.author,probability:r.fields.percent,value:r.fields.amount,stage:go.status(r)})),clients=rows('clients').map(r=>({tier:go.status(r)})),totalPipeline=opportunities.filter(o=>o.step<3).reduce((n,o)=>n+o.value,0),weightedForecast=opportunities.filter(o=>o.step<3).reduce((n,o)=>n+o.value*o.probability/100,0);
const funnelStages=(model.office.schemas.commercial?.opportunities?.steps??[]).map(stage=>{const group=opportunities.filter(o=>o.stage===stage);return {stage,count:group.length,value:group.reduce((n,o)=>n+o.value,0),widthPct:100*group.length/Math.max(1,opportunities.length)}}),pipelineChartData=funnelStages.map(f=>({name:f.stage,ارزش:f.value})),dynamicForecastData=go.months(opportunities).map(month=>({month,پیش‌بینی:opportunities.filter(o=>o.deadline.startsWith(month)&&o.step<3).reduce((n,o)=>n+o.value*o.probability/100,0),قطعی:opportunities.filter(o=>o.deadline.startsWith(month)&&o.step===3).reduce((n,o)=>n+o.value,0)})),appointments=model.schedule.meetings.filter(m=>m.day>=go.today).map(m=>({title:m.title,time:m.day+' '+m.time,rep:m.place,id:m.id}));
return (<div className="space-y-6">
          {hero}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm" onClick={go.link("opportunities")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">ارزش کل قیف تجاری</div>
              <div className="mt-2 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(totalPipeline, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">{toPersianDigits(opportunities.length)} فرصت فعال</div>
            </Card>
            <Card padding="sm" onClick={go.link("opportunities")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">پیش‌بینی وزنی درآمد</div>
              <div className="mt-2 text-xl font-extrabold text-[#6366F1] tabular-nums">
                {formatCurrency(weightedForecast, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">بر مبنای احتمال موفقیت</div>
            </Card>
            <Card padding="sm" onClick={go.link("clients")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">مشتریان و شرکای فعال</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(clients.length)} شرکت
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {toPersianDigits(clients.filter((c) => c.tier === 'تثبیت شده').length)} مشتری تثبیت‌شده
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("opportunities?step=1")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">در حال مذاکره</div>
              <div className="mt-2 text-2xl font-extrabold text-[#1E9E75] dark:text-[#34C99A] tabular-nums">
                {toPersianDigits(opportunities.filter((o) => o.step===1).length)} قرارداد
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">آماده جمع‌بندی مدیرعامل</div>
            </Card>
          </div>

          {board}

          {/* Opportunity Funnel + Revenue Forecast */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-5">
              <h3 className="mb-4 text-sm font-bold text-[#151A2D] dark:text-white">
                قیف فرصت‌های تجاری (Pipeline Funnel)
              </h3>
              <div className="space-y-3">
                {funnelStages.map((fs) => (
                  <div key={fs.stage} role="link" tabIndex={0} onClick={go.link('opportunities?step='+funnelStages.indexOf(fs))} onKeyDown={e=>{if(e.key==='Enter')go.link('opportunities?step='+funnelStages.indexOf(fs))?.()}} className="space-y-1 cursor-pointer">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#151A2D] dark:text-slate-200">{fs.stage}</span>
                      <span className="font-bold text-[#6366F1] tabular-nums">
                        {toPersianDigits(fs.count)} فرصت ({formatCurrency(fs.value, settings.currencyUnit)})
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#6366F1] to-[#8B5CF6] transition-all"
                        style={{ width: `${fs.widthPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    {chartView === 'forecast'
                      ? 'پیش‌بینی درآمد فصلی و قراردادهای در حال مذاکره'
                      : 'توزیع ارزش قیف فروش به تفکیک مرحله'}
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    بر حسب میلیون {settings.currencyUnit} (به‌روزرسانی زنده با تغییر قیف فروش)
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                  <button
                    type="button"
                    onClick={() => setChartView('forecast')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      chartView === 'forecast'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    پیش‌بینی فصلی
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartView('pipeline')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      chartView === 'pipeline'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    ارزش مراحل قیف
                  </button>
                </div>
              </div>
              <div className="h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={220}>
                  {chartView === 'forecast' ? (
                    <BarChart data={dynamicForecastData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                        tickFormatter={(v) => formatPersianTick(v)}
                      />
                      <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                      <Bar dataKey="پیش‌بینی" name="پیش‌بینی فروش" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="قطعی" name="فروش قطعی" fill="#18B6A4" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  ) : (
                    <BarChart data={pipelineChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                      <YAxis
                        tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                        tickFormatter={(v) => formatPersianTick(v)}
                      />
                      <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                      <Bar dataKey="ارزش" name="ارزش مرحله" fill="#6366F1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Key Opportunities + Client Meetings + Expert Activity */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                فرصت‌های مهم و پیشنهاد قیمت‌های فعال
              </h3>
              <div className="space-y-2.5">
                {opportunities.slice(0, 4).map((o) => (
                  <div key={o.id} role="link" tabIndex={0} style={{cursor:"pointer"}} onClick={()=>go.open('opportunities',o.id)} onKeyDown={e=>{if(e.key==="Enter")go.open('opportunities',o.id)}} className="flex flex-col gap-2 rounded-xl border border-[#E7EAF2] p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#1D2642]">
                    <div>
                      <div className="text-xs font-semibold text-[#151A2D] dark:text-white">{o.title}</div>
                      <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                        {o.client} · کارشناس: {o.owner} · احتمال: {formatPercent(o.probability)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-bold text-[#18B6A4] tabular-nums">
                        {formatCurrency(o.value, settings.currencyUnit)}
                      </span>
                      <StatusLabel label={o.stage} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                جلسات مشتریان و فعالیت کارشناسان
              </h3>
              <div className="space-y-3">
                {appointments.map((m, i) => (
                  <div key={i} role="link" tabIndex={0} onKeyDown={e=>{if(e.key==="Enter")go.navigate("/meetings#"+m.id)}} onClick={()=>go.navigate("/meetings#"+m.id)} className="cursor-pointer rounded-xl bg-[#F5F7FB] p-3 dark:bg-[#080C18]">
                    <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{m.title}</div>
                    <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                      {m.time} · {m.rep}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>);
}
