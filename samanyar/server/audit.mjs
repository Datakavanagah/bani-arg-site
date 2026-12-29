import { randomUUID } from "node:crypto";
import { can } from "./organization.mjs";
import { closed } from "./books.mjs";
const allowed = (u) =>
  u.role !== "viewer" &&
  u.deputies.includes("finance") &&
  can(u, "finance", "read");
const manager = (u) =>
  ["ceo", "unit_manager"].includes(u.role) && can(u, "finance", "approve");
const read = (db, org) =>
  db
    .prepare("SELECT data FROM audit_cases WHERE org=? ORDER BY rowid DESC")
    .all(org)
    .map((x) => JSON.parse(x.data));
const notes = (v) =>
  typeof v === "string" && v.trim().length >= 3 && v.length <= 500;
const day = (t) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(t);
function locks(db, org) {
  const ids = new Set();
  for (const x of db
    .prepare(
      "SELECT payload FROM project_book WHERE org=? AND kind='share' AND state!='rejected'",
    )
    .all(org))
    ids.add(JSON.parse(x.payload).journal);
  for (const x of db
    .prepare("SELECT data FROM industrial WHERE org=? AND kind='order'")
    .all(org))
    for (const a of JSON.parse(x.data).allocations || []) ids.add(a.journal);
  return ids;
}
export function auditData(db, u, records) {
  if (!allowed(u)) return;
  const cases = read(db, u.org),
    used = locks(db, u.org),
    seen = new Map(),
    items = [];
  for (const r of records) {
    if (r.kind !== "accounting" || r.deputy !== "finance" || r.step !== 2)
      continue;
    const f = r.fields,
      at = r.history.find((h) => h.step === 2).at;
    const n = Math.round(f.amount * 1e6);
    const lines = f.lines || [
      { account: f.party, debit: n, credit: 0 },
      { account: f.ref, debit: 0, credit: n },
    ];
    const flags = [];
    if (lines.reduce((s, l) => s + l.debit - l.credit, 0) !== 0)
      flags.push("عدم توازن");
    if (lines.some((l) => !l.code)) flags.push("فاقد کد");
    if (!r.origin && r.author === r.history.find((h) => h.step === 2).actor)
      flags.push("تأیید توسط ثبت‌کننده");
    const date = f.fiscal ? r.deadline : f.fxDate || f.assetDate || day(at);
    const item = {
      id: r.id,
      date,
      flags,
      blocked: used.has(r.id)
        ? "تخصیص پروژه یا تولید"
        : r.origin && !f.replacement
          ? "سند سیستمی"
          : closed(db, u.org, at)
            ? "دوره بسته"
            : cases.some((c) => c.target === r.id && c.state !== "rejected")
              ? "درخواست قبلی"
              : "",
    };
    if (!r.origin) {
      const key = JSON.stringify([
        date,
        r.project,
        lines
          .map((l) =>
            JSON.stringify([l.account, l.detail || "", l.debit, l.credit]),
          )
          .sort(),
      ]);
      const other = seen.get(key);
      if (other) {
        flags.push("مشابه");
        if (!other.flags.includes("مشابه")) other.flags.push("مشابه");
      }
      seen.set(key, item);
    }
    items.push(item);
  }
  const visible = new Set(items.map((x) => x.id));
  return {
    items,
    cases: cases.filter((c) => visible.has(c.target)),
    create: can(u, "finance", "create"),
    approve: manager(u),
  };
}
export function auditing(app, db, validate) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS audit_cases(org TEXT,id TEXT,data TEXT,PRIMARY KEY(org,id)) STRICT",
  );
  app.post("/api/audit", (req, res) => {
    const u = res.locals.user,
      org = u.org,
      b = req.body || {},
      at = Date.now();
    if (
      !allowed(u) ||
      !(b.action === "request" ? can(u, "finance", "create") : manager(u))
    )
      return res.sendStatus(403);
    if (!notes(b.note)) return res.sendStatus(400);
    const fail = (status) => {
      throw Object.assign(new Error(), { status });
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      const cases = read(db, org);
      let c = cases.find((x) => x.id === b.id);
      const request = b.action === "request";
      if (!request && !c) fail(404);
      const target = request ? b.target : c.target;
      if (typeof target !== "string") fail(400);
      const r = db
        .prepare(
          "SELECT * FROM operations WHERE org=? AND id=? AND deputy='finance' AND kind='accounting' AND step=2",
        )
        .get(org, target);
      if (!r) fail(404);
      const f = JSON.parse(r.fields);
      if (r.origin && !f.replacement) fail(403);
      if (!request) {
        if (c.state !== "pending") fail(409);
        if (u.id === c.author) fail(403);
        if (!["approve", "reject"].includes(b.action)) fail(400);
        Object.assign(c, {
          reviewer: u.id,
          reviewed: at,
          decision: b.note,
          state: b.action === "reject" ? "rejected" : "approved",
        });
      }
      if (b.action !== "reject") {
        const original = JSON.parse(r.history).find((h) => h.step === 2).at;
        if (closed(db, org, original) || closed(db, org, at)) fail(423);
        if (locks(db, org).has(target)) fail(409);
        if (request) {
          if (cases.some((x) => x.target === target && x.state !== "rejected"))
            fail(409);
          if (!["reverse", "replace"].includes(b.mode)) fail(400);
          c = {
            id: randomUUID(),
            target,
            author: u.id,
            at,
            reason: b.note,
            state: "pending",
            mode: b.mode,
          };
          if (b.mode === "replace") {
            const proposed = validate(org, { lines: b.lines });
            if (!proposed?.lines) fail(400);
            c.lines = proposed.lines;
          }
        } else {
          const n = Math.round(f.amount * 1e6);
          const old = f.lines || [
            { account: f.party, debit: n, credit: 0 },
            { account: f.ref, debit: 0, credit: n },
          ];
          function issue(lines, replacement) {
            const id = randomUUID(),
              title = (replacement ? "اصلاح · " : "برگشت · ") + r.title;
            const fields = {
              lines,
              party: lines.find((l) => l.debit).account,
              ref: lines.find((l) => l.credit).account,
              amount: lines.reduce((s, l) => s + l.debit, 0) / 1e6,
              source: target,
              sourceKind: "audit",
              replacement,
              audit: c.id,
            };
            db.prepare(
              "INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,?,?)",
            ).run(
              id,
              org,
              title,
              day(at),
              c.author,
              JSON.stringify(fields),
              JSON.stringify([{ step: 2, actor: u.id, at, note: c.decision }]),
              r.project,
              "audit:" + target + ":" + replacement,
            );
            return id;
          }
          c.reverse = issue(
            old.map((l) => ({ ...l, debit: l.credit, credit: l.debit })),
            false,
          );
          if (c.lines) {
            const revised = validate(org, { lines: c.lines });
            if (
              !revised ||
              JSON.stringify(revised.lines) !== JSON.stringify(c.lines)
            )
              fail(424);
            c.replacement = issue(c.lines, true);
          }
        }
      }
      db.prepare("INSERT OR REPLACE INTO audit_cases VALUES(?,?,?)").run(
        org,
        c.id,
        JSON.stringify(c),
      );
      db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
        org,
        u.id,
        "حسابرسی · " + b.action,
        c.id,
        at,
      );
      db.exec("COMMIT");
      res.status(201).json({ id: c.id });
    } catch (e) {
      db.exec("ROLLBACK");
      if (e.status) return res.sendStatus(e.status);
      throw e;
    }
  });
}
