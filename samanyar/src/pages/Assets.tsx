import {CalendarInput} from './PersianField';
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  assetNames,
  methods,
  period,
  firstMonth,
  due,
  depreciation,
  schedule,
} from "../assets.mjs";
import type { Data } from "./Supply";
type Asset = Data["lots"][number];
type Props = {
  data: Data;
  post: (url: string, b: object) => Promise<boolean>;
  done: () => void;
};
const fa = (n: number) => n.toLocaleString("fa-IR");
const date = (v: number | string) =>
  new Date(v).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" });
const field =
  "rounded-xl border border-slate-300 p-2 min-w-0 w-full bg-slate-50 dark:bg-slate-950 dark:border-slate-700";
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const row =
  "flex flex-wrap gap-3 items-center justify-between border-t border-slate-200 dark:border-slate-700 py-3";
const link = "font-semibold text-indigo-500";
const money = (key: string, label: string, min = 0, value?: number) => (
  <label>
    {label}
    <input
      required
      type="number"
      min={min}
      defaultValue={value}
      className={field}
      name={key}
    />
  </label>
);
const note = (
  <label>
    شرح درخواست
    <input name="note" maxLength={500} required className={field} />
  </label>
);
const operations = ["plan", "service", "improve", "dispose"] as const;
function Card({ l, data, post, done }: { l: Asset } & Props) {
  const [action, choose] = useState<(typeof operations)[number]>("plan"),
    [method, setMethod] = useState(l.method || "straight");
  const name = (id: string) => data.catalog.find((c) => c.id === id)?.name;
  const events = data.events.filter(
    (e) =>
      e.id === l.id || e.lot === l.id || e.items?.some((x) => x.lot === l.id),
  );
  const plan = schedule(l, data.month);
  const first = firstMonth(l, data.month);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget,
      fd = new FormData(f);
    const body: Record<string, unknown> = {
      ...Object.fromEntries(fd),
      lot: l.id,
      type: action,
    };
    for (const k of ["residual", "remaining", "amount", "extra"])
      if (fd.has(k)) body[k] = Number(fd.get(k));
    if (fd.has("rate")) body.rate = Math.round(Number(fd.get("rate")) * 100);
    if (await post("supply", body)) done();
  }
  return (
    <div className="space-y-3">
      <div className={grid}>
        <p>
          پلاک {l.tag} · {name(l.item)}
        </p>
        <p>
          تحصیل {date(l.acquired)} · {name(l.warehouse)}
        </p>
        <p>تحویل‌گیرنده {l.owner || "انبار"}</p>
        <p>بهای ثبت‌شده {fa(l.price)}</p>
        <p>ارزش اسقاط {fa(l.residual || 0)}</p>
        <p>
          روش {methods[l.method || "straight"]}{" "}
          {l.rate ? fa(l.rate / 100) + "٪" : ""}
        </p>
      </div>
      {l.next && <p>سرویس بعدی {date(l.next)}</p>}
      {l.qty > 0 && (
        <>
          <p>
            استهلاک انباشته {fa(l.price - l.book)} · مانده دفتری {fa(l.book)} ·{" "}
            {fa(l.months)} از {fa(l.life)} ماه
          </p>
          <div className="h-2 rounded-full bg-slate-100">
            <div
              className="h-full bg-indigo-500 rounded-full"
              style={{ width: (100 * (l.price - l.book)) / l.price + "%" }}
            />
          </div>
          <details>
            <summary className={"cursor-pointer " + link}>
              جدول پیش‌بینی استهلاک · {fa(plan.length)} ماه
            </summary>
            <div className="max-h-64 overflow-auto">
              <table className="w-full text-right text-xs leading-8">
                <thead>
                  <tr>
                    <th>دوره</th>
                    <th>هزینه</th>
                    <th>انباشته</th>
                    <th>مانده</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.map((p) => (
                    <tr key={p.ref}>
                      <td>{p.ref}</td>
                      <td>{fa(p.amount)}</td>
                      <td>{fa(l.price - p.book)}</td>
                      <td>{fa(p.book)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
      <details>
        <summary className={link + " cursor-pointer"}>
          سوابق دارایی و اسناد
        </summary>
        {events.map((e) => (
          <div key={e.id} className={row}>
            <span>
              {date(e.at)} · {assetNames[e.type as keyof typeof assetNames]} ·{" "}
              {e.receipt} {e.ref} {e.buyer} {e.owner} {e.to && name(e.to)}
            </span>
            <span>
              {fa(e.items?.find((x) => x.lot === l.id)?.amount ?? e.amount)}{" "}
              تومان {e.gain != null && " · نتیجه فروش " + fa(e.gain)}
            </span>
            {data.journals[e.id] && (
              <Link
                className={link}
                to={"/deputies/finance/accounting#" + data.journals[e.id]}
              >
                مشاهده سند
              </Link>
            )}
          </div>
        ))}
      </details>
      {data.create && l.qty > 0 && (
        <details>
          <summary className={link + " cursor-pointer"}>
            عملیات جدید دارایی
          </summary>
          <select
            aria-label="عملیات دارایی"
            className={field + " my-3"}
            value={action}
            onChange={(e) => choose(e.target.value as typeof action)}
          >
            {operations.map((k) => (
              <option key={k} value={k}>
                {assetNames[k]}
              </option>
            ))}
          </select>
          <form key={action} className={grid} onSubmit={submit}>
            {action === "plan" ? (
              <>
                <label>
                  روش
                  <select
                    className={field}
                    name="method"
                    value={method}
                    onChange={(e) =>
                      setMethod(e.target.value as keyof typeof methods)
                    }
                  >
                    {Object.entries(methods).map(([k, t]) => (
                      <option key={k} value={k}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                {money("residual", "ارزش اسقاط", 0, l.residual || 0)}
                {money(
                  "remaining",
                  "عمر باقیمانده به ماه",
                  1,
                  Math.max(1, l.life - l.months),
                )}
                <label>
                  اولین دوره جدید
                  <input
                    name="start"
                    required
                    readOnly={!!l.ref}
                    defaultValue={first}
                    dir="ltr"
                    className={field}
                  />
                </label>
                {method === "declining" && (
                  <label>
                    نرخ سالانه ٪
                    <input
                      type="number"
                      name="rate"
                      min="0.01"
                      max="100"
                      step="0.01"
                      required
                      className={field}
                      defaultValue={(l.rate || 2000) / 100}
                    />
                  </label>
                )}
                <p className="text-xs">
                  تغییر از مانده فعلی اعمال می‌شود. در روش نزولی، نرخ سالانه
                  تقسیم بر ۱۲ و مانده قابل استهلاک در ماه آخر تسویه می‌شود.
                </p>
              </>
            ) : (
              <>
                {money(
                  "amount",
                  action === "dispose" ? "مبلغ فروش به تومان" : "مبلغ به تومان",
                  1,
                )}
                {action === "improve" ? (
                  money("extra", "افزایش عمر به ماه", 0, 0)
                ) : action === "service" ? (
                  <label>
                    سرویس بعدی
                    <CalendarInput type="date" name="next" required className={field} />
                  </label>
                ) : (
                  <label>
                    خریدار
                    <input
                      name="buyer"
                      required
                      className={field}
                      maxLength={100}
                    />
                  </label>
                )}
                <p className="text-xs">
                  {action === "dispose"
                    ? "فروش در حساب دریافتنی ثبت می‌شود. وصول جداگانه است."
                    : "طرف مقابل سند حساب‌های پرداختنی است. پیش از بهسازی، استهلاک معوق را تکمیل کنید."}
                </p>
              </>
            )}
            {note}
            <button className={btn}>ارسال به کارتابل</button>
          </form>
        </details>
      )}
    </div>
  );
}
export function Assets({ data, post, done }: Props) {
  const [tab, go] = useState(0),
    [store, filter] = useState(""),
    [query, search] = useState(""),
    [ref, month] = useState(data.month),
    [skip, exclude] = useState<string[]>([]),
    [opened, pick] = useState("");
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Tehran",
  }).format(Date.now());
  const name = (id: string) => data.catalog.find((c) => c.id === id)?.name;
  const assets = data.lots.filter(
    (l) =>
      l.life &&
      (!store || store === l.warehouse) &&
      [l.tag, l.owner, name(l.item), name(l.warehouse)]
        .join(" ")
        .includes(query.trim()),
  );
  const active = assets.filter((l) => l.qty > 0),
    overdue = active.filter((l) => l.next && l.next <= today);
  const eligible = active.filter(
    (l) =>
      /^14\d\d\/(0[1-9]|1[0-2])$/.test(ref) &&
      ref <= data.month &&
      due(l, ref) &&
      ref >= period(l.acquired),
  );
  const chosen = eligible.filter((l) => !skip.includes(l.id));
  const list =
    tab === 0 ? active : tab === 2 ? overdue : assets.filter((l) => !l.qty);
  const sum = (k: "price" | "book") => active.reduce((a, l) => a + l[k], 0);
  return (
    <section className="space-y-4">
      <div className={grid}>
        <input
          className={field}
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="جست‌وجوی پلاک، نام یا مسئول"
        />
        <select
          className={field}
          value={store}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">همه انبارها</option>
          {data.catalog
            .filter((c) => c.kind === "warehouse")
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </select>
        <button
          className={link + " print:hidden"}
          onClick={() => window.print()}
        >
          چاپ گزارش
        </button>
      </div>
      <div className={grid}>
        {[
          ["بهای دارایی‌های فعال", sum("price")],
          ["استهلاک انباشته", sum("price") - sum("book")],
          ["مانده دفتری", sum("book")],
        ].map(([k, n]) => (
          <div
            key={k}
            className="rounded-xl p-3 bg-indigo-50 dark:bg-indigo-950 text-xs"
          >
            {k} · تومان<b className="block text-lg mt-1">{fa(+n)}</b>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {[
          "شناسنامه اموال",
          "استهلاک گروهی",
          "موعد سرویس · " + fa(overdue.length),
          "فروخته و اسقاط شده",
        ].map((t, i) => (
          <button
            key={i}
            className={tab === i ? btn : link}
            onClick={() => go(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 1 ? (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await post("supply", {
                type: "batch",
                ref,
                lot: chosen[0].id,
                ids: chosen.map((l) => l.id),
                note: new FormData(f).get("note"),
              })
            )
              done();
          }}
        >
          <label>
            دوره شمسی
            <input
              className={field + " max-w-44 mx-2"}
              dir="ltr"
              value={ref}
              onChange={(e) => {
                month(e.target.value);
                exclude([]);
              }}
            />
          </label>
          <p>
            فقط دوره بعدی هر دارایی تا ماه جاری قابل ثبت است. حداکثر ۱۰۰ پلاک در
            هر درخواست.
          </p>
          <button
            type="button"
            className={link}
            onClick={() =>
              exclude(chosen.length ? eligible.map((l) => l.id) : [])
            }
          >
            {chosen.length ? "لغو انتخاب همه" : "انتخاب همه"}
          </button>
          {eligible.map((l) => (
            <label key={l.id} className={row}>
              <input
                type="checkbox"
                checked={!skip.includes(l.id)}
                onChange={(e) =>
                  exclude(
                    e.target.checked
                      ? skip.filter((id) => id !== l.id)
                      : [...skip, l.id],
                  )
                }
              />
              {l.tag} · {name(l.item)} · {name(l.warehouse)}
              <b>{fa(depreciation(l))} تومان</b>
            </label>
          ))}
          <div className={row}>
            جمع {fa(chosen.length)} پلاک ·{" "}
            {fa(chosen.reduce((s, l) => s + depreciation(l), 0))} تومان
          </div>
          {data.create && (
            <div className={grid}>
              {note}
              <button
                className={btn}
                disabled={!chosen.length || chosen.length > 100}
              >
                ارسال استهلاک گروهی به کارتابل
              </button>
            </div>
          )}
        </form>
      ) : (
        <>
          {!list.length && (
            <p>
              موردی پیدا نشد. برای تحصیل دارایی از اطلاعات پایه و سپس ثبت
              درخواست خرید استفاده کنید.
            </p>
          )}
          {list.map((l) => (
            <article key={l.id}>
              <button
                className={row + " w-full text-right"}
                onClick={() => pick(opened === l.id ? "" : l.id)}
              >
                <b className={link}>
                  {l.tag} · {name(l.item)}
                </b>
                <span>
                  {name(l.warehouse)} · {l.owner || "انبار"}
                </span>
                <span>
                  {l.qty
                    ? fa(l.book) + " تومان"
                    : l.sold
                      ? "فروخته شده"
                      : "اسقاط"}{" "}
                  {opened === l.id ? "−" : "+"}
                </span>
              </button>
              {opened === l.id && (
                <Card key={l.id + l.version} {...{ l, data, post, done }} />
              )}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
