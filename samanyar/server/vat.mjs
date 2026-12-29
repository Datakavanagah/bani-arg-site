import { randomUUID } from "node:crypto";
import { can } from "./organization.mjs";
import { quarter, vatTotals } from "../src/vat.mjs";
import { getChart } from "./chart.mjs";
const date = (t) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(t);
const permitted = (u) =>
  ["ceo", "unit_manager"].includes(u.role) &&
  u.sections.includes("projects") &&
  u.deputies.includes("finance") &&
  can(u, "finance", "read") &&
  can(u, "supply", "approve") &&
  can(u, "payroll", "read");
const text = (s, n = 100) =>
  typeof s === "string" && s.trim() === s && s.length > 0 && s.length <= n;
const entries = (db, org, kind) =>
  db
    .prepare(
      "SELECT data FROM vat_events WHERE org=? AND kind=? ORDER BY rowid DESC",
    )
    .all(org, kind)
    .map((r) => JSON.parse(r.data));
function register(db, org) {
  const docs = db
    .prepare("SELECT data FROM trade_docs WHERE org=? ORDER BY rowid")
    .all(org)
    .map((r) => JSON.parse(r.data));
  const project = (k) =>
    db
      .prepare(
        "SELECT id,payload FROM project_book WHERE org=? AND kind=? AND state='posted' ORDER BY rowid",
      )
      .all(org, k)
      .map((r) => ({ ...JSON.parse(r.payload), id: r.id }));
  const contracts = project("contract");
  const journals = db
    .prepare(
      "SELECT id,fields,history,title FROM operations WHERE org=? AND deputy='finance' AND kind='accounting' AND step=2 ORDER BY rowid",
    )
    .all(org)
    .map((r) => ({
      ...r,
      fields: JSON.parse(r.fields),
      when: date(JSON.parse(r.history).find((h) => h.step === 2).at),
    }))
    .filter((r) => !r.fields.fiscal);
  const chart = getChart(db, org);
  const vatLabel = (sale) => (sale ? "ارزش افزوده فروش" : "ارزش افزوده خرید");
  const lines = new Map(),
    rows = [];
  for (const j of journals) {
    const f = j.fields;
    for (const sale of [true, false]) {
      const label = vatLabel(sale),
        link = chart.links.find((x) => x.label === label);
      const parts = (
        f.lines ?? [
          { account: f.party, debit: Math.round(f.amount * 1e6), credit: 0 },
          { account: f.ref, debit: 0, credit: Math.round(f.amount * 1e6) },
        ]
      ).filter((l) =>
        l.sourceAccount
          ? l.sourceAccount === label
          : l.account === label ||
            (link &&
              l.code === link.code &&
              (l.detail || "") === (link.detail || "")),
      );
      if (!parts.length) continue;
      const tax = parts.reduce(
        (s, l) => s + (sale ? l.credit - l.debit : l.debit - l.credit),
        0,
      );
      lines.set(j.id + "/" + sale, {
        journal: j.id,
        ledger: tax,
        sale,
        date: f.fxDate || f.assetDate || j.when,
        title: j.title,
      });
    }
  }
  function add(row) {
    const key = row.journal + "/" + row.sale;
    const match = lines.get(key);
    const ledger = match?.ledger ?? 0;
    const source = journals.find((j) => j.id === row.journal);
    rows.push({
      ...row,
      ledger,
      mismatch:
        !source ||
        source.fields.source !== row.id ||
        ledger !== row.tax ||
        !row.date ||
        (!!match && match.date !== row.date),
      period: quarter(row.date),
    });
    lines.delete(key);
  }
  for (const d of docs) {
    if (d.quote || d.state !== "posted") continue;
    const sign = d.original ? -1 : 1;
    add({
      id: d.id,
      kind: "trade",
      ref: d.ref,
      party: d.partyName,
      sale: d.sale,
      journal: d.journal,
      date: d.date,
      net: sign * d.net,
      tax: sign * d.vat,
      original: docs.find((x) => x.id === d.original)?.ref,
      tracking: d.tracking,
      status: d.taxStatus,
      rates: d.lines.map((l) => ({
        bp: l.bp,
        net: sign * l.net,
        tax: sign * l.vat,
      })),
    });
  }
  for (const c of project("claim")) {
    const contract = contracts.find((k) => k.id === c.contract),
      journal = journals.find((j) => j.id === c.journal);
    if (!contract || !journal) continue;
    add({
      id: c.id,
      kind: "claim",
      ref: contract.code + " / " + c.serial,
      party: contract.party,
      sale: contract.side === "income",
      journal: c.journal,
      date: journal.when,
      net: c.gross,
      tax: c.tax,
    });
  }
  for (const [key, l] of lines) {
    rows.push({
      ...l,
      id: key,
      kind: "other",
      ref: l.title,
      party: "ثبت دفتر کل",
      net: 0,
      tax: l.ledger,
      period: quarter(l.date),
      mismatch: false,
    });
  }
  const reviews = entries(db, org, "review");
  for (const r of rows) {
    r.review = reviews.find((x) => x.row === r.id);
    if (r.review && r.kind === "other") {
      r.net = r.review.net;
      r.tax = r.review.tax;
    }
    if (
      r.review &&
      r.kind === "trade" &&
      r.sale &&
      r.review.tracking !== (r.tracking || "")
    )
      r.review = undefined;
  }
  return rows.sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  );
}
const signature = (rows) =>
  JSON.stringify(
    rows.map((r) => [
      r.id,
      r.review?.id || "",
      r.net,
      r.tax,
      r.ledger,
      r.tracking || "",
      r.status || "",
    ]),
  );
