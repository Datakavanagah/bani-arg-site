import { useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardCheck } from "lucide-react";
import { Journal } from "./Finance";
import type { Model } from "./Office";
type Line = { account: string; detail?: string; debit: number; credit: number };
type Case = {
  id: string;
  target: string;
  author: string;
  at: number;
  reason: string;
  mode: string;
  lines?: Line[];
  state: string;
  reviewed?: number;
  reviewer?: string;
  decision?: string;
  reverse?: string;
  replacement?: string;
};
export type AuditData = {
  create: boolean;
  approve: boolean;
  items: { id: string; date: string; flags: string[]; blocked: string }[];
  cases: Case[];
};
const fa = (n: number) => n.toLocaleString("fa-IR");
const date = (v: number | string) => new Date(v).toLocaleDateString("fa-IR");
const input =
  "w-full min-w-0 bg-slate-50 border rounded-xl border-slate-200 p-2 dark:bg-slate-950 dark:border-slate-700";
const btn = "rounded-xl brand-btn px-4 py-2 text-white";
const row =
  "flex flex-wrap gap-3 justify-between items-center py-3 border-t dark:border-slate-700";
const link = "font-semibold text-indigo-500";
const url = "/deputies/finance/accounting#";
const states: Record<string, string> = {
  pending: "منتظر بررسی",
  approved: "تأیید شده",
  rejected: "رد شده",
};
const lines = (list: Line[]) =>
  list.map((l, i) => (
    <div className={row} key={i}>
      {l.account} {l.detail} · {l.debit ? "بدهکار" : "بستانکار"}{" "}
      {fa(l.debit || l.credit)}
    </div>
  ));
