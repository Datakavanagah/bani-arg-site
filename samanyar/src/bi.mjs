import { financials } from "./fiscal.mjs";
const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" });
const month = new Intl.DateTimeFormat("fa-IR", {
  month: "long",
  year: "numeric",
  timeZone: "Asia/Tehran",
});
export const tehran = (t) => date.format(t);
export const plus = (d, n) =>
  new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
export function outlook(cash, trade, today, days, collection = 100, fx) {
  const list = [],
    finish = plus(today, days);
  for (const x of cash?.rows || []) {
    if (
      x.kind !== "order" ||
      !["draft", "held", "clearing", "bounced"].includes(x.state)
    )
      continue;
    const due = x.due || x.date,
      amount = x.amount * (x.direction === "دریافت" ? 1 : -1);
    list.push({
      id: x.id,
      due,
      amount,
      title: (x.sayad ? "چک " : "درخواست ") + x.ref + " · " + x.party,
      path: "treasury",
      risk:
        x.state === "bounced"
          ? "برگشتی"
          : x.state === "draft"
            ? "در انتظار تأیید"
            : "",
    });
  }
  for (const p of fx?.positions || []) {
    if (p.state !== "posted" || p.side === "asset") continue;
    const pending = cash?.rows.find((x) => x.id === p.pending);
    const reserved = pending?.fx
      ? Number((BigInt(p.book) * BigInt(pending.fx.units)) / BigInt(p.units))
      : 0;
    if (p.book === reserved) continue;
    list.push({
      id: p.id,
      due: p.due,
      amount: (p.side === "payable" ? -1 : 1) * (p.book - reserved),
      title: p.code + " · " + p.ref + " · " + p.party,
      path: "accounting",
      risk: "ارزش دفتری ارز",
    });
  }
  for (const x of trade?.docs || []) {
    if (!x.balance?.remaining) continue;
    list.push({
      id: x.id,
      due: x.due,
      amount: x.balance.remaining,
      title: "فاکتور " + x.ref + " · " + x.partyName,
      path: "revenue",
      risk: "",
    });
  }
  return list
    .filter((x) => x.due <= finish || x.risk === "برگشتی")
    .sort((a, b) => a.due.localeCompare(b.due))
    .map((x) => ({
      ...x,
      forecast:
        x.risk === "برگشتی" || x.due > finish
          ? 0
          : x.amount > 0
            ? Math.round((x.amount * collection) / 100)
            : x.amount,
    }));
}
export function annualBI(office, year, until) {
  const records = office.records.filter((r) => r.deputy === "finance");
  const summary = financials(records, office.books, year, year.start, until);
  const periods = new Map();
  for (let d = year.start; d <= until; d = plus(d, 1)) {
    const name = month.format(Date.parse(d));
    if (!periods.has(name))
      periods.set(name, { name, income: 0, expense: 0, profit: 0, lines: [] });
  }
  for (const a of summary.list) {
    if (!["income", "expense"].includes(a.category)) continue;
    for (const l of a.entries) {
      const p = periods.get(month.format(Date.parse(l.date)));
      const n = l.credit - l.debit;
      p.lines.push(l);
      p.profit += n;
      if (a.category === "income") p.income += n;
      else p.expense -= n;
    }
  }
  const budgets = records
    .filter(
      (r) =>
        r.kind === "budget" &&
        r.step === office.schemas.finance.budget.steps.length - 1,
    )
    .flatMap((r) => {
      const d = tehran(r.history.find((h) => h.step === r.step).at);
      if (d < year.start || d > until) return [];
      const plan = Math.round(r.fields.amount * 1e6),
        actual = Math.round(r.fields.spent * 1e6);
      return [
        {
          id: r.id,
          name: r.fields.party + " · " + r.title,
          plan,
          actual,
          left: plan - actual,
        },
      ];
    });
  const hasCash = summary.list.some(
    (a) => year.cashFlags?.[a.key] ?? ["بانک", "صندوق"].includes(a.account),
  );
  const cash = hasCash
    ? summary.cash.start + summary.cash.incoming - summary.cash.outgoing
    : null;
  const complete =
    summary.list.length > 0 && !summary.unknown.length && !summary.difference;
  return {
    ...summary,
    complete,
    budgets,
    months: [...periods.values()],
    balance: cash,
    until,
    year,
  };
}
