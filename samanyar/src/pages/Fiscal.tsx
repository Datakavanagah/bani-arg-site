import {CalendarInput} from './PersianField';
import { useState, type FormEvent } from "react";
import { BookOpenCheck } from "lucide-react";
import { financials, categories } from "../fiscal.mjs";
import type { Model } from "./Office";
type Year = {
  name: string;
  start: string;
  finish: string;
  locked: boolean;
  opening?: string;
  transfer?: string;
  closing?: string;
  mapping: Record<string, string>;
  cashFlags: Record<string, boolean>;
};
export type FiscalData = { years: Year[]; manage: boolean };
const fa = (n: number) => n.toLocaleString("fa-IR");
const input =
  "w-full min-w-0 bg-slate-50 border rounded-xl border-slate-200 p-2 dark:bg-slate-950 dark:border-slate-700";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const row =
  "flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-700 py-2";
const grid = "grid gap-3 sm:grid-cols-3";
const pair = (n: number) => [Math.max(n, 0), Math.max(-n, 0)];
const flowNames = {
  operating: "عملیاتی",
  investing: "سرمایه‌گذاری",
  financing: "تأمین مالی",
  other: "طبقه‌بندی‌نشده",
};
const labels = { ...categories, unknown: "تعیین‌نشده" };
const format = (s: string) =>
  new Date(s + "T12:00:00Z").toLocaleDateString("fa-IR");
