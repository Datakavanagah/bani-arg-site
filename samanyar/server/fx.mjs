import { randomUUID } from "node:crypto";
import { can } from "./organization.mjs";
import { bind } from "./chart.mjs";
import { closed } from "./books.mjs";
import {
  decimal,
  localValue,
  settlement,
  preview,
  fxAccounts,
} from "../src/fx.mjs";
const date = (t) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(t);
const valid = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
const text = (v) =>
  typeof v === "string" && v.trim() === v && v.length && v.length <= 80;
const amount = (v) => Number.isSafeInteger(v) && v > 0 && v <= 1e12;
const read = (db, org) =>
  db
    .prepare("SELECT data FROM fx_entries WHERE org=? ORDER BY rowid DESC")
    .all(org)
    .map((r) => JSON.parse(r.data));
const visible = (u) =>
  u.deputies.includes("finance") &&
  u.role !== "viewer" &&
  can(u, "finance", "read");
const approve = (u) =>
  ["ceo", "unit_manager"].includes(u.role) && can(u, "finance", "approve");
const save = (db, org, p) =>
  db
    .prepare("INSERT OR REPLACE INTO fx_entries VALUES(?,?,?)")
    .run(org, p.id, JSON.stringify(p));
const orders = (db, org) =>
  db
    .prepare(
      "SELECT data FROM cash_register WHERE org=? AND json_extract(data,'$.state')='draft' AND json_extract(data,'$.fx') IS NOT NULL",
    )
    .all(org)
    .map((r) => JSON.parse(r.data));
