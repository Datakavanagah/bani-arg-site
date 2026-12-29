import { can } from "./organization.mjs";
import { labels } from "../src/report.mjs";
const allowed = (u) =>
  u.role !== "viewer" &&
  u.deputies.includes("finance") &&
  can(u, "finance", "read");
export function templates(db, u) {
  if (!allowed(u)) return;
  return db
    .prepare(
      "SELECT name,config FROM report_templates WHERE org=? AND owner=? ORDER BY name",
    )
    .all(u.org, u.id)
    .map((r) => ({ name: r.name, config: JSON.parse(r.config) }));
}
export function reports(app, db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS report_templates(org TEXT,owner TEXT,name TEXT,config TEXT,PRIMARY KEY(org,owner,name)) STRICT",
  );
  app.post("/api/report-template", (req, res) => {
    const u = res.locals.user,
      { name, action, config: c } = req.body || {};
    if (!allowed(u)) return res.sendStatus(403);
    if (typeof name !== "string" || !name.trim() || name.length > 60)
      return res.sendStatus(400);
    const args = [u.org, u.id, name.trim()];
    if (action === "delete")
      return res.sendStatus(
        db
          .prepare(
            "DELETE FROM report_templates WHERE org=? AND owner=? AND name=?",
          )
          .run(...args).changes
          ? 204
          : 404,
      );
    const keys = [
      "query",
      "account",
      "project",
      "source",
      "start",
      "end",
      "min",
      "max",
      "from",
      "to",
    ];
    if (
      action !== "save" ||
      !c ||
      !Array.isArray(c.columns) ||
      !c.columns.length ||
      new Set(c.columns).size !== c.columns.length ||
      c.columns.some(
        (k) => typeof k !== "string" || !Object.hasOwn(labels, k),
      ) ||
      keys.some((k) => typeof c[k] !== "string" || c[k].length > 200) ||
      Object.keys(c).some((k) => !keys.includes(k) && k !== "columns")
    )
      return res.sendStatus(400);
    db.prepare("INSERT OR REPLACE INTO report_templates VALUES(?,?,?,?)").run(
      ...args,
      JSON.stringify(c),
    );
    res.sendStatus(204);
  });
}
