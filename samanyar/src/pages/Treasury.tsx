import {CalendarInput,persianDate} from './PersianField';
import { useState, type FormEvent } from "react";
import { Landmark } from "lucide-react";
import type { Model } from "./Office";

type Item = {
  id: string;
  kind: string;
  invoice?: string;
  fx?:{rate:number;profit:number};
  bank: string;
  account: string;
  name: string;
  state: string;
  ref: string;
  date: string;
  amount: number;
  direction: string;
  party: string;
  caption?: string;
  claim?: string;
  part?: string;
  sayad?: string;
  due?: string;
  match?: string;
  history: { actor: string; at: number; state: string }[];
};
export type CashData = { rows: Item[]; approve: boolean; create: boolean };
const states: Record<string, string> = {
  draft: "منتظر تأیید",
  posted: "قطعی",
  rejected: "رد شده",
  held: "ثبت داخلی",
  clearing: "در جریان وصول",
  bounced: "برگشتی",
  cancelled: "لغو شده",
  matched: "تطبیق‌شده",
  open: "باز",
};
const actions: Record<string, string> = {
  approve: "تأیید",
  reject: "رد",
  submit: "ارسال به بانک ثبت شد",
  bounce: "ثبت برگشت",
  clear: "ثبت وصول قطعی",
  resubmit: "ارائه مجدد",
  cancel: "لغو",
};
const next: Record<string, string[]> = {
  draft: ["approve", "reject"],
  held: ["submit", "cancel"],
  clearing: ["clear", "bounce"],
  bounced: ["resubmit", "cancel"],
};
const input =
  "w-full min-w-0 bg-slate-50 border rounded-xl border-slate-200 p-2 dark:bg-slate-950 dark:border-slate-700";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const grid = "grid gap-3 sm:grid-cols-2";
const row =
  "space-y-2 border-t pt-3 border-slate-200 dark:border-slate-700 break-words";
const fa = (n: number) => n.toLocaleString("fa-IR");
const digits = (v: string) =>
  v
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632));
const signed = (r: Item) => (r.direction === "پرداخت" ? -r.amount : r.amount);
const total = (list: Item[]) => list.reduce((v, r) => v + signed(r), 0);
const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(
    Date.now(),
  );
