import {CalendarInput} from './PersianField';
import { useState, type FormEvent } from "react";
import { Factory } from "lucide-react";
import { Link } from "react-router-dom";
import type { Model } from "./Office";
type Part = {
  item: string;
  qty: number;
  price: number;
  actual: number;
  cost: number;
};
type Allocation = {
  journal: string;
  index: number;
  amount: number;
  labor: boolean;
};
type RecordRow = {
  id: string;
  kind: string;
  ref: string;
  item: string;
  product: string;
  method: string;
  parts: Part[];
  standard: number;
  labor: number;
  overhead: number;
  material: number;
  warehouse: string;
  target: string;
  state: string;
  bom: string;
  qty: number;
  waste: number;
  good: number;
  wasteCost: number;
  value: number;
  cost: number;
  variance: number;
  allocations?: Allocation[];
  journal?: string;
  expected: number;
  actual: number;
  delta: number;
  at: number;
  reviewed: number;
};
export type IndustrialData = {
  seq: number;
  create: boolean;
  approve: boolean;
  docs: RecordRow[];
  lots: { item: string; warehouse: string; qty: number; value: number }[];
  catalog: { id: string; kind: string; name: string; code: string }[];
  sources: (Allocation & {
    account: string;
    remaining: number;
    title: string;
  })[];
};
type Post = (url: string, body: object) => Promise<boolean>;
const input =
  "w-full min-w-0 bg-slate-50 border rounded-xl border-slate-200 p-2 dark:bg-slate-950 dark:border-slate-700";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
const row =
  "flex flex-wrap gap-3 items-center justify-between border-t border-slate-200 dark:border-slate-700 py-3";
const link = "font-semibold text-indigo-500";
const fa = (n: number) =>
  n.toLocaleString("fa-IR", { maximumFractionDigits: 2 });
const tabs = [
  "سفارش تولید",
  "فرمول ساخت",
  "قیمت‌گذاری",
  "انبارگردانی",
  "انحراف هزینه",
  "سودآوری",
];
const field = (key: string, label: string, min = 0, value?: number) => (
  <label>
    {label}
    <input
      required
      className={input}
      name={key}
      type="number"
      min={min}
      defaultValue={value}
    />
  </label>
);
const reference = (
  <label>
    شماره یکتا
    <input name="ref" className={input} maxLength={60} required />
  </label>
);
const method = (v?: string) =>
  v === "average"
    ? "میانگین موزون متحرک"
    : v === "fifo"
      ? "اولین وارده، اولین صادره (FIFO)"
      : "بهای محموله";
