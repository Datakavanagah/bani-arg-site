import {portion} from './valuation.mjs';
import { randomUUID } from "node:crypto";
import { can } from "./organization.mjs";
import { bind } from "./chart.mjs";
import { closed } from "./books.mjs";
import { stockSnapshot } from "./supply.mjs";
const day = (t) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(t);
const date = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
const text = (v) =>
  typeof v === "string" && v.trim() === v && v.length > 0 && v.length <= 80;
const int = (n, max = 1e12) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const finance = (u) =>
  u.deputies.includes("finance") && can(u, "finance", "read");
const commercial = (u) =>
  u.deputies.includes("commercial") && can(u, "commercial", "read");
const access = (u) =>
  u.role !== "viewer" &&
  can(u, "supply", "read") &&
  ((finance(u) && can(u, "supply", "approve")) ||
    (commercial(u) && can(u, "supply", "edit")));
const approve = (u) =>
  finance(u) &&
  can(u, "finance", "approve") &&
  can(u, "supply", "approve") &&
  ["unit_manager", "ceo"].includes(u.role);
const create = (u) =>
  (finance(u) && can(u, "finance", "create")) ||
  (commercial(u) && can(u, "commercial", "create"));
const read = (db, org) =>
  db
    .prepare("SELECT data FROM trade_docs WHERE org=? ORDER BY rowid DESC")
    .all(org)
    .map((r) => JSON.parse(r.data));
const title = (d) =>
  (d.quote ? "پیش‌فاکتور " : d.original ? "برگشت از " : "فاکتور ") +
  (d.sale ? "فروش" : "خرید") +
  " " +
  d.ref;
