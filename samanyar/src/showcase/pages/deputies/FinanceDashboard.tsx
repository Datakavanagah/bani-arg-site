import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  Check,
  FileSpreadsheet,
  Landmark,
  Lock,
  Plus,
  ShoppingCart,
  Trash2,
  Users,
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
import { MONTHLY_CASHFLOW_DATA } from '../../data/mockData';
import { Card } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SubmenuBar } from '../../components/ui/SubmenuBar';
import { CustomChartTooltip, formatPersianTick } from '../../../components/charts/ChartTooltip';
import { downloadCsv, formatCurrency, formatPercent, toPersianDigits } from '../../utils/format';
import {useDashboard,type Inputs} from './centralDashboard';
export function FinanceDashboard(props:Inputs){
const {hero,board,theme,settings,rows,projects,go,model,select,isCustomSetup}=useDashboard(props);
const [cashChartMode,setCashChartMode]=useState('cash_income'),bankRec=rows('treasury'),unmatchedBankRec=bankRec.filter(r=>r.step===0),payments=bankRec.filter(r=>r.fields.direction==='پرداخت'),pendingPayments=payments.filter(r=>r.step<2).map(r=>({...r,code:r.fields.ref,amount:r.fields.amount})),overdueInvoices=bankRec.filter(r=>r.step<2&&go.days(r)<0).map(r=>({...r,number:r.fields.ref,dueDate:r.deadline,type:r.fields.direction,party:r.fields.party,amount:r.fields.amount}));
const sum=(list:typeof bankRec)=>list.reduce((n,r)=>n+Number(r.fields.amount||0),0),kpiIncome=sum(bankRec.filter(r=>r.step===2&&r.fields.direction==='دریافت')),kpiExpense=sum(payments.filter(r=>r.step===2)),kpiCash=kpiIncome-kpiExpense,kpiNet=kpiCash,kpiAP=sum(pendingPayments),kpiAR=sum(bankRec.filter(r=>r.step<2&&r.fields.direction==='دریافت')),liveCashflowData=go.months(bankRec).map(month=>{const group=bankRec.filter(r=>r.step===2&&r.deadline.startsWith(month)),income=sum(group.filter(r=>r.fields.direction==='دریافت')),expense=sum(group.filter(r=>r.fields.direction==='پرداخت'));return {month,income,expense,cash:income-expense}}),openAssistantWithPrompt=go.ask,handleRequestAction=(id:string,...args:string[])=>go.open('treasury',id);
return (<div className="space-y-6">
          {hero}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Card padding="sm" onClick={go.link("treasury")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">خالص جریان نقد</div>
              <div className="mt-2 text-lg font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(kpiCash, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">
                {isCustomSetup ? `${toPersianDigits(bankRec.length)} تراکنش بانکی` : 'در ۳ حساب بانکی'}
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("treasury?direction=in")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">درآمد دوره جاری</div>
              <div className="mt-2 text-lg font-extrabold text-[#1E9E75] dark:text-[#34C99A] tabular-nums">
                {formatCurrency(kpiIncome, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {isCustomSetup ? 'دریافت‌های قطعی خزانه' : 'تحقق ۹۴٪ برنامه'}
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("treasury?direction=out")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">هزینه کل</div>
              <div className="mt-2 text-lg font-extrabold text-[#151A2D] dark:text-white tabular-nums">
                {formatCurrency(kpiExpense, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {isCustomSetup ? 'پرداخت‌های قطعی خزانه' : '۷۹٪ بودجه مصوب'}
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("treasury")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">خالص دریافت و پرداخت</div>
              <div className={`mt-2 text-lg font-extrabold tabular-nums ${kpiNet >= 0 ? 'text-[#6366F1]' : 'text-[#D64545]'}`}>
                {formatCurrency(kpiNet, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#18B6A4]">
                {kpiIncome > 0 ? `حاشیه سود ${formatPercent(Math.round((kpiNet / kpiIncome) * 100))}` : 'بدون داده فروش'}
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("treasury?direction=in")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">مطالبات</div>
              <div className="mt-2 text-lg font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatCurrency(kpiAR, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {toPersianDigits(overdueInvoices.filter((i) => i.type === 'فروش').length)} فاکتور معوق
              </div>
            </Card>
            <Card padding="sm" onClick={go.link("treasury?direction=out")}>
              <div className="text-xs text-[#667085] dark:text-slate-400">بدهی‌های جاری</div>
              <div className="mt-2 text-lg font-extrabold text-[#D64545] dark:text-[#F26B6B] tabular-nums">
                {formatCurrency(kpiAP, settings.currencyUnit)}
              </div>
              <div className="mt-1 text-[11px] text-[#667085]">
                {isCustomSetup ? 'فاکتورهای خرید تسویه‌نشده' : 'عمدتاً صورت‌وضعیت پیمان'}
              </div>
            </Card>
          </div>

          {board}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#151A2D] dark:text-white">
                    جریان نقدی سازمان (بر اساس سررسید )
                  </h3>
                  <p className="text-xs text-[#667085] dark:text-slate-400">
                    روند مانده نقدی، درآمد و هزینه ماهانه (میلیون {settings.currencyUnit})
                  </p>
                </div>
                <div className="inline-flex rounded-xl border border-[#E7EAF2] bg-[#F5F7FB] p-0.5 text-[11px] dark:border-[#1D2642] dark:bg-[#080C18]">
                  <button
                    type="button"
                    onClick={() => setCashChartMode('cash_income')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      cashChartMode === 'cash_income'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    نقدی و درآمد
                  </button>
                  <button
                    type="button"
                    onClick={() => setCashChartMode('income_expense')}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      cashChartMode === 'income_expense'
                        ? 'bg-white text-[#151A2D] shadow-xs dark:bg-[var(--accent-primary)] dark:text-white'
                        : 'text-[#667085] hover:text-[#151A2D] dark:text-slate-400'
                    }`}
                  >
                    درآمد و هزینه
                  </button>
                </div>
              </div>
              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%" minHeight={240}>
                  <AreaChart data={liveCashflowData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#1D2642' : '#E7EAF2'} />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }} />
                    <YAxis
                      tick={{ fontSize: 11, fill: theme === 'dark' ? '#94A3B8' : '#667085' }}
                      tickFormatter={(v) => formatPersianTick(v)}
                    />
                    <Tooltip content={<CustomChartTooltip valueType="currency" />} />
                    {cashChartMode === 'cash_income' ? (
                      <>
                        <Area type="monotone" dataKey="cash" name="خالص جریان نقد" stroke="#18B6A4" strokeWidth={2.2} fill="#18B6A4" fillOpacity={0.18} />
                        <Area type="monotone" dataKey="income" name="درآمد" stroke="#6366F1" strokeWidth={2.2} fill="#6366F1" fillOpacity={0.1} />
                      </>
                    ) : (
                      <>
                        <Area type="monotone" dataKey="income" name="درآمد" stroke="#6366F1" strokeWidth={2.2} fill="#6366F1" fillOpacity={0.18} />
                        <Area type="monotone" dataKey="expense" name="هزینه" stroke="#F26B6B" strokeWidth={2.2} fill="#F26B6B" fillOpacity={0.12} />
                      </>
                    )}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 space-y-4">
              <div>
                <h3 className="mb-2 text-sm font-bold text-[#151A2D] dark:text-white">
                  بودجه مصوب و مصرف‌شده 
                </h3>
                <div className="space-y-3">
                  {rows('budget').map(r=>({title:r.title,spent:r.fields.spent,approved:r.fields.amount})).map((b) => {
                    const pct = Math.min(100, Math.round((b.spent / b.approved) * 100));
                    return (
                      <div key={b.title} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium">{b.title}</span>
                          <span className="tabular-nums font-semibold">
                            {formatPercent(pct)} ({formatCurrency(b.spent, settings.currencyUnit)})
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#F5F7FB] dark:bg-[#080C18]">
                          <div className="h-full rounded-full bg-[var(--accent-primary)]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#6366F1]/30 bg-[#6366F1]/5 p-3.5">
                <div className="mb-1 flex items-center gap-1.5 text-xs font-bold brand-text">
                  <Bot className="h-4 w-4" />
                  <span>پیشنهاد هوشمند کاهش هزینه</span>
                </div>
                <p className="text-xs leading-relaxed text-[#151A2D] dark:text-slate-200">
                  جریان دریافت و پرداخت را پیش از تصمیم‌گیری بررسی کنید.
                </p>
                <button
                  type="button"
                  onClick={() => openAssistantWithPrompt('تحلیل هزینه و جریان نقدی')}
                  className="mt-2 text-xs font-semibold brand-text hover:underline"
                >
                  تحلیل جزئیات در دستیار هوشمند
                </button>
              </div>
            </Card>
          </div>

          {/* Pending Payments + Alerts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                پرداخت‌های منتظر تأیید
              </h3>
              {pendingPayments.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#667085]">پرداخت در انتظار تأییدی وجود ندارد.</p>
              ) : (
                <div className="divide-y divide-[#E7EAF2] dark:divide-[#1D2642]">
                  {pendingPayments.map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">{p.title}</div>
                        <div className="mt-1 text-[11px] text-[#667085] dark:text-slate-400">
                          {p.code} · {formatCurrency(p.amount || 0, settings.currencyUnit)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRequestAction(p.id, 'تأییدشده', 'تأیید پرداخت مالی')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#34C99A]/15 px-3 py-1.5 text-xs font-semibold text-[#1E9E75] hover:bg-[#34C99A]/25 dark:text-[#34C99A]"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>بررسی پرداخت</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-5">
              <h3 className="mb-3 text-sm font-bold text-[#151A2D] dark:text-white">
                هشدارهای مالی و حسابرسی
              </h3>
              <div className="space-y-2.5">
                {overdueInvoices.length === 0 && unmatchedBankRec.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#667085] dark:text-slate-400">
                    هیچ هشدار مالی یا مغایرت بانکی باز وجود ندارد.
                  </p>
                ) : (
                  <>
                    {overdueInvoices.map((inv) => (
                      <div key={inv.id} className="flex items-start gap-2.5 rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <div>
                          <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                            فاکتور معوق {inv.party} ({formatCurrency(inv.amount, settings.currencyUnit)})
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#667085] dark:text-slate-400">
                            شماره {inv.number} · سررسید: {inv.dueDate}
                          </div>
                        </div>
                      </div>
                    ))}
                    {unmatchedBankRec.length > 0 && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-[#E7EAF2] p-3 dark:border-[#1D2642]">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <div>
                          <div className="text-xs font-semibold text-[#151A2D] dark:text-slate-100">
                            {toPersianDigits(unmatchedBankRec.length)} قلم مغایرت باز در تراکنش‌های بانکی
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#667085] dark:text-slate-400">
                            در انتظار تطبیق نهایی در بخش مغایرت‌گیری بانکی
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </Card>
          </div>
        </div>);
}
