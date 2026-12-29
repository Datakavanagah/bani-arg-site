export function portion(value, qty, total) {
  return Number((BigInt(value) * BigInt(qty)) / BigInt(total));
}
const key = (item, warehouse) => item + ":" + warehouse;
export function valuation(db, org, events, lots) {
  const policies = new Map(),
    layers = new Map();
  function add(item, warehouse, qty, value) {
    const k = key(item, warehouse),
      rows = layers.get(k) || [];
    if (policies.get(item).method === "average" && rows.length) {
      rows[0].qty += qty;
      rows[0].value += value;
    } else rows.push({ qty, value });
    layers.set(k, rows);
  }
  function take(item, warehouse, qty, commit = false) {
    const rows = layers.get(key(item, warehouse)) || [];
    let value = 0;
    for (const layer of rows) {
      if (!qty) break;
      const count = Math.min(qty, layer.qty);
      if (!count) continue;
      const part = portion(layer.value, count, layer.qty);
      value += part;
      qty -= count;
      if (commit) {
        layer.qty -= count;
        layer.value -= part;
      }
    }
    if (qty) throw new Error("Inventory layer shortage");
    return value;
  }
  for (const r of db
    .prepare("SELECT data FROM industrial WHERE org=? AND kind='policy'")
    .all(org)) {
    const p = JSON.parse(r.data);
    policies.set(p.item, p);
    for (const l of p.layers) add(p.item, l.warehouse, l.qty, l.value);
  }
  for (const e of events) {
    const p = policies.get(e.item);
    if (!p || e.seq <= p.after) continue;
    if (["buy", "saleReturn", "output", "surplus"].includes(e.type))
      add(e.item, e.warehouse, e.qty, e.amount);
    else if (
      [
        "sale",
        "issue",
        "purchaseReturn",
        "consume",
        "shortage",
        "move",
      ].includes(e.type)
    ) {
      const v = take(e.item, e.warehouse, e.qty, true);
      if (e.type === "move") add(e.item, e.to, e.qty, v);
      else if (v !== e.amount) throw new Error("Inventory valuation mismatch");
    }
  }
  const offset = new Map();
  for (const l of lots) {
    if (l.life || !l.qty || !policies.has(l.item)) continue;
    const k = key(l.item, l.warehouse),
      prior = offset.get(k) || 0;
    l.value =
      take(l.item, l.warehouse, prior + l.qty) -
      take(l.item, l.warehouse, prior);
    l.method = policies.get(l.item).method;
    offset.set(k, prior + l.qty);
  }
  return {
    policies,
    price: (l, n) =>
      policies.has(l.item)
        ? take(l.item, l.warehouse, n)
        : portion(l.value, n, l.qty),
  };
}
