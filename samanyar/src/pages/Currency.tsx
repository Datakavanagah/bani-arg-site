import {CalendarInput} from './PersianField';
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Coins } from "lucide-react";
import {
  decimal,
  fxAccounts,
  fxNames,
  localValue,
  preview,
  settlement,
} from "../fx.mjs";
import type { Model } from "./Office";
type Rate = {
  id: string;
  code: string;
  date: string;
  source: string;
  value: number;
};
type Event = {
  action: string;
  date: string;
  amount: number;
  units: number;
  profit: number;
  rate: number;
  journal?: string;
  order?: string;
  actor: string;
  ref?: string;
};
type Position = {
  id: string;
  ref: string;
  side: keyof typeof fxNames;
  code: string;
  party: string;
  counter: string;
  book: number;
  rateId: string;
  units: number;
  date: string;
  due: string;
  state: string;
  history: Event[];
  pending?: string;
};
export type FXData = {
  today: string;
  rates: Rate[];
  positions: Position[];
  approve: boolean;
  create: boolean;
};
type Post = (url: string, body: object) => Promise<boolean>;
const fa = (n: number) =>
  n.toLocaleString("fa-IR", { maximumFractionDigits: 4 });
const fmt = (d: string) => new Date(d + "T12:00Z").toLocaleDateString("fa-IR");
const input =
  "w-full min-w-0 bg-slate-50 border rounded-xl border-slate-200 p-2 dark:bg-slate-950 dark:border-slate-700";
const btn = "rounded-xl brand-btn px-4 py-2 text-white disabled:opacity-40";
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
const row =
  "flex flex-wrap gap-3 items-center justify-between border-t border-slate-200 dark:border-slate-700 py-3";
const link = "font-semibold text-indigo-500";
const labels: Record<string, string> = {
  draft: "منتظر تأیید",
  posted: "باز",
  settled: "تسویه شده",
  rejected: "رد شده",
  open: "ثبت اولیه",
  mark: "تسعیر",
  settle: "تسویه",
};
const field = (key: string, name: string, value = "") => (
  <label>
    {name}
    <input
      required
      maxLength={80}
      className={input}
      name={key}
      defaultValue={value}
    />
  </label>
);
const rateLabel = (r: Rate) =>
  r.code + " · " + fmt(r.date) + " · " + fa(r.value / 10000) + " تومان";
const options = (rates: Rate[]) =>
  rates.map((r) => (
    <option key={r.id} value={r.id}>
      {rateLabel(r)}
    </option>
  ));
