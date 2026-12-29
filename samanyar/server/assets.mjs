import {
  methods,
  period,
  due,
  depreciation,
  nextMonth,
  firstMonth,
} from "../src/assets.mjs";
import { can } from "./organization.mjs";
export const allowedAsset = (u) =>
  u.deputies.includes("finance") &&
  can(u, "finance", "approve") &&
  can(u, "supply", "approve");
export const advanced = ["plan", "batch", "service", "improve", "dispose"];
const month = (s) =>
  typeof s === "string" && /^14\d\d\/(0[1-9]|1[0-2])$/.test(s);
const valid = (d) =>
  typeof d === "string" &&
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
const money = (v) => Number.isSafeInteger(v) && v > 0 && v <= 1e11;
export function assetRequest(b, d, l, lots, add) {
  if (b.type === "plan") {
    if (
      !Object.hasOwn(methods, b.method) ||
      typeof b.method !== "string" ||
      !Number.isInteger(b.residual) ||
      b.residual < 0 ||
      b.residual >= l.book ||
      !Number.isInteger(b.remaining) ||
      b.remaining < 1 ||
      b.remaining > 1200 ||
      !month(b.start) ||
      (l.ref && b.start !== firstMonth(l, b.start)) ||
      (!l.ref && b.start < period(l.acquired))
    )
      return false;
    if (
      b.method === "declining" &&
      (!Number.isInteger(b.rate) || b.rate < 1 || b.rate > 10000)
    )
      return false;
    Object.assign(d, {
      method: b.method,
      residual: b.residual,
      start: b.start,
      life: l.months + b.remaining,
      rate: b.method === "declining" ? b.rate : 0,
    });
    add("روش", methods[b.method]);
    add("ارزش اسقاط", b.residual);
    add("ماه باقیمانده", b.remaining);
    add("شروع", b.start);
    if (d.rate) add("درصد سالانه", d.rate / 100);
  } else if (b.type === "batch") {
    if (
      !month(b.ref) ||
      b.ref > period(Date.now()) ||
      !Array.isArray(b.ids) ||
      b.ids[0] !== l.id ||
      !b.ids.length ||
      b.ids.length > 100 ||
      new Set(b.ids).size !== b.ids.length
    )
      return false;
    const items = [];
    for (const id of b.ids) {
      const a = lots.find((x) => x.id === id);
      if (!a || !due(a, b.ref) || (!a.ref && b.ref < period(a.acquired)))
        return false;
      items.push({
        lot: a.id,
        version: a.version,
        tag: a.tag,
        amount: depreciation(a),
      });
    }
    Object.assign(d, {
      items,
      qty: items.length,
      ref: b.ref,
      amount: items.reduce((n, x) => n + x.amount, 0),
    });
    add("دوره", d.ref);
    for (const x of items) add("پلاک " + x.tag, x.amount);
  } else {
    if (!money(b.amount)) return false;
    d.amount = b.amount;
    if (b.type === "dispose") {
      if (
        typeof b.buyer !== "string" ||
        !b.buyer.trim() ||
        b.buyer.length > 100
      )
        return false;
      d.buyer = b.buyer.trim();
      d.book = l.book;
      d.gain = b.amount - l.book;
      add("خریدار", d.buyer);
      add("سود یا زیان", d.gain);
    } else if (b.type === "improve") {
      if (
        l.ref &&
        firstMonth(l, period(Date.now())) < period(Date.now()) &&
        l.months < l.life &&
        l.method !== "none" &&
        l.book > (l.residual || 0)
      )
        return false;
      if (
        !Number.isInteger(b.extra) ||
        b.extra < 0 ||
        l.life + b.extra <= l.months ||
        l.life + b.extra - l.months > 1200 ||
        l.price + b.amount > 1e12
      )
        return false;
      d.extra = b.extra;
      add("افزایش عمر به ماه", b.extra);
    } else if (b.type === "service") {
      if (!valid(b.next)) return false;
      d.next = b.next;
      add("سرویس بعدی", b.next);
    } else return false;
    add("مبلغ", b.amount);
  }
  return true;
}
export function assetLines(d, line) {
  if (d.type === "batch") {
    line("هزینه استهلاک", d.amount, 0);
    line("استهلاک انباشته", 0, d.amount);
  } else if (d.type === "improve" || d.type === "service") {
    line(d.type === "improve" ? "دارایی ثابت" : "هزینه تعمیرات", d.amount, 0);
    line("حساب‌های پرداختنی", 0, d.amount);
  } else if (d.type === "dispose") {
    line("حساب‌های دریافتنی", d.amount, 0);
    line("استهلاک انباشته", d.price - d.book, 0);
    if (d.gain < 0) line("زیان فروش دارایی", -d.gain, 0);
    line("دارایی ثابت", 0, d.price);
    if (d.gain > 0) line("سود فروش دارایی", 0, d.gain);
  }
}
export function replayAsset(l, e) {
  if (e.type === "plan")
    Object.assign(l, {
      method: e.method,
      residual: e.residual,
      rate: e.rate,
      life: e.life,
      start: e.start,
    });
  if (e.type === "service") l.next = e.next;
  if (e.type === "improve") {
    l.improved = period(e.at);
    l.price += e.amount;
    l.book += e.amount;
    l.life += e.extra;
    l.method ||= "straight";
  }
  if (e.type === "dispose") {
    l.qty = 0;
    l.book = 0;
    l.sold = e.amount;
  }
}
export function monthEnd(ref) {
  const [y, m] = ref.split("/").map(Number);
  let t = Date.UTC(y + 621, m + 3, 1, 12);
  while (period(t) > ref) t -= 86400000;
  return t;
}
