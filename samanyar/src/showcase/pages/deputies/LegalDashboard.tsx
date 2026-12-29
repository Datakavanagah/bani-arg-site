import {contractColumns} from './ContractColumns';
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Archive,
  Bot,
  Building2,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Download,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Plus,
  RotateCcw,
  Scale,
  Trash2,
  Upload,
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
import { Drawer } from '../../components/ui/Drawer';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { CustomChartTooltip, formatPersianTick } from '../../../components/charts/ChartTooltip';
import { Contract, GuaranteeItem, LegalCase, RealEstateItem } from '../../types';
import { downloadCsv, downloadTextFile, formatCurrency, toPersianDigits } from '../../utils/format';
import {useDashboard,type Inputs} from './centralDashboard';
export function LegalDashboard(props:Inputs){
const {hero,board,theme,settings,rows,projects,go,model,select,isCustomSetup}=useDashboard(props);
const contracts=rows('contracts').map(r=>({...r,code:String(r.fields.ref),amount:Number(r.fields.amount),party:r.fields.party,endDate:r.deadline,expiryDaysLeft:go.days(r),reviewStatus:go.status(r)})),expiringSoon=contracts.filter(c=>c.step<3&&c.expiryDaysLeft<=30),contractChartData=contracts.map(c=>({id:c.id,name:c.code,مبلغ:c.amount})),setSelectedContract=select;
const legalCases=rows('cases').map(r=>({...r,court:r.fields.ref,summary:r.fields.action,nextSession:r.deadline,status:r.step===2?'بسته':'باز'})),openCases=legalCases.filter(r=>r.step!==2),guarantees=rows('guarantees').map(r=>({amount:r.fields.amount,status:go.status(r)}));
return (<div className="space-y-6">
          {hero}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm" onClick={go.link("contracts")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">قراردادهای فعال</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(contracts.length)} قرارداد
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">ارزش کل: {formatCurrency(contracts.reduce((s, c) => s + c.amount, 0), settings.currencyUnit)}</div>
            </Card>
            <Card padding="sm" onClick={go.link("contracts?due=1")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">هشدار انقضای نزدیک</div>
              <div className="mt-2 text-2xl font-extrabold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                {toPersianDigits(expiringSoon.length)} مورد
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">زیر ۳۰ روز تا پایان اعتبار</div>
            </Card>
            <Card padding="sm" onClick={go.link("cases")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">پرونده‌های حقوقی باز</div>
              <div className="mt-2 text-2xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {toPersianDigits(openCases.length)} پرونده
              </div>
              <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                {toPersianDigits(legalCases.filter((c) => c.status === 'بسته').length)} پرونده مختومه
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("guarantees")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">ارزش تضامین معتبر</div>
              <div className="mt-2 text-xl font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(guarantees.filter((g) => g.status !== 'آزادشده').reduce((s, g) => s + g.amount, 0), settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                {toPersianDigits(guarantees.filter((g) => g.status === 'نزدیک به انقضا').length)} ضمانت‌نامه نیازمند تمدید
              </div>
            </Card>
          </div>

          {board}

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                  توزیع ارزش ریالی قراردادهای فعال سازمان
                </h3>
                <p className="text-xs text-[#667085] dark:text-slate-400">
                  برای مشاهده جزئیات و تحلیل ریسک قرارداد روی ستون آن کلیک کنید (میلیون {settings.currencyUnit})
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#667085] dark:text-slate-400">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#8B5CF6]" />
                مبلغ کل قرارداد
              </span>
            </div>
            <div className="h-56 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%" minHeight={210}>
                <BarChart
                  data={contractChartData}
                  onClick={(state) => {
                    const hit = contractChartData.find((item) => item.name === state?.activeLabel);
                    const found = hit ? contracts.find((c) => c.id === hit.id) : undefined;
                    if (found) setSelectedContract(found);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                    tickFormatter={(v) => formatPersianTick(v)}
                  />
                  <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                  <Bar dataKey="مبلغ" name="مبلغ قرارداد" fill="#8B5CF6" radius={[6, 6, 0, 0]} className="cursor-pointer" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                قراردادهای نیازمند اقدام یا نزدیک به انقضا
              </h3>
              <div className="space-y-3">
                {contracts.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedContract(c)}
                    className="cursor-pointer rounded-xl border border-[#E7EAF2] p-3.5 transition-colors brand-border-hover dark:border-[#1D2642]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{c.title}</div>
                        <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                          طرف قرارداد: {c.party} · انقضا: {c.endDate}
                        </div>
                      </div>
                      <StatusLabel label={c.reviewStatus} />
                    </div>
                    {c.expiryDaysLeft <= 30 && (
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#D64545] dark:text-[#F26B6B]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>هشدار انقضا: {toPersianDigits(c.expiryDaysLeft)} روز باقی‌مانده</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                خلاصه پرونده‌های حقوقی و دعاوی
              </h3>
              <div className="space-y-3">
                {legalCases.map((lc) => (
                  <div key={lc.id} role="link" tabIndex={0} style={{cursor:"pointer"}} onClick={()=>go.open('cases',lc.id)} onKeyDown={e=>{if(e.key==="Enter")go.open('cases',lc.id)}} className="rounded-xl bg-[#F5F7FB] p-3.5 dark:bg-[#080C18]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{lc.title}</span>
                      <StatusLabel label={lc.status} />
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#667085] dark:text-slate-400">
                      {lc.summary}
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-[11px] text-[#667085] dark:text-slate-400">
                      <span>{lc.court}</span>
                      <span>·</span>
                      <span>جلسه بعدی: {lc.nextSession}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>);
}
