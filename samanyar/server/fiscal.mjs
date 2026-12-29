import { randomUUID } from "node:crypto";
import { can } from "./organization.mjs";
import { bind, getChart } from "./chart.mjs";
import { financials, categories } from "../src/fiscal.mjs";

const day = (t) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tehran" }).format(t);
const valid = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
const permitted = (u) =>
  ["ceo", "unit_manager"].includes(u.role) &&
  u.deputies.includes("finance") &&
  can(u, "finance", "read") &&
  can(u, "payroll", "read");
const years = (db, org) =>
  db
    .prepare("SELECT data FROM fiscal_years WHERE org=? ORDER BY start")
    .all(org)
    .map((r) => JSON.parse(r.data));
export function fiscalData(db, u) {
  if (permitted(u))
    return { years: years(db, u.org), manage: can(u, "finance", "approve") };
}
export function fiscal(app, db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS fiscal_years(org TEXT,start TEXT,finish TEXT,locked INTEGER,data TEXT,PRIMARY KEY(org,start)) STRICT",
  );
  app.post("/api/fiscal", (req, res) => {
    const u = res.locals.user,
      org = u.org,
      b = req.body || {},
      at = Date.now();
    if (!permitted(u) || !can(u, "finance", "approve"))
      return res.sendStatus(403);
    const fail = (status) => {
      throw Object.assign(new Error(), { status });
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      const all = years(db, org),
        i = all.findIndex((y) => y.start === b.start),
        y = all[i],
        next = all[i + 1];
      const save = (v) =>
        db
          .prepare("INSERT OR REPLACE INTO fiscal_years VALUES(?,?,?,?,?)")
          .run(org, v.start, v.finish, Number(v.locked), JSON.stringify(v));
      const tree = getChart(db, org);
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
      const locked = (d) =>
        db
          .prepare(
            "SELECT 1 FROM book_locks WHERE org=? AND active=1 AND start<=? AND finish>=?",
          )
          .get(org, d, d);
      function issue(year, fiscal, lines) {
        if (!lines.length) return;
        const date = fiscal === "opening" ? year.start : year.finish;
        if (locked(date)) fail(423);
        const coded = bind(db, org, lines, true);
        if (!coded) fail(424);
        const debit = coded.reduce((n, l) => n + l.debit, 0);
        if (
          !Number.isSafeInteger(debit) ||
          debit <= 0 ||
          debit !== coded.reduce((n, l) => n + l.credit, 0)
        )
          fail(400);
        const id = randomUUID(),
          title =
            {
              opening: "افتتاحیه",
              transfer: "بستن حساب‌های موقت",
              closing: "اختتامیه",
            }[fiscal] +
            " · " +
            year.name;
        const fields = {
          fiscal,
          lines: coded,
          amount: debit / 1e6,
          party: coded.find((l) => l.debit).account,
          ref: coded.find((l) => l.credit).account,
        };
        db.prepare(
          "INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project,origin) VALUES(?,?,'finance','accounting',?,?,?,?,2,1,?,'',?)",
        ).run(
          id,
          org,
          title,
          date,
          u.id,
          JSON.stringify(fields),
          JSON.stringify([{ step: 2, actor: u.id, at, note: title }]),
          "fiscal:" + year.start + ":" + fiscal,
        );
        year[fiscal] = id;
      }
      const line = (a, v) => ({
        account: a.account,
        ...(a.code ? { code: a.code } : {}),
        detail: a.detail || "",
        debit: Math.max(v, 0),
        credit: Math.max(-v, 0),
      });
      if (b.action === "create") {
        const { start, finish, name } = b;
        if (
          !valid(start) ||
          !valid(finish) ||
          finish < start ||
          Date.parse(finish) - Date.parse(start) > 365 * 86400000 ||
          typeof name !== "string" ||
          !name.trim() ||
          name.length > 60
        )
          fail(400);
        if (
          all.some((v) => v.name === name.trim()) ||
          (all.length &&
            Date.parse(start) !== Date.parse(all.at(-1).finish) + 86400000)
        )
          fail(409);
        if (
          !all.length &&
          records.some(
            (r) => (r.fields.assetDate||r.fields.fxDate||day(r.history.find((h) => h.step === 2).at)) < start,
          )
        )
          fail(409);
        save({
          start,
          finish,
          name: name.trim(),
          mapping: {},
          cashFlags: {},
          flows: {},
          locked: false,
        });
      } else {
        if (!y) fail(404);
        if (y.locked) fail(423);
        const report = financials(records, tree, y);
        if (b.action === "classify") {
          if (
            !report.list.some((a) => a.key === b.key) ||
            typeof b.category !== "string" ||
            !Object.hasOwn(categories, b.category)
          )
            fail(400);
          if (
            report.list.some((a) => a.key === b.key && a.opening) &&
            ["income", "expense"].includes(b.category)
          )
            fail(400);
          y.mapping[b.key] = b.category;
          if (b.cash === true && b.category !== "asset") fail(400);
          y.cashFlags[b.key] = b.cash === true;
        } else if (b.action === "flow") {
          if (
            !report.flows.some((f) => f.id === b.id) ||
            !["operating", "investing", "financing", "other"].includes(b.kind)
          )
            fail(400);
          y.flows[b.id] = b.kind;
        } else if (b.action === "opening") {
          if (i !== 0 || y.opening) fail(409);
          if (
            !Array.isArray(b.lines) ||
            b.lines.length < 2 ||
            b.lines.length > 500
          )
            fail(400);
          const seen = new Set();
          const lines = b.lines.map((l) => {
            const n = tree.nodes.find(
              (n) => n.level === 3 && n.code === l?.code,
            );
            if (
              !n ||
              typeof l.detail !== "string" ||
              !Number.isSafeInteger(l.balance) ||
              !l.balance ||
              seen.has(l.code + ":" + l.detail)
            )
              fail(400);
            seen.add(l.code + ":" + l.detail);
            return line(
              { account: n.name, code: n.code, detail: l.detail },
              l.balance,
            );
          });
          const trial = financials(
            [
              {
                id: "initial",
                kind: "accounting",
                deputy: "finance",
                step: 2,
                deadline: y.start,
                history: [{ step: 2, at }],
                fields: { lines, fiscal: "opening" },
              },
            ],
            tree,
            y,
          );
          if (
            trial.list.some(
              (a) => !["asset", "liability", "equity"].includes(a.category),
            )
          )
            fail(400);
          issue(y, "opening", lines);
        } else if (b.action === "close") {
          if (
            !next ||
            next.opening ||
            (i > 0 && !all[i - 1].locked) ||
            day(at) <= y.finish
          )
            fail(409);
          if (
            report.unknown.length ||
            report.difference ||
            !report.list.length ||
            report.profit !== b.profit
          )
            fail(409);
          const { list, profit } = report;
          const permanent = list
            .filter((a) => !["expense", "income"].includes(a.category))
            .map((a) => ({ ...a }));
          const temporary = list
            .filter(
              (a) => ["expense", "income"].includes(a.category) && a.balance,
            )
            .map((a) => line(a, -a.balance));
          if (profit) {
            const n = tree.nodes.find(
              (n) => n.level === 3 && n.active && n.code === b.equity,
            );
            if (!n) fail(400);
            const parent = tree.nodes.find((x) => x.code === n.parent);
            const group = tree.nodes.find((x) => x.code === parent?.parent);
            if (
              (y.mapping["code:" + n.code] ||
                (group?.name === categories.equity ? "equity" : "")) !==
              "equity"
            )
              fail(400);
            const a = { code: n.code, account: n.name, detail: "" };
            temporary.push(line(a, -profit));
            const prior = permanent.find((p) => p.code === a.code && !p.detail);
            if (prior) prior.balance -= profit;
            else permanent.push({ ...a, balance: -profit });
          }
          const balances = permanent.filter((a) => a.balance);
          issue(y, "transfer", temporary);
          issue(
            y,
            "closing",
            balances.map((a) => line(a, -a.balance)),
          );
          issue(
            next,
            "opening",
            balances.map((a) => line(a, a.balance)),
          );
          next.mapping = { ...y.mapping, ...next.mapping };
          next.cashFlags = { ...y.cashFlags, ...next.cashFlags };
          save(next);
          Object.assign(y, {
            locked: true,
            closedAt: at,
            actor: u.id,
            profit,
            equity: b.equity || "",
          });
        } else fail(400);
        save(y);
      }
      db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
        org,
        u.id,
        "سال مالی · " + b.action,
        b.start,
        at,
      );
      db.exec("COMMIT");
      res.sendStatus(204);
    } catch (e) {
      db.exec("ROLLBACK");
      if (e.status) return res.sendStatus(e.status);
      throw e;
    }
  });
}
