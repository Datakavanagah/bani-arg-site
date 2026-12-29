export function applies(step, amount, answers) {
  if (amount < step.min) return false;
  const c = step.condition;
  if (!c) return true;
  const answer = answers[c.index];
  if (!answer || !c.value) return false;
  if (c.op === 'eq') return answer === c.value;
  if (c.op === 'equal') return Number(answer) === Number(c.value);
  if (c.op === 'gt') return Number(answer) > Number(c.value);
  if (c.op === 'lte') return Number(answer) <= Number(c.value);
  if (c.op === 'gte') return Number(answer) >= Number(c.value);
  return c.op === 'lt' && Number(answer) < Number(c.value);
}
