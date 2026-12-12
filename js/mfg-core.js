// Money, manufacturing and stock arithmetic, shared by the hub and by
// tools/money.mjs (the finance agent and the Sunday briefing use the same
// code, so a figure never differs between the phone and a report).
//
// Rules: amounts are whole cents inside, text like "12.50" in the files.
// Nothing is estimated: a figure that needs a missing entry is MISSING, and
// the reason names what is missing. Every total carries the entries it came
// from, so the hub can show the sum behind it.
export const MISSING = 'missing';

// "12.50" -> 1250. Anything that is not a plain amount -> null.
export function cents(v) {
  if (v === undefined || v === null || v === '') return null;
  const m = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(v).trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] || '0').padEnd(2, '0'));
}
// 1250 -> "$12.50"; small unit prices keep more places ("$0.1234").
export function dollars(c, places = 2) {
  if (c === null || c === undefined || c === MISSING) return MISSING;
  const neg = c < 0, v = Math.abs(c) / 100;
  const s = v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: places });
  return `${neg ? '-' : ''}$${s}`;
}
// Plain text an owner typed ("$1,200", "1200.5") -> "1200.50", or null.
export function moneyText(s) {
  const t = String(s ?? '').replace(/[$,\s]/g, '');
  if (!t) return '';
  const c = cents(t);
  return c === null ? null : (c / 100).toFixed(2);
}

// ---- Quotes ----

// The price per bait a tier states, only when the quote itself was per bait
// or per 1000 baits. In cents, possibly fractional. Otherwise null (not
// comparable without assuming something).
export function perBait(tier) {
  const c = cents(tier?.price);
  if (c === null) return null;
  const per = String(tier.per || '').trim().toLowerCase();
  if (per === 'bait') return c;
  if (per === '1000 baits' || per === 'per 1000 baits' || per === '1000') return c / 1000;
  return null;
}

// The rows of the side-by-side comparison. Each cell is the value as given,
// or 'not given'.
export const COMPARE_ROWS = [
  ['date', 'Date'], ['given_by', 'Given by'], ['for', 'What was quoted'], ['currency', 'Currency'],
  ['tiers', 'Price by quantity'], ['min_order', 'Minimum order'], ['tooling', 'Tooling or mold'],
  ['sample_cost', 'Sample cost'], ['lead_time', 'Lead time'], ['payment_terms', 'Payment terms'],
  ['material', 'Material'], ['colours', 'Colours'], ['packing', 'Packing'], ['includes', 'Included'],
  ['freight', 'Freight'], ['origin', 'Ships from'], ['valid_until', 'Valid until'],
];
export function tierText(t) {
  const price = cents(t.price) === null ? 'price not given' : `${dollars(cents(t.price), 4)}${t.per ? ' per ' + t.per : ''}`;
  return `${Number(t.qty).toLocaleString('en-US')}: ${price}`;
}
export function compareCell(q, key) {
  const v = q[key];
  if (key === 'tiers') return Array.isArray(v) && v.length ? v.map(tierText) : ['not given'];
  if (key === 'tooling') return [q.tooling ? dollars(cents(q.tooling)) + (q.tooling_note ? ` (${q.tooling_note})` : '') : (q.tooling_note || 'not given')];
  if (key === 'sample_cost') return [q.sample_cost ? dollars(cents(q.sample_cost)) : 'not given'];
  return [v === undefined || v === null || v === '' ? 'not given' : String(v)];
}