export function fxData(db, u) {
  if (!visible(u)) return;
  const rows = read(db, u.org),
    pending = orders(db, u.org);
  return {
    today: date(Date.now()),
    create: can(u, "finance", "create"),
    approve: approve(u),
    rates: rows.filter((r) => r.kind === "rate"),
    positions: rows
      .filter((r) => r.kind === "position")
      .map((p) => ({
        ...p,
        pending: pending.find((r) => r.fx.id === p.id)?.id,
      })),
  };
}
function post(db, u, p, event, lines, fail, origin) {
  const org = u.org;
  const signed = (account, value) => {
    if (value) lines.push([account, value]);
  };
  if (event.profit > 0) signed("سود تسعیر ارز", -event.profit);
  if (event.profit < 0) signed("زیان تسعیر ارز", -event.profit);
  if (lines.length) {
    const coded = bind(
      db,
      org,
      lines.map(([account, v]) => ({
        account,
        debit: Math.max(v, 0),
        credit: Math.max(-v, 0),
      })),
      true,
    );
    if (!coded) fail(424);
    const total = coded.reduce((n, l) => n + l.debit, 0);
    if (!amount(total) || total !== coded.reduce((n, l) => n + l.credit, 0))
      fail(400);
    if (
      new Set(coded.map((l) => (l.code || l.account) + "/" + (l.detail || "")))
        .size !== coded.length
    )
      fail(409);
    event.journal = randomUUID();
    const fields = {
      party: coded.find((l) => l.debit).account,
      ref: coded.find((l) => l.credit).account,
      lines: coded,
      amount: total / 1e6,
      source: p.id,
      sourceKind: "fx",
      fxDate: event.date,
      fx: {
        code: p.code,
        units: event.units,
        rate: event.rate,
        profit: event.profit,
        order: origin,
      },
    };
    const title =
      { open: "ثبت ارزی", mark: "تسعیر", settle: "تسویه ارزی" }[event.action] +
      " · " +
      p.code +
      " · " +
      p.ref +
      " · " +
      p.party;
    db.prepare(
      "INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,'',?)",
    ).run(
      event.journal,
      org,
      title,
      event.date,
      u.id,
      JSON.stringify(fields),
      JSON.stringify([{ step: 2, actor: u.id, at: event.at, note: title }]),
      origin || event.journal,
    );
  }
  p.history.push({ ...event, actor: u.id });
  save(db, org, p);
}
export function settleFX(db, u, r, bank, at, fail) {
  const p = read(db, u.org).find(
    (x) => x.id === r.fx.id && x.kind === "position",
  );
  if (
    !approve(u) ||
    !p ||
    p.state !== "posted" ||
    p.history.length !== r.fx.version ||
    p.units < r.fx.units
  )
    fail(409);
  const { units, rate } = r.fx;
  const { amount: cash, carrying, profit } = settlement(p, units, rate);
  const sign = p.side === "payable" ? -1 : 1;
  if (cash !== r.amount || !carrying || (p.units > units && carrying >= p.book))
    fail(409);
  p.units -= units;
  p.book -= carrying;
  if (!p.units) p.state = "settled";
  post(
    db,
    u,
    p,
    {
      action: "settle",
      at,
      date: date(at),
      rate,
      units,
      profit,
      amount: cash,
      carrying,
      order: r.id,
      ref: r.ref,
    },
    [
      [bank, sign * cash],
      [fxAccounts[p.side], -sign * carrying],
    ],
    fail,
    r.id,
  );
}
export function fx(app, db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS fx_entries(org TEXT,id TEXT,data TEXT,PRIMARY KEY(org,id)) STRICT",
  );
  app.post("/api/fx", (req, res) => {
    const u = res.locals.user,
      b = req.body || {},
      org = u.org,
      at = Date.now(),
      today = date(at);
    if (
      !visible(u) ||
      (["new", "settle"].includes(b.action)
        ? !can(u, "finance", "create")
        : !approve(u))
    )
      return res.sendStatus(403);
    const fail = (status) => {
      throw Object.assign(new Error(), { status });
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      const rows = read(db, org),
        rates = rows.filter((x) => x.kind === "rate"),
        positions = rows.filter((x) => x.kind === "position");
      const p = positions.find((x) => x.id === b.id),
        rate = rates.find((x) => x.id === b.rateId),
        pending = orders(db, org);
      let id = randomUUID();
      function open(d) {
        if (closed(db, org, Date.parse(d + "T12:00Z"))) fail(423);
        const first = db
          .prepare("SELECT min(start) AS first FROM fiscal_years WHERE org=?")
          .get(org).first;
        if (first && d < first) fail(409);
      }
      if (b.action === "rate") {
        const value = decimal(b.rate, 4);
        if (
          !value ||
          typeof b.code !== "string" ||
          !/^[A-Z]{3}$/.test(b.code) ||
          ["IRR", "IRT"].includes(b.code) ||
          !text(b.source) ||
          !valid(b.date) ||
          b.date > today
        )
          fail(400);
        if (rates.some((x) => x.code === b.code && x.date === b.date))
          fail(409);
        save(db, org, {
          kind: "rate",
          id,
          code: b.code,
          date: b.date,
          source: b.source,
          value,
          at,
          actor: u.id,
        });
      } else if (b.action === "new") {
        const units = decimal(b.units, 4);
        if (
          !units ||
          !rate ||
          !amount(localValue(units, rate.value)) ||
          !text(b.ref) ||
          !text(b.party) ||
          !text(b.counter) ||
          !Object.hasOwn(fxAccounts, b.side) ||
          typeof b.side !== "string" ||
          Object.values(fxAccounts).includes(b.counter) ||
          !valid(b.due) ||
          b.due < rate.date
        )
          fail(400);
        if (positions.some((x) => x.ref === b.ref)) fail(409);
        open(rate.date);
        save(db, org, {
          kind: "position",
          id,
          ref: b.ref,
          side: b.side,
          party: b.party,
          counter: b.counter,
          due: b.due,
          date: rate.date,
          code: rate.code,
          rateId: rate.id,
          units,
          book: localValue(units, rate.value),
          by: u.id,
          at,
          state: "draft",
          history: [],
        });
      } else if (["approve", "reject"].includes(b.action)) {
        if (!p) fail(404);
        if (p.state !== "draft") fail(409);
        id = p.id;
        if (b.action === "reject") {
          p.state = "rejected";
          p.reviewer = u.id;
          save(db, org, p);
        } else {
          open(p.date);
          const sign = p.side === "payable" ? -1 : 1;
          p.state = "posted";
          post(
            db,
            u,
            p,
            {
              action: "open",
              date: p.date,
              at,
              rate: rates.find((x) => x.id === p.rateId).value,
              profit: 0,
              units: p.units,
              amount: p.book,
            },
            [
              [fxAccounts[p.side], sign * p.book],
              [p.counter, -sign * p.book],
            ],
            fail,
          );
        }
      } else if (b.action === "settle") {
        if (!p) fail(404);
        const units = decimal(b.units, 4);
        if (
          !units ||
          !rate ||
          rate.code !== p.code ||
          !text(b.ref) ||
          !text(b.bank)
        )
          fail(400);
        open(today);
        if (
          p.state !== "posted" ||
          p.units < units ||
          p.history.length !== b.version ||
          pending.some((r) => r.fx.id === p.id) ||
          rate.date < p.history.at(-1).date
        )
          fail(409);
        const orders = db
          .prepare("SELECT data FROM cash_register WHERE org=?")
          .all(org)
          .map((x) => JSON.parse(x.data));
        const bank = orders.find((x) => x.kind === "bank" && x.id === b.bank);
        if (
          !bank ||
          bank.account === fxAccounts[p.side] ||
          orders.some(
            (x) =>
              x.kind === "order" &&
              x.bank === b.bank &&
              x.ref === b.ref &&
              !["rejected", "cancelled"].includes(x.state),
          )
        )
          fail(409);
        const estimate = settlement(p, units, rate.value);
        if (!amount(estimate.amount) || !estimate.carrying) fail(400);
        const order = {
          id,
          kind: "order",
          bank: b.bank,
          ref: b.ref,
          party: p.party,
          counter: fxAccounts[p.side],
          date: today,
          state: "draft",
          direction: p.side === "payable" ? "پرداخت" : "دریافت",
          amount: estimate.amount,
          caption: "تسویه " + p.ref + " · " + units / 10000 + " " + p.code,
          fx: {
            id: p.id,
            units,
            rate: rate.value,
            rateId: rate.id,
            version: b.version,
            profit: estimate.profit,
          },
          history: [{ actor: u.id, at, action: "create", state: "draft" }],
        };
        db.prepare("INSERT INTO cash_register VALUES(?,?,?)").run(
          org,
          id,
          JSON.stringify(order),
        );
      } else if (b.action === "mark") {
        if (!rate) fail(400);
        open(rate.date);
        const active = positions.filter((p) => p.state === "posted");
        const list = preview(active, rate);
        if (
          !list.length ||
          JSON.stringify(list.map((x) => [x.id, x.version])) !==
            JSON.stringify(b.versions)
        )
          fail(409);
        for (const x of list) {
          const p = active.find((p) => p.id === x.id);
          if (
            !amount(x.value) ||
            pending.some((r) => r.fx.id === p.id) ||
            p.history.at(-1).date > rate.date
          )
            fail(409);
          p.book = x.value;
          p.rateId = rate.id;
          const delta = x.profit;
          post(
            db,
            u,
            p,
            {
              action: "mark",
              at,
              date: rate.date,
              units: p.units,
              rate: rate.value,
              amount: x.value,
              profit: delta,
            },
            delta ? [[fxAccounts[p.side], delta]] : [],
            fail,
          );
        }
      } else fail(400);
      db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
        org,
        u.id,
        "ارز · " + b.action,
        id,
        at,
      );
      db.exec("COMMIT");
      res.status(201).json({ id });
    } catch (e) {
      db.exec("ROLLBACK");
      if (e.status) return res.sendStatus(e.status);
      throw e;
    }
  });
}
