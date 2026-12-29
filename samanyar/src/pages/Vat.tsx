import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck, Download } from "lucide-react";
import { vatTotals } from "../vat.mjs";
import type { Model } from "./Office";
type Review = {
  id: string;
  row: string;
  net: number;
  tax: number;
  credit: number;
  tracking: string;
  actor: string;
  at: number;
  note: string;
};
type Entry = {
  id: string;
  kind: string;
  party: string;
  ref: string;
  original?: string;
  net: number;
  tax: number;
  ledger: number;
  period: string;
  date: string;
  sale: boolean;
  journal: string;
  mismatch: boolean;
  review?: Review;
  status?: string;
  tracking?: string;
  rates?: { bp: number; net: number; tax: number }[];
};
type Filing = {
  id: string;
  period: string;
  actor: string;
  at: number;
  totals: ReturnType<typeof vatTotals>;
  receipt: string;
  note: string;
  revision: number;
  changed: boolean;
  snapshot: Entry[];
};
export type VatData = {
  rows: Entry[];
  periods: string[];
  approve: boolean;
  reviews: Review[];
  files: Filing[];
};
type Post = (url: string, body: object) => Promise<boolean>;
const season = (s: string) =>
  ["بهار", "تابستان", "پاییز", "زمستان"][+s.slice(-1) - 1] +
  " " +
  fa(+s.split("-")[0]);
const fa = (n: number) => n.toLocaleString("fa-IR");
const fmt = (n: string | number) =>
  new Date(n).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" });
const title = (r: Entry) =>
  (r.kind === "claim"
    ? "صورت‌وضعیت "
    : r.kind === "other"
      ? "دفتر کل "
      : r.original
        ? "برگشت "
        : "فاکتور ") +
  (r.sale ? "فروش " : "خرید ") +
  r.ref;
const labels: Record<string, string> = {
  accepted: "پذیرفته شده",
  failed: "خطا",
  sent: "ارسال شده",
};
const state = (r: Entry) =>
  r.mismatch
    ? "مغایرت دفتر"
    : r.review
      ? "بررسی شده"
      : r.kind === "trade" && r.sale && r.status !== "accepted"
        ? "نیازمند پیگیری"
        : "منتظر بررسی";
const field =
  "rounded-xl border border-slate-300 p-2 min-w-0 w-full bg-slate-50 dark:bg-slate-950 dark:border-slate-700";
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const row =
  "flex flex-wrap gap-3 items-center justify-between border-t border-slate-200 dark:border-slate-700 py-3";