export function Audit({
  model,
  post,
}: {
  model: Model;
  post: (url: string, b: object) => Promise<boolean>;
}) {
  const [tab, go] = useState(0),
    [filter, set] = useState(""),
    [query, search] = useState(""),
    [opened, pick] = useState(""),
    [mode, choose] = useState("reverse");
  const data = model.office.audit;
  if (!data) return null;
  const records = new Map(model.office.records.map((r) => [r.id, r]));
  const pending = data.cases.filter((c) => c.state === "pending");
  const list = data.items.filter(
    (i) =>
      (!filter ||
        i.flags.includes(filter) ||
        (filter === "free" && !i.blocked)) &&
      [i.date, date(i.date), date(i.date).replace(/[۰-۹]/g,d=>String(d.charCodeAt(0)-1776)), records.get(i.id)?.title, records.get(i.id)?.author, i.id]
        .join(" ")
        .includes(query.trim()),
  );
  function change(i: number) {
    go(i);
    pick("");
    choose("reverse");
  }
  const note = (
    <textarea
      required
      minLength={3}
      maxLength={500}
      name="note"
      className={input}
      placeholder="شرح و مستند تصمیم"
    />
  );
  return (
    <details
      id="audit"
      open={location.hash === "#audit" || undefined}
      className="space-y-4 rounded-2xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-700 text-sm"
    >
      <summary className="cursor-pointer font-bold">
        <ClipboardCheck className="inline me-2 text-indigo-500" size={20} />
        حسابرسی داخلی و اصلاح اسناد · {fa(pending.length)} در انتظار
      </summary>
      <p className="text-xs leading-6">
        همه اسناد قطعی مجاز · تومان · هشدارها برای بررسی هستند. تشابه بر اساس
        روز، پروژه و ردیف‌های یکسان سند دستی بررسی می‌شود.
      </p>
      <div className="flex flex-wrap gap-3">
        {["کنترل اسناد", "صف تأیید", "سوابق تصمیم‌ها"].map((t, i) => (
          <button
            type="button"
            className={tab === i ? btn : link}
            key={t}
            onClick={() => change(i)}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              className={input}
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="عنوان، ثبت‌کننده یا تاریخ شمسی"
            />
            <select
              className={input}
              value={filter}
              onChange={(e) => set(e.target.value)}
            >
              <option value="">همه اسناد ({fa(data.items.length)})</option>
              <option value="free">قابل درخواست</option>
              {["عدم توازن", "مشابه", "فاقد کد", "تأیید توسط ثبت‌کننده"].map(
                (t) => (
                  <option key={t} value={t}>
                    {t} (
                    {fa(data.items.filter((x) => x.flags.includes(t)).length)})
                  </option>
                ),
              )}
            </select>
          </div>
          {!list.length && <p>سندی برای نمایش وجود ندارد.</p>}
          <div className="max-h-[36rem] overflow-auto">
            {list.map((i) => {
              const r = records.get(i.id)!;
              return (
                <article key={i.id} className="space-y-2">
                  <div className={row}>
                    <button
                      type="button"
                      className={link}
                      onClick={() => {
                        pick(i.id === opened ? "" : i.id);
                        choose("reverse");
                      }}
                    >
                      {date(i.date)} · {r.title}
                    </button>
                    <span>{fa(Math.round(r.fields.amount * 1e6))}</span>
                    <span className="text-amber-600 text-xs">
                      {i.flags.join(" · ")}
                    </span>
                    <span>{i.blocked}</span>
                  </div>
                  {opened === i.id && (
                    <>
                      <Link className={link} to={url + i.id}>
                        مشاهده سند اصلی
                      </Link>
                      {r.history.map((h, j) => (
                        <p key={j} className="text-xs">
                          {new Date(h.at).toLocaleString("fa-IR")} · {h.actor} ·{" "}
                          {
                            model.office.schemas.finance.accounting.steps[
                              h.step
                            ]
                          }{" "}
                          · {h.note}
                        </p>
                      ))}
                      {data.create && !i.blocked && (
                        <form
                          className="space-y-3 pb-3"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const fd = new FormData(e.currentTarget);
                            if (
                              await post("audit", {
                                action: "request",
                                target: i.id,
                                mode,
                                note: fd.get("note"),
                                lines:
                                  mode === "replace"
                                    ? JSON.parse(String(fd.get("lines")))
                                    : undefined,
                              })
                            )
                              change(1);
                          }}
                        >
                          <select
                            className={input}
                            value={mode}
                            onChange={(e) => choose(e.target.value)}
                          >
                            <option value="reverse">برگشت کامل</option>
                            <option value="replace">
                              برگشت و صدور سند جایگزین
                            </option>
                          </select>
                          {mode === "replace" && (
                            <Journal row={r} model={model} />
                          )}
                          {note}
                          <p>
                            تأیید با مدیر مجاز دیگری است. ثبت جدید به تاریخ
                            تأیید انجام می‌شود.
                          </p>
                          <button className={btn}>ارسال درخواست اصلاح</button>
                        </form>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {!(
            tab === 1
              ? pending
              : data.cases.filter((c) => c.state !== "pending")
          ).length && <p>درخواستی در این فهرست نیست.</p>}
          {data.cases
            .filter((c) => (c.state === "pending") === (tab === 1))
            .map((c) => {
              const r = records.get(c.target)!;
              return (
                <article key={c.id} className="space-y-3">
                  <div className={row}>
                    <Link className={link} to={url + c.target}>
                      {r.title}
                    </Link>
                    <b>{c.lines ? "اصلاح و جایگزینی" : "برگشت کامل"}</b>
                    {states[c.state]}
                  </div>
                  <p>
                    {date(c.at)} · {c.author} · {c.reason}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      مبنای برگشت
                      {lines(
                        r.fields.lines || [
                          {
                            account: r.fields.party,
                            debit: Math.round(r.fields.amount * 1e6),
                            credit: 0,
                          },
                          {
                            account: r.fields.ref,
                            debit: 0,
                            credit: Math.round(r.fields.amount * 1e6),
                          },
                        ],
                      )}
                    </div>
                    {c.lines && <div>جایگزین پیشنهادی{lines(c.lines)}</div>}
                  </div>
                  {c.reviewed ? (
                    <>
                      <p>
                        {date(c.reviewed)} · {c.reviewer} · {c.decision}
                      </p>
                      <div className={row}>
                        {c.reverse && (
                          <Link className={link} to={url + c.reverse}>
                            سند برگشت
                          </Link>
                        )}
                        {c.replacement && (
                          <Link className={link} to={url + c.replacement}>
                            سند جایگزین
                          </Link>
                        )}
                      </div>
                    </>
                  ) : c.author === model.user.id ? (
                    <p>در انتظار تصمیم تأییدکننده دیگری</p>
                  ) : (
                    data.approve && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          const action = (
                            (e.nativeEvent as SubmitEvent)
                              .submitter as HTMLButtonElement
                          )?.value;
                          if (
                            action &&
                            confirm(
                              action === "approve"
                                ? "اسناد قطعی در دفتر ثبت شوند؟"
                                : "درخواست رد شود؟",
                            )
                          )
                            await post("audit", {
                              action,
                              id: c.id,
                              note: new FormData(e.currentTarget).get("note"),
                            });
                        }}
                      >
                        {note}
                        <div className={row}>
                          <button value="approve" className={btn}>
                            تأیید و ثبت قطعی
                          </button>
                          <button value="reject" className="text-red-500">
                            رد درخواست
                          </button>
                        </div>
                      </form>
                    )
                  )}
                </article>
              );
            })}
        </>
      )}
    </details>
  );
}
