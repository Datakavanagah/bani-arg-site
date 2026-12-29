import { ledger } from "./finance.mjs";
export const labels = {
  date: "تاریخ",
  title: "شرح سند",
  source: "منبع",
  project: "پروژه",
  code: "کد",
  account: "معین",
  detail: "تفصیلی",
  debit: "بدهکار",
  credit: "بستانکار",
  net: "خالص گردش",
  author: "ثبت‌کننده",
  id: "شناسه سند",
};
const sources = {
  trade: "بازرگانی",
  supply: "انبار و اموال",
  treasury: "خزانه",
  payroll: "حقوق",
  fx: "ارز",
  industrial: "تولید",
  claim: "پیمان",
  audit: "اصلاحات",
};
export function reportRows(records, projects) {
  const docs = new Map(records.map((r) => [r.id, r]));
  const names = new Map(projects.map((p) => [p.id, p.title]));
  return ledger(records, "", "").entries.map((l) => {
    const r = docs.get(l.id),
      f = r.fields;
    return {
      ...l,
      net: l.debit - l.credit,
      project: names.get(r.project) || "",
      author: r.author,
      source: f.fiscal ? "عملیات سال مالی" : sources[f.sourceKind] || "دستی",
    };
  });
}
export function selectRows(rows, f, start = f.start, end = f.end) {
  return rows.filter(
    (r) =>
      (!start || r.date >= start) &&
      (!end || r.date <= end) &&
      (!f.source || r.source === f.source) &&
      (!f.project || r.project === f.project) &&
      (!f.account || r.account === f.account) &&
      (!f.min || r.debit + r.credit >= Number(f.min)) &&
      (!f.max || r.debit + r.credit <= Number(f.max)) &&
      (!f.query ||
        [r.title, r.account, r.detail, r.code, r.id, r.author]
          .join(" ")
          .includes(f.query.trim())),
  );
}
export function reconcile(o) {
  const journals = o.records.filter(
    (r) => r.kind === "accounting" && r.step === 2 && r.deputy === "finance",
  );
  const ids = new Map(journals.map((j) => [j.id, j]));
  const checks = [];
  function check(name, ref, expected, actual, id) {
    checks.push({ name, ref, expected, actual, id, ok: actual === expected });
  }
  for (const r of o.records.filter(
    (r) =>
      r.deputy === "finance" &&
      ["treasury", "payroll"].includes(r.kind) &&
      r.step === o.schemas.finance[r.kind].steps.length - 1,
  )) {
    const j = journals.find(
      (j) => j.fields.source === r.id || j.fields.fx?.order === r.id,
    );
    const pay = r.kind === "payroll";
    const line = j?.fields.lines?.find(
      (l) =>
        (l.sourceAccount || l.account) ===
        (pay ? "هزینه حقوق و مزایا" : r.fields.party),
    );
    check(
      pay ? "حقوق ناخالص" : "خزانه",
      r.title,
      pay
        ? r.fields.result.gross
        : Math.round(r.fields.amount * 1e6) *
            (r.fields.direction === "دریافت" ? 1 : -1),
      line ? line.debit - line.credit : null,
      j?.id,
    );
  }
  for (const d of o.trade?.docs || []) {
    if (d.quote || d.state !== "posted") continue;
    const j = ids.get(d.journal),
      l = j?.fields.lines?.find(
        (l) =>
          (l.sourceAccount || l.account) ===
          (d.sale ? "حساب‌های دریافتنی" : "حساب‌های پرداختنی"),
      );
    check(
      "فاکتور",
      d.ref,
      d.total * (d.original ? -1 : 1) * (d.sale ? 1 : -1),
      l ? l.debit - l.credit : null,
      j?.id,
    );
  }
  for (const v of o.vat?.rows || [])
    check("ارزش افزوده", v.ref, v.tax, v.mismatch ? null : v.ledger, v.journal);
  for (const d of o.costing?.claims || [])
    if (d.state === "posted") {
      const j = ids.get(d.journal);
      check(
        "پیمان",
        d.serial,
        d.gross + d.tax,
        j ? Math.round(j.fields.amount * 1e6) : null,
        j?.id,
      );
    }
  for (const d of o.industrial?.docs || [])
    if (d.state === "posted" && d.kind === "order") {
      const j = ids.get(d.journal);
      check(
        "تولید",
        d.ref,
        d.cost,
        j ? j.fields.lines.reduce((n, l) => n + l.debit, 0) : null,
        j?.id,
      );
    }
  if (o.industrial && o.fiscal) {
    const total = ledger(o.records, "", "")
      .entries.filter((l) => (l.sourceAccount || l.account) === "موجودی کالا")
      .reduce((n, l) => n + l.debit - l.credit, 0);
    check(
      "انبار",
      "ارزش کل موجودی",
      o.industrial.lots.reduce((n, l) => n + l.value, 0),
      total,
    );
  }
  return checks;
}