export function Fiscal({
  model,
  post,
}: {
  model: Model;
  post: (url: string, b: object) => Promise<boolean>;
}) {
  const [chosen, setYear] = useState(""),
    [tab, go] = useState(0),
    [columns, width] = useState(6),
    [level, setLevel] = useState("account"),
    [start, from] = useState(""),
    [end, to] = useState(""),
    [selected, pick] = useState(""),
    [count, size] = useState(2);
  const data = model.office.fiscal,
    tree = model.office.books;
  if (!data || !tree) return null;
  const { years, manage } = data;
  const y =
    years.find((a) => a.start === chosen) ||
    years.find((a) => !a.locked) ||
    years.at(-1);
  const records = model.office.records;
  const nodes = tree.nodes.filter((n) => n.level === 3 && n.active);
  const lookup = (code?: string) => tree.nodes.find((n) => n.code === code);
  const report = financials(
    y ? records : [],
    tree,
    y || { start: "", finish: "", mapping: {} },
  );
  const valid =
    !!y &&
    (!start || start >= y.start) &&
    (!end || end <= y.finish) &&
    (start || y.start) <= (end || y.finish);
  const view = valid
    ? financials(records, tree, y, start || y.start, end || y.finish)
    : null;
  const groups = new Map<string, any>();
  for (const a of view?.list || []) {
    const code =
      level === "group" ? a.group : level === "parent" ? a.parent : a.code;
    const name =
      (code ? code + " · " + lookup(code)?.name : a.account) +
      (level === "detail" && a.detail
        ? " / " +
          a.detail +
          " " +
          (tree.details.find((d) => d.code === a.detail)?.name || "")
        : "");
    const g = groups.get(name) || {
      name,
      opening: 0,
      priorD: 0,
      priorC: 0,
      debit: 0,
      credit: 0,
      balance: 0,
      entries: [],
    };
    for (const k of [
      "opening",
      "priorD",
      "priorC",
      "debit",
      "credit",
      "balance",
    ])
      g[k] += a[k];
    g.entries.push(...a.entries);
    groups.set(name, g);
  }
  const titles = [
    ...(columns === 8
      ? ["افتتاحیه", "گردش قبل"]
      : columns === 6
        ? ["مانده ابتدا"]
        : []),
    "گردش دوره",
    "مانده پایان",
  ];
  const cells = (a: any) => [
    ...(columns === 8
      ? [...pair(a.opening), a.priorD, a.priorC]
      : columns === 6
        ? pair(a.opening + a.priorD - a.priorC)
        : []),
    a.debit,
    a.credit,
    ...pair(a.balance),
  ];
  const rows = [...groups.values()],
    active = groups.get(selected);
  let balance = active ? active.opening + active.priorD - active.priorC : 0;
  const line = (t: string, v: number) => (
    <div className={row} key={t}>
      {t}
      <b dir="ltr">{fa(v)}</b>
    </div>
  );
  async function submit(e: FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    const f = e.currentTarget,
      fd = new FormData(f);
    const body: any = { action, start: y?.start, ...Object.fromEntries(fd) };
    if (action === "opening") {
      body.lines = fd
        .getAll("code")
        .map((code, i) => ({
          code,
          detail: fd.getAll("detail")[i],
          balance: Number(fd.getAll("balance")[i]),
        }));
      if (
        body.lines.reduce(
          (n: number, a: { balance: number }) => n + a.balance,
          0,
        ) !== 0
      )
        return alert("جمع مانده‌ها باید صفر باشد.");
      if (!confirm("افتتاحیه اولیه به صورت قطعی ثبت شود؟")) return;
    }
    if (action === "classify") body.cash = fd.has("cash");
    if (action === "close" && y) {
      body.profit = report.profit;
      if (
        report.flows.some((f) => f.kind === "other") &&
        !confirm(
          "جریان نقد طبقه‌بندی‌نشده دارید. پس از بستن امکان اصلاح آن وجود ندارد. ادامه می‌دهید؟",
        )
      )
        return;
      if (
        !confirm(
          "سال " +
            y.name +
            " با نتیجه " +
            fa(report.profit) +
            " تومان بسته و مانده‌ها به سال بعد منتقل شوند؟ بازگشایی سال در این نسخه امکان‌پذیر نیست.",
        )
      )
        return;
    }
    if (await post("fiscal", body)) {
      if (action === "create") f.reset();
      if (action === "close") go(0);
    }
  }
  const next = y && years[years.indexOf(y) + 1];
  const ready =
    y &&
    next &&
    years.slice(0, years.indexOf(y)).every((a) => a.locked) &&
    report.list.length &&
    !report.unknown.length &&
    !report.difference &&
    y.finish <
      new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(
        Date.now(),
      );
  const first = years.at(-1);
  return (
    <details className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 text-sm">
      <summary className="font-bold cursor-pointer">
        <BookOpenCheck className="inline me-2 text-indigo-500" size={19} />
        سال مالی و صورت‌های مالی
      </summary>
      <p className="text-xs text-slate-500">
        کل سازمان · تومان · بازه این بخش مستقل از فیلترهای بالاست. گزارش‌ها پیش
        از ثبت‌های بستن حساب‌ها محاسبه می‌شوند.
      </p>
      {manage && (
        <details className="print:hidden" open={!y || undefined}>
          <summary className="text-indigo-500 cursor-pointer">
            تعریف سال مالی
          </summary>
          <form
            key={first?.start}
            className={grid + " mt-3"}
            onSubmit={(e) => submit(e, "create")}
          >
            <label>
              عنوان سال
              <input required name="name" className={input} />
            </label>
            <label>
              شروع
              <CalendarInput
                required
                name="start"
                type="date"
                className={input}
                readOnly={!!first}
                defaultValue={
                  first
                    ? new Date(Date.parse(first.finish) + 86400000)
                        .toISOString()
                        .slice(0, 10)
                    : ""
                }
              />
            </label>
            <label>
              پایان
              <CalendarInput required name="finish" type="date" className={input} />
            </label>
            <p className="sm:col-span-2">
              از قدیمی‌ترین سند قطعی شروع کنید. سال‌ها باید پیوسته باشند و
              حداکثر ۳۶۶ روز داشته باشند.
            </p>
            <button className={btn}>ثبت سال</button>
          </form>
        </details>
      )}
      {!y ? (
        <p>سال مالی تعریف نشده است.</p>
      ) : (
        <>
          <select
            className={input}
            aria-label="سال مالی"
            value={y.start}
            onChange={(e) => {
              setYear(e.target.value);
              from("");
              to("");
              pick("");
              go(0);
            }}
          >
            {years.map((a) => (
              <option key={a.start} value={a.start}>
                {a.name} · {format(a.start)} تا {format(a.finish)} ·{" "}
                {a.locked ? "بسته" : "باز"}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2 print:hidden">
            {["تراز آزمایشی", "صورت‌های مالی", "عملیات سال مالی"].map(
              (t, i) => (
                <button
                  type="button"
                  className={i === tab ? btn : "px-3 py-2 text-indigo-500"}
                  onClick={() => go(i)}
                  key={t}
                >
                  {t}
                </button>
              ),
            )}
          </div>
          {tab === 0 && (
            <>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label>
                  از تاریخ
                  <CalendarInput
                    type="date"
                    min={y.start}
                    max={y.finish}
                    className={input}
                    value={start || y.start}
                    onChange={(e) => from(e.target.value)}
                  />
                </label>
                <label>
                  تا تاریخ
                  <CalendarInput
                    type="date"
                    min={y.start}
                    max={y.finish}
                    className={input}
                    value={end || y.finish}
                    onChange={(e) => to(e.target.value)}
                  />
                </label>
                <label>
                  سطح
                  <select
                    className={input}
                    value={level}
                    onChange={(e) => {
                      setLevel(e.target.value);
                      pick("");
                    }}
                  >
                    <option value="group">گروه</option>
                    <option value="parent">کل</option>
                    <option value="account">معین</option>
                    <option value="detail">تفصیلی</option>
                  </select>
                </label>
                <label>
                  نوع تراز
                  <select
                    className={input}
                    value={columns}
                    onChange={(e) => width(+e.target.value)}
                  >
                    {[4, 6, 8].map((n) => (
                      <option key={n} value={n}>
                        {fa(n)} ستونی
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {!valid ? (
                <p>بازه باید در همین سال و به ترتیب تاریخ باشد.</p>
              ) : (
                <>
                  <div className="overflow-auto">
                    <table className="w-full text-xs whitespace-nowrap text-right leading-9">
                      <thead>
                        <tr>
                          <th>حساب</th>
                          {titles.flatMap((t) =>
                            ["بدهکار", "بستانکار"].map((s) => (
                              <th key={t + s} className="px-2">
                                {t} {s}
                              </th>
                            )),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((a) => (
                          <tr key={a.name}>
                            <td>
                              <button
                                className="text-indigo-500"
                                type="button"
                                onClick={() => pick(a.name)}
                              >
                                {a.name}
                              </button>
                            </td>
                            {cells(a).map((v, i) => (
                              <td key={i} className="px-2">
                                {fa(v)}
                              </td>
                            ))}
                          </tr>
                        ))}
                        <tr className="border-t font-bold">
                          <td>جمع</td>
                          {Array.from({ length: columns }, (_, i) => (
                            <td className="px-2" key={i}>
                              {fa(rows.reduce((n, a) => n + cells(a)[i], 0))}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {active && (
                    <div>
                      {line(active.name + " · مانده اول دوره", balance)}
                      {active.entries
                        .sort(
                          (a: any, b: any) =>
                            a.date.localeCompare(b.date) || a.at - b.at,
                        )
                        .map((l: any, i: number) => {
                          balance += l.debit - l.credit;
                          return (
                            <div key={i} className={row}>
                              <a className="text-indigo-500" href={"#" + l.id}>
                                {format(l.date)} · {l.title}
                              </a>
                              <span>
                                {l.debit ? "بدهکار" : "بستانکار"}{" "}
                                {fa(l.debit || l.credit)} · مانده {fa(balance)}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {tab === 1 && (
            <>
              {report.unknown.length > 0 && (
                <p className="text-amber-600">
                  گزارش ناقص است. در عملیات سال مالی، حساب‌های تعیین‌نشده را
                  طبقه‌بندی کنید.
                </p>
              )}
              <div className="grid gap-4 lg:grid-cols-2">
                <div>
                  <h3 className="font-bold">سود و زیان سال</h3>
                  {line("درآمد", report.income)}
                  {line("هزینه", report.expense)}
                  {line("نتیجه سال", report.profit)}
                </div>
                <div>
                  <h3 className="font-bold">صورت وضعیت مالی</h3>
                  {line("دارایی", report.asset)}
                  {line("بدهی", report.liability)}
                  {line(
                    "حقوق مالکانه با نتیجه سال",
                    report.equity + report.profit,
                  )}
                  {line(
                    "اختلاف تراز",
                    report.asset -
                      report.liability -
                      report.equity -
                      report.profit,
                  )}
                </div>
              </div>
              {Object.entries(labels).map(([k, t]) => (
                <details key={k}>
                  <summary className="cursor-pointer">{t}</summary>
                  {report.list
                    .filter((a) => a.category === k)
                    .map((a) =>
                      line(
                        [a.code, a.account, a.detail].join(" "),
                        a.balance *
                          (["income", "equity", "liability"].includes(k)
                            ? -1
                            : 1),
                      ),
                    )}
                </details>
              ))}
              <h3 className="font-bold">تغییرات حقوق مالکانه</h3>
              {line(
                "مانده ابتدای سال",
                report.list
                  .filter((a) => a.category === "equity")
                  .reduce((n, a) => n - a.opening, 0),
              )}
              {line(
                "تغییرات مستقیم",
                report.list
                  .filter((a) => a.category === "equity")
                  .reduce((n, a) => n + a.credit - a.debit, 0),
              )}
              {line("سود یا زیان سال", report.profit)}
              {line("حقوق مالکانه پایان سال", report.equity + report.profit)}
              <h3 className="font-bold">صورت جریان وجوه نقد</h3>
              {Object.entries(flowNames).map(([k, t]) =>
                line(
                  t,
                  report.flows
                    .filter((f) => f.kind === k)
                    .reduce((n, f) => n + f.net, 0),
                ),
              )}
              {line(
                "خالص تغییر نقد",
                report.cash.incoming - report.cash.outgoing,
              )}
              <details>
                <summary className="cursor-pointer">
                  طبقه‌بندی جریان نقد به تفکیک سند
                </summary>
                {report.flows.map((f) => (
                  <form
                    key={f.id + f.kind}
                    className={row}
                    onSubmit={(e) => submit(e, "flow")}
                  >
                    <input name="id" type="hidden" value={f.id} />
                    {format(f.date)} · {f.title} · {fa(f.net)}
                    <select
                      name="kind"
                      disabled={y.locked || !manage}
                      className={input + " sm:max-w-44"}
                      defaultValue={f.kind}
                    >
                      {Object.entries(flowNames).map(([k, t]) => (
                        <option key={k} value={k}>
                          {t}
                        </option>
                      ))}
                    </select>
                    {manage && !y.locked && (
                      <button className="text-indigo-500">ذخیره</button>
                    )}
                  </form>
                ))}
              </details>
              <h3 className="font-bold">گردش نقد بانک و صندوق</h3>
              {line("ابتدای سال", report.cash.start)}
              {line("ورودی", report.cash.incoming)}
              {line("خروجی", report.cash.outgoing)}
              {line(
                "پایان سال",
                report.cash.start + report.cash.incoming - report.cash.outgoing,
              )}
              <p className="text-xs">
                گردش ناخالص حساب‌های نقدی شامل انتقال بین حساب‌هاست.
              </p>
            </>
          )}
          {tab === 2 && (
            <>
              {(["opening", "transfer", "closing"] as const)
                .map((k) => records.find((r) => r.id === y[k]))
                .filter((r) => !!r)
                .map((r) => (
                  <details key={r.id}>
                    <summary className="cursor-pointer">
                      {r.title} · {format(r.deadline)}
                    </summary>
                    {r.fields.lines.map((l: any, i: number) => (
                      <div key={i} className={row}>
                        {l.account} {l.detail} ·{" "}
                        {l.debit ? "بدهکار" : "بستانکار"}{" "}
                        {fa(l.debit || l.credit)}
                      </div>
                    ))}
                  </details>
                ))}
              {manage && !y.locked && (
                <>
                  {years[0] === y && !y.opening && (
                    <details>
                      <summary className="cursor-pointer">
                        ثبت افتتاحیه اولیه
                      </summary>
                      <form
                        className="space-y-3"
                        onSubmit={(e) => submit(e, "opening")}
                      >
                        <p>
                          حساب دائمی انتخاب کنید. بدهکار مثبت و بستانکار منفی،
                          به تومان. اگر افتتاحیه قبلاً ثبت شده، دوباره وارد
                          نکنید.
                        </p>
                        {Array.from({ length: count }, (_, i) => (
                          <div key={i} className={grid}>
                            <select required className={input} name="code">
                              <option value="">معین</option>
                              {nodes.map((n) => (
                                <option key={n.code} value={n.code}>
                                  {n.code} · {n.name}
                                </option>
                              ))}
                            </select>
                            <select name="detail" className={input}>
                              <option value="">بدون تفصیلی</option>
                              {tree.details.map((d) => (
                                <option key={d.code} value={d.code}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                            <input
                              name="balance"
                              className={input}
                              type="number"
                              placeholder="مانده"
                              required
                            />
                          </div>
                        ))}
                        <button type="button" onClick={() => size(count + 1)}>
                          + ردیف
                        </button>{" "}
                        <button
                          type="button"
                          disabled={count <= 2}
                          onClick={() => size(count - 1)}
                        >
                          حذف آخرین ردیف
                        </button>{" "}
                        <button className={btn}>ثبت قطعی افتتاحیه</button>
                      </form>
                    </details>
                  )}
                  <details open={report.unknown.length > 0 || undefined}>
                    <summary className="cursor-pointer">
                      طبقه‌بندی حساب‌ها · {fa(report.unknown.length)} ردیف
                      تعیین‌نشده
                    </summary>
                    {report.list
                      .filter(
                        (a, i, list) =>
                          i === list.findIndex((x) => x.key === a.key),
                      )
                      .map((a) => (
                        <form
                          key={y.start + a.key + a.category}
                          className={row}
                          onSubmit={(e) => submit(e, "classify")}
                        >
                          <input type="hidden" name="key" value={a.key} />
                          {a.account}
                          <select
                            className={input + " sm:max-w-44"}
                            required
                            name="category"
                            defaultValue={
                              a.category === "unknown" ? "" : a.category
                            }
                          >
                            <option value="">انتخاب</option>
                            {Object.entries(categories).map(([k, t]) => (
                              <option key={k} value={k}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <label>
                            <input
                              type="checkbox"
                              name="cash"
                              defaultChecked={
                                y.cashFlags[a.key] ??
                                ["بانک", "صندوق"].includes(a.account)
                              }
                            />{" "}
                            نقدی
                          </label>
                          <button className="text-indigo-500">ذخیره</button>
                        </form>
                      ))}
                  </details>
                  <form
                    onSubmit={(e) => submit(e, "close")}
                    className="space-y-3"
                  >
                    {line("سود یا زیان قابل انتقال", report.profit)}
                    {!!report.profit && (
                      <label>
                        معین مقصد در حقوق مالکانه
                        <select
                          className={input}
                          name="equity"
                          required
                          defaultValue={
                            nodes.find((n) => n.name === "سود و زیان انباشته")
                              ?.code || ""
                          }
                        >
                          <option value="">انتخاب حساب</option>
                          {nodes
                            .filter(
                              (n) =>
                                lookup(lookup(n.parent)?.parent)?.name ===
                                  categories.equity ||
                                y.mapping["code:" + n.code] === "equity",
                            )
                            .map((n) => (
                              <option key={n.code} value={n.code}>
                                {n.name}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                    <p>
                      بعد از پایان سال و بستن سال‌های قبلی، سال بعد را تعریف
                      کنید. وجود گردش، تراز بودن و طبقه‌بندی کامل لازم است.
                      بازه‌های قفل‌شده در تاریخ صدور مانع ثبت‌اند.
                    </p>
                    <button className={btn} disabled={!ready}>
                      بستن قطعی و انتقال به {next?.name || "سال بعد"}
                    </button>
                  </form>
                </>
              )}
              {y.locked && (
                <p>
                  سال بسته شده و ثبت‌ها قفل هستند. افتتاحیه در سال بعد نمایش
                  داده می‌شود.
                </p>
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