const active = (x) => !["rejected", "cancelled"].includes(x.state);
const tax = (net, bp) => Number((BigInt(net) * BigInt(bp) + 5000n) / 10000n);
function balance(d, docs, cash) {
  const returns = docs.filter(
    (x) => x.original === d.id && x.state === "posted",
  );
  const returned = returns.reduce((n, x) => n + x.total, 0);
  const orders = cash.filter((x) => x.invoice === d.id && active(x));
  const signed = (x) => (x.direction === "دریافت" ? x.amount : -x.amount);
  const paid = orders
    .filter((x) => x.state === "posted")
    .reduce((n, x) => n + signed(x), 0);
  const pending = orders
    .filter((x) => x.state !== "posted")
    .reduce((n, x) => n + signed(x), 0);
  const due = (d.sale ? 1 : -1) * (d.total - returned) - paid;
  return { paid, returned, pending, due, remaining: due - pending };
}
export function attachInvoice(db, u, r, cash, fail) {
  if (!access(u)) fail(403);
  const docs = read(db, u.org),
    d = docs.find(
      (x) =>
        x.id === r.invoice && x.state === "posted" && !x.original && !x.quote,
    );
  if (!d) fail(404);
  const { remaining } = balance(
    d,
    docs,
    cash.filter((x) => x.id !== r.id),
  );
  const direction = remaining > 0 ? "دریافت" : "پرداخت";
  if (
    r.amount > Math.abs(remaining) ||
    (r.direction && r.direction !== direction)
  )
    fail(409);
  Object.assign(r, {
    direction,
    party: d.partyName,
    counter: d.sale ? "حساب‌های دریافتنی" : "حساب‌های پرداختنی",
    caption: title(d),
  });
}
export function tradeData(db, u) {
  if (!access(u)) return;
  const { catalog, lots } = stockSnapshot(db, u.org),
    docs = read(db, u.org);
  const cash = db
    .prepare(
      "SELECT data FROM cash_register WHERE org=? AND json_extract(data,'$.invoice') IS NOT NULL",
    )
    .all(u.org)
    .map((x) => JSON.parse(x.data));
  const money = finance(u);
  return {
    today: day(Date.now()),
    create: create(u),
    manage: can(u, "supply", "edit") || approve(u),
    approve: approve(u),
    money,
    catalog: catalog.filter((c) => c.kind !== "asset"),
    lots: lots.filter((l) => !l.life && l.qty > 0),
    docs: docs.map((d) => {
      if (d.state === "posted" && !d.original && !d.quote) {
        d.available = d.lines.map(
          (l, i) =>
            l.qty -
            docs
              .filter((x) => x.original === d.id && active(x))
              .flatMap((x) => x.lines)
              .filter((x) => x.index === i)
              .reduce((n, x) => n + x.qty, 0),
        );
        if (money) d.balance = balance(d, docs, cash);
      }
      return d;
    }),
  };
}
export function trade(app, db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS trade_docs(org TEXT,id TEXT,ref TEXT,data TEXT,PRIMARY KEY(org,id),UNIQUE(org,ref)) STRICT",
  );
  app.post("/api/trade", (req, res) => {
    const u = res.locals.user,
      b = req.body || {},
      org = u.org,
      at = Date.now(),
      today = day(at);
    if (!access(u)) return res.sendStatus(403);
    const fail = (status) => {
      throw Object.assign(new Error(), { status });
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      const { catalog, lots } = stockSnapshot(db, org),
        docs = read(db, org);
      const cat = (id, kind) =>
        catalog.find((c) => c.id === id && c.kind === kind);
      const save = (d) => {
        d.history.push({
          at,
          actor: u.id,
          action: b.action,
          tracking: d.tracking,
          status: d.taxStatus,
        });
        db.prepare(
          "INSERT INTO trade_docs VALUES(?,?,?,?) ON CONFLICT(org,id) DO UPDATE SET data=excluded.data",
        ).run(org, d.id, d.ref, JSON.stringify(d));
      };
      const id = randomUUID();
      let d = docs.find((x) => x.id === b.id);
      if (b.action === "party") {
        if (!can(u, "supply", "edit") && !approve(u)) fail(403);
        if (
          !["vendor", "customer"].includes(b.kind) ||
          !text(b.code) ||
          !text(b.name) ||
          typeof b.detail !== "string" ||
          b.detail.length > 200
        )
          fail(400);
        if (catalog.some((c) => c.kind === b.kind && c.code === b.code))
          fail(409);
        db.prepare("INSERT INTO supply_catalog VALUES(?,?,?,?,?,?,0,0)").run(
          id,
          org,
          b.kind,
          b.code,
          b.name,
          b.detail,
        );
      } else if (["create", "convert", "return"].includes(b.action)) {
        if (!create(u)) fail(403);
        if (!text(b.ref) || !date(b.due)) fail(400);
        if (docs.some((x) => x.ref === b.ref)) fail(409);
        const source = d;
        d = {
          id,
          ref: b.ref,
          due: b.due,
          state: "draft",
          created: today,
          by: u.id,
          history: [],
        };
        if (b.action === "convert") {
          if (
            !source?.quote ||
            source.state !== "posted" ||
            docs.some((x) => x.from === source.id && active(x))
          )
            fail(409);
          Object.assign(d, {
            sale: source.sale,
            party: source.party,
            lines: source.lines,
            from: source.id,
          });
        } else {
          if (!Array.isArray(b.lines) || !b.lines.length || b.lines.length > 50)
            fail(400);
          const seen = new Set();
          if (b.action === "return") {
            if (
              !source ||
              source.state !== "posted" ||
              source.quote ||
              source.original
            )
              fail(409);
            Object.assign(d, {
              sale: source.sale,
              party: source.party,
              original: source.id,
            });
            d.lines = b.lines.map((l) => {
              if (
                !int(l?.index, 49) ||
                seen.has(l.index) ||
                !int(l.qty, 1e7) ||
                !l.qty
              )
                fail(400);
              seen.add(l.index);
              const prior = source.lines[l.index];
              const used = docs
                .filter((x) => x.original === source.id && active(x))
                .flatMap((x) => x.lines)
                .filter((x) => x.index === l.index)
                .reduce((s, x) => s + x.qty, 0);
              if (!prior || used + l.qty > prior.qty) fail(409);
              const unit = prior.price - prior.discount;
              return {
                ...prior,
                returnedCost:portion(prior.costTotal??prior.qty*prior.cost,used+l.qty,prior.qty)-portion(prior.costTotal??prior.qty*prior.cost,used,prior.qty),
                index: l.index,
                qty: l.qty,
                net: unit * l.qty,
                vat:
                  tax(unit * (used + l.qty), prior.bp) -
                  tax(unit * used, prior.bp),
              };
            });
            if (
              docs.some((x) => x.original === source.id && x.state === "draft")
            )
              fail(409);
          } else {
            if (typeof b.sale !== "boolean" || typeof b.quote !== "boolean")
              fail(400);
            Object.assign(d, { sale: b.sale, quote: b.quote, party: b.party });
            d.lines = b.lines.map((l) => {
              if (
                !l ||
                !int(l.qty, 1e7) ||
                !l.qty ||
                !int(l.price) ||
                !int(l.discount) ||
                l.discount >= l.price ||
                !int(l.bp, 10000) ||
                !int(l.price * l.qty)
              )
                fail(400);
              const lot = d.sale
                ? lots.find((x) => x.id === l.lot && !x.life)
                : null;
              if (d.sale && (!lot || lot.qty < l.qty || seen.has(l.lot)))
                fail(409);
              if (lot) seen.add(l.lot);
              const item = cat(lot?.item || l.item, "stock"),
                warehouse = cat(lot?.warehouse || l.warehouse, "warehouse");
              if (!item || !warehouse) fail(400);
              const net = (l.price - l.discount) * l.qty;
              return {
                qty: l.qty,
                price: l.price,
                discount: l.discount,
                bp: l.bp,
                net,
                vat: tax(net, l.bp),
                item: item.id,
                name: item.name,
                code: item.code,
                warehouse: warehouse.id,
                lot: lot?.id,
                cost: lot?.price ?? l.price - l.discount,
              };
            });
          }
        }
        const party = cat(d.party, d.sale ? "customer" : "vendor");
        if (!party) fail(400);
        d.partyName = party.name;
        d.partyCode = party.code;
        d.net = d.lines.reduce((n, l) => n + l.net, 0);
        d.vat = d.lines.reduce((n, l) => n + l.vat, 0);
        d.total = d.net + d.vat;
        if (!int(d.total)) fail(400);
        save(d);
      } else {
        if (!approve(u)) fail(403);
        if (!d) fail(404);
        if (b.action === "track") {
          if (
            !d.sale ||
            d.quote ||
            d.state !== "posted" ||
            !text(b.tracking) ||
            !["sent", "accepted", "failed"].includes(b.status)
          )
            fail(400);
          if (
            d.taxStatus === "accepted" ||
            docs.some((x) => x.id !== d.id && x.tracking === b.tracking)
          )
            fail(409);
          d.tracking = b.tracking;
          d.taxStatus = b.status;
        } else {
          if (!["approve", "reject"].includes(b.action) || d.state !== "draft")
            fail(409);
          d.state = b.action === "approve" ? "posted" : "rejected";
          if (d.state === "posted") {
            d.date = today;
            if (!d.quote) {
              if (closed(db, org, at)) fail(423);
              if (
                d.original &&
                db
                  .prepare(
                    "SELECT 1 FROM cash_register WHERE org=? AND json_extract(data,'$.invoice')=? AND json_extract(data,'$.state') NOT IN ('posted','cancelled','rejected')",
                  )
                  .get(org, d.original)
              )
                fail(409);
              let cost = 0;
              for (const [i, l] of d.lines.entries()) {
                const event = randomUUID(),
                  receipt = "INV-" + d.ref + "-" + (i + 1);
                if (
                  db
                    .prepare(
                      "SELECT 1 FROM supply_events WHERE org=? AND receipt=?",
                    )
                    .get(org, receipt)
                )
                  fail(409);
                const type = d.original
                  ? d.sale
                    ? "saleReturn"
                    : "purchaseReturn"
                  : d.sale
                    ? "sale"
                    : "buy";
                if (type === "buy") l.lot = event;
                else {
                  const lot = lots.find((x) => x.id === l.lot && !x.life);
                  if (
                    !lot ||
                    (!d.original && lot.warehouse !== l.warehouse) ||
                    lot.item !== l.item ||
                    lot.price !== l.cost ||
                    (type !== "saleReturn" && lot.qty < l.qty)
                  )
                    fail(409);
                  l.warehouse = lot.warehouse;
                  lot.qty += type === "saleReturn" ? l.qty : -l.qty;
                }
                let amount = l.qty * l.cost;
                if(type==='saleReturn')amount=l.returnedCost;
                if(type==='sale'||type==='purchaseReturn'){
                 const snap=stockSnapshot(db,org);
                 const physical=snap.lots.find(x=>x.id===l.lot);
                 amount=snap.price(physical,l.qty);
                }
                l.costTotal=amount;
                cost += amount;
                if (!int(cost)) fail(400);
                const movement = {
                  type,
                  item: l.item,
                  qty: l.qty,
                  lot: l.lot,
                  warehouse: l.warehouse,
                  price: l.cost,
                  amount,
                  life: 0,
                  tag: "",
                  invoice: d.id,
                  vendor: d.sale ? "" : d.party,
                };
                db.prepare(
                  "INSERT INTO supply_events VALUES(?,?,?,?,?,?,?)",
                ).run(
                  event,
                  org,
                  "trade:" + event,
                  u.id,
                  at,
                  receipt,
                  JSON.stringify(movement),
                );
              }
              const raw = [],
                sign = d.original ? -1 : 1;
              const add = (account, value) => {
                const n = sign * value;
                if (n)
                  raw.push({
                    account,
                    debit: Math.max(n, 0),
                    credit: Math.max(-n, 0),
                  });
              };
              if (d.sale) {
                add("حساب‌های دریافتنی", d.total);
                add("فروش", -d.net);
                add("ارزش افزوده فروش", -d.vat);
                add("بهای تمام‌شده فروش", cost);
                add("موجودی کالا", -cost);
              } else {
                add("موجودی کالا", cost);
                add("انحراف قیمت خرید",d.net-cost);
                add("ارزش افزوده خرید", d.vat);
                add("حساب‌های پرداختنی", -d.total);
              }
              const lines = bind(db, org, raw, true);
              if (!lines) fail(424);
              const amount = lines.reduce((s, l) => s + l.debit, 0);
              if (amount !== lines.reduce((s, l) => s + l.credit, 0)) fail(409);
              d.journal = randomUUID();
              const fields = {
                party: lines.find((l) => l.debit).account,
                ref: lines.find((l) => l.credit).account,
                amount: amount / 1e6,
                lines,
                source: d.id,
                sourceKind: "trade",
                tradeSales: d.sale ? sign * d.net : 0,
                tradeCost: d.sale ? sign * cost : 0,
              };
              db.prepare(
                "INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,'',?)",
              ).run(
                d.journal,
                org,
                title(d) + " · " + d.partyName,
                today,
                u.id,
                JSON.stringify(fields),
                JSON.stringify([{ actor: u.id, at, step: 2, note: d.ref }]),
                d.id,
              );
            }
          }
        }
        save(d);
      }
      db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
        org,
        u.id,
        "بازرگانی · " + b.action,
        d?.id || id,
        at,
      );
      db.exec("COMMIT");
      res.status(201).json({ id: d?.id || id });
    } catch (e) {
      db.exec("ROLLBACK");
      if (e.status) return res.sendStatus(e.status);
      throw e;
    }
  });
}
