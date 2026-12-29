import { ledger } from "./finance.mjs";
export const categories = {
  asset: "دارایی‌ها",
  liability: "بدهی‌ها",
  equity: "حقوق مالکانه",
  income: "درآمدها",
  expense: "هزینه‌ها",
};
export const keyFor = (l) => (l.code ? "code:" + l.code : "name:" + l.account);
export function financials(
  records,
  tree,
  year,
  from = year.start,
  to = year.finish,
) {
  const nodes = new Map(tree.nodes.map((n) => [n.code, n]));
  const movements = records.filter(
    (r) => !["transfer", "closing"].includes(r.fields.fiscal),
  );
  const movementsById = new Map(movements.map((r) => [r.id, r]));
  const { entries } = ledger(movements, year.start, to);
  const flows = new Map();
  const rows = new Map(),
    cash = { start: 0, incoming: 0, outgoing: 0 };
  for (const line of entries) {
    const r = movementsById.get(line.id);
    const node =
      nodes.get(line.code) ||
      tree.nodes.find((n) => n.level === 3 && n.name === line.account);
    const parent = nodes.get(node?.parent),
      group = nodes.get(parent?.parent);
    const key = keyFor(node ? { code: node.code } : line),
      id = JSON.stringify([key, line.detail || ""]);
    const category =
      year.mapping[key] ||
      Object.keys(categories).find((k) => categories[k] === group?.name) ||
      "unknown";
    const a = rows.get(id) || {
      key,
      account: node?.name || line.account,
      code: node?.code || "",
      detail: line.detail || "",
      parent: parent?.code || "",
      group: group?.code || "",
      category,
      opening: 0,
      priorD: 0,
      priorC: 0,
      debit: 0,
      credit: 0,
      balance: 0,
      entries: [],
    };
    const diff = line.debit - line.credit;
    const initial = r.fields.fiscal === "opening";
    if (initial) a.opening += diff;
    else if (line.date < from) {
      a.priorD += line.debit;
      a.priorC += line.credit;
    } else {
      a.debit += line.debit;
      a.credit += line.credit;
      a.entries.push(line);
    }
    a.balance += diff;
    rows.set(id, a);
    if (year.cashFlags?.[key] ?? ["بانک", "صندوق"].includes(a.account)) {
      if (initial || line.date < from) cash.start += diff;
      else {
        cash.incoming += line.debit;
        cash.outgoing += line.credit;
        const item = flows.get(line.id) || {
          id: line.id,
          date: line.date,
          title: line.title,
          net: 0,
          kind: year.flows?.[line.id] || "other",
        };
        item.net += diff;
        flows.set(line.id, item);
      }
    }
  }
  const list = [...rows.values()].sort((a, b) => a.code.localeCompare(b.code));
  const sum = (k) =>
    list
      .filter((a) => a.category === k)
      .reduce(
        (s, a) =>
          s +
          (k === "income" || k === "expense" ? a.debit - a.credit : a.balance),
        0,
      );
  const profit = 0 - sum("income") - sum("expense");
  const unknown = list.filter((a) => a.category === "unknown");
  return {
    list,
    cash,
    flows: [...flows.values()].filter((f) => f.net),
    profit,
    unknown,
    asset: sum("asset"),
    liability: 0 - sum("liability"),
    equity: 0 - sum("equity"),
    income: 0 - sum("income"),
    expense: sum("expense"),
    difference: list.reduce((s, a) => s + a.balance, 0),
  };
}
