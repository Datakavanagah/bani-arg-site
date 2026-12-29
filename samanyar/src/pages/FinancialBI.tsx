import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { ChartColumn, Download, Printer, ArrowUpLeft } from "lucide-react";
import { annualBI, outlook, tehran, plus } from "../bi.mjs";
import type { Model } from "./Office";
const path = "/deputies/finance/";
const fa = (n: number | null) =>
  n == null ? "—" : n.toLocaleString("fa-IR", { maximumFractionDigits: 2 });
const fmt = (d: string) => new Date(d + "T12:00Z").toLocaleDateString("fa-IR");
const input =
  "min-w-0 max-w-full rounded-xl border border-slate-200 bg-slate-50 p-2 dark:bg-slate-950 dark:border-slate-700";
const link = "font-semibold text-indigo-500 hover:underline";
const row =
  "flex flex-wrap gap-2 justify-between items-center border-t border-slate-200 dark:border-slate-700 py-3";
const box =
  "space-y-4 rounded-2xl bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200 dark:border-slate-700 text-sm min-w-0";
const tabs = ["عملکرد", "نقدینگی و هشدارها", "بودجه", "مقایسه سال‌ها"];
type Line = {
  id: string;
  title: string;
  account: string;
  date: string;
  debit: number;
  credit: number;
};
type Cell = string | number | null;
function Table({ rows }: { rows: Cell[][] }) {
  return (
    <div className="overflow-auto">
      <table className="w-full text-right text-xs leading-8">
        <tbody>
          {rows.map((r, i) => (
            <tr
              className={i ? "border-t dark:border-slate-700" : "font-bold"}
              key={i}
            >
              {r.map((v, j) => (
                <td key={j} className="px-2">
                  {typeof v === "string" ? v : fa(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function printReport(tables: Record<string, Cell[][]>) {
  const frame = document.createElement("iframe");
  frame.style.cssText =
    "position:fixed;left:-2000px;width:1000px;height:900px;border:none";
  document.body.append(frame);
  const doc = frame.contentDocument!;
  doc.documentElement.dir = "rtl";
  doc.documentElement.lang = "fa";
  doc.title = "گزارش مالی سامان‌یار";
  const styles = doc.createElement("style");
  styles.textContent =
    "@page{size:A4;margin:14mm}body{font:13px Tahoma;color:#102047}table{width:100%;border-collapse:collapse}th,td{text-align:right;border-bottom:1px solid #ddd;padding:7px}th{background:#eef2ff}tr{break-inside:avoid}h2{break-after:avoid;color:#4338ca}";
  doc.head.append(styles);
  for (const [name, rows] of Object.entries(tables)) {
    const title = doc.createElement("h2");
    title.textContent = name;
    doc.body.append(title);
    const table = doc.createElement("table");
    doc.body.append(table);
    rows.forEach((r, i) => {
      const tr = table.insertRow();
      for (const cell of r) {
        const td = doc.createElement(i ? "td" : "th");
        td.textContent = typeof cell === "string" ? cell : fa(cell);
        tr.append(td);
      }
    });
  }
  frame.contentWindow!.focus();
  frame.contentWindow!.print();
  setTimeout(() => frame.remove(), 60000);
}
export function FinancialBI({
  model,
  compact = false,
}: {
  model: Model;
  compact?: boolean;
}) {
  const { office } = model,
    today = tehran(Date.now());
  const [selected, choose] = useState(""),
    [tab, go] = useState(location.hash === "#cash" ? 1 : 0),
    [index, pick] = useState(-1),
    [days, horizon] = useState(30),
    [rate, collect] = useState(100),
    [growth, adjust] = useState(0),
    [metric, show] = useState("all");
  const years = office.fiscal?.years.filter((y) => y.start <= today) || [];
  const current = years.find((y) => y.start === selected) || years.at(-1);
  const result = useMemo(
    () =>
      current && office.books
        ? annualBI(
            office,
            current,
            current.finish < today ? current.finish : today,
          )
        : null,
    [office, current, today],
  );
  const liveYear = years.find((y) => y.finish >= today);
  const live = useMemo(
    () => (liveYear && office.books ? annualBI(office, liveYear, today) : null),
    [office, liveYear, today],
  );
  const flows = useMemo(
    () => outlook(office.cash, office.trade, today, days, rate, office.fx),
    [office, today, days, rate],
  );
  const annual = useMemo(
    () =>
      !compact && office.books && office.fiscal
        ? office.fiscal.years
            .filter((y) => y.start <= today)
            .map((y) =>
              annualBI(office, y, y.finish < today ? y.finish : today),
            )
        : [],
    [compact, office, today],
  );
  if (!office.fiscal || !office.books) return null;
  const actual = live?.balance ?? null;
  let future = actual;
  const schedule = flows.map((f) => {
    if (future !== null) future += f.forecast;
    return { ...f, balance: future };
  });
  const incoming = flows.reduce((n, f) => n + Math.max(f.forecast, 0), 0),
    outgoing = flows.reduce((n, f) => n + Math.max(-f.forecast, 0), 0);
  const projected = actual === null ? null : actual + incoming - outgoing;
  const shortage =
    actual !== null && actual < 0
      ? { due: today, balance: actual }
      : schedule.find((f) => f.balance !== null && f.balance < 0);
  const alerts = flows.filter(
    (f) => f.due <= plus(today, 7) || f.risk === "برگشتی",
  );
  const budgets: {
    id: string;
    name: string;
    plan: number;
    actual: number;
    left: number;
  }[] = result?.budgets || [];
  const plan = budgets.reduce((n, b) => n + b.plan, 0),
    spent = budgets.reduce((n, b) => n + b.actual, 0);
  const financial = result?.complete ? result : null;
  const scenario = (n: number) => Math.round((n * (100 + growth)) / 100);
  const heading = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-bold text-base">
        <ChartColumn size={20} className="inline me-2 text-indigo-500" />
        داشبورد مالی مدیرعامل
      </h2>
      {compact ? (
        <Link className={link} to={path + "reports"}>
          تحلیل و گزارش <ArrowUpLeft size={16} className="inline" />
        </Link>
      ) : (
        !!years.length && (
          <select
            aria-label="سال تحلیل"
            value={current?.start}
            className={input}
            onChange={(e) => {
              choose(e.target.value);
              pick(-1);
              show("all");
            }}
          >
            {years.map((y) => (
              <option key={y.start} value={y.start}>
                {y.name} · {y.locked ? "بسته" : "باز"}
              </option>
            ))}
          </select>
        )
      )}
    </div>
  );
  const stats = [
    ["درآمد", financial?.income ?? null, "income"],
    ["هزینه", financial?.expense ?? null, "expense"],
    ["سود یا زیان", financial?.profit ?? null, "all"],
    ["نقد امروز", actual, "cash"],
  ] as const;
  const cards = (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
      {stats.map(([title, value, k]) => (
        <button
          type="button"
          key={k}
          className={
            "text-right rounded-2xl px-3 py-4 min-w-0 " +
            (k === "all"
              ? "bg-gradient-to-l from-indigo-700 to-indigo-500 text-white"
              : "bg-slate-50 dark:bg-slate-800")
          }
          onClick={() => {
            go(k === "cash" ? 1 : 0);
            show(k);
            pick(-1);
          }}
        >
          <span className="text-xs">{title}</span>
          <b
            dir="ltr"
            className={
              "block text-right break-all mt-2 text-lg " +
              (value !== null && value < 0 && k !== "all" ? "text-red-500" : "")
            }
          >
            {fa(value)}
          </b>
        </button>
      ))}
    </div>
  );
  const note = (
    <p className="text-xs leading-6 text-slate-500">
      {current && result
        ? "از " +
          fmt(current.start) +
          " تا " +
          fmt(result.until) +
          " · دفتر کل قطعی · تومان"
        : "برای تحلیل دفتر کل، سال مالی تعریف کنید."}{" "}
      {!financial &&
        result &&
        (result.unknown.length
          ? "حساب تعیین‌نشده وجود دارد."
          : "گردش تراز و قابل گزارش موجود نیست.")}{" "}
      {actual === null && "مانده نقد امروز در دسترس نیست."}{" "}
      {(!financial || actual === null) && (
        <Link className={link} to={path + "accounting"}>
          بررسی سال مالی و حساب‌ها
        </Link>
      )}
    </p>
  );
  if (compact)
    return (
      <section className={box}>
        {heading}
        {note}
        <div className="flex flex-wrap gap-4">
          {stats.map(([t, v, k]) => (
            <Link
              className="flex-1 min-w-32 rounded-xl p-3 bg-indigo-50 dark:bg-indigo-950"
              key={k}
              to={path + "reports" + (k === "cash" ? "#cash" : "")}
            >
              {t}
              <strong dir="ltr" className="block text-right">
                {fa(v)}
              </strong>
            </Link>
          ))}
        </div>
        <Link className={link} to={path + "reports#cash"}>
          {fa(alerts.length)} سررسید نزدیک، معوق یا برگشتی{" "}
          {shortage ? " · خطر کسری نقد" : ""}
        </Link>
      </section>
    );
  const months = result?.months || [],
    month = months[index];
  const max = Math.max(
    1,
    ...months.flatMap((m) => [Math.abs(m.income), Math.abs(m.expense)]),
  );
  const lines: Line[] = (month ? [month] : months)
    .flatMap((m) => m.lines)
    .filter(
      (l: Line) =>
        metric === "all" ||
        metric === "cash" ||
        result?.list.some(
          (a) => a.category === metric && a.entries.includes(l),
        ),
    );
  const ratios: Cell[][] = [
    ["شاخص", "درصد"],
    [
      "حاشیه سود",
      financial && financial.income > 0
        ? (100 * financial.profit) / financial.income
        : null,
    ],
    [
      "بدهی به دارایی",
      financial && financial.asset > 0
        ? (100 * financial.liability) / financial.asset
        : null,
    ],
    [
      "بدهی به حقوق مالکانه",
      financial && financial.equity + financial.profit > 0
        ? (100 * financial.liability) / (financial.equity + financial.profit)
        : null,
    ],
    ["تحقق هزینه بودجه", plan > 0 ? (spent * 100) / plan : null],
  ];
  const yearly: Cell[][] = [
    ["سال", "تا تاریخ", "درآمد", "هزینه", "نتیجه", "نقد پایان"],
    ...annual.map((y) => [
      y.year.name,
      fmt(y.until),
      y.complete ? y.income : null,
      y.complete ? y.expense : null,
      y.complete ? y.profit : null,
      y.balance,
    ]),
  ];
  const tables: Record<string, Cell[][]> = {
    "گزارش مالی سامان‌یار": [
      ["شرح", "مقدار"],
      ["سال", current?.name || "تعریف نشده"],
      ["تاریخ گزارش", fmt(today)],
      ["واحد", "تومان"],
      ["وضعیت", financial ? "دفتر قطعی" : "گزارش عملکرد ناقص"],
      ...stats.map(([t, v]) => [t, v]),
    ],
    شاخص‌ها: ratios,
    "مقایسه سال‌ها": yearly,
    "عملکرد ماهانه": [
      ["دوره", "درآمد", "هزینه", "نتیجه"],
      ...months.map((m) => [
        m.name,
        m.lines.length && financial ? m.income : null,
        m.lines.length && financial ? m.expense : null,
        m.lines.length && financial ? m.profit : null,
      ]),
    ],
    بودجه: [
      [
        "واحد و سند",
        "مصوب",
        "مصرف ثبت‌شده",
        "مانده",
        "پیشنهاد دوره بعد ٪" + growth,
      ],
      ...budgets.map((b) => [
        b.name,
        b.plan,
        b.actual,
        b.left,
        scenario(b.actual),
      ]),
    ],
    "پیش‌بینی نقد": [
      ["افق روز", days, "وصول درصد", rate],
      ["شرح", "سررسید", "وضعیت", "مبلغ", "پیش‌بینی", "مانده"],
      ...schedule.map((f) => [
        f.title,
        fmt(f.due),
        f.risk,
        f.amount,
        f.forecast,
        f.balance,
      ]),
    ],
    "اسناد انتخابی": [
      ["سند", "تاریخ", "حساب", "بدهکار", "بستانکار"],
      ...lines.map((l) => [l.title, fmt(l.date), l.account, l.debit, l.credit]),
    ],
  };
  async function excel() {
    const { workbook } = await import("../biExcel.mjs");
    const a = document.createElement("a");
    a.download = "Samanyar-BI-" + today + ".xlsx";
    a.href = URL.createObjectURL(
      new Blob([new Uint8Array(workbook(tables))], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  return (
    <section className={box} id="financial-bi">
      {heading}
      {note}
      {cards}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t, i) => (
          <button
            type="button"
            key={t}
            className={
              "rounded-xl px-3 py-2 " +
              (tab === i ? "bg-indigo-600 text-white" : link)
            }
            onClick={() => go(i)}
          >
            {t}
          </button>
        ))}
        <div className="ms-auto flex gap-3 print:hidden">
          <button className={link} onClick={excel}>
            <Download size={15} className="inline" /> Excel
          </button>
          <button className={link} onClick={() => printReport(tables)}>
            <Printer size={15} className="inline" /> چاپ / PDF
          </button>
        </div>
      </div>
      {tab === 0 && (
        <>
          {financial && (
            <>
              <div className={row}>
                <b>مقایسه ماهانه</b>
                <span className="text-xs">
                  <span className="text-teal-600">● درآمد</span>　
                  <span className="text-indigo-500">● هزینه</span> · اندازه
                  ستون‌ها بر اساس قدر مطلق
                </span>
              </div>
              <div className="overflow-auto">
                <div className="flex gap-2 min-w-max border-b border-slate-200">
                  {months.map((m, i) => (
                    <button
                      key={m.name}
                      className={
                        "w-20 p-1 rounded-t-xl hover:bg-indigo-50 dark:hover:bg-slate-800 " +
                        (i === index ? "bg-indigo-50 dark:bg-slate-800" : "")
                      }
                      onClick={() => {
                        pick(i);
                        show("all");
                      }}
                      title={
                        m.name +
                        " · درآمد " +
                        fa(m.income) +
                        " · هزینه " +
                        fa(m.expense)
                      }
                    >
                      <div className="flex h-36 gap-1 items-end justify-center">
                        {[m.income, m.expense].map((n, j) => (
                          <span
                            key={j}
                            style={{ height: (Math.abs(n) * 100) / max + "%" }}
                            className={
                              "rounded-t-md w-5 " +
                              (j ? "bg-indigo-500" : "bg-teal-500")
                            }
                          />
                        ))}
                      </div>
                      <span className="text-xs block py-2">{m.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          <div className="grid lg:grid-cols-2 gap-4">
            <Table rows={ratios} />
            <div>
              <div className={row}>
                <b>
                  {month?.name || "کل دوره"} ·{" "}
                  {metric === "income"
                    ? "درآمد"
                    : metric === "expense"
                      ? "هزینه"
                      : "گردش"}
                </b>
                <button
                  className={link}
                  onClick={() => {
                    pick(-1);
                    show("all");
                  }}
                >
                  همه ردیف‌ها
                </button>
              </div>
              {month && (
                <p>
                  درآمد {fa(month.income)} · هزینه {fa(month.expense)} · نتیجه{" "}
                  {fa(month.profit)}
                </p>
              )}
              <div className="max-h-64 overflow-auto">
                {!lines.length && (
                  <p>ردیف درآمد یا هزینه در این انتخاب وجود ندارد.</p>
                )}
                {lines.map((l, i) => (
                  <Link
                    className={row + " text-xs hover:text-indigo-500"}
                    key={i}
                    to={path + "accounting#" + l.id}
                  >
                    {fmt(l.date)} · {l.title} · {l.account}
                    <b>
                      {fa(l.debit || l.credit)}{" "}
                      {l.debit ? "بدهکار" : "بستانکار"}
                    </b>
                  </Link>
                ))}
              </div>
            </div>
          </div>
          {!!result?.unknown.length && (
            <p className="text-amber-600">
              {result.unknown.map((a) => a.account).join("، ")}
            </p>
          )}
        </>
      )}
      {tab === 1 && (
        <>
          <div className={row}>
            <label>
              افق پیش‌بینی{" "}
              <select
                className={input}
                value={days}
                onChange={(e) => horizon(+e.target.value)}
              >
                {[7, 30, 60, 90].map((n) => (
                  <option value={n} key={n}>
                    {fa(n)} روز
                  </option>
                ))}
              </select>
            </label>
            <label>
              وصول فرضی {fa(rate)}٪{" "}
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={rate}
                onChange={(e) => collect(+e.target.value)}
              />
            </label>
          </div>
          <p className="text-xs leading-6">
            از امروز تا {fmt(plus(today, days))}، مستقل از سال انتخابی. شامل
            فاکتورهای باز، درخواست‌های خزانه و چک‌های قابل مشاهده است. برگشتی‌ها
            در پیش‌بینی صفر و معوقات در ابتدای بازه منظور می‌شوند. سایر
            هزینه‌های آتی در این برآورد نیستند. مانده ارزی باز به ارزش دفتری محاسبه می‌شود.
          </p>
          {!office.trade && <p>دسترسی به فاکتورهای باز وجود ندارد.</p>}
          <div className={row}>
            <span>ورودی {fa(incoming)}</span>
            <span>خروجی {fa(outgoing)}</span>
            <b>نقد پیش‌بینی‌شده {fa(projected)}</b>
          </div>
          {shortage && (
            <p className="rounded-xl p-3 bg-red-50 text-red-700">
              احتمال کسری از {fmt(shortage.due < today ? today : shortage.due)}{" "}
              · {fa(Math.abs(shortage.balance!))} تومان
            </p>
          )}
          {!schedule.length && <p>تعهد بازی در این افق دیده نشد.</p>}
          {schedule.map((f) => (
            <Link
              key={f.id}
              className={row + " hover:text-indigo-500"}
              to={path + f.path + "#" + (f.path==='accounting'?'currency':f.id)}
            >
              <span>
                {f.title} · {fmt(f.due)}
              </span>
              <span
                className={
                  f.due < today || f.risk === "برگشتی"
                    ? "text-red-500"
                    : "text-amber-600"
                }
              >
                {f.risk}{" "}
                {f.due < today
                  ? "معوق"
                  : f.due <= plus(today, 7)
                    ? "نزدیک"
                    : ""}
              </span>
              <span>
                مبلغ {fa(f.amount)} · مانده سناریو {fa(f.balance)}
              </span>
            </Link>
          ))}
        </>
      )}
      {tab === 2 && (
        <>
          <Link to={path + "budget"} className={link}>
            ثبت یا بررسی بودجه واحدها ←
          </Link>
          <p>مبنای مقایسه، مصرف ثبت‌شده در بودجه‌های قطعی این سال است.</p>
          {!!budgets.length && (
            <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950 p-4 space-y-3">
              <label className="flex flex-wrap gap-3">
                تغییر نسبت به مصرف فعلی {fa(growth)}٪{" "}
                <input
                  type="range"
                  min={-50}
                  max={100}
                  step={5}
                  value={growth}
                  onChange={(e) => adjust(+e.target.value)}
                />
              </label>
              <b>
                پیشنهاد دوره بعد{" "}
                {fa(budgets.reduce((s, b) => s + scenario(b.actual), 0))} تومان
              </b>
              <p className="text-xs">
                این سناریو فقط در گزارش و خروجی لحاظ می‌شود. ثبت مصوبه از بخش
                بودجه انجام می‌شود.
              </p>
            </div>
          )}
          {!budgets.length ? (
            <p>بودجه قطعی در این دوره وجود ندارد.</p>
          ) : (
            <div className={row}>
              مصوب {fa(plan)} · مصرف {fa(spent)} · مانده {fa(plan - spent)}
            </div>
          )}
          {budgets.map((b) => (
            <Link
              className="block space-y-2"
              key={b.id}
              to={path + "budget#" + b.id}
            >
              <div className={row}>
                <b>{b.name}</b>
                <span>
                  {fa(b.actual)} از {fa(b.plan)} · پیشنهاد{" "}
                  {fa(scenario(b.actual))}
                </span>
                <span className={b.left < 0 ? "text-red-500" : "text-teal-600"}>
                  {b.left < 0 ? "تجاوز از بودجه" : "مانده"}{" "}
                  {fa(Math.abs(b.left))}
                </span>
              </div>
              <div className="rounded-full h-2 bg-slate-100">
                <div
                  className={
                    "rounded-full h-full " +
                    (b.left < 0 ? "bg-red-500" : "bg-indigo-500")
                  }
                  style={{
                    width:
                      Math.min(
                        100,
                        b.plan ? (100 * b.actual) / b.plan : b.actual ? 100 : 0,
                      ) + "%",
                  }}
                />
              </div>
            </Link>
          ))}
        </>
      )}
      {tab === 3 && (
        <>
          <div className="flex gap-2 flex-wrap">
            {annual.map((y) => (
              <button
                type="button"
                className={link}
                key={y.year.start}
                onClick={() => {
                  choose(y.year.start);
                  pick(-1);
                  show("all");
                  go(0);
                }}
              >
                {y.year.name} ← اسناد
              </button>
            ))}
          </div>
          <p>
            سال جاری تا امروز محاسبه شده است. برای دیدن اسناد هر دوره، سال را
            انتخاب کنید.
          </p>
          <Table rows={yearly} />
        </>
      )}
    </section>
  );
}