export function Treasury({
  model,
  post,
}: {
  model: Model;
  post: (url: string, b: object) => Promise<boolean>;
}) {
  const [tab, go] = useState(0),
    [chosen, choose] = useState(""),
    [check, toggle] = useState(false),
    [search, find] = useState(""),
    [csv, setCsv] = useState(""),
    [error, warn] = useState("");
  const data = model.office.cash,
    cost = model.office.costing;
  if (!data) return null;
  const { rows, approve, create } = data,
    banks = rows.filter((r) => r.kind === "bank"),
    bank = chosen || rows.find(r=>r.id===location.hash.slice(1))?.bank || banks[0]?.id;
  const orders = rows.filter((r) => r.kind === "order" && r.bank === bank),
    lines = rows.filter(
      (r) => r.kind === "line" && r.state !== "void" && r.bank === bank,
    );
  const legacy = model.office.records.filter(
    (r) =>
      r.deputy === "finance" &&
      r.kind === "treasury" &&
      r.step === 2 &&
      !r.fields.cashId &&
      r.fields.party === banks.find((b) => b.id === bank)?.account &&
      !rows.some((x) => x.id === r.id),
  );
  const booked = orders.filter((r) => r.state === "posted"),
    matched = new Set(lines.map((l) => l.match)),
    open = booked.filter((r) => !matched.has(r.id));
  const remaining = (cost?.claims || [])
    .filter((c) => c.state === "posted")
    .flatMap((c) => {
      const contract = cost!.contracts.find((k) => k.id === c.contract)!;
      return (["net", "retention", "insurance"] as const)
        .map((part, i) => {
          const used = rows.filter(
            (r) =>
              r.claim === c.id &&
              r.part === part &&
              !["rejected", "cancelled"].includes(r.state),
          );
          const paid = used
            .filter((r) => r.state === "posted")
            .reduce((n, r) => n + r.amount, 0);
          return {
            claim: c.id,
            part,
            title: [
              contract.code,
              contract.party,
              c.serial,
              ["تسویه خالص", "آزادسازی سپرده", "کسور بیمه"][i],
              contract.side === "income" ? "دریافت" : "پرداخت",
            ].join(" · "),
            paid,
            left: c[part] - used.reduce((s, r) => s + r.amount, 0),
            amount: c[part],
          };
        })
        .filter((p) => p.amount > 0);
    });
  async function submit(e: FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    warn("");
    const f = e.currentTarget,
      v = Object.fromEntries(new FormData(f)) as Record<string, string>;
    const body: Record<string, unknown> = { ...v, action, bank };
    if (action === "create") {
      body.amount = Number(digits(v.amount));
      body.ref = digits(v.ref.trim());
      if (v.sayad) body.sayad = digits(v.sayad);
      if (v.link) [body.claim, body.part] = v.link.split(":");
    }
    if (action === "import") {
      const list = digits(csv.trim())
        .split(/\r?\n/)
        .map((s) => s.split(/[,;\t]/).map((x) => x.trim()));
      if (list[0][0] === "date") list.shift();
      if (
        !list.length ||
        list.length > 500 ||
        list.some(
          (a) =>
            a.length !== 3 ||
            !/^\d{4}-\d\d-\d\d$/.test(a[0]) ||
            !a[1] ||
            !/^[-+]?\d+$/.test(a[2]) ||
            !Number(a[2]),
        )
      )
        return warn(
          "ستون‌ها، تاریخ و مبلغ را بررسی کنید. حداکثر ۵۰۰ ردیف مجاز است.",
        );
      body.lines = list.map(([date, ref, n]) => ({
        date,
        ref,
        amount: Number(n),
      }));
    }
    if (await post("cash", body)) {
      f.reset();
      toggle(false);
      setCsv("");
      if (action === "create") go(0);
      if (action === "bank") choose("");
    }
  }
  const field = (title: string, name: string, type = "text", value = "") => (
    <label>
      {title}
      <CalendarInput
        required
        className={input}
        name={name}
        type={type}
        defaultValue={value}
        maxLength={90}
      />
    </label>
  );
  const shown = orders.filter(
    (r) =>
      (tab !== 2 || r.sayad) &&
      [r.ref, r.party, r.sayad, r.caption, states[r.state]]
        .join(" ")
        .includes(digits(search)),
  );
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 text-sm bg-white dark:bg-slate-900">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2 className="font-bold">
          <Landmark className="inline me-2 text-indigo-500" size={20} />
          خزانه پیشرفته
        </h2>
        {!!banks.length && (
          <select
            aria-label="حساب خزانه"
            className={input + " sm:max-w-xs"}
            value={bank}
            onChange={(e) => choose(e.target.value)}
          >
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {b.account}
              </option>
            ))}
          </select>
        )}
      </div>
      {approve && (
        <details open={!banks.length || undefined}>
          <summary className="text-indigo-500 cursor-pointer">
            تعریف حساب بانک یا صندوق
          </summary>
          <form onSubmit={(e) => submit(e, "bank")} className={grid + " mt-3"}>
            {field("نام یکتا یا شماره حساب", "name")}
            {field("عنوان معین در کدینگ", "account", "text", "بانک")}
            <button className={btn}>ثبت حساب</button>
          </form>
        </details>
      )}
      {!bank ? (
        <p>ابتدا مدیر مالی باید حساب خزانه را تعریف کند.</p>
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              ["خالص گردش قطعی", total(booked)],
              ["اختلاف گردش دفتر و بانک", total(booked) - total(lines)],
              ["چک برگشتی", orders.filter((r) => r.state === "bounced").length],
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
          <p className="text-xs text-slate-500">
            مبالغ به تومان · گردش حساب انتخابی در خزانه پیشرفته، بدون مانده
            افتتاحیه و ثبت‌های متصل‌نشده
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              "گردش و تأیید",
              "دریافت و پرداخت",
              "چک صیادی",
              "تسویه پیمان",
              "مغایرت بانکی",
            ].map((t, i) =>
              (i === 3 && !cost) || (i === 1 && !create) ? null : (
                <button
                  type="button"
                  key={t}
                  className={tab === i ? btn : "px-3 py-2 text-indigo-500"}
                  onClick={() => {
                    go(i);
                    find("");
                    warn("");
                  }}
                >
                  {t}
                </button>
              ),
            )}
          </div>
          {(tab === 0 || tab === 2) && (
            <>
              {tab === 2 && (
                <p>
                  پیگیری داخلی چک‌ها · ثبت و استعلام صیاد در بانک انجام می‌شود.
                  سند نقدی هنگام وصول صادر می‌شود.
                </p>
              )}
              <input
                className={input}
                placeholder="جستجوی طرف حساب، پیگیری، صیاد یا وضعیت"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              {!shown.length && <p>گردشی برای نمایش وجود ندارد.</p>}
              {shown.map((r) => (
                <article key={r.id} id={r.id} className={row}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <b>
                      {r.direction} · {r.party} · {fa(r.amount)}
                    </b>
                    <span
                      className={
                        r.state === "bounced"
                          ? "text-red-500"
                          : "text-indigo-500"
                      }
                    >
                      {states[r.state]}
                    </span>
                  </div>
                  <p>
                    {persianDate(r.date)} · پیگیری {r.ref} {r.caption}
                    {r.fx&&<span> · نرخ {fa(r.fx.rate/10000)} · {r.fx.profit<0?'زیان':'سود'} {fa(Math.abs(r.fx.profit))} تومان</span>}
                  </p>
                  {r.sayad && (
                    <p
                      className={
                        r.due! <= today() && next[r.state]
                          ? "text-amber-600"
                          : ""
                      }
                    >
                      صیاد {r.sayad} · سررسید {r.due}
                    </p>
                  )}
                  <details>
                    <summary className="cursor-pointer">سوابق</summary>
                    {r.history.map((h) => (
                      <p key={h.at}>
                        {states[h.state]} ·{" "}
                        {new Date(h.at).toLocaleString("fa-IR")} · {h.actor}
                      </p>
                    ))}
                  </details>
                  {approve && (
                    <div className="flex flex-wrap gap-2">
                      {next[r.state]?.map((a) => (
                        <button
                          type="button"
                          className={btn}
                          key={a}
                          onClick={() => {
                            if (
                              window.confirm(
                                actions[a] +
                                  " · " +
                                  r.party +
                                  " · " +
                                  fa(r.amount) +
                                  " تومان؟",
                              )
                            )
                              post("cash", { action: a, id: r.id });
                          }}
                        >
                          {actions[a]}
                        </button>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </>
          )}
          {tab === 3 && (
            <>
              <p>همه حساب‌ها · مانده قابل ثبت پس از کسر درخواست‌های باز</p>
              {!remaining.length && <p>صورت‌وضعیت مصوبی وجود ندارد.</p>}
              {remaining.map((p) => (
                <p key={p.claim + p.part} className={row}>
                  {p.title} · قطعی {fa(p.paid)} · قابل ثبت {fa(p.left)}
                </p>
              ))}
            </>
          )}
          {create && (tab === 1 || tab === 3) && (
            <form
              key={tab + bank}
              className={grid}
              onSubmit={(e) => submit(e, "create")}
            >
              {tab === 3 ? (
                <label className="sm:col-span-2">
                  صورت‌وضعیت
                  <select name="link" className={input} required>
                    <option value="">انتخاب کنید</option>
                    {remaining
                      .filter((p) => p.left > 0)
                      .map((p) => (
                        <option
                          key={p.claim + p.part}
                          value={p.claim + ":" + p.part}
                        >
                          {p.title} · {fa(p.left)}
                        </option>
                      ))}
                  </select>
                </label>
              ) : (
                <>
                  <label>
                    نوع عملیات
                    <select className={input} name="direction">
                      <option>دریافت</option>
                      <option>پرداخت</option>
                    </select>
                  </label>
                  {field("طرف حساب", "party")}
                  {field("معین مقابل", "counter", "text", "حساب واسط خزانه")}
                </>
              )}
              {field("مبلغ به تومان", "amount")}
              {field("شماره پیگیری", "ref")}
              {field("تاریخ عملیات", "date", "date", today())}
              <label className="self-center">
                <input
                  type="checkbox"
                  checked={check}
                  onChange={(e) => toggle(e.target.checked)}
                />{" "}
                چک صیادی
              </label>
              {check && (
                <>
                  {field("شناسه ۱۶ رقمی صیاد", "sayad")}
                  {field("سررسید", "due", "date")}
                </>
              )}
              <button className={btn}>ارسال برای تأیید</button>
            </form>
          )}
          {tab === 4 && (
            <>
              {approve && legacy.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-indigo-500">
                    اتصال ثبت‌های قطعی قبلی با همین معین · {fa(legacy.length)}
                  </summary>
                  {legacy.map((r) => (
                    <p key={r.id} className={row}>
                      {r.title} · {r.fields.ref} · {r.fields.direction} ·{" "}
                      {fa(Math.round(r.fields.amount * 1e6))}{" "}
                      <button
                        type="button"
                        className={btn}
                        onClick={() => {
                          if (
                            window.confirm(
                              "اتصال به " +
                                banks.find((b) => b.id === bank)?.name +
                                " بدون صدور سند جدید؟",
                            )
                          )
                            post("cash", { action: "attach", bank, id: r.id });
                        }}
                      >
                        اتصال به این حساب
                      </button>
                    </p>
                  ))}
                </details>
              )}
              {approve && (
                <form
                  className="space-y-3"
                  onSubmit={(e) => submit(e, "import")}
                >
                  <p>
                    CSV به ترتیب تاریخ میلادی، پیگیری یکتا و مبلغ صحیح به تومان
                    · واریز مثبت و برداشت منفی
                  </p>
                  <input
                    className={input}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={async (e) =>
                      setCsv((await e.target.files?.[0]?.text()) || "")
                    }
                  />
                  <textarea
                    className={input}
                    dir="ltr"
                    value={csv}
                    required
                    placeholder="2026-03-01,REF123,-500000"
                    onChange={(e) => setCsv(e.target.value)}
                  />
                  <button className={btn}>ورود گردش بانک</button>
                  {error && <p role="alert">{error}</p>}
                </form>
              )}
              <h3>ثبت‌های باز دفتر · {fa(open.length)}</h3>
              {open.map((r) => (
                <p key={r.id}>
                  {persianDate(r.date)} · {r.party} · {r.ref} · {fa(signed(r))}
                </p>
              ))}
              <h3>
                صورتحساب بانک · {fa(lines.filter((l) => !l.match).length)} باز
              </h3>
              {lines.map((l) => {
                const options = open.filter((r) => signed(r) === l.amount),
                  exact = options.find((r) => r.ref === l.ref);
                return (
                  <div key={l.id} className={row}>
                    {persianDate(l.date)} · {l.ref} · {fa(l.amount)}
                    {approve && !l.match && (
                      <button
                        type="button"
                        className="mx-3 text-red-500"
                        onClick={() => {
                          if (window.confirm("ابطال ردیف بانکی " + l.ref + "؟"))
                            post("cash", { action: "void", id: l.id });
                        }}
                      >
                        ابطال ردیف
                      </button>
                    )}
                    {l.match ? (
                      <p>
                        تطبیق با {booked.find((r) => r.id === l.match)?.ref}{" "}
                        {approve && (
                          <button
                            type="button"
                            className="text-red-500"
                            onClick={() =>
                              post("cash", { action: "unmatch", id: l.id })
                            }
                          >
                            لغو تطبیق
                          </button>
                        )}
                      </p>
                    ) : approve && options.length ? (
                      <form
                        key={exact?.id || "manual"}
                        className={grid}
                        onSubmit={(e) => {
                          e.preventDefault();
                          post("cash", {
                            action: "match",
                            id: l.id,
                            match: new FormData(e.currentTarget).get("match"),
                          });
                        }}
                      >
                        <select
                          required
                          className={input}
                          name="match"
                          defaultValue={exact?.id || ""}
                        >
                          <option value="">انتخاب گردش هم‌مبلغ</option>
                          {options.map((r) => (
                            <option key={r.id} value={r.id}>
                              {persianDate(r.date)} · {r.ref} · {r.party}
                            </option>
                          ))}
                        </select>
                        <button className={btn}>
                          {exact ? "تأیید پیشنهاد" : "تطبیق دستی"}
                        </button>
                      </form>
                    ) : (
                      <span> · باز</span>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </>
      )}
    </section>
  );
}
