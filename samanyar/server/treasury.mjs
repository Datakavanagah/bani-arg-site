import {settleFX} from './fx.mjs';
import {attachInvoice} from './trade.mjs';
import { randomUUID } from "node:crypto";
import { can } from "./organization.mjs";
import { closed } from "./books.mjs";
import { postJournal } from "./posting.mjs";

const visible = (u) =>
  u.deputies.includes("finance") &&
  u.role !== "viewer" &&
  can(u, "finance", "read");
const approve = (u) =>
  ["ceo", "unit_manager"].includes(u.role) && can(u, "finance", "approve");
const valid = (s) =>
  typeof s === "string" && s.trim() === s && s.length > 0 && s.length <= 90;
const date = (s) =>
  valid(s) &&
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const amount = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1e12;
const read = (db, org) =>
  db
    .prepare("SELECT data FROM cash_register WHERE org=? ORDER BY rowid DESC")
    .all(org)
    .map((r) => JSON.parse(r.data));
export function cashData(db, u) {
  if (!visible(u)) return;
  return {
    approve: approve(u),
    create: can(u, "finance", "create"),
    rows: read(db, u.org).filter(
      (r) => !r.claim || u.sections.includes("projects"),
    ),
  };
}
export function treasury(app, db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS cash_register(org TEXT,id TEXT,data TEXT,PRIMARY KEY(org,id)) STRICT",
  );
  app.post("/api/cash", (req, res) => {
    const u = res.locals.user,
      org = u.org,
      b = req.body || {},
      at = Date.now();
    if (
      !visible(u) ||
      !(approve(u) || (can(u, "finance", "create") && b.action === "create"))
    )
      return res.sendStatus(403);
    const fail = (status) => {
      throw Object.assign(new Error(), { status });
    };
    db.exec("BEGIN IMMEDIATE");
    try {
      const rows = read(db, org);
      const save = (r) => {
        r.history = [
          ...(r.history || []),
          { actor: u.id, at, action: b.action, state: r.state },
        ];
        db.prepare("INSERT OR REPLACE INTO cash_register VALUES(?,?,?)").run(
          org,
          r.id,
          JSON.stringify(r),
        );
        db.prepare("INSERT INTO events VALUES(?,?,?,?,?)").run(
          org,
          u.id,
          "خزانه " + b.action,
          r.id,
          at,
        );
      };
      const bank = (id) => rows.find((r) => r.kind === "bank" && r.id === id);
      const get = (kind, id) => {
        if (!u.sections.includes("projects")) fail(403);
        if (!valid(id)) fail(400);
        const row = db
          .prepare(
            "SELECT payload FROM project_book WHERE org=? AND kind=? AND id=? AND state='posted'",
          )
          .get(org, kind, id);
        if (!row) fail(404);
        return JSON.parse(row.payload);
      };
      function link(r) {
        const claim = get("claim", r.claim),
          c = get("contract", claim.contract);
        const label = {
          net: "حساب‌های",
          retention: "سپرده",
          insurance: "کسور بیمه",
        }[r.part];
        if (!["net", "retention", "insurance"].includes(r.part)) fail(400);
        const used = rows
          .filter(
            (x) =>
              x.id !== r.id &&
              x.claim === r.claim &&
              x.part === r.part &&
              !["rejected", "cancelled"].includes(x.state),
          )
          .reduce((n, x) => n + x.amount, 0);
        if (used + r.amount > claim[r.part]) fail(409);
        r.party = c.party;
        r.project = c.project;
        r.direction = c.side === "income" ? "دریافت" : "پرداخت";
        r.counter = label + (c.side === "income" ? " دریافتنی" : " پرداختنی");
        r.caption = c.code + " / " + claim.serial + " · " + label;
      }
      function post(r) {
        if (closed(db, org, at)) fail(423);
        if (r.claim) link(r);
        if(r.invoice)attachInvoice(db,u,r,rows,fail);
        const party = bank(r.bank).account;
        const fields = {
          party,
          ref: r.ref,
          direction: r.direction,
          counter: r.counter,
          amount: r.amount / 1e6,
          bankId: r.bank,
          cashId: r.id,
        };
        const row = {
          org,
          id: r.id,
          kind: "treasury",
          title: r.direction + " · " + r.party + " · " + (r.caption || r.ref),
          deadline: r.date,
          project: r.project || "",
          fields: JSON.stringify(fields),
        };
        db.prepare(
          "INSERT INTO operations(id,org,deputy,kind,title,deadline,author,fields,step,version,history,project) VALUES(?,?,'finance','treasury',?,?,?,?,2,1,?,?)",
        ).run(
          row.id,
          org,
          row.title,
          row.deadline,
          u.id,
          row.fields,
          JSON.stringify([{ actor: u.id, at, step: 2, note: r.ref }]),
          row.project,
        );
        if(r.fx)settleFX(db,u,r,party,at,fail);
        else if (!postJournal(db, row, u, at)) fail(424);
        r.state = "posted";
      }
      let r = { id: randomUUID() };
      if (b.action === "bank") {
        if (
          !valid(b.name) ||
          !valid(b.account) ||
          rows.some((x) => x.kind === "bank" && x.name === b.name)
        )
          fail(400);
        Object.assign(r, { kind: "bank", name: b.name, account: b.account });
      } else if (b.action === "attach") {
        const account = bank(b.bank);
        if (!account || !valid(b.id)) fail(400);
        const op = db
          .prepare(
            "SELECT * FROM operations WHERE org=? AND id=? AND deputy='finance' AND kind='treasury' AND step=2",
          )
          .get(org, b.id);
        if (!op) fail(404);
        const f = JSON.parse(op.fields);
        if (
          f.cashId ||
          f.party !== account.account ||
          rows.some(
            (x) =>
              x.id === op.id ||
              (x.bank === b.bank &&
                x.kind === "order" &&
                x.ref === f.ref &&
                !["rejected", "cancelled"].includes(x.state)),
          )
        )
          fail(409);
        const when = JSON.parse(op.history).find((h) => h.step === 2).at;
        r = {
          id: op.id,
          kind: "order",
          bank: b.bank,
          ref: f.ref,
          date: new Intl.DateTimeFormat("sv-SE", {
            timeZone: "Asia/Tehran",
          }).format(when),
          amount: Math.round(f.amount * 1e6),
          direction: f.direction,
          party: op.title,
          state: "posted",
          legacy: true,
        };
      } else if (b.action === "create") {
        const {
          bank: id,
          ref,
          date: when,
          amount: n,
          party,
          counter,
          direction,
          claim,
          part,
          sayad,
          due,
        } = b;
        if (!bank(id) || !valid(ref) || !date(when) || !amount(n)) fail(400);
        if (
          rows.some(
            (x) =>
              x.kind === "order" &&
              !["cancelled", "rejected"].includes(x.state) &&
              ((x.bank === id && x.ref === ref) ||
                (sayad && x.sayad === sayad)),
          )
        )
          fail(409);
        Object.assign(r, {
          kind: "order",
          bank: id,
          ref,
          date: when,
          amount: n,
          state: "draft",
        });
        if(b.invoice!==undefined){
 if(claim||!valid(b.invoice))fail(400);
 r.invoice=b.invoice;attachInvoice(db,u,r,rows,fail);
 }else if (claim) {
          Object.assign(r, { claim, part });
          link(r);
        } else {
          if (
            !valid(party) ||
            !valid(counter) ||
            !["دریافت", "پرداخت"].includes(direction)
          )
            fail(400);
          Object.assign(r, { party, counter, direction });
        }
        if (r.counter === bank(id).account) fail(400);
        if (sayad !== undefined) {
          if (
            typeof sayad !== "string" ||
            !/^\d{16}$/.test(sayad) ||
            !date(due) ||
            due < when
          )
            fail(400);
          Object.assign(r, { sayad, due });
        }
      } else if (b.action === "import") {
        if (
          !bank(b.bank) ||
          !Array.isArray(b.lines) ||
          !b.lines.length ||
          b.lines.length > 500
        )
          fail(400);
        const refs = new Set(
          rows
            .filter(
              (x) =>
                x.kind === "line" && x.state !== "void" && x.bank === b.bank,
            )
            .map((x) => x.ref),
        );
        for (const l of b.lines) {
          if (
            !l ||
            !valid(l.ref) ||
            !date(l.date) ||
            !amount(Math.abs(l.amount)) ||
            typeof l.amount !== "number"
          )
            fail(400);
          if (refs.has(l.ref)) fail(409);
          refs.add(l.ref);
          r = {
            kind: "line",
            id: randomUUID(),
            bank: b.bank,
            ref: l.ref,
            date: l.date,
            amount: l.amount,
            state: "open",
          };
          save(r);
        }
      } else {
        r = rows.find((x) => x.id === b.id);
        if (!r || (r.claim && !u.sections.includes("projects"))) fail(404);
        if (r.kind === "line") {
          if (r.state === "void") fail(409);
          if (b.action === "void" && !r.match) {
            r.state = "void";
          } else if (b.action === "unmatch" && r.match) {
            delete r.match;
            r.state = "open";
          } else if (b.action === "match" && !r.match) {
            const x = rows.find(
              (x) =>
                x.id === b.match &&
                x.kind === "order" &&
                x.state === "posted" &&
                x.bank === r.bank,
            );
            if (
              !x ||
              (x.claim && !u.sections.includes("projects")) ||
              x.amount * (x.direction === "دریافت" ? 1 : -1) !== r.amount ||
              rows.some((l) => l.match === x.id)
            )
              fail(409);
            r.match = x.id;
            r.state = "matched";
          } else fail(409);
        } else if (r.kind === "order") {
          if (r.state === "draft" && b.action === "reject")
            r.state = "rejected";
          else if (r.state === "draft" && b.action === "approve") {
            if (r.sayad) r.state = "held";
            else post(r);
          } else if (r.state === "held" && b.action === "submit")
            r.state = "clearing";
          else if (r.state === "clearing" && b.action === "clear") post(r);
          else if (r.state === "clearing" && b.action === "bounce")
            r.state = "bounced";
          else if (r.state === "bounced" && b.action === "resubmit")
            r.state = "clearing";
          else if (
            ["held", "bounced"].includes(r.state) &&
            b.action === "cancel"
          )
            r.state = "cancelled";
          else fail(409);
        } else fail(400);
      }
      if (b.action !== "import") save(r);
      db.exec("COMMIT");
      res.status(201).json({ id: r.id });
    } catch (e) {
      db.exec("ROLLBACK");
      if (e.status) return res.sendStatus(e.status);
      throw e;
    }
  });
}
