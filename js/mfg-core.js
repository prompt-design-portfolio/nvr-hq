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

// ---- Money ----

const OWNERS = ['Corey', 'James'];
const sum = list => list.reduce((a, r) => a + (cents(r.amount) || 0), 0);
const ids = list => list.map(r => r.id || r.path);
export const monthOf = d => String(d || '').slice(0, 7);

// The ledger as asked for: month "2026-12", category, who paid (or who it
// came from), and words to search. Newest first.
export function ledger(money, { month, category, who, q } = {}) {
  const words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  return money.filter(r =>
    (!month || monthOf(r.date) === month) &&
    (!category || r.category === category) &&
    (!who || r.paid_by === who || r.from === who) &&
    words.every(w => [r.what, r.category, r.paid_by, r.from, r.item, r.order, r.contact, r.body, r.amount].join(' ').toLowerCase().includes(w)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.id || b.path).localeCompare(String(a.id || a.path)));
}

// Totals for the Money screen and the finance agent. Every figure is
// { cents, entries } so the sum behind it can be shown.
export function moneyTotals(money, today) {
  const out = money.filter(r => r.direction === 'out'), inn = money.filter(r => r.direction === 'in');
  const month = monthOf(today);
  const fig = list => ({ cents: sum(list), entries: ids(list) });
  const byCategory = {};
  for (const r of out) (byCategory[r.category || 'other'] ||= []).push(r);
  const owners = {};
  for (const o of OWNERS) {
    const cash = inn.filter(r => r.in_kind === 'contribution' && r.from === o);
    const paid = out.filter(r => r.paid_by === o);
    owners[o] = { cash: fig(cash), paid_personally: fig(paid), total: fig([...cash, ...paid]) };
  }
  const [c, j] = OWNERS.map(o => owners[o].total.cents);
  return {
    month,
    spent_this_month: fig(out.filter(r => monthOf(r.date) === month)),
    spent_to_date: fig(out),
    paid_by_business: fig(out.filter(r => r.paid_by === 'Business')),
    by_category: Object.fromEntries(Object.entries(byCategory).sort((a, b) => sum(b[1]) - sum(a[1])).map(([k, l]) => [k, fig(l)])),
    money_in: Object.fromEntries(['contribution', 'sale', 'refund', 'other'].map(k => [k, fig(inn.filter(r => r.in_kind === k))])),
    owners,
    // 50/50: how far apart the two owners' totals are, and who is ahead.
    split: { difference: Math.abs(c - j), ahead: c === j ? null : c > j ? 'Corey' : 'James', behind: c === j ? null : c > j ? 'James' : 'Corey' },
  };
}

// The tax flags to pre-tick on a new entry (owners can untick). Flags only:
// nothing is calculated.
export function defaultFlags(rec, { orders = [], quotes = [] } = {}) {
  const f = new Set();
  if (rec.direction === 'in' && rec.in_kind === 'sale') f.add('excise');
  if (rec.direction === 'out' && rec.category === 'production') f.add('excise');
  if (rec.direction === 'out' && (rec.category === 'freight' || rec.category === 'duties')) f.add('import-duty');
  const order = rec.order && orders.find(o => o.number === rec.order || o.id === rec.order);
  const quote = order?.quote && quotes.find(q => q.id === order.quote);
  const origin = String(quote?.origin || '').trim().toLowerCase();
  if (origin && !/^(us|usa|u\.s\.a?\.?|united states( of america)?)$/.test(origin)) f.add('import-duty');
  return [...f];
}

// The ledger as CSV for an accountant: one row per entry, every field.
export const CSV_COLUMNS = ['date', 'direction', 'amount', 'what', 'category', 'paid_by', 'from', 'in_kind', 'item', 'quantity', 'unit', 'order', 'contact', 'excise_flag', 'import_duty_flag', 'receipt', 'notes', 'entered_by', 'entered_at', 'file'];
export function toCsv(money) {
  const q = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
  const rows = [...money].sort((a, b) => a.date.localeCompare(b.date) || String(a.id || a.path).localeCompare(String(b.id || b.path))).map(r => [
    r.date, r.direction, cents(r.amount) === null ? r.amount : (cents(r.amount) / 100).toFixed(2), r.what, r.category, r.paid_by, r.from, r.in_kind, r.item, r.quantity, r.unit, r.order, r.contact,
    (r.flags || []).includes('excise') ? 'yes' : '', (r.flags || []).includes('import-duty') ? 'yes' : '', r.receipt, r.body, r.updated_by, r.updated_at, r.path || r.id,
  ].map(q).join(','));
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}
