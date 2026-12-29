import {CalendarInput} from './PersianField';
import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ReceiptText } from "lucide-react";
import type { Model } from "./Office";
type Cat = {
  id: string;
  code: string;
  kind: string;
  name: string;
  detail: string;
};
type Lot = {
  method?:string;
  value:number;
  id: string;
  item: string;
  warehouse: string;
  price: number;
  qty: number;
};
type Line = {
  qty: number;
  price: number;
  discount: number;
  bp: number;
  net: number;
  vat: number;
  code: string;
  name: string;
  warehouse: string;
  lot?: string;
  cost: number;
  costTotal?:number;
};
type Doc = {
  id: string;
  ref: string;
  party: string;
  partyName: string;
  partyCode: string;
  due: string;
  created: string;
  date: string;
  state: string;
  quote?: boolean;
  sale: boolean;
  original?: string;
  from?: string;
  net: number;
  vat: number;
  total: number;
  lines: Line[];
  available?: number[];
  balance?: {
    due: number;
    pending: number;
    remaining: number;
    paid: number;
    returned: number;
  };
  journal?: string;
  tracking?: string;
  taxStatus?: string;
  history: {
    at: number;
    actor: string;
    action: string;
    tracking?: string;
    status?: string;
  }[];
};
export type TradeData = {
  today: string;
  create: boolean;
  manage: boolean;
  approve: boolean;
  money: boolean;
  catalog: Cat[];
  lots: Lot[];
  docs: Doc[];
};
type Post = (url: string, body: object) => Promise<boolean>;
const input =
  "w-full min-w-0 bg-slate-50 border rounded-xl border-slate-200 p-2 dark:bg-slate-950 dark:border-slate-700";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
const row =
  "flex flex-wrap gap-3 items-center justify-between border-t border-slate-200 dark:border-slate-700 py-3";
const link = "font-semibold text-indigo-500";
const fa = (n: number) => n.toLocaleString("fa-IR");
const fmt = (d: string) => new Date(d + "T12:00Z").toLocaleDateString("fa-IR");
const signed = (d: Doc) => d.total * (d.sale ? 1 : -1) * (d.original ? -1 : 1);
const title = (d: Doc) =>
  (d.quote ? "پیش‌فاکتور " : d.original ? "برگشت از " : "فاکتور ") +
  (d.sale ? "فروش " : "خرید ") +
  d.ref;
