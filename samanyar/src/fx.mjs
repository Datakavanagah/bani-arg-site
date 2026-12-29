export const fxAccounts = {
  receivable: "حساب‌های دریافتنی ارزی",
  payable: "حساب‌های پرداختنی ارزی",
  asset: "موجودی ارز",
};
export const fxNames = {
  receivable: "مطالبه",
  payable: "بدهی",
  asset: "دارایی ارزی",
};
export function decimal(value, scale) {
  if (typeof value !== "string" || value.length > 20) return null;
  const s = value
    .trim()
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace("٫", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [whole, fraction = ""] = s.split(".");
  if (fraction.length > scale) return null;
  const n = Number(whole + fraction.padEnd(scale, "0"));
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}
export function localValue(units, rate) {
  return Number((BigInt(units) * BigInt(rate) + 50000000n) / 100000000n);
}
export function settlement(p, units, rate) {
  const amount = localValue(units, rate);
  const carrying = Number((BigInt(p.book) * BigInt(units)) / BigInt(p.units));
  return {
    amount,
    carrying,
    profit: (amount - carrying) * (p.side === "payable" ? -1 : 1),
  };
}
export function preview(positions, rate) {
  if (!rate) return [];
  return positions
    .filter(
      (p) =>
        p.code === rate.code &&
        p.date <= rate.date &&
        p.units > 0 &&
        p.rateId !== rate.id,
    )
    .map((p) => {
      const value = localValue(p.units, rate.value);
      return {
        id: p.id,
        version: p.history.length,
        ref: p.ref,
        before: p.book,
        value,
        profit: (value - p.book) * (p.side === "payable" ? -1 : 1),
      };
    });
}