const gain = (v: number) => (
  <b className={v > 0 ? "text-emerald-600" : v < 0 ? "text-red-500" : ""}>
    {v > 0 ? "سود " : v < 0 ? "زیان " : "اختلاف "}
    {fa(Math.abs(v))} تومان
  </b>
);
function Settle({
  p,
  rates,
  banks,
  post,
}: {
  p: Position;
  rates: Rate[];
  banks: { id: string; name: string }[];
  post: Post;
}) {
  const choices = rates.filter(
    (r) => r.code === p.code && r.date >= p.history.at(-1)!.date,
  );
  const [rateId, choose] = useState(""),
    [value, change] = useState(String(p.units / 10000));
  const rate = choices.find((r) => r.id === rateId) || choices[0];
  const units = decimal(value, 4);
  const calc =
    rate && units && units <= p.units ? settlement(p, units, rate.value) : null;
  if (p.pending)
    return (
      <Link className={link} to={"/deputies/finance/treasury#" + p.pending}>
        در انتظار تأیید خزانه ←
      </Link>
    );
  if (!banks.length)
    return (
      <Link className={link} to="/deputies/finance/treasury">
        تعریف حساب خزانه
      </Link>
    );
  if (!rate) return <p>نرخی از تاریخ آخرین گردش به بعد ثبت کنید.</p>;
  return (
    <details>
      <summary className={link + " cursor-pointer"}>
        تسویه از طریق خزانه
      </summary>
      <form
        className={grid + " mt-3"}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          if (
            calc &&
            confirm(
              "درخواست تسویه " +
                fa(calc.amount) +
                " تومان با نرخ " +
                rateLabel(rate) +
                " به خزانه برود؟",
            )
          )
            await post("fx", {
              action: "settle",
              id: p.id,
              version: p.history.length,
              units: value,
              rateId: rate.id,
              ...Object.fromEntries(new FormData(f)),
            });
        }}
      >
        <label>
          مبلغ ارزی
          <input
            className={input}
            value={value}
            inputMode="decimal"
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <label>
          نرخ تسویه
          <select
            className={input}
            value={rate.id}
            onChange={(e) => choose(e.target.value)}
          >
            {options(choices)}
          </select>
        </label>
        <label>
          حساب تومانی
          <select name="bank" className={input}>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        {field("ref", "شماره پیگیری")}
        <span>
          {calc && calc.amount && calc.carrying ? (
            <>
              {p.side === "payable" ? "پرداخت" : "دریافت"} {fa(calc.amount)}{" "}
              تومان · ارزش دفتری {fa(calc.carrying)} · {gain(calc.profit)}
            </>
          ) : (
            "مبلغ معتبر تا سقف مانده وارد کنید."
          )}
        </span>
        <button className={btn} disabled={!calc?.amount || !calc.carrying}>
          ارسال به خزانه
        </button>
      </form>
    </details>
  );
}
export function Currency({ model, post }: { model: Model; post: Post }) {
  const [tab, go] = useState(0),
    [filter, select] = useState(""),
    [query, search] = useState(""),
    [rateId, choose] = useState(""),
    [value, change] = useState(""),
    [side, type] = useState<Position["side"]>("receivable"),
    [error, warn] = useState("");
  const data = model.office.fx;
  if (!data) return null;
  const { positions, today, approve, create } = data;
  const rates = [...data.rates].sort((a, b) => b.date.localeCompare(a.date));
  const rate = rates.find((r) => r.id === rateId) || rates[0];
  const units = decimal(value, 4);
  const codes = [...new Set(rates.map((r) => r.code))];
  const shown = positions.filter(
    (p) =>
      (!filter || p.code === filter) &&
      [p.ref, p.party, p.code, labels[p.state]]
        .join(" ")
        .includes(query.trim()),
  );
  const active = shown.filter((p) => p.state === "posted");
  const history = shown
    .flatMap((p) => p.history.map((e) => ({ ...e, p })))
    .sort((a, b) => b.date.localeCompare(a.date));
  const delta: {
    id: string;
    ref: string;
    version: number;
    before: number;
    value: number;
    profit: number;
  }[] = preview(
    positions.filter((p) => p.state === "posted"),
    rate,
  );
  const blocked = delta.some((x) => {
    const p = positions.find((p) => p.id === x.id)!;
    return (
      p.pending ||
      p.history.at(-1)!.date > rate.date ||
      x.value > 1e12 ||
      x.value < 1
    );
  });
  const selector = (
    <label>
      نرخ و تاریخ مؤثر
      <select
        aria-label="نرخ و تاریخ مؤثر"
        className={input}
        value={rate?.id || ""}
        required
        onChange={(e) => choose(e.target.value)}
      >
        {options(rates)}
      </select>
    </label>
  );
  const banks = model.office.cash?.rows.filter((r) => r.kind === "bank") || [];
  function switchTo(i: number) {
    go(i);
    warn("");
    search("");
    select("");
  }
  async function submit(e: FormEvent<HTMLFormElement>, action: string) {
    e.preventDefault();
    const f = e.currentTarget,
      fields = Object.fromEntries(new FormData(f));
    warn("");
    if (action === "rate" && !decimal(String(fields.rate), 4))
      return warn("نرخ مثبت با حداکثر چهار رقم اعشار وارد کنید.");
    if (
      await post("fx", {
        action,
        ...fields,
        ...(action === "new"
          ? { rateId: rate.id, side, units: value }
          : { code: String(fields.code).toUpperCase() }),
      })
    ) {
      f.reset();
      choose("");
      change("");
      switchTo(action === "rate" ? 1 : 0);
    }
  }
  return (
    <details
      id="currency"
      open={location.hash === "#currency" || undefined}
      className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 text-sm"
    >
      <summary className="cursor-pointer font-bold">
        <Coins size={20} className="inline me-2 text-indigo-500" />
        حسابداری ارزی و تسعیر
      </summary>
      <p className="text-xs text-slate-500">
        کل سازمان · نرخ دستی به تومان برای یک واحد ارز · دقت چهار رقم اعشار ·
        ثبت دفتر به نزدیک‌ترین تومان
      </p>
      <div className="flex flex-wrap gap-2">
        {[
          "مانده‌ها",
          "نرخ ارز",
          "ثبت معامله",
          "تسعیر دوره",
          "گردش و نتیجه",
        ].map((t, i) =>
          i === 2 && !create ? null : (
            <button
              type="button"
              className={tab === i ? btn : link + " p-2"}
              key={t}
              onClick={() => switchTo(i)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {(tab === 0 || tab === 4) && (
        <div className={grid}>
          <select
            aria-label="فیلتر ارز"
            className={input}
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">همه ارزها</option>
            {codes.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input
            placeholder="شماره، طرف حساب یا وضعیت"
            className={input}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      )}
      {tab === 0 && (
        <>
          <div className={grid}>
            {Object.entries(fxNames).map(([k, t]) => (
              <div
                key={k}
                className="rounded-xl bg-indigo-50 dark:bg-indigo-950 p-3"
              >
                {t} · تومان
                <b className="block text-lg mt-1">
                  {fa(
                    active
                      .filter((p) => p.side === k)
                      .reduce((s, p) => s + p.book, 0),
                  )}
                </b>
              </div>
            ))}
          </div>
          {codes
            .filter((c) => active.some((p) => p.code === c))
            .map((c) => (
              <div className={row} key={c}>
                <b>{c}</b>
                {Object.entries(fxNames).map(([k, t]) => (
                  <span key={k}>
                    {t}{" "}
                    {fa(
                      active
                        .filter((p) => p.side === k && p.code === c)
                        .reduce((s, p) => s + p.units, 0) / 10000,
                    )}
                  </span>
                ))}
              </div>
            ))}
          {!shown.length && (
            <p>
              معامله‌ای برای نمایش نیست. ابتدا نرخ و سپس معامله را ثبت کنید.
            </p>
          )}
          {shown.map((p) => (
            <article key={p.id} className="space-y-2 break-words">
              <div className={row}>
                <b>
                  {p.ref} · {fxNames[p.side]} · {p.party}
                </b>
                <span>
                  {fa(p.units / 10000)} {p.code} · {fa(p.book)} تومان
                </span>
                <span className="text-indigo-500">{labels[p.state]}</span>
              </div>
              <p className="text-xs">
                تاریخ {fmt(p.date)} · {p.counter} ·{" "}
                {p.side !== "asset" && (
                  <span
                    className={
                      p.state === "posted" && p.due < today
                        ? "text-red-500"
                        : ""
                    }
                  >
                    سررسید {fmt(p.due)} ·{" "}
                  </span>
                )}
                نرخ دفتری{" "}
                {fa((rates.find((r) => r.id === p.rateId)?.value || 0) / 10000)}
              </p>
              {p.state === "draft" && approve && (
                <div className="flex gap-4">
                  {["approve", "reject"].map((a) => (
                    <button
                      key={a}
                      className={a === "approve" ? btn : "text-red-500"}
                      onClick={() => {
                        if (
                          confirm(
                            (a === "approve"
                              ? "صدور سند قطعی "
                              : "رد معامله ") +
                              p.ref +
                              "؟",
                          )
                        )
                          post("fx", { action: a, id: p.id });
                      }}
                    >
                      {a === "approve" ? "تأیید و صدور سند" : "رد"}
                    </button>
                  ))}
                </div>
              )}
              {p.state === "posted" && create && (
                <Settle p={p} rates={rates} banks={banks} post={post} />
              )}
              {!!p.history.length && (
                <button
                  className={link}
                  onClick={() => {
                    switchTo(4);
                    search(p.ref);
                  }}
                >
                  گردش و اسناد
                </button>
              )}
            </article>
          ))}
        </>
      )}
      {tab === 1 && (
        <>
          {approve && (
            <form className={grid} onSubmit={(e) => submit(e, "rate")}>
              <label>
                کد سه حرفی ارز
                <input
                  name="code"
                  className={input + " uppercase"}
                  placeholder="USD"
                  required
                  pattern="[A-Za-z]{3}"
                  maxLength={3}
                />
              </label>
              <label>
                تاریخ نرخ
                <CalendarInput
                  type="date"
                  name="date"
                  required
                  className={input}
                  max={today}
                  defaultValue={today}
                />
              </label>
              {field("rate", "نرخ به تومان")}
              {field("source", "منبع نرخ")}
              <button className={btn}>ثبت نرخ روز</button>
            </form>
          )}
          <p>
            برای هر ارز در هر تاریخ یک نرخ قطعی ثبت می‌شود. قبل از ثبت، واحد و
            منبع را بررسی کنید.
          </p>
          {rates.map((r) => (
            <div key={r.id} className={row}>
              <b>{rateLabel(r)}</b>
              {r.source}
              {create && (
                <button
                  className={link}
                  onClick={() => {
                    choose(r.id);
                    switchTo(2);
                  }}
                >
                  معامله با این نرخ
                </button>
              )}
            </div>
          ))}
        </>
      )}
      {(tab === 2 || tab === 3) && !rate && (
        <p>برای شروع، نرخ ارز تعریف کنید.</p>
      )}
      {tab === 2 && rate && (
        <form className={grid} onSubmit={(e) => submit(e, "new")}>
          {selector}
          <label>
            نوع مانده
            <select
              className={input}
              value={side}
              onChange={(e) => type(e.target.value as Position["side"])}
            >
              {Object.entries(fxNames).map(([k, t]) => (
                <option value={k} key={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {field("ref", "شماره یکتا")}
          {field("party", "طرف حساب / محل نگهداری")}
          <label>
            مبلغ به {rate.code}
            <input
              className={input}
              inputMode="decimal"
              required
              value={value}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          <label>
            معین مقابل
            <input
              className={input}
              required
              name="counter"
              list="fx-accounts"
              placeholder="نام معین در کدینگ"
            />
          </label>
          <datalist id="fx-accounts">
            {model.office.books?.nodes
              .filter((n) => n.active && n.level === 3)
              .map((n) => <option key={n.code} value={n.name} />)}
          </datalist>
          {side === "asset" ? (
            <input type="hidden" name="due" value={rate.date} />
          ) : (
            <label>
              سررسید
              <CalendarInput
                className={input}
                type="date"
                name="due"
                required
                key={rate.id}
                min={rate.date}
                defaultValue={rate.date}
              />
            </label>
          )}
          <div>
            {fxAccounts[side]} · {side === "payable" ? "بستانکار" : "بدهکار"}
            <b className="block">
              {units ? fa(localValue(units, rate.value)) : "—"} تومان
            </b>
          </div>
          <button
            className={btn}
            disabled={!units || !localValue(units, rate.value)}
          >
            ارسال برای تأیید
          </button>
          <p className="lg:col-span-3">
            تاریخ نرخ، تاریخ ثبت مالی است. مانده‌ای که قبلاً در دفتر کل ثبت شده
            دوباره وارد نکنید.
          </p>
        </form>
      )}
      {tab === 3 && rate && (
        <>
          {selector}
          <p>
            همه مانده‌های باز {rate.code} تا {fmt(rate.date)} با نرخ انتخابی
            محاسبه می‌شوند. تسعیر را پیش از تسویه‌های دوره بعد انجام دهید.
          </p>
          {delta.map((x) => (
            <div key={x.id} className={row}>
              <b>{x.ref}</b>
              <span>
                از {fa(x.before)} به {fa(x.value)} تومان
              </span>
              {gain(x.profit)}
            </div>
          ))}
          {delta.length ? (
            <div className={row}>
              نتیجه خالص {gain(delta.reduce((s, x) => s + x.profit, 0))}
              {approve && (
                <button
                  disabled={blocked}
                  className={btn}
                  onClick={() => {
                    if (
                      confirm(
                        "تسعیر قطعی " +
                          fa(delta.length) +
                          " مانده با نرخ " +
                          rateLabel(rate) +
                          "؟",
                      )
                    )
                      post("fx", {
                        action: "mark",
                        rateId: rate.id,
                        versions: delta.map((x) => [x.id, x.version]),
                      });
                  }}
                >
                  ثبت تسعیر
                </button>
              )}
            </div>
          ) : (
            <p>مانده‌ای برای تسعیر با این نرخ وجود ندارد.</p>
          )}
          {blocked && (
            <p role="alert">
              تسویه در انتظار، گردش بعد از تاریخ نرخ یا مبلغ خارج از محدوده مانع
              تسعیر گروهی است.
            </p>
          )}
        </>
      )}
      {tab === 4 && (
        <>
          <div className={row}>
            {["mark", "settle"].map((k) => (
              <span key={k}>
                {k === "mark" ? "تسعیر دوره" : "اختلاف تسویه"} ·{" "}
                {gain(
                  history
                    .filter((h) => h.action === k)
                    .reduce((s, h) => s + h.profit, 0),
                )}
              </span>
            ))}
          </div>
          {history.map((h, i) => (
            <div key={i} className={row}>
              <span>
                {fmt(h.date)} · {labels[h.action]} · {h.p.ref} · {h.p.party}
              </span>
              <span>
                {fa(h.units / 10000)} {h.p.code} × {fa(h.rate / 10000)} ·{" "}
                {fa(h.amount)} تومان
              </span>
              {gain(h.profit)}
              {h.journal && (
                <Link
                  className={link}
                  to={"/deputies/finance/accounting#" + h.journal}
                >
                  سند دفتر کل
                </Link>
              )}
              {h.order && (
                <Link
                  className={link}
                  to={"/deputies/finance/treasury#" + h.order}
                >
                  خزانه · {h.ref}
                </Link>
              )}
            </div>
          ))}
        </>
      )}
    </details>
  );
}