const labels: Record<string, string> = {
  draft: "منتظر تأیید",
  posted: "قطعی",
  rejected: "رد شده",
  sent: "ارسال دستی",
  accepted: "پذیرفته شده",
  failed: "خطا",
  approve: "تأیید",
  reject: "رد",
  create: "ثبت",
  convert: "تبدیل",
  return: "برگشت",
  track: "پیگیری",
};
const tabs = [
  "فاکتورها",
  "ثبت معامله",
  "اشخاص",
  "کارت حساب",
  "سررسیدها",
  "سامانه مؤدیان",
];
const field = (name: string, label: string, type = "text", value = "") => (
  <label>
    {label}
    <CalendarInput
      className={input}
      name={name}
      type={type}
      required
      maxLength={80}
      defaultValue={value}
    />
  </label>
);
const option = (c: Cat) => (
  <option key={c.id} value={c.id}>
    {c.code} · {c.name}
  </option>
);
function download(d: Doc, original?: Doc) {
  const payload = {
    format: "internal-trade-v1",
    purpose: "review",
    reference: d.ref,
    date: d.date,
    original: original?.ref,
    party: { code: d.partyCode, name: d.partyName },
    lines: d.lines.map(
      ({ code, name, price, discount, qty, bp, net, vat }) => ({
        code,
        name,
        price,
        discount,
        qty,
        vatBasisPoints: bp,
        net,
        vat,
      }),
    ),
    currency: "toman",
    net: d.net,
    vat: d.vat,
    total: d.total,
  };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
  );
  a.download = "trade-" + d.ref + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function PrintDoc({ d, source }: { d: Doc; source?: Doc }) {
  return createPortal(
    <div
      dir="rtl"
      className="trade-print hidden print:block text-black bg-white p-5 text-sm"
    >
      <h1 className="text-xl font-bold border-b pb-4">
        {title(d)} · {labels[d.state]}
      </h1>
      <div className={row}>
        طرف حساب {d.partyName} · {d.partyCode}
        <span>
          تاریخ {fmt(d.date || d.created)} · سررسید {fmt(d.due)}
        </span>
      </div>
      {source && <p>مرجع {title(source)}</p>}
      <table className="w-full text-right leading-9 text-xs">
        <thead>
          <tr>
            {["ردیف", "کالا", "تعداد", "فی", "تخفیف کل", "مالیات", "جمع"].map(
              (t) => (
                <th key={t}>{t}</th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {d.lines.map((l, i) => (
            <tr className="border-b break-inside-avoid" key={i}>
              <td>{fa(i + 1)}</td>
              <td>
                {l.code} · {l.name}
              </td>
              <td>{fa(l.qty)}</td>
              <td>{fa(l.price)}</td>
              <td>{fa(l.qty * l.discount)}</td>
              <td>{fa(l.vat)}</td>
              <td>{fa(l.net + l.vat)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="break-inside-avoid">
        <div className={row}>
          خالص {fa(d.net)} · ارزش افزوده {fa(d.vat)}{" "}
          <b>جمع {fa(d.total)} تومان</b>
        </div>
        <div className="mt-10 flex justify-around">
          <span>امضای فروشنده</span>
          <span>امضای خریدار</span>
        </div>
        <p className="mt-20 text-xs">
          نسخه داخلی سامان‌یار · این برگه رسید ثبت در سامانه مؤدیان نیست.
        </p>
      </div>
    </div>,
    document.body,
  );
}
function Entry({
  data,
  post,
  done,
}: {
  data: TradeData;
  post: Post;
  done: () => void;
}) {
  const [sale, setSale] = useState(true),
    [count, size] = useState(1),
    [preview, setPreview] = useState("");
  const { catalog, lots } = data;
  const name = (id: string) => catalog.find((c) => c.id === id)?.name;
  function read(f: HTMLFormElement) {
    const fd = new FormData(f);
    const lines = Array.from({ length: count }, (_, i) => {
      const v = (key: string) => String(fd.get(key + i) ?? "");
      return {
        item: v("item"),
        warehouse: v("warehouse"),
        lot: v("lot"),
        price: +v("price"),
        qty: +v("qty"),
        discount: +v("discount"),
        bp: Math.round(+v("rate") * 100),
      };
    });
    return {
      action: "create",
      sale,
      quote: fd.has("quote"),
      ref: fd.get("ref"),
      due: fd.get("due"),
      party: fd.get("party"),
      lines,
    };
  }
  function calculate(f: HTMLFormElement) {
    let net = 0,
      vat = 0;
    for (const l of read(f).lines) {
      const base = l.qty * (l.price - l.discount);
      if (l.qty && l.price && l.discount >= l.price)
        return setPreview("تخفیف هر واحد باید کمتر از قیمت آن باشد.");
      if (
        Number.isSafeInteger(base) &&
        base >= 0 &&
        Number.isSafeInteger(l.bp)
      ) {
        net += base;
        vat += Number((BigInt(base) * BigInt(l.bp) + 5000n) / 10000n);
      }
    }
    setPreview(
      "خالص " +
        fa(net) +
        " · مالیات " +
        fa(vat) +
        " · جمع " +
        fa(net + vat) +
        " تومان",
    );
  }
  return (
    <form
      className="space-y-4"
      onChange={(e) => calculate(e.currentTarget)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (await post("trade", read(e.currentTarget))) done();
      }}
    >
      <div className={grid}>
        <label>
          معامله
          <select
            className={input}
            value={sale ? "sale" : "purchase"}
            onChange={(e) => {
              setSale(e.target.value === "sale");
              size(1);
              setPreview("");
            }}
          >
            <option value="sale">فروش</option>
            <option value="purchase">خرید</option>
          </select>
        </label>
        {field("ref", "شماره یکتا")}
        {field("due", "سررسید", "date", data.today)}
        <label>
          {sale ? "مشتری" : "تأمین‌کننده"}
          <select key={String(sale)} className={input} name="party" required>
            <option value="">انتخاب شخص</option>
            {catalog
              .filter((c) => c.kind === (sale ? "customer" : "vendor"))
              .map(option)}
          </select>
        </label>
        <label className="self-center">
          <input type="checkbox" name="quote" /> پیش‌فاکتور
        </label>
      </div>
      <p className="text-xs">
        کالا و انبار را در{" "}
        <Link className={link} to="/supply">
          مدیریت انبار
        </Link>{" "}
        و طرف معامله را در «اشخاص» تعریف کنید. فروش از محموله موجود انجام
        می‌شود.
      </p>
      {Array.from({ length: count }, (_, i) => (
        <fieldset
          key={String(sale) + i}
          className={grid + " rounded-xl border p-3 dark:border-slate-700"}
        >
          <legend>ردیف {fa(i + 1)}</legend>
          {sale ? (
            <label className="sm:col-span-2">
              محموله
              <select className={input} name={"lot" + i} required>
                <option value="">انتخاب کنید</option>
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>
                    {name(l.item)} · {name(l.warehouse)} · موجودی {fa(l.qty)} ·
                    {l.method==='fifo'?'FIFO':l.method==='average'?'میانگین موزون':'محموله'} · {l.id.slice(0, 6)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label>
                کالا
                <select className={input} name={"item" + i} required>
                  <option value="">انتخاب</option>
                  {catalog.filter((c) => c.kind === "stock").map(option)}
                </select>
              </label>
              <label>
                انبار
                <select className={input} name={"warehouse" + i} required>
                  <option value="">انتخاب</option>
                  {catalog.filter((c) => c.kind === "warehouse").map(option)}
                </select>
              </label>
            </>
          )}
          <label>
            تعداد
            <input
              required
              min={1}
              max={1e7}
              type="number"
              className={input}
              name={"qty" + i}
              defaultValue={1}
            />
          </label>
          <label>
            فی (تومان)
            <input
              required
              min={1}
              type="number"
              className={input}
              name={"price" + i}
            />
          </label>
          <label>
            تخفیف هر واحد
            <input
              required
              min={0}
              defaultValue={0}
              type="number"
              className={input}
              name={"discount" + i}
            />
          </label>
          <label>
            ارزش افزوده ٪
            <input
              required
              type="number"
              min={0}
              max={100}
              step="0.01"
              placeholder="نرخ یا صفر"
              className={input}
              name={"rate" + i}
            />
          </label>
        </fieldset>
      ))}
      <div className={row}>
        <button
          type="button"
          className={link}
          disabled={count >= 50}
          onClick={() => size(count + 1)}
        >
          + ردیف کالا
        </button>
        {count > 1 && (
          <button
            type="button"
            onClick={() => {
              size(count - 1);
              setPreview("");
            }}
          >
            حذف ردیف آخر
          </button>
        )}
        <b>{preview}</b>
        <button className={btn}>ارسال برای تأیید</button>
      </div>
    </form>
  );
}
export function Trade({ model, post }: { model: Model; post: Post }) {
  const [tab, go] = useState(0),
    [search, find] = useState(""),
    [selected, pick] = useState(""),
    [opened, open] = useState(location.hash.slice(1)),
    [warning, warn] = useState("");
  const data = model.office.trade;
  if (!data) return null;
  const { catalog, docs, money, create, manage, approve, today } = data;
  const persons = catalog.filter((c) =>
    ["vendor", "customer"].includes(c.kind),
  );
  const orders = docs.filter((d) => d.state === "posted" && !d.quote);
  const invoices = orders.filter((d) => d.balance);
  const banks = model.office.cash?.rows.filter((x) => x.kind === "bank") || [];
  const party = selected || persons[0]?.id;
  const moves = orders
    .filter((d) => d.party === party)
    .map((d) => ({
      at: d.history.find((h) => h.action === "approve")!.at,
      text: title(d),
      value: signed(d),
    }));
  for (const r of model.office.cash?.rows || [])
    if (
      r.invoice &&
      r.state === "posted" &&
      invoices.some((d) => d.id === r.invoice && d.party === party)
    )
      moves.push({
        at: r.history.find((h) => h.state === "posted")!.at,
        text: r.direction + " " + r.ref + " · " + r.caption,
        value: r.amount * (r.direction === "دریافت" ? -1 : 1),
      });
  moves.sort((a, b) => a.at - b.at);
  let balance = 0;
  const matches = (s: string) => s.includes(search.trim());
  const age = (d: Doc) => (Date.parse(today) - Date.parse(d.due)) / 86400000;
  const bucket = (d: Doc) =>
    age(d) <= 0
      ? 0
      : age(d) <= 30
        ? 1
        : age(d) <= 60
          ? 2
          : age(d) <= 90
            ? 3
            : 4;
  function change(n: number) {
    go(n);
    find("");
    warn("");
    open("");
  }
  async function submit(
    e: FormEvent<HTMLFormElement>,
    action: string,
    d?: Doc,
  ) {
    e.preventDefault();
    const f = e.currentTarget,
      fd = new FormData(f),
      body: any = { ...Object.fromEntries(fd), action, id: d?.id };
    warn("");
    if (action === "return") {
      body.lines = fd
        .getAll("qty")
        .map((v, index) => ({ index, qty: Number(v) }))
        .filter((l) => l.qty > 0);
      if (!body.lines.length) return warn("تعداد برگشتی را وارد کنید.");
    }
    if (action === "payment") {
      body.action = "create";
      body.invoice = d?.id;
      body.amount = Number(body.amount);
      if (!body.sayad) {
        delete body.sayad;
        delete body.due;
      } else if (!body.due) return warn("سررسید چک را وارد کنید.");
    }
    if (await post(action === "payment" ? "cash" : "trade", body)) {
      f.reset();
      if (action === "payment") warn("درخواست برای تأیید به خزانه ارسال شد.");
      else if (action !== "party" && action !== "track") change(0);
    }
  }
  return (
    <section
      id="trade"
      className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:bg-slate-900 dark:border-slate-700"
    >
      <div className={row + " border-none"}>
        <h2 className="font-bold">
          <ReceiptText className="inline me-2 text-indigo-500" size={20} />
          خرید و فروش کالا
        </h2>
        <span className="text-xs">
          تومان · فاکتور قطعی در گزارش مالی لحاظ می‌شود. دوباره ثبت نکنید.
        </span>
      </div>
      <div className={grid}>
        {[
          [
            "فروش خالص پیش از مالیات",
            orders
              .filter((d) => d.sale)
              .reduce((n, d) => n + (d.original ? -1 : 1) * d.net, 0),
          ],
          [
            "خرید خالص پیش از مالیات",
            orders
              .filter((d) => !d.sale)
              .reduce((n, d) => n + (d.original ? -1 : 1) * d.net, 0),
          ],
          ["منتظر تأیید", docs.filter((d) => d.state === "draft").length],
        ].map(([t, n]) => (
          <div
            key={t}
            className="rounded-xl bg-indigo-50 dark:bg-indigo-950 p-3"
          >
            <span className="text-xs">{t}</span>
            <strong className="block text-lg mt-1" dir="ltr">
              {fa(+n)}
            </strong>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t, i) =>
          (i === 1 && !create) || (i >= 3 && !money) ? null : (
            <button
              type="button"
              className={i === tab ? btn : "px-3 py-2 text-indigo-500"}
              key={t}
              onClick={() => change(i)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {warning && <p role="status">{warning}</p>}
      {[0, 2, 5].includes(tab) && (
        <input
          className={input}
          placeholder="جست‌وجوی کد، شماره یا نام"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
      )}
      {tab === 1 && <Entry data={data} post={post} done={() => change(0)} />}
      {tab === 2 && (
        <>
          {manage && (
            <form className={grid} onSubmit={(e) => submit(e, "party")}>
              <label>
                نوع شخص
                <select className={input} name="kind">
                  <option value="customer">مشتری</option>
                  <option value="vendor">تأمین‌کننده</option>
                </select>
              </label>
              {field("code", "کد شخص")}
              {field("name", "نام شخص")}
              <label>
                شناسه یا اطلاعات تماس
                <input name="detail" className={input} maxLength={200} />
              </label>
              <button className={btn}>ثبت شخص</button>
            </form>
          )}
          {persons
            .filter((c) => matches(c.code + " " + c.name))
            .map((c) => (
              <div className={row} key={c.id}>
                {c.kind === "vendor" ? "تأمین‌کننده" : "مشتری"} · {c.code} ·{" "}
                {c.name} · {c.detail}
                {money && (
                  <button
                    className={link}
                    onClick={() => {
                      pick(c.id);
                      change(3);
                    }}
                  >
                    کارت حساب
                  </button>
                )}
              </div>
            ))}
        </>
      )}
      {tab === 3 && (
        <>
          <select
            aria-label="شخص"
            className={input}
            value={party || ""}
            onChange={(e) => pick(e.target.value)}
          >
            {persons.map(option)}
          </select>
          <p>
            گردش قطعی فاکتورهای این بخش و تسویه‌های متصل · مثبت بدهکار و منفی
            بستانکار
          </p>
          {moves.map((m, i) => {
            balance += m.value;
            return (
              <div key={i} className={row}>
                {new Date(m.at).toLocaleDateString("fa-IR")} · {m.text}
                <span>
                  {m.value > 0 ? "بدهکار" : "بستانکار"} {fa(Math.abs(m.value))}
                </span>
                <b dir="ltr">{fa(balance)}</b>
              </div>
            );
          })}
          <strong>
            مانده {fa(Math.abs(balance))}{" "}
            {balance > 0 ? "بدهکار" : balance < 0 ? "بستانکار" : "تسویه"}
          </strong>
        </>
      )}
      {tab === 4 && (
        <>
          <p>
            مانده قطعی به تفکیک سررسید · درخواست‌های باز پس از قطعیت محاسبه
            می‌شوند.
          </p>
          {[
            "سررسید نشده یا امروز",
            "۱ تا ۳۰ روز",
            "۳۱ تا ۶۰ روز",
            "۶۱ تا ۹۰ روز",
            "بیش از ۹۰ روز",
          ].map((t, i) => {
            const list = invoices.filter(
              (d) => bucket(d) === i && d.balance!.due,
            );
            return (
              <details key={t}>
                <summary className="cursor-pointer py-2">
                  {t} · دریافتنی{" "}
                  {fa(
                    list.reduce((n, d) => n + Math.max(0, d.balance!.due), 0),
                  )}{" "}
                  · پرداختنی{" "}
                  {fa(
                    list.reduce((n, d) => n + Math.max(0, -d.balance!.due), 0),
                  )}
                </summary>
                {list.map((d) => (
                  <div className={row} key={d.id}>
                    <button
                      className={link}
                      onClick={() => {
                        change(0);
                        open(d.id);
                      }}
                    >
                      {title(d)} · {d.partyName}
                    </button>
                    {fmt(d.due)} · {fa(d.balance!.due)}
                  </div>
                ))}
              </details>
            );
          })}
        </>
      )}
      {tab === 5 && (
        <p>
          فایل JSON برای بررسی داخلی است. ارسال و استعلام رسمی انجام نمی‌شود.
          نتیجه ثبت دستی را از روی رسید وارد کنید.
        </p>
      )}
      {[0, 5].includes(tab) && (
        <>
          {!docs.length && (
            <p>
              برای شروع، طرف معامله و کالا را تعریف کنید و «ثبت معامله» را
              بزنید.
            </p>
          )}
          {docs
            .filter(
              (d) =>
                (tab !== 5 || (d.sale && !d.quote && d.state === "posted")) &&
                matches(
                  [
                    title(d),
                    d.partyName,
                    d.partyCode,
                    d.tracking,
                    labels[d.state],
                  ].join(" "),
                ),
            )
            .map((d) => {
              const source = docs.find((x) => x.id === (d.original || d.from)),
                b = d.balance;
              return (
                <article
                  id={d.id}
                  key={d.id}
                  className="border-t pt-3 space-y-3 dark:border-slate-700 break-words"
                >
                  <button
                    className="flex flex-wrap w-full justify-between text-right gap-2"
                    aria-expanded={opened === d.id}
                    onClick={() => open(opened === d.id ? "" : d.id)}
                  >
                    <b className={link}>
                      {title(d)} · {d.partyName}
                    </b>
                    <span>
                      {fa(d.total)} · {labels[d.state]}{" "}
                      {tab === 5
                        ? labels[d.taxStatus || ""] || "آماده بررسی"
                        : ""}{" "}
                      {opened === d.id ? "−" : "+"}
                    </span>
                  </button>
                  {opened === d.id && (
                    <>
                      <PrintDoc d={d} source={source} />
                      <button
                        type="button"
                        className={link}
                        onClick={() => window.print()}
                      >
                        چاپ / ذخیره PDF
                      </button>
                      <p>
                        ثبت {fmt(d.created)} · سررسید {fmt(d.due)}{" "}
                        {source && " · مرجع " + title(source)}
                      </p>
                      <div className="overflow-auto">
                        <table className="w-full text-right text-xs whitespace-nowrap leading-9">
                          <thead>
                            <tr>
                              {[
                                "کالا",
                                "انبار",
                                "تعداد",
                                "فی",
                                "تخفیف واحد",
                                "نرخ ٪",
                                "مالیات",
                                "جمع",
                              ].map((t) => (
                                <th className="px-2" key={t}>
                                  {t}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {d.lines.map((l, i) => (
                              <tr key={i}>
                                {[
                                  l.code + " · " + l.name,
                                  catalog.find((c) => c.id === l.warehouse)
                                    ?.name,
                                  fa(l.qty),
                                  fa(l.price),
                                  fa(l.discount),
                                  fa(l.bp / 100),
                                  fa(l.vat),
                                  fa(l.net + l.vat),
                                ].map((s, j) => (
                                  <td key={j} className="px-2">
                                    {s}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p>
                        تخفیف{" "}
                        {fa(
                          d.lines.reduce((n, l) => n + l.qty * l.discount, 0),
                        )}{" "}
                        · خالص {fa(d.net)} · ارزش افزوده {fa(d.vat)} · کل{" "}
                        {fa(d.total)}
                      </p>
                      {b && (
                        <p>
                          برگشتی {fa(b.returned)} · تسویه خالص{" "}
                          {fa(Math.abs(b.paid))} · در انتظار{" "}
                          {fa(Math.abs(b.pending))} · مانده{" "}
                          {fa(Math.abs(b.due))}{" "}
                          {b.due > 0
                            ? "دریافتنی"
                            : b.due < 0
                              ? "پرداختنی"
                              : "تسویه شده"}
                        </p>
                      )}
                      {tab === 5 ? (
                        <>
                          <button
                            className={link}
                            onClick={() => download(d, source)}
                          >
                            دریافت JSON داخلی
                          </button>{" "}
                          {d.tracking}
                          {approve && d.taxStatus !== "accepted" && (
                            <form
                              className={grid}
                              onSubmit={(e) => submit(e, "track", d)}
                            >
                              {field(
                                "tracking",
                                "شماره پیگیری",
                                "text",
                                d.tracking,
                              )}
                              <label>
                                وضعیت دستی
                                <select className={input} name="status">
                                  <option value="sent">ارسال شده</option>
                                  <option value="accepted">پذیرفته شده</option>
                                  <option value="failed">خطا</option>
                                </select>
                              </label>
                              <button className={btn}>ثبت پیگیری</button>
                            </form>
                          )}
                        </>
                      ) : (
                        <>
                          {d.journal && money && (
                            <Link
                              className={link}
                              to={"/deputies/finance/accounting#" + d.journal}
                            >
                              مشاهده سند حسابداری
                            </Link>
                          )}
                          {approve && d.state === "draft" && (
                            <div className={row}>
                              {["approve", "reject"].map((action) => (
                                <button
                                  key={action}
                                  className={
                                    action === "approve" ? btn : "text-red-500"
                                  }
                                  onClick={() => {
                                    if (
                                      confirm(
                                        labels[action] +
                                          " " +
                                          title(d) +
                                          " به مبلغ " +
                                          fa(d.total) +
                                          " تومان؟",
                                      )
                                    )
                                      post("trade", { action, id: d.id });
                                  }}
                                >
                                  {labels[action]}
                                </button>
                              ))}
                            </div>
                          )}
                          {create &&
                            d.quote &&
                            d.state === "posted" &&
                            !docs.some(
                              (x) => x.from === d.id && x.state !== "rejected",
                            ) && (
                              <form
                                className={grid}
                                onSubmit={(e) => submit(e, "convert", d)}
                              >
                                {field("ref", "شماره فاکتور")}
                                {field("due", "سررسید", "date", today)}
                                <button className={btn}>تبدیل به فاکتور</button>
                              </form>
                            )}
                          {create && d.available?.some((n) => n > 0) && (
                            <details>
                              <summary className={link + " cursor-pointer"}>
                                برگشت کالا
                              </summary>
                              <form
                                className={grid}
                                onSubmit={(e) => submit(e, "return", d)}
                              >
                                {field("ref", "شماره برگشت")}
                                {field("due", "سررسید", "date", today)}
                                {d.lines.map((l, i) => (
                                  <label key={i}>
                                    {l.name} · حداکثر {fa(d.available![i])}
                                    <input
                                      type="number"
                                      required
                                      min={0}
                                      max={d.available![i]}
                                      className={input}
                                      name="qty"
                                      defaultValue={0}
                                    />
                                  </label>
                                ))}
                                <button className={btn}>درخواست برگشت</button>
                              </form>
                            </details>
                          )}
                          {b && !!b.remaining && model.office.cash?.create && (
                            <details>
                              <summary className={link + " cursor-pointer"}>
                                {b.remaining > 0 ? "دریافت" : "پرداخت"} از طریق
                                خزانه
                              </summary>
                              {!banks.length ? (
                                <Link
                                  className={link}
                                  to="/deputies/finance/treasury"
                                >
                                  ابتدا حساب خزانه تعریف کنید
                                </Link>
                              ) : (
                                <form
                                  className={grid}
                                  onSubmit={(e) => submit(e, "payment", d)}
                                >
                                  <label>
                                    حساب
                                    <select className={input} name="bank">
                                      {banks.map((x) => (
                                        <option key={x.id} value={x.id}>
                                          {x.name}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  {field("ref", "شماره پیگیری")}
                                  {field("date", "تاریخ", "date", today)}
                                  <label>
                                    مبلغ
                                    <input
                                      required
                                      name="amount"
                                      className={input}
                                      type="number"
                                      min={1}
                                      max={Math.abs(b.remaining)}
                                      defaultValue={Math.abs(b.remaining)}
                                    />
                                  </label>
                                  <label>
                                    صیاد (اختیاری)
                                    <input
                                      className={input}
                                      name="sayad"
                                      inputMode="numeric"
                                      pattern="[0-9]{16}"
                                      placeholder="۱۶ رقم لاتین"
                                    />
                                  </label>
                                  <label>
                                    سررسید چک
                                    <CalendarInput
                                      type="date"
                                      name="due"
                                      className={input}
                                    />
                                  </label>
                                  <button className={btn}>
                                    ارسال به خزانه
                                  </button>
                                </form>
                              )}
                            </details>
                          )}
                          <details>
                            <summary className="cursor-pointer">سوابق</summary>
                            {d.history.map((h, i) => (
                              <p key={i}>
                                {new Date(h.at).toLocaleString("fa-IR")} ·{" "}
                                {labels[h.action]} · {h.actor}{" "}
                                {h.status && labels[h.status]} {h.tracking}
                              </p>
                            ))}
                          </details>
                        </>
                      )}
                    </>
                  )}
                </article>
              );
            })}
        </>
      )}
    </section>
  );
}
