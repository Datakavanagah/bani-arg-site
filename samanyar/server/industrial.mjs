import { randomUUID } from "node:crypto";
import { can } from "./organization.mjs";
import { closed } from "./books.mjs";
import { bind } from "./chart.mjs";
import { stockSnapshot } from "./supply.mjs";
import { portion } from "./valuation.mjs";

const visible = (u) =>
  ["ceo", "unit_manager"].includes(u.role) &&
  u.deputies.includes("finance") &&
  can(u, "finance", "read") &&
  can(u, "supply", "approve") &&
  can(u, "payroll", "read");
const num = (n, max = 1e12) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const qty = (n) => num(n, 1e7) && n > 0;
const text = (s) => typeof s === "string" && s.trim() && s.length <= 60;
const rows = (db, org) =>
  db
    .prepare("SELECT data FROM industrial WHERE org=? ORDER BY rowid DESC")
    .all(org)
    .map((x) => JSON.parse(x.data));
const shared = (db, org) =>
  db
    .prepare(
      "SELECT payload FROM project_book WHERE org=? AND kind='share' AND state!='rejected'",
    )
    .all(org)
    .map((x) => JSON.parse(x.payload));
function sources(db, org, records, docs) {
  const salary = new Map(
    records
      .filter((r) => r.kind === "payroll" && r.step === 2)
      .map((r) => [r.id, r.fields.party]),
  );
  const reversed=new Set(db.prepare("SELECT json_extract(data,'$.target') AS target FROM audit_cases WHERE org=? AND json_extract(data,'$.state')!='rejected'").all(org).map(x=>x.target));
  const shares = shared(db, org),
    used = docs.flatMap((d) => d.allocations || []);
  return records
    .filter(
      (r) =>
        r.kind === "accounting" &&
        r.step === 2 &&
        !r.fields.fiscal &&
        !reversed.has(r.id) && r.fields.sourceKind !== "industrial" &&
        !closed(db, org, r.history.find((h) => h.step === 2).at),
    )
    .flatMap((r) =>
      (r.fields.lines || []).flatMap((l, index) => {
        const name = l.sourceAccount || l.account;
        const labor =
          r.fields.sourceKind === "payroll" && name === "هزینه حقوق و مزایا";
        if (
          !l.debit ||
          (!labor &&
            ![
              "هزینه بیمه کارفرما",
              "هزینه استهلاک",
              "هزینه مصرف کالا",
              "سربار تولید",
            ].includes(name)) ||
          shares.some((s) => s.journal === r.id && s.index === index)
        )
          return [];
        const remaining =
          l.debit -
          used
            .filter((a) => a.journal === r.id && a.index === index)
            .reduce((s, a) => s + a.amount, 0);
        return remaining > 0
          ? [
              {
                journal: r.id,
                index,
                title:
                  r.title +
                  (salary.has(r.fields.source)
                    ? " · کد پرسنلی " + salary.get(r.fields.source)
                    : ""),
                labor,
                remaining,
                account: l.account,
                code: l.code,
                detail: l.detail,
              },
            ]
          : [];
      }),
    );
}
export function industrialData(db, u, records) {
  if (!visible(u)) return;
  const docs = rows(db, u.org),
    snap = stockSnapshot(db, u.org);
  return {
    create: can(u, "finance", "create"),
    approve: can(u, "finance", "approve"),
    docs: docs.map(({ layers, ...d }) => d),
    sources: sources(db, u.org, records, docs),
    catalog: snap.catalog.filter((c) =>
      ["stock", "warehouse"].includes(c.kind),
    ),
    lots: snap.lots.filter((l) => !l.life && l.qty),
    seq: snap.events.at(-1)?.seq || 0,
  };
}
export function industrial(app, db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS industrial(org TEXT,id TEXT,kind TEXT,data TEXT,PRIMARY KEY(org,id)) STRICT",
  );
  app.post("/api/industrial", (req, res) => {
    const u = res.locals.user,
      org = u.org,
      b = req.body || {},
      at = Date.now();
    if (
      !visible(u) ||
      !can(
        u,
        "finance",
        ["order", "bom", "count"].includes(b.action) ? "create" : "approve",
      )
    )
      return res.sendStatus(403);
    const fail = (status) => {
      throw Object.assign(new Error(), { status });
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      const docs = rows(db, org),
        snap = stockSnapshot(db, org),
        { catalog, lots, events } = snap;
      const seq = events.at(-1)?.seq || 0;
      const stock = (id) =>
        catalog.some((x) => x.id === id && x.kind === "stock");
      const wh = (id) =>
        catalog.some((x) => x.id === id && x.kind === "warehouse");
      const group = (item, w) =>
        lots.filter((l) => l.item === item && l.warehouse === w && l.qty > 0);
      const total = (item, w) => group(item, w).reduce((n, l) => n + l.qty, 0);
      let d = { id: randomUUID(), by: u.id, at, kind: b.action };
      let counter = 0;
      function movement(type, item, warehouse, n, value, lot) {
        const id = randomUUID(),
          receipt = "IND-" + d.id + "-" + ++counter;
        db.prepare("INSERT INTO supply_events VALUES(?,?,?,?,?,?,?)").run(
          id,
          org,
          "industrial:" + id,
          u.id,
          at,
          receipt,
          JSON.stringify({
            type,
            item,
            warehouse,
            qty: n,
            price: Math.floor(value / n),
            amount: value,
            lot,
            life: 0,
            tag: "",
            order: d.id,
          }),
        );
      }
      function consume(type, item, w, n) {
        if (total(item, w) < n) fail(409);
        let cost = 0;
        for (const lot of group(item, w)) {
          if (!n) break;
          const count = Math.min(n, lot.qty);
          const current = stockSnapshot(db, org);
          const value = current.price(
            current.lots.find((x) => x.id === lot.id),
            count,
          );
          movement(type, item, w, count, value, lot.id);
          cost += value;
          n -= count;
        }
        return cost;
      }
      const raw = [];
      function line(account, n, source) {
        if (n)
          raw.push({
            account,
            debit: Math.max(n, 0),
            credit: Math.max(-n, 0),
            ...(source?.code
              ? { code: source.code, detail: source.detail || "" }
              : {}),
          });
      }
      if (["bom", "order", "count"].includes(b.action)) {
        if (!text(b.ref) || docs.some((x) => x.ref === b.ref.trim())) fail(409);
        d.ref = b.ref.trim();
      }
      if (b.action === "policy") {
        if (!stock(b.item) || !["fifo", "average"].includes(b.method))
          fail(400);
        if (snap.policies.has(b.item) || b.seq !== seq) fail(409);
        Object.assign(d, {
          item: b.item,
          method: b.method,
          after: seq,
          layers: lots
            .filter((l) => l.item === b.item && l.qty)
            .map(({ warehouse, qty, value }) => ({ warehouse, qty, value })),
        });
      } else if (b.action === "bom") {
        if (
          !stock(b.product) ||
          !num(b.labor) ||
          !num(b.overhead) ||
          !Array.isArray(b.parts) ||
          !b.parts.length ||
          b.parts.length > 40
        )
          fail(400);
        const seen = new Set([b.product]);
        const parts = b.parts.map((p) => {
          if (
            !p ||
            !stock(p.item) ||
            seen.has(p.item) ||
            !qty(p.qty) ||
            !num(p.price) ||
            !num(p.qty * p.price)
          )
            fail(400);
          seen.add(p.item);
          return { item: p.item, qty: p.qty, price: p.price };
        });
        const standard = parts.reduce(
          (s, p) => s + p.qty * p.price,
          b.labor + b.overhead,
        );
        if (!num(standard) || !standard) fail(400);
        Object.assign(d, {
          product: b.product,
          parts,
          standard,
          labor: b.labor,
          overhead: b.overhead,
        });
      } else if (b.action === "order") {
        const bom = docs.find((x) => x.kind === "bom" && x.id === b.bom);
        if (
          !bom ||
          !qty(b.qty) ||
          !num(bom.standard * b.qty) ||
          !wh(b.warehouse) ||
          !wh(b.target) ||
          bom.parts.some((p) => !qty(p.qty * b.qty))
        )
          fail(400);
        Object.assign(d, {
          bom: b.bom,
          product: bom.product,
          qty: b.qty,
          warehouse: b.warehouse,
          target: b.target,
          state: "open",
        });
      } else if (b.action === "count") {
        if (
          !stock(b.item) ||
          !wh(b.warehouse) ||
          !num(b.actual, 1e7) ||
          b.seq !== seq
        )
          fail(400);
        const expected = total(b.item, b.warehouse),
          delta = b.actual - expected;
        if (
          !delta ||
          (delta > 0 && (!num(b.price) || !b.price || !num(b.price * delta)))
        )
          fail(400);
        Object.assign(d, {
          state: "open",
          seq,
          expected,
          actual: b.actual,
          delta,
          price: delta > 0 ? b.price : 0,
          item: b.item,
          warehouse: b.warehouse,
        });
      } else {
        d = docs.find(
          (x) => x.id === b.id && ["order", "count"].includes(x.kind),
        );
        if (!d) fail(404);
        if (d.state !== "open") fail(409);
        if (b.action === "cancel") d.state = "cancelled";
        else {
          if (b.action !== "post") fail(400);
          if (closed(db, org, at)) fail(423);
          if (d.kind === "count") {
            if (
              events.some(
                (e) =>
                  e.seq > d.seq &&
                  e.item === d.item &&
                  (e.warehouse === d.warehouse || e.to === d.warehouse),
              )
            )
              fail(409);
            if (d.delta > 0) {
              d.value = d.delta * d.price;
              movement("surplus", d.item, d.warehouse, d.delta, d.value);
              line("موجودی کالا", d.value);
              line("اضافات انبار", -d.value);
            } else {
              d.value = consume("shortage", d.item, d.warehouse, -d.delta);
              line("کسری انبار", d.value);
              line("موجودی کالا", -d.value);
            }
          } else {
            const bom = docs.find((x) => x.id === d.bom);
            if (
              !num(b.good, 1e7) ||
              !num(b.waste, 1e7) ||
              b.good + b.waste !== d.qty ||
              !Array.isArray(b.usage) ||
              b.usage.length !== bom.parts.length ||
              !b.usage.every((qtyValue) => qty(qtyValue)) ||
              !Array.isArray(b.allocations) ||
              b.allocations.length > 80
            )
              fail(400);
            const records = db
              .prepare(
                "SELECT * FROM operations WHERE org=? AND deputy='finance' AND kind='accounting' AND step=2",
              )
              .all(org)
              .map((r) => ({
                ...r,
                fields: JSON.parse(r.fields),
                history: JSON.parse(r.history),
              }));
            const pool = sources(db, org, records, docs);
            let labor = 0,
              overhead = 0;
            const allocations = b.allocations.map((a) => {
              const s = pool.find(
                (x) => x.journal === a?.journal && x.index === a.index,
              );
              if (!s || !num(a.amount) || !a.amount || a.amount > s.remaining)
                fail(409);
              s.remaining -= a.amount;
              if (s.labor) labor += a.amount;
              else overhead += a.amount;
              line(s.account, -a.amount, s);
              return {
                journal: s.journal,
                index: s.index,
                amount: a.amount,
                labor: s.labor,
              };
            });
            const parts = bom.parts.map((p, i) => ({
              ...p,
              actual: b.usage[i],
              cost: consume("consume", p.item, d.warehouse, b.usage[i]),
            }));
            const material = parts.reduce((n, p) => n + p.cost, 0),
              cost = material + labor + overhead;
            if (!num(cost) || !cost) fail(400);
            const wasteCost = portion(cost, b.waste, d.qty),
              value = cost - wasteCost;
            if (b.good) movement("output", d.product, d.target, b.good, value);
            line("موجودی کالا", -material);
            line("موجودی کالا", value);
            line("ضایعات تولید", wasteCost);
            Object.assign(d, {
              good: b.good,
              waste: b.waste,
              wasteCost,
              cost,
              value,
              material,
              labor,
              overhead,
              allocations,
              parts,
              variance: cost - d.qty * bom.standard,
            });
          }
          d.state = "posted";
          if (raw.length) {
            const lines = bind(db, org, raw, true);
            if (!lines) fail(424);
            const amount = lines.reduce((s, l) => s + l.debit, 0);
            if (
              !num(amount) ||
              amount !== lines.reduce((s, l) => s + l.credit, 0)
            )
              fail(409);
            d.journal = randomUUID();
            const fields = {
              party: lines.find((l) => l.debit).account,
              ref: lines.find((l) => l.credit).account,
              amount: amount / 1e6,
              lines,
              source: d.id,
              sourceKind: "industrial",
            };
            const date = new Intl.DateTimeFormat("sv-SE", {
              timeZone: "Asia/Tehran",
            }).format(at);
            db.prepare(
              "INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,'',?)",
            ).run(
              d.journal,
              org,
              (d.kind === "order" ? "تولید " : "انبارگردانی ") + d.ref,
              date,
              u.id,
              JSON.stringify(fields),
              JSON.stringify([{ actor: u.id, at, step: 2, note: d.ref }]),
              d.id,
            );
          }
        }
        d.reviewer = u.id;
        d.reviewed = at;
      }
      db.prepare("INSERT OR REPLACE INTO industrial VALUES(?,?,?,?)").run(
        org,
        d.id,
        d.kind,
        JSON.stringify(d),
      );
      db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
        org,
        u.id,
        "صنعتی · " + b.action,
        d.id,
        at,
      );
      db.exec("COMMIT");
      res.status(201).json({ id: d.id });
    } catch (e) {
      db.exec("ROLLBACK");
      if (e.status) return res.sendStatus(e.status);
      throw e;
    }
  });
}