const link = "font-semibold text-indigo-500";
const note = (
  <label>
    شرح و مستند بررسی
    <input className={field} required name="note" maxLength={300} />
  </label>
);
function breakdown(rows: Entry[]) {
  const list = new Map<string, { net: number; tax: number }>();
  for (const r of rows) {
    for (const l of r.rates || [{ bp: null, net: r.net, tax: r.tax }]) {
      const k =
        (r.sale ? "فروش" : "خرید") +
        " · " +
        (l.bp === null ? "بدون تفکیک نرخ" : fa(l.bp / 100) + "٪");
      const v = list.get(k) || { net: 0, tax: 0 };
      v.net += l.net;
      v.tax += l.tax;
      list.set(k, v);
    }
  }
  return [...list.entries()];
}
async function download(rows: Entry[], period: string, file?: Filing) {
  const { workbook } = await import("../biExcel.mjs");
  const t = vatTotals(rows);
  const tables = {
    "خلاصه داخلی": [
      ["فصل", season(period)],
      ["نوع", "گزارش داخلی به تومان"],
      ["نسخه", file?.revision || "جاری"],
      ["رسید", file?.receipt || "—"],
      ["خرید", t.buys],
      ["فروش", t.sales],
      ["مالیات فروش", t.output],
      ["مالیات خرید", t.input],
      ["اعتبار بررسی‌شده", t.credit],
      ["خالص برآوردی", t.due],
      ["بررسی نشده", t.pending],
      ["مغایرت", t.mismatch],
    ],
    "ریز اسناد": [
      [
        "عنوان",
        "تاریخ",
        "طرف",
        "مرجع",
        "پایه",
        "مالیات",
        "دفتر",
        "اعتبار",
        "وضعیت",
        "پیگیری",
        "توضیحات",
        "سند",
      ],
      ...rows.map((r) => [
        title(r),
        fmt(r.date),
        r.party,
        r.original || "",
        r.net,
        r.tax,
        r.ledger,
        r.review?.credit ?? "",
        state(r),
        r.tracking || "",
        r.review?.note || "",
        r.journal,
      ]),
    ],
    نرخ‌ها: [
      ["گروه", "پایه", "مالیات"],
      ...breakdown(rows).map(([k, v]) => [k, v.net, v.tax]),
    ],
  };
  const a = document.createElement("a");
  a.download = "VAT-" + period + "-" + (file?.revision || "current") + ".xlsx";
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(workbook(tables))], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function Vat({ model, post }: { model: Model; post: Post }) {
  const [chosen, select] = useState(""),
    [tab, go] = useState(0),
    [filter, change] = useState(""),
    [q, search] = useState("");
  const data = model.office.vat;
  if (!data) return null;
  const period = chosen || data.periods[0],
    rows = data.rows.filter((r) => r.period === period),
    totals = vatTotals(rows);
  const files = data.files.filter((f) => f.period === period),
    last = files[0];
  const visible = rows.filter(
    (r) =>
      (!filter ||
        filter === state(r) ||
        filter === (r.sale ? "فروش" : "خرید")) &&
      [title(r), r.party, r.tracking, r.original].join(" ").includes(q.trim()),
  );
  const ready = !!rows.length && !totals.mismatch && !totals.pending;
  async function submit(
    e: FormEvent<HTMLFormElement>,
    action: string,
    r?: Entry,
  ) {
    e.preventDefault();
    const f = e.currentTarget,
      fd = new FormData(f);
    const body: Record<string, unknown> = { action, ...Object.fromEntries(fd) };
    if (action === "file") {
      if (
        !confirm(
          "ثبت سابقه رسید دستی " +
            season(period) +
            "؟ این عملیات ارسال اینترنتی ندارد.",
        )
      )
        return;
      Object.assign(body, {
        period,
        previous: last?.id || "",
        reviews: rows.map((x) => x.review?.id),
      });
    } else if (r && action === "track") {
      Object.assign(body, { id: r.id });
      if (
        body.status === "accepted" &&
        !confirm(
          "پذیرش نهایی طبق رسید ثبت شود؟ تغییر وضعیت بعد از پذیرش ممکن نیست.",
        )
      )
        return;
    } else if (r) {
      Object.assign(body, {
        row: r.id,
        previous: r.review?.id || "",
        credit: Number(fd.get("credit")),
        tax: fd.get("exclude") ? 0 : r.ledger,
        net: fd.get("exclude") ? 0 : Number(fd.get("net")),
      });
    }
    if (await post(action === "track" ? "trade" : "vat", body)) f.reset();
  }
  return (
    <details
      id="vat"
      open={location.hash === "#vat" || undefined}
      className="space-y-4 rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-700 text-sm"
    >
      <summary className="cursor-pointer font-bold">
        <ClipboardCheck className="inline me-2 text-indigo-500" size={20} />
        مالیات ارزش افزوده و پیگیری مؤدیان
      </summary>
      <div className={row}>
        <select
          aria-label="فصل مالیاتی"
          className={field + " sm:max-w-44"}
          value={period}
          onChange={(e) => {
            select(e.target.value);
            change("");
            search("");
          }}
        >
          {data.periods.map((p) => (
            <option key={p} value={p}>
              {season(p)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={link}
          onClick={() => download(rows, period)}
        >
          <Download size={16} className="inline" /> Excel فصل
        </button>
      </div>
      <p className="text-xs leading-6">
        گزارش داخلی به تومان، بر اساس تاریخ مالی اسناد قطعی. نرخ‌ها از فاکتور
        خوانده می‌شوند. اعتبار خرید پس از بررسی وارد محاسبه می‌شود. ثبت وضعیت و
        رسید دستی است.
      </p>
      <div className={grid}>
        {[
          ["مالیات فروش", totals.output],
          ["اعتبار بررسی‌شده خرید", totals.credit],
          [
            totals.due < 0 ? "مازاد اعتبار برآوردی" : "بدهی برآوردی",
            Math.abs(totals.due),
          ],
        ].map(([t, n]) => (
          <div
            key={t}
            className="rounded-xl bg-indigo-50 dark:bg-indigo-950 p-3"
          >
            {t}
            <b dir="ltr" className="block text-lg mt-1 text-right">
              {rows.length ? fa(+n) : "—"}
            </b>
          </div>
        ))}
      </div>
      {!!rows.length && !ready && (
        <p className="text-amber-600">
          نتیجه موقت · {fa(totals.pending)} ردیف بررسی‌نشده و{" "}
          {fa(totals.mismatch)} مغایرت
        </p>
      )}
      {last?.changed && (
        <p className="text-red-500">
          گزارش فعلی با آخرین نسخه دارای رسید تفاوت دارد. تغییرات را بررسی کنید.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {["تطبیق دفتر", "بررسی صورتحساب‌ها", "رسیدها و اصلاحات"].map((t, i) => (
          <button
            type="button"
            className={i === tab ? btn : link + " p-2"}
            key={t}
            onClick={() => go(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {!rows.length && <p>در این فصل سند مرتبطی پیدا نشد.</p>}
      {tab === 0 && !!rows.length && (
        <>
          <div className="overflow-auto">
            <table className="w-full text-right text-xs whitespace-nowrap leading-9">
              <thead>
                <tr>
                  {[
                    "گروه",
                    "خالص پایه",
                    "مالیات گزارش",
                    "گردش مالیات دفتر",
                    "اختلاف",
                  ].map((t) => (
                    <th key={t} className="px-2">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {["فروش", "خرید"].map((t, i) => {
                  const tax = i ? totals.input : totals.output,
                    ledger = i ? totals.ledgerIn : totals.ledgerOut;
                  return (
                    <tr key={t}>
                      <td className="px-2">
                        <button
                          className={link}
                          onClick={() => {
                            go(1);
                            change(t);
                          }}
                        >
                          {t}
                        </button>
                      </td>
                      {[
                        i ? totals.buys : totals.sales,
                        tax,
                        ledger,
                        tax - ledger,
                      ].map((n, j) => (
                        <td key={j} className="px-2">
                          {fa(n)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs">
            برگشت‌ها با علامت منفی لحاظ می‌شوند. ثبت‌های فاقد مرجع دفتر کل را
            جداگانه بررسی کنید. حذف مستند یک ثبت غیرعملیاتی از گزارش می‌تواند
            باعث اختلاف با گردش دفتر شود.
          </p>
          <h3 className="font-bold">تفکیک نرخ‌ها</h3>
          {breakdown(rows).map(([k, v]) => (
            <div className={row} key={k}>
              {k}
              <span>پایه {fa(v.net)}</span>
              <b>مالیات {fa(v.tax)}</b>
            </div>
          ))}
        </>
      )}
      {tab === 1 && (
        <>
          <div className={grid}>
            <input
              className={field}
              placeholder="شماره، شخص یا پیگیری"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              className={field}
              value={filter}
              onChange={(e) => change(e.target.value)}
            >
              <option value="">همه ردیف‌ها</option>
              {[
                "فروش",
                "خرید",
                "مغایرت دفتر",
                "نیازمند پیگیری",
                "منتظر بررسی",
                "بررسی شده",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          {visible.map((r) => (
            <details
              key={r.id}
              className="space-y-3 break-words border-t pt-3 dark:border-slate-700"
            >
              <summary className="cursor-pointer">
                {title(r)} · {r.party} · {fa(r.tax)} تومان ·{" "}
                <span className={r.review ? "text-teal-600" : "text-amber-600"}>
                  {state(r)}
                </span>
              </summary>
              <div className={row}>
                {fmt(r.date)} {r.original && " · مرجع " + r.original}
                <span>
                  پایه {fa(r.net)} · مالیات دفتر {fa(r.ledger)}
                </span>
                <Link
                  className={link}
                  to={"/deputies/finance/accounting#" + r.journal}
                >
                  مشاهده سند
                </Link>
              </div>
              {r.kind === "trade" && r.sale && (
                <p>
                  {labels[r.status || ""] || "فاقد رسید"} {r.tracking}
                </p>
              )}
              {r.mismatch ? (
                <p>مبلغ یا تاریخ سند را با منبع تطبیق دهید.</p>
              ) : (
                data.approve &&
                (state(r) === "نیازمند پیگیری" ? (
                  <form
                    className={grid}
                    onSubmit={(e) => submit(e, "track", r)}
                  >
                    <label>
                      شماره پیگیری
                      <input
                        required
                        name="tracking"
                        maxLength={80}
                        defaultValue={r.tracking}
                        className={field}
                      />
                    </label>
                    <label>
                      وضعیت طبق رسید
                      <select name="status" className={field}>
                        <option value="sent">ارسال شده</option>
                        <option value="failed">خطا</option>
                        <option value="accepted">پذیرفته شده</option>
                      </select>
                    </label>
                    <button className={btn}>ثبت پیگیری دستی</button>
                  </form>
                ) : (
                  <form
                    key={r.review?.id || "new"}
                    className={grid}
                    onSubmit={(e) => submit(e, "review", r)}
                  >
                    {r.kind === "other" && (
                      <>
                        <label>
                          پایه ثبت دفتر
                          <input
                            name="net"
                            type="number"
                            defaultValue={r.net}
                            required
                            className={field}
                          />
                        </label>
                        <label>
                          <input name="exclude" type="checkbox" /> خارج از
                          معاملات این فصل (اعتبار صفر)
                        </label>
                      </>
                    )}
                    {!r.sale && (
                      <label>
                        اعتبار خرید با علامت ردیف
                        <input
                          className={field}
                          name="credit"
                          type="number"
                          required
                          min={Math.min(r.ledger, 0)}
                          max={Math.max(r.ledger, 0)}
                          defaultValue={r.review?.credit}
                          placeholder={"حداکثر " + fa(r.ledger)}
                        />
                      </label>
                    )}
                    {note}
                    <button className={btn}>
                      {r.review ? "ثبت اصلاح بررسی" : "تأیید بررسی"}
                    </button>
                  </form>
                ))
              )}
              {data.reviews
                .filter((v) => v.row === r.id)
                .map((v) => (
                  <p key={v.id} className="text-xs">
                    {fmt(v.at)} · {v.actor} · {v.note}{" "}
                    {!r.sale && " · اعتبار " + fa(v.credit)}
                  </p>
                ))}
            </details>
          ))}
        </>
      )}
      {tab === 2 && (
        <>
          <p>
            پس از بررسی همه ردیف‌ها، رسیدی را که بیرون از سامانه دریافت کرده‌اید
            ثبت کنید. هر اصلاح یک نسخه مستقل نگه می‌دارد.
          </p>
          {data.approve && ready && (!last || last.changed) && (
            <form className={grid} onSubmit={(e) => submit(e, "file")}>
              <label>
                شماره رسید اظهارنامه
                <input
                  name="receipt"
                  required
                  maxLength={100}
                  className={field}
                />
              </label>
              {note}
              <button className={btn}>
                {last ? "ثبت رسید اصلاحی" : "ثبت رسید دوره"}
              </button>
            </form>
          )}
          {!files.length && <p>هنوز رسیدی ثبت نشده است.</p>}
          {files.map((f) => (
            <div key={f.id} className={row}>
              <span>
                نسخه {fa(f.revision)} · {f.receipt} · {fmt(f.at)} · {f.actor}
              </span>
              <span>
                {f.note} · خالص {fa(f.totals.due)}
              </span>
              <button
                className={link}
                onClick={() => download(f.snapshot, period, f)}
              >
                دریافت نسخه ثبت‌شده
              </button>
            </div>
          ))}
        </>
      )}
    </details>
  );
}