export function vatData(db, u) {
  if (!permitted(u)) return;
  const rows = register(db, u.org),
    files = entries(db, u.org, "file");
  const periods = [
    ...new Set([
      quarter(Date.now()),
      ...rows.map((r) => r.period),
      ...files.map((f) => f.period),
    ]),
  ]
    .sort()
    .reverse();
  return {
    rows,
    periods,
    approve: can(u, "finance", "approve"),
    files: files.map((f) => ({
      ...f,
      changed:
        signature(f.snapshot) !==
        signature(rows.filter((r) => r.period === f.period)),
    })),
    reviews: entries(db, u.org, "review"),
  };
}
export function vat(app, db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS vat_events(org TEXT,id TEXT,kind TEXT,data TEXT,PRIMARY KEY(org,id)) STRICT",
  );
  app.post("/api/vat", (req, res) => {
    const u = res.locals.user,
      b = req.body || {},
      org = u.org,
      at = Date.now();
    if (!permitted(u) || !can(u, "finance", "approve"))
      return res.sendStatus(403);
    const fail = (status) => {
      throw Object.assign(new Error(), { status });
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      const rows = register(db, org),
        files = entries(db, org, "file");
      const event = { id: randomUUID(), at, actor: u.id, kind: b.action };
      if (b.action === "review") {
        const r = rows.find((x) => x.id === b.row);
        if (!r) fail(404);
        if (r.mismatch || b.previous !== (r.review?.id || "")) fail(409);
        if (!text(b.note, 300)) fail(400);
        const manual = r.kind === "other";
        const net = manual ? b.net : r.net,
          tax = manual ? b.tax : r.tax,
          credit = r.sale ? 0 : b.credit;
        if (
          ![net, tax, credit].every(
            (n) => Number.isSafeInteger(n) && Math.abs(n) <= 1e13,
          ) ||
          Math.abs(credit) > Math.abs(tax) ||
          (credit && Math.sign(credit) !== Math.sign(tax))
        )
          fail(400);
        if (
          manual &&
          ((tax !== 0 && tax !== r.ledger) || (tax === 0 && net !== 0))
        )
          fail(400);
        if (r.sale && r.kind === "trade" && r.status !== "accepted") fail(409);
        Object.assign(event, {
          row: r.id,
          note: b.note,
          net,
          tax,
          credit,
          tracking: r.tracking || "",
        });
      } else if (b.action === "file") {
        const snapshot = rows.filter((r) => r.period === b.period);
        if (!snapshot.length || !text(b.receipt) || !text(b.note, 300))
          fail(400);
        const totals = vatTotals(snapshot);
        const previous = files.find((f) => f.period === b.period);
        if (previous && signature(previous.snapshot) === signature(snapshot))
          fail(409);
        if (
          totals.pending ||
          totals.mismatch ||
          files.some((f) => f.receipt === b.receipt) ||
          b.previous !== (previous?.id || "") ||
          JSON.stringify(b.reviews) !==
            JSON.stringify(snapshot.map((r) => r.review.id))
        )
          fail(409);
        Object.assign(event, {
          snapshot,
          totals,
          period: b.period,
          receipt: b.receipt,
          note: b.note,
          revision: (previous?.revision || 0) + 1,
        });
      } else fail(400);
      db.prepare("INSERT INTO vat_events VALUES(?,?,?,?)").run(
        org,
        event.id,
        event.kind,
        JSON.stringify(event),
      );
      db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
        org,
        u.id,
        "ارزش افزوده · " + event.kind,
        event.id,
        at,
      );
      db.exec("COMMIT");
      res.status(201).json({ id: event.id });
    } catch (e) {
      db.exec("ROLLBACK");
      if (e.status) return res.sendStatus(e.status);
      throw e;
    }
  });
}
