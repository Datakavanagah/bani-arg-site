import {CalendarInput} from './PersianField';
import { useState } from "react";
import { Link } from "react-router-dom";
import { TableProperties } from "lucide-react";
import { labels, reportRows, selectRows, reconcile } from "../report.mjs";
import { printReport } from "./FinancialBI";
import type { Model } from "./Office";
type Key = keyof typeof labels;
const blank = {
  query: "",
  account: "",
  project: "",
  source: "",
  min: "",
  max: "",
  start: "",
  end: "",
  from: "",
  to: "",
  columns: ["date", "title", "account", "debit", "credit"] as Key[],
};
export type Template = { name: string; config: typeof blank };
const field =
  "rounded-xl border border-slate-300 p-2 min-w-0 w-full bg-slate-50 dark:bg-slate-950 dark:border-slate-700";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const row = "flex flex-wrap gap-3 justify-between items-center py-2";
const link = "font-semibold text-indigo-500";
const fa = (n: number) => n.toLocaleString("fa-IR");
type Cell = string | number | null;
export function ReportBuilder({
  model,
  post,
}: {
  model: Model;
  post: (s: string, b: object) => Promise<boolean>;
}) {
  const [f, set] = useState(blank),
    [name, title] = useState(""),
    [page, move] = useState(0),
    [all, show] = useState(false),
    [open, toggle] = useState(location.hash === "#builder");
  const templates = model.office.templates;
  if (!templates) return null;
  const summary = (
    <summary className="font-bold cursor-pointer">
      <TableProperties size={19} className="inline me-2 text-indigo-500" />
      گزارش‌ساز مالی و تطبیق اسناد
    </summary>
  );
  const box =
    "space-y-4 rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-700 text-sm min-w-0";
  if (!open)
    return (
      <details
        className={box}
        id="builder"
        onToggle={(e) => toggle(e.currentTarget.open)}
      >
        {summary}
      </details>
    );
  const rows = reportRows(model.office.records, model.projects);
  const selected = selectRows(rows, f),
    other = selectRows(rows, f, f.from, f.to);
  const checks = reconcile(model.office),
    errors = checks.filter((c) => !c.ok);
  const invalid = !!(
    (f.start && f.end && f.start > f.end) ||
    (f.from && f.to && f.from > f.to) ||
    (f.min && f.max && +f.min > +f.max) ||
    +f.min < 0 ||
    +f.max < 0
  );
  const value = (r: any, k: Key): Cell =>
    k === "date"
      ? new Date(r.date).toLocaleDateString("fa-IR", {
          timeZone: "Asia/Tehran",
        })
      : (r[k] ?? "");
  const data: Cell[][] = [
    f.columns.map((k) => labels[k]),
    ...selected.map((r: any) => f.columns.map((k) => value(r, k))),
  ];
  const sums = (list: any[]) =>
    ["debit", "credit", "net"].map((k) => list.reduce((s, r) => s + r[k], 0));
  const a = sums(selected),
    b = sums(other);
  const compare: Cell[][] = [
    ["دوره", "بدهکار", "بستانکار", "خالص گردش"],
    [(f.start || "ابتدا") + " تا " + (f.end || "امروز"), ...a],
  ];
  if (f.from && f.to)
    compare.push(
      [f.from + " تا " + f.to, ...b],
      ["تغییر", ...a.map((v, i) => v - b[i])],
    );
  const tables: Record<string, Cell[][]> = {
    "گزارش مالی": [
      ["عنوان", name || "سفارشی"],
      ["واحد", "تومان"],
      ["حساب", f.account],
      ["پروژه", f.project],
      ["منبع", f.source],
      ["جستجو", f.query],
      ["حداقل", f.min],
      ["حداکثر", f.max],
    ],
    گردش: data,
    مقایسه: compare,
    "مغایرت کل دوره‌ها": [
      ["منبع", "مرجع", "انتظار", "دفتر"],
      ...errors.map((x) => [x.name, x.ref, x.expected, x.actual]),
    ],
  };
  async function excel() {
    const { workbook } = await import("../biExcel.mjs");
    const a = document.createElement("a");
    a.download = "Samanyar-report.xlsx";
    a.href = URL.createObjectURL(
      new Blob([new Uint8Array(workbook(tables))], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  function update(p: Partial<typeof blank>) {
    set({ ...f, ...p });
    move(0);
  }
  function input(
    k: Exclude<keyof typeof blank, "columns">,
    t: string,
    type = "text",
  ) {
    return (
      <label>
        {t}
        <CalendarInput
          className={field}
          type={type}
          min={type === "number" ? 0 : undefined}
          value={f[k]}
          onChange={(e) => update({ [k]: e.target.value })}
        />
      </label>
    );
  }
  const pg = Math.min(page, Math.max(0, Math.ceil(selected.length / 40) - 1));
  return (
    <details
      id="builder"
      className={box}
      open
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      {summary}
      <div className={row}>
        <select
          aria-label="قالب شخصی"
          className={field + " sm:max-w-52"}
          value={templates.some((t) => t.name === name) ? name : ""}
          onChange={(e) => {
            const t = templates.find((x) => x.name === e.target.value);
            title(t?.name || "");
            update(t?.config || blank);
          }}
        >
          <option value="">قالب شخصی جدید</option>
          {templates.map((t) => (
            <option key={t.name}>{t.name}</option>
          ))}
        </select>
        <input
          className={field + " sm:max-w-52"}
          placeholder="نام قالب"
          maxLength={60}
          value={name}
          onChange={(e) => title(e.target.value)}
        />
        <button
          className={btn}
          disabled={!name.trim() || invalid}
          onClick={() => {
            if (
              !templates.some((t) => t.name === name.trim()) ||
              confirm("قالب قبلی جایگزین شود؟")
            )
              post("report-template", {
                action: "save",
                name: name.trim(),
                config: f,
              });
          }}
        >
          ذخیره قالب
        </button>
        {templates.some((t) => t.name === name) && (
          <button
            className="text-red-500"
            onClick={async () => {
              if (
                confirm("قالب حذف شود؟") &&
                (await post("report-template", { action: "delete", name }))
              )
                title("");
            }}
          >
            حذف قالب
          </button>
        )}
        <button
          className={link}
          onClick={() => {
            title("");
            update(blank);
          }}
        >
          بازنشانی
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {input("start", "از تاریخ", "date")}
        {input("end", "تا تاریخ", "date")}
        {input("min", "حداقل مبلغ ردیف", "number")}
        {input("max", "حداکثر مبلغ ردیف", "number")}
        {(["source", "account", "project"] as const).map((k) => (
          <label key={k}>
            {labels[k]}
            <select
              className={field}
              value={f[k]}
              onChange={(e) => update({ [k]: e.target.value })}
            >
              <option value="">همه</option>
              {Array.from(
                new Set<string>(rows.map((r: any) => r[k]).filter(Boolean)),
              ).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        ))}
        {input("query", "جست‌وجو در ردیف‌ها")}
      </div>
      <details>
        <summary className={link + " cursor-pointer"}>
          انتخاب ستون‌ها به ترتیب نمایش
        </summary>
        <div className={row}>
          {(Object.keys(labels) as Key[]).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={f.columns.includes(k)}
                disabled={f.columns.length === 1 && f.columns[0] === k}
                onChange={(e) =>
                  update({
                    columns: e.target.checked
                      ? [...f.columns, k]
                      : f.columns.filter((c) => c !== k),
                  })
                }
              />{" "}
              {labels[k]}
            </label>
          ))}
        </div>
      </details>
      <div className="grid sm:grid-cols-2 gap-3">
        {input("from", "مقایسه از", "date")}
        {input("to", "مقایسه تا", "date")}
      </div>
      {invalid ? (
        <p role="alert">ترتیب تاریخ یا محدوده مبلغ معتبر نیست.</p>
      ) : (
        <>
          <div className={row}>
            <b>{fa(selected.length)} ردیف قطعی · تومان</b>
            <button className={link} onClick={excel}>
              Excel گزارش
            </button>
            <button className={link} onClick={() => printReport(tables)}>
              چاپ / PDF گزارش
            </button>
          </div>
          {[
            compare,
            data.slice(0, 1).concat(data.slice(1 + pg * 40, 41 + pg * 40)),
          ].map((table, t) => (
            <div className="overflow-auto" key={t}>
              <table className="w-full text-right text-xs leading-9 whitespace-nowrap">
                <tbody>
                  {table.map((r, i) => (
                    <tr
                      key={i}
                      className={
                        i ? "border-t dark:border-slate-700" : "font-bold"
                      }
                    >
                      {r.map((v, j) => (
                        <td key={j} className="px-2">
                          {t && i && !j ? (
                            <Link
                              className={link}
                              to={
                                "/deputies/finance/accounting#" +
                                selected[pg * 40 + i - 1].id
                              }
                            >
                              {typeof v === "number" ? fa(v) : v || "سند"}
                            </Link>
                          ) : typeof v === "number" ? (
                            fa(v)
                          ) : (
                            v
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          {selected.length > 40 && (
            <div className={row}>
              <button disabled={!pg} onClick={() => move(pg - 1)}>
                قبلی
              </button>
              {fa(pg + 1)}
              <button
                disabled={(pg + 1) * 40 >= selected.length}
                onClick={() => move(pg + 1)}
              >
                بعدی
              </button>
            </div>
          )}
        </>
      )}
      <details>
        <summary className="cursor-pointer font-bold">
          تطبیق مستقل از فیلترها · {fa(errors.length)} مغایرت از{" "}
          {fa(checks.length)} کنترل
        </summary>
        <p className="text-xs py-3">
          بر اساس داده‌های مجاز همه دوره‌ها. نبود سند یا تفاوت مبلغ نیازمند
          بررسی است. خالص گردش برابر بدهکار منهای بستانکار است.
        </p>
        <label>
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => show(e.target.checked)}
          />{" "}
          نمایش موارد منطبق
        </label>
        <div className="max-h-80 overflow-auto">
          {(all ? checks : errors).map((x, i) => (
            <div key={i} className={row}>
              <span>
                {x.name} · {x.ref}
              </span>
              <span>
                مبدأ {fa(x.expected)} · دفتر{" "}
                {x.actual === null ? "نیازمند بررسی" : fa(x.actual)}
              </span>
              {x.id && (
                <Link
                  className={link}
                  to={"/deputies/finance/accounting#" + x.id}
                >
                  سند
                </Link>
              )}
            </div>
          ))}
        </div>
      </details>
    </details>
  );
}
