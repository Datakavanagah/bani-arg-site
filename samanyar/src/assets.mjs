export const methods = {
  straight: "خط مستقیم",
  declining: "مانده نزولی",
  digits: "مجموع ارقام ماه‌های عمر",
  none: "بدون استهلاک",
};
export const assetNames = {
  plan: "تنظیم استهلاک",
  batch: "استهلاک گروهی",
  improve: "بهسازی دارایی",
  service: "تعمیر و نگهداری",
  dispose: "فروش دارایی",
  buy: "خرید",
  move: "انتقال",
  assign: "تحویل",
  depreciate: "استهلاک",
  retire: "اسقاط",
};
const format = new Intl.DateTimeFormat("en-US-u-ca-persian", {
  year: "numeric",
  month: "2-digit",
  timeZone: "Asia/Tehran",
});
export function period(at) {
  const parts = format.formatToParts(at);
  return (
    parts.find((x) => x.type === "year").value +
    "/" +
    parts.find((x) => x.type === "month").value
  );
}
export function nextMonth(ref) {
  const [y, m] = ref.split("/").map(Number);
  return (
    (m === 12 ? y + 1 : y) + "/" + String(m === 12 ? 1 : m + 1).padStart(2, "0")
  );
}
export function depreciation(l) {
  const remaining = l.life - l.months,
    base = l.book - (l.residual || 0);
  if (!l.qty || remaining <= 0 || base <= 0 || l.method === "none") return 0;
  if (remaining === 1) return base;
  if (!l.method) return Math.floor(l.price / l.life);
  if (l.method === "declining")
    return Math.min(base, Math.floor((l.book * l.rate) / 120000));
  if (l.method === "digits") return Math.floor((2 * base) / (remaining + 1));
  return Math.floor(base / remaining);
}
export function firstMonth(l, fallback) {
  const first = l.ref ? nextMonth(l.ref) : l.start || fallback;
  return l.improved && l.improved > first ? l.improved : first;
}
export function due(l, ref) {
  return (
    l.life &&
    l.qty &&
    (!l.improved || ref >= l.improved) &&
    l.method !== "none" &&
    l.months < l.life &&
    l.book > (l.residual || 0) &&
    (!l.ref || ref === firstMonth(l, ref)) &&
    (!l.start || ref >= l.start)
  );
}
export function schedule(l, first) {
  const asset = { ...l },
    list = [];
  let ref = firstMonth(l, first);
  while (due(asset, ref) && list.length < 1200) {
    const amount = depreciation(asset);
    asset.months++;
    asset.book -= amount;
    asset.ref = ref;
    list.push({ ref, amount, book: asset.book });
    ref = nextMonth(ref);
  }
  return list;
}
