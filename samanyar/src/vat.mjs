const formatter = new Intl.DateTimeFormat("en-US-u-ca-persian", {
  year: "numeric",
  month: "numeric",
  timeZone: "Asia/Tehran",
});
export function quarter(d) {
  const parts = formatter.formatToParts(new Date(d));
  const get = (k) => Number(parts.find((p) => p.type === k).value);
  return get("year") + "-" + Math.ceil(get("month") / 3);
}
export function vatTotals(rows) {
  const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
  const sales = sum((r) => (r.sale ? r.net : 0)),
    buys = sum((r) => (r.sale ? 0 : r.net));
  const output = sum((r) => (r.sale ? r.tax : 0)),
    input = sum((r) => (r.sale ? 0 : r.tax));
  const credit = sum((r) => (!r.sale ? (r.review?.credit ?? 0) : 0));
  const pending = rows.filter((r) => !r.review).length;
  const mismatch = rows.filter((r) => r.mismatch).length;
  const ledgerOut = sum((r) => (r.sale ? r.ledger : 0)),
    ledgerIn = sum((r) => (r.sale ? 0 : r.ledger));
  return {
    sales,
    buys,
    output,
    input,
    credit,
    pending,
    mismatch,
    ledgerOut,
    ledgerIn,
    due: output - credit,
  };
}