function Profits({ model }: { model: Model }) {
  const [group, change] = useState("item"),
    [start, from] = useState(""),
    [end, to] = useState("");
  const report = new Map<
    string,
    { name: string; sales: number; cost: number }
  >();
  function add(key: string, name: string, sales: number, cost: number) {
    const r = report.get(key) || { name, sales: 0, cost: 0 };
    r.sales += sales;
    r.cost += cost;
    report.set(key, r);
  }
  const within = (d: string) => (!start || d >= start) && (!end || d <= end);
  if (group === "project") {
    for (const a of model.office.costing?.activity || [])
      if (within(a.date))
        add(
          a.project,
          model.projects.find((p) => p.id === a.project)?.title || a.project,
          a.side === "income" ? a.amount : 0,
          a.side === "income" ? 0 : a.amount,
        );
  } else {
    for (const d of model.office.trade?.docs || []) {
      if (!d.sale || d.quote || d.state !== "posted" || !within(d.date))
        continue;
      const sign = d.original ? -1 : 1;
      for (const l of d.lines)
        add(
          group === "item" ? l.code : d.party,
          group === "item"
            ? l.code + " · " + l.name
            : d.partyCode + " · " + d.partyName,
          sign * l.net,
          sign * (l.costTotal ?? l.cost * l.qty),
        );
    }
  }
  const list = [...report.values()].sort(
    (a, b) => b.sales - b.cost - (a.sales - a.cost),
  );
  return (
    <div className="space-y-3">
      <div className={grid}>
        <label>
          مبنای گزارش
          <select
            className={input}
            value={group}
            onChange={(e) => change(e.target.value)}
          >
            <option value="item">کالا</option>
            <option value="party">مشتری</option>
            {model.office.costing && <option value="project">پروژه</option>}
          </select>
        </label>
        <label>
          از تاریخ
          <CalendarInput
            type="date"
            className={input}
            value={start}
            onChange={(e) => from(e.target.value)}
          />
        </label>
        <label>
          تا تاریخ
          <CalendarInput
            type="date"
            className={input}
            value={end}
            onChange={(e) => to(e.target.value)}
          />
        </label>
      </div>
      <p className="text-xs">
        {group === "project"
          ? "درآمد، هزینه مستقیم و سربار بر اساس تسهیم قطعی حسابداری پروژه."
          : "سود ناخالص فاکتورهای قطعی پس از کسر برگشت و تخفیف، بدون ارزش افزوده."}
      </p>
      {start && end && start > end ? (
        <p>بازه تاریخ نامعتبر است.</p>
      ) : !list.length ? (
        <p>گردش قطعی در این بازه وجود ندارد.</p>
      ) : (
        <div className="overflow-auto">
          <table className="text-right text-xs w-full whitespace-nowrap leading-9">
            <thead>
              <tr>
                {["عنوان", "درآمد", "هزینه", "نتیجه", "حاشیه"].map((t) => (
                  <th className="px-2" key={t}>
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ...list,
                list.reduce(
                  (a, r) => ({
                    name: "جمع",
                    sales: a.sales + r.sales,
                    cost: a.cost + r.cost,
                  }),
                  { name: "جمع", sales: 0, cost: 0 },
                ),
              ].map((r, i) => (
                <tr className="border-t dark:border-slate-700" key={i}>
                  <td className="px-2">{r.name}</td>
                  <td>{fa(r.sales)}</td>
                  <td>{fa(r.cost)}</td>
                  <td
                    dir="ltr"
                    className={
                      r.sales >= r.cost ? "text-emerald-600" : "text-red-500"
                    }
                  >
                    {fa(r.sales - r.cost)}
                  </td>
                  <td>
                    {r.sales > 0
                      ? fa((100 * (r.sales - r.cost)) / r.sales) + "٪"
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
export function Industrial({ model, post }: { model: Model; post: Post }) {
  const [tab, go] = useState(0),
    [count, size] = useState(1),
    [item, choose] = useState(""),
    [warehouse, place] = useState(""),
    [alert, warn] = useState("");
  const data = model.office.industrial;
  if (!data) return null;
  const { catalog, lots, docs, sources, approve, create, seq } = data;
  const items = catalog.filter((c) => c.kind === "stock"),
    stores = catalog.filter((c) => c.kind === "warehouse");
  const name = (id: string) => catalog.find((c) => c.id === id)?.name || "—";
  const options = (list: typeof items) =>
    list.map((c) => (
      <option key={c.id} value={c.id}>
        {c.code} · {c.name}
      </option>
    ));
  const select = (key: string, t: string, list: typeof items) => (
    <label>
      {t}
      <select className={input} required name={key}>
        <option value="">انتخاب کنید</option>
        {options(list)}
      </select>
    </label>
  );
  const boms = docs.filter((d) => d.kind === "bom"),
    orders = docs.filter((d) => d.kind === "order"),
    done = orders.filter((d) => d.state === "posted"),
    counts = docs.filter((d) => d.kind === "count");
  const policy = (id: string) =>
    docs.find((d) => d.kind === "policy" && d.item === id);
  const qty = (id: string, w: string) =>
    lots
      .filter((l) => l.item === id && l.warehouse === w)
      .reduce((n, l) => n + l.qty, 0);
  const total = (key: "value" | "wasteCost") =>
    done.reduce((n, d) => n + d[key], 0);
  async function submit(
    e: FormEvent<HTMLFormElement>,
    action: string,
    d?: RecordRow,
  ) {
    e.preventDefault();
    warn("");
    const form = e.currentTarget,
      fd = new FormData(form),
      body: Record<string, unknown> = { action, id: d?.id, seq };
    for (const k of [
      "ref",
      "method",
      "product",
      "item",
      "warehouse",
      "target",
      "bom",
    ])
      if (fd.has(k)) body[k] = String(fd.get(k)).trim();
    for (const k of [
      "labor",
      "overhead",
      "qty",
      "good",
      "waste",
      "actual",
      "price",
    ])
      if (fd.has(k)) body[k] = Number(fd.get(k));
    if (action === "bom") {
      body.parts = fd
        .getAll("material")
        .map((item, i) => ({
          item,
          qty: Number(fd.getAll("units")[i]),
          price: Number(fd.getAll("standard")[i]),
        }));
      if (
        new Set([...fd.getAll("material"), fd.get("product")]).size !==
        count + 1
      )
        return warn("محصول و مواد اولیه باید متفاوت و بدون تکرار باشند.");
    }
    if (action === "post" && d?.kind === "order") {
      if (Number(body.good) + Number(body.waste) !== d.qty)
        return warn("جمع محصول سالم و ضایعات باید با تعداد سفارش برابر باشد.");
      body.usage = fd.getAll("usage").map(Number);
      body.allocations = sources
        .map((s) => ({
          journal: s.journal,
          index: s.index,
          amount: Number(fd.get(s.journal + "/" + s.index)),
        }))
        .filter((a) => a.amount > 0);
      const b = boms.find((x) => x.id === d.bom)!;
      const used = body.allocations as { journal: string; index: number }[];
      if (
        [true, false].some(
          (labor) =>
            (labor ? b.labor : b.overhead) > 0 &&
            !used.some((a) =>
              sources.some(
                (s) =>
                  s.journal === a.journal &&
                  s.index === a.index &&
                  s.labor === labor,
              ),
            ),
        ) &&
        !confirm(
          "برای دستمزد یا سربار استاندارد مبلغ واقعی انتخاب نشده است. سفارش با هزینه صفر در آن بخش تکمیل شود؟",
        )
      )
        return;
    }
    if (
      action === "policy" &&
      !confirm(
        "روش انتخابی برای گردش‌های بعدی این کالا در همه انبارها ثابت می‌ماند. ثبت شود؟",
      )
    )
      return;
    if (
      action === "post" &&
      !confirm("گردش انبار و سند قطعی برای " + d?.ref + " صادر شود؟")
    )
      return;
    if (await post("industrial", body)) {
      form.reset();
      size(1);
      choose("");
      place("");
    }
  }
  const status = (d: RecordRow) => (
    <div className={row}>
      <b>
        {d.ref} · {name(d.product || d.item)} · {name(d.warehouse)}
      </b>
      <span>
        {d.state === "posted" ? "قطعی" : d.state === "open" ? "باز" : "لغو شده"}
      </span>
      {d.journal && (
        <Link className={link} to={"/deputies/finance/accounting#" + d.journal}>
          سند دفتر کل
        </Link>
      )}
      {d.state === "open" && approve && (
        <button
          type="button"
          className="text-red-500"
          onClick={() =>
            confirm("لغو " + d.ref + "؟") &&
            post("industrial", { action: "cancel", id: d.id })
          }
        >
          لغو
        </button>
      )}
    </div>
  );
  return (
    <details
      id="industrial"
      open={location.hash === "#industrial" || undefined}
      className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 text-sm"
    >
      <summary className="cursor-pointer font-bold">
        <Factory size={20} className="inline me-2 text-indigo-500" />
        حسابداری صنعتی و بهای تمام‌شده
      </summary>
      <div className={grid}>
        {[
          ["سفارش باز", orders.filter((d) => d.state === "open").length],
          ["ارزش تولید سالم", total("value")],
          ["هزینه ضایعات", total("wasteCost")],
        ].map(([t, n]) => (
          <div
            key={t}
            className="rounded-xl bg-indigo-50 dark:bg-indigo-950 p-3"
          >
            <span className="text-xs">{t}</span>
            <b className="block mt-1 text-lg" dir="ltr">
              {fa(+n)}
            </b>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        کل سازمان · تومان · مستقل از فیلترهای بالای صفحه ·{" "}
        <Link to="/supply" className={link}>
          کالا و انبار
        </Link>
      </p>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t, i) => (
          <button
            type="button"
            key={t}
            className={tab === i ? btn : link + " p-2"}
            onClick={() => {
              go(i);
              warn("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {alert && (
        <p role="alert" className="text-red-500">
          {alert}
        </p>
      )}
      {tab === 0 && (
        <>
          {!boms.length && (
            <p>
              ابتدا کالا و مواد اولیه را در انبار تعریف کنید و از «فرمول ساخت»
              یک فرمول بسازید.
            </p>
          )}
          {create && !!boms.length && (
            <form className={grid} onSubmit={(e) => submit(e, "order")}>
              {reference}
              <label>
                فرمول
                <select name="bom" className={input} required>
                  {boms.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.ref} · {name(d.product)}
                    </option>
                  ))}
                </select>
              </label>
              {field("qty", "تعداد برنامه‌ریزی‌شده", 1)}
              {select("warehouse", "انبار مواد", stores)}
              {select("target", "انبار محصول", stores)}
              <button className={btn}>ایجاد سفارش</button>
            </form>
          )}
          {orders.map((d) => {
            const bom = boms.find((x) => x.id === d.bom)!;
            return (
              <article className="space-y-2" key={d.id}>
                {status(d)}
                <p>
                  برنامه {fa(d.qty)} واحد · مقصد {name(d.target)} · استاندارد{" "}
                  {fa(bom.standard * d.qty)}
                </p>
                {d.state === "posted" && (
                  <p>
                    سالم {fa(d.good)} · ضایعات {fa(d.waste)} · ارزش محصول{" "}
                    {fa(d.value)} · بهای واحد سالم{" "}
                    {d.good ? fa(d.value / d.good) : "—"}
                  </p>
                )}
                {approve && d.state === "open" && (
                  <details>
                    <summary className={link + " cursor-pointer"}>
                      مصرف مواد و تکمیل سفارش
                    </summary>
                    <form
                      className="space-y-3 pt-3"
                      onSubmit={(e) => submit(e, "post", d)}
                    >
                      <div className={grid}>
                        {field("good", "محصول سالم", 0, d.qty)}
                        {field("waste", "ضایعات (تعداد)", 0, 0)}
                      </div>
                      <h4 className="font-bold">مصرف واقعی مواد</h4>
                      <div className={grid}>
                        {bom.parts.map((p) => (
                          <label key={p.item}>
                            {name(p.item)} · موجود{" "}
                            {fa(qty(p.item, d.warehouse))}
                            <input
                              className={input}
                              type="number"
                              name="usage"
                              min={1}
                              required
                              max={qty(p.item, d.warehouse)}
                              defaultValue={d.qty * p.qty}
                            />
                          </label>
                        ))}
                      </div>
                      {[true, false].map((labor) => (
                        <details key={String(labor)}>
                          <summary className={link + " cursor-pointer"}>
                            {labor
                              ? "دستمزد مستقیم از فیش‌های قطعی"
                              : "جذب سربار از هزینه‌های قطعی"}{" "}
                            · استاندارد{" "}
                            {fa((labor ? bom.labor : bom.overhead) * d.qty)}
                          </summary>
                          {sources
                            .filter((s) => s.labor === labor)
                            .map((s) => (
                              <label className={row} key={s.journal + s.index}>
                                {s.title} · {s.account} · مانده{" "}
                                {fa(s.remaining)}
                                <input
                                  type="number"
                                  name={s.journal + "/" + s.index}
                                  min={0}
                                  max={s.remaining}
                                  defaultValue={0}
                                  className={input + " sm:max-w-44"}
                                />
                              </label>
                            ))}
                          {!sources.some((s) => s.labor === labor) && (
                            <p>ردیف قطعی قابل تخصیص در دوره باز پیدا نشد.</p>
                          )}
                        </details>
                      ))}
                      <p className="text-xs">
                        فقط مبلغ واردشده جذب می‌شود. ضایعات به نسبت تعداد، جدا
                        از موجودی محصول هزینه می‌شود.
                      </p>
                      <button className={btn}>تکمیل و صدور سند</button>
                    </form>
                  </details>
                )}
              </article>
            );
          })}
        </>
      )}
      {tab === 1 && (
        <>
          {create && (
            <form className="space-y-3" onSubmit={(e) => submit(e, "bom")}>
              <div className={grid}>
                {reference}
                {select("product", "محصول نهایی", items)}
                {field("labor", "دستمزد استاندارد هر واحد", 0, 0)}
                {field("overhead", "سربار استاندارد هر واحد", 0, 0)}
              </div>
              {Array.from({ length: count }, (_, i) => (
                <div key={i} className={grid}>
                  {select("material", "ماده اولیه", items)}
                  {field("units", "مصرف برای یک محصول", 1, 1)}
                  {field("standard", "فی استاندارد ماده")}
                </div>
              ))}
              <div className={row}>
                <button
                  type="button"
                  disabled={count >= 40}
                  className={link}
                  onClick={() => size(count + 1)}
                >
                  + ماده اولیه
                </button>
                {count > 1 && (
                  <button type="button" onClick={() => size(count - 1)}>
                    حذف آخرین ردیف
                  </button>
                )}
                <button className={btn}>ثبت فرمول</button>
              </div>
            </form>
          )}
          {boms.map((b) => (
            <details key={b.id}>
              <summary className="cursor-pointer">
                {b.ref} · {name(b.product)} · استاندارد هر واحد {fa(b.standard)}
              </summary>
              {b.parts.map((p) => (
                <p key={p.item}>
                  {name(p.item)} · {fa(p.qty)} × {fa(p.price)}
                </p>
              ))}
              <p>
                دستمزد {fa(b.labor)} · سربار {fa(b.overhead)}
              </p>
            </details>
          ))}
        </>
      )}
      {tab === 2 && (
        <>
          <p>
            تا زمان انتخاب روش، قیمت محموله مبناست. روش انتخابی از همین لحظه
            برای خروج‌های بعدی به تفکیک انبار اعمال می‌شود. سوابق قبلی ثابت
            می‌مانند.
          </p>
          {approve && (
            <form className={grid} onSubmit={(e) => submit(e, "policy")}>
              {select(
                "item",
                "کالا",
                items.filter((c) => !policy(c.id)),
              )}
              <label>
                روش
                <select className={input} name="method">
                  <option value="fifo">{method("fifo")}</option>
                  <option value="average">{method("average")}</option>
                </select>
              </label>
              <button className={btn}>تثبیت روش</button>
            </form>
          )}
          {items.map((i) => (
            <details key={i.id}>
              <summary className="cursor-pointer">
                {i.name} · {method(policy(i.id)?.method)}
              </summary>
              {stores.map((w) => {
                const n = qty(i.id, w.id),
                  v = lots
                    .filter((l) => l.item === i.id && l.warehouse === w.id)
                    .reduce((sum, l) => sum + l.value, 0);
                return n ? (
                  <p key={w.id} className={row}>
                    {w.name} · {fa(n)} واحد · میانگین {fa(v / n)} · ارزش {fa(v)}
                  </p>
                ) : null;
              })}
            </details>
          ))}
        </>
      )}
      {tab === 3 && (
        <>
          {create && (
            <form className={grid} onSubmit={(e) => submit(e, "count")}>
              {reference}
              <label>
                کالا
                <select
                  className={input}
                  name="item"
                  value={item}
                  onChange={(e) => choose(e.target.value)}
                  required
                >
                  <option value="">انتخاب</option>
                  {options(items)}
                </select>
              </label>
              <label>
                انبار
                <select
                  className={input}
                  name="warehouse"
                  value={warehouse}
                  onChange={(e) => place(e.target.value)}
                  required
                >
                  <option value="">انتخاب</option>
                  {options(stores)}
                </select>
              </label>
              {field(
                "actual",
                "شمارش واقعی · دفتری " + fa(qty(item, warehouse)),
              )}
              {field("price", "فی اضافات (برای کسری صفر)", 0, 0)}
              <button className={btn}>ثبت مغایرت</button>
            </form>
          )}
          <p>
            اگر بعد از شمارش، گردش کالا در همان انبار تغییر کند، مغایرت را لغو و
            دوباره ثبت کنید.
          </p>
          {counts.map((d) => (
            <article key={d.id}>
              {status(d)}
              <p>
                دفتری {fa(d.expected)} · واقعی {fa(d.actual)} ·{" "}
                {d.delta > 0 ? "اضافه" : "کسری"} {fa(Math.abs(d.delta))}{" "}
                {d.state === "posted" && " · ارزش " + fa(d.value)}
              </p>
              {d.state === "open" && approve && (
                <form onSubmit={(e) => submit(e, "post", d)}>
                  <button className={btn}>تأیید و صدور سند</button>
                </form>
              )}
            </article>
          ))}
        </>
      )}
      {tab === 4 && (
        <>
          <p>انحراف مثبت نشان‌دهنده هزینه بیشتر از استاندارد است.</p>
          {!done.length && <p>سفارش تکمیل‌شده‌ای وجود ندارد.</p>}
          {done.map((d) => {
            const b = boms.find((x) => x.id === d.bom)!;
            return (
              <details key={d.id}>
                <summary className="cursor-pointer">
                  {d.ref} · {name(d.product)} · هزینه واقعی {fa(d.cost)} ·
                  انحراف {fa(d.variance)}
                </summary>
                {d.parts.map((p) => (
                  <p key={p.item} className={row}>
                    {name(p.item)} · مقدار {fa(p.actual)} · انحراف مصرف{" "}
                    {fa((p.actual - p.qty * d.qty) * p.price)} · انحراف نرخ{" "}
                    {fa(p.cost - p.actual * p.price)}
                  </p>
                ))}
                <p>
                  انحراف دستمزد {fa(d.labor - d.qty * b.labor)} · انحراف سربار{" "}
                  {fa(d.overhead - d.qty * b.overhead)}
                </p>
                <p>
                  مواد {fa(d.material)} · دستمزد {fa(d.labor)} · سربار{" "}
                  {fa(d.overhead)} · هزینه ضایعات {fa(d.wasteCost)}
                </p>
              </details>
            );
          })}
        </>
      )}
      {tab === 5 && <Profits model={model} />}
    </details>
  );
}
