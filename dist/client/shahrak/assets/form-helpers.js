// Display helpers: keep monetary strings exact, including Persian/Arabic input.
export function asciiDigits(value) {
  return String(value).replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
}
export function groupAmount(value) {
  const raw = asciiDigits(value);
  if (!/^[\d\s,٬]*$/.test(raw)) return value; // Let server validation reject signs/decimals/letters; never silently change their meaning.
  return raw.replace(/[\s,٬]/g,'').replace(/\B(?=(\d{3})+(?!\d))/g,',');
}
export function formatAmountInput(input) {
  const before = input.value, start = input.selectionStart ?? before.length;
  const digitCount = asciiDigits(before.slice(0,start)).replace(/[^\d]/g,'').length;
  const value = groupAmount(before);
  if (value === before) return;
  input.value = value;
  let position = 0, seen = 0;
  while (position < value.length && seen < digitCount) { if (/\d/.test(value[position])) seen++; position++; }
  input.setSelectionRange(position,position);
}
// Same acceptance policy as registration API; this does not rate password strength.
export function passwordRules(value) {
  return {length:value.length>=10,letter:/[A-Za-z]/.test(value),number:/\d/.test(value)};
}
