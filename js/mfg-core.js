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
// A unit price as a supplier gives it, up to four decimals: "0.185" -> 18.5
// (cents, possibly fractional). Anything else -> null.
export function priceCents(v) {
  if (v === undefined || v === null || v === '') return null;
  const m = /^(\d{1,8})(?:\.(\d{1,4}))?$/.exec(String(v).trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] || '0').padEnd(4, '0')) / 100;
}
// A typed unit price ("$0.185", "1,200") -> "0.185", "1200", kept as given; or null.
export function priceText(s) {
  const t = String(s ?? '').replace(/[$,\s]/g, '');
  if (!t) return '';
  return priceCents(t) === null ? null : t.replace(/^0+(?=\d)/, '');
}
// A unit price for display: dollars when the quote is in US dollars or says
// no currency; otherwise the number with the currency exactly as given.
export function priceShow(v, currency) {
  const c = priceCents(v);
  if (c === null) return 'not given';
  const cur = String(currency || '').trim();
  return !cur || /^(usd|us\$|\$|us dollars?|dollars?)$/i.test(cur) ? dollars(c, 4) : `${cur} ${v}`;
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
  const c = priceCents(tier?.price);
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
export function tierText(t, currency) {
  const price = priceCents(t.price) === null ? 'price not given' : `${priceShow(t.price, currency)}${t.per ? ' per ' + t.per : ''}`;
  return `${Number(t.qty).toLocaleString('en-US')}: ${price}`;
}
export function compareCell(q, key) {
  const v = q[key];
  if (key === 'tiers') return Array.isArray(v) && v.length ? v.map(t => tierText(t, q.currency)) : ['not given'];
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
    (!who || r.paid_by === who || r.from === who || (r.direction === 'between' && r.to === who)) &&
    words.every(w => [r.what, r.category, r.paid_by, r.from, r.item, r.order, r.contact, r.body, r.amount].join(' ').toLowerCase().includes(w)))
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.id || b.path).localeCompare(String(a.id || a.path)));
}

// Totals for the Money screen and the finance agent. Every figure is
// { cents, entries } so the sum behind it can be shown.
export function moneyTotals(all, today) {
  // Entries dated after today are not counted yet (the hub and tools/money.mjs agree).
  const money = all.filter(r => !today || !r.date || r.date <= today);
  // Paying an owner back is not a business cost: it reduces what that owner has put in.
  const repay = money.filter(r => r.direction === 'out' && r.category === 'repayment');
  const out = money.filter(r => r.direction === 'out' && r.category !== 'repayment'), inn = money.filter(r => r.direction === 'in');
  // One owner paying the other (for example their half of something the
  // other paid for) is not spending: it moves what each has put in.
  const between = money.filter(r => r.direction === 'between');
  const month = monthOf(today);
  const fig = list => ({ cents: sum(list), entries: ids(list) });
  const byCategory = {};
  for (const r of out) (byCategory[r.category || 'other'] ||= []).push(r);
  const owners = {};
  for (const o of OWNERS) {
    const cash = inn.filter(r => r.in_kind === 'contribution' && r.from === o);
    const paid = out.filter(r => r.paid_by === o);
    const back = repay.filter(r => r.to === o);
    const gave = between.filter(r => r.from === o), got = between.filter(r => r.to === o);
    owners[o] = { cash: fig(cash), paid_personally: fig(paid), repaid: fig(back), paid_other: fig(gave), received_from_other: fig(got),
      total: { cents: sum(cash) + sum(paid) - sum(back) + sum(gave) - sum(got), entries: ids([...cash, ...paid, ...back, ...gave, ...got]) } };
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
    entries: money.length,
    // 50/50: how far apart the two owners' totals are, and who is ahead.
    split: { difference: Math.abs(c - j), ahead: c === j ? null : c > j ? 'Corey' : 'James', behind: c === j ? null : c > j ? 'James' : 'Corey' },
  };
}

// What the other owner has paid towards one entry an owner paid for, and
// half the entry less that: the suggested amount for "paid their share".
export function shareOf(entry, money = []) {
  const linked = money.filter(r => r.direction === 'between' && r.for && (r.for === entry.id || r.for === entry.path));
  const paid = sum(linked);
  const half = Math.round((cents(entry.amount) || 0) / 2);
  return { linked, paid_cents: paid, half_cents: half, left_cents: Math.max(0, half - paid) };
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
export const CSV_COLUMNS = ['date', 'direction', 'amount', 'what', 'category', 'paid_by', 'from', 'to', 'for_entry', 'in_kind', 'item', 'quantity', 'unit', 'order', 'contact', 'excise_flag', 'import_duty_flag', 'receipt', 'notes', 'entered_by', 'entered_at', 'file'];
export function toCsv(money) {
  const q = v => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
  const rows = [...money].sort((a, b) => a.date.localeCompare(b.date) || String(a.id || a.path).localeCompare(String(b.id || b.path))).map(r => [
    r.date, r.direction, cents(r.amount) === null ? r.amount : (cents(r.amount) / 100).toFixed(2), r.what, r.category, r.paid_by, r.from, r.to, r.for, r.in_kind, r.item, r.quantity, r.unit, r.order, r.contact,
    (r.flags || []).includes('excise') ? 'yes' : '', (r.flags || []).includes('import-duty') ? 'yes' : '', r.receipt, r.body, r.updated_by, r.updated_at, r.path || r.id,
  ].map(q).join(','));
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}

// ---- Orders and receiving ----

const plusDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const OPEN_STATUSES = ['ordered', 'in-production', 'shipped'];
export const isOpen = o => OPEN_STATUSES.includes(o.status);

// The next free order number for a year: PO-2026-001, PO-2026-002 ...
export function nextOrderNumber(orders, year) {
  const n = orders.map(o => /^PO-(\d{4})-(\d+)$/.exec(o.number || '')).filter(m => m && m[1] === String(year)).map(m => Number(m[2]));
  return `PO-${year}-${String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0')}`;
}

// The "Stock and packaging ready" checkpoint, read from the launch schedule.
export function stockReadyDate(schedule) {
  return [...(schedule?.checkpoints || []), ...(schedule?.fixed_dates || [])].find(d => /^stock and packaging ready/i.test(String(d.what || '')))?.date || null;
}

// The key a line is matched on between an order and its deliveries.
export const lineKey = l => [l.size || '', String(l.colour || '').trim().toLowerCase(), String(l.item || '').trim().toLowerCase(), l.unit || ''].join('|');
export const lineName = l => [l.size, l.colour, l.item].filter(Boolean).join(' ') || 'line';

// For each line of an order: ordered, received good, rejected, still to come.
// Deliveries are matched to the order by its id and to lines by size, colour,
// item and unit. A delivered line that matches no ordered line is listed too.
export function receivedLines(order, deliveries) {
  const out = new Map();
  for (const l of order.lines || []) {
    const k = lineKey({ ...l, unit: l.unit || 'bait' });
    const cur = out.get(k) || { ...l, unit: l.unit || 'bait', ordered: 0, received: 0, rejected: 0, reasons: [], deliveries: [] };
    cur.ordered += Number(l.qty) || 0; out.set(k, cur);
  }
  for (const d of deliveries.filter(d => d.order === order.id)) {
    for (const l of d.lines || []) {
      const k = lineKey(l);
      const cur = out.get(k) || { size: l.size, colour: l.colour, item: l.item, unit: l.unit, ordered: 0, received: 0, rejected: 0, reasons: [], deliveries: [] };
      cur.received += Number(l.received) || 0; cur.rejected += Number(l.rejected) || 0;
      if (l.reason) cur.reasons.push(l.reason);
      if (!cur.deliveries.includes(d.id)) cur.deliveries.push(d.id);
      out.set(k, cur);
    }
  }
  // received counts everything that arrived; rejected is part of it.
  return [...out.values()].map(l => ({ ...l, good: l.received - l.rejected, to_come: Math.max(0, l.ordered - l.received) }));
}

// What Today shows about orders: ship dates and arrivals in the next 7 days
// or late, payments due in the next 7 days or late (a payment is paid once it
// is linked to a money entry), and open orders expected after the
// stock-ready checkpoint. Each item: { order, kind, date, late, text }.
export function orderAlerts(orders, today, { readyBy = null, name = id => id } = {}) {
  const soon = plusDays(today, 7), out = [];
  const who = o => `${o.number} (${name(o.contact)})`;
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    if (['ordered', 'in-production'].includes(o.status) && o.ship_promised && o.ship_promised <= soon)
      out.push({ order: o.id, kind: 'ship', date: o.ship_promised, late: o.ship_promised < today, text: `${who(o)}: promised to ship ${o.ship_promised}` });
    if (isOpen(o) && o.arrive_expected && o.arrive_expected <= soon)
      out.push({ order: o.id, kind: 'arrive', date: o.arrive_expected, late: o.arrive_expected < today, text: `${who(o)}: expected to arrive ${o.arrive_expected}` });
    for (const [k, label] of [['deposit', 'Deposit'], ['balance', 'Balance']]) {
      const p = o[k];
      if (!p || p.money || !p.due || p.due > soon || o.status === 'quoted') continue;
      out.push({ order: o.id, kind: 'payment', date: p.due, late: p.due < today, text: `${who(o)}: ${label.toLowerCase()} ${p.amount ? dollars(cents(p.amount)) + ' ' : ''}due ${p.due}` });
    }
    if (isOpen(o) && !o.arrive_expected)
      out.push({ order: o.id, kind: 'no-date', date: today, late: false, text: `${who(o)}: no expected arrival date yet` });
    if (readyBy && isOpen(o) && o.arrive_expected && o.arrive_expected > readyBy)
      out.push({ order: o.id, kind: 'after-ready', date: o.arrive_expected, late: true, text: `${who(o)}: expected ${o.arrive_expected}, after the stock-ready date ${readyBy}` });
  }
  return out.sort((a, b) => Number(b.late) - Number(a.late) || a.date.localeCompare(b.date));
}

// ---- Stock ----
//
// Stock is worked out from entries, never typed: hand-pour sessions and
// factory deliveries bring baits (or packs) in, packing turns baits into
// packs, and stock out (samples, giveaways, sales) takes them away. Every
// figure lists the entries that moved it. Pack sizes come from
// data/products (baits per pack, by size).

const norm = s => String(s || '').trim();
const ckey = s => norm(s).toLowerCase();
export const baitsPerPack = (products, size) => { const p = (products || []).find(x => x.size === size); return p && Number(p.pack) > 0 ? Number(p.pack) : null; };

// All stock movements, each { date, size, colour, source, baits, packs, kind, entry, text }.
export function stockMoves({ pours = [], deliveries = [], orders = [], packing = [], stockout = [], products = [] }) {
  const moves = [], problems = [];
  for (const p of pours) {
    const good = (Number(p.poured) || 0) - (Number(p.rejected) || 0);
    moves.push({ date: p.date, size: p.size, colour: norm(p.colour), source: 'hand', baits: good, packs: 0, kind: 'pour', entry: p.id, text: `Poured ${p.poured}${p.rejected ? `, ${p.rejected} rejected` : ''}` });
  }
  for (const d of deliveries) {
    const o = orders.find(x => x.id === d.order);
    if (!o) { problems.push(`${d.id}: its order ${d.order} is not found, so it is not counted in stock`); continue; }
    if (o.kind !== 'production') continue;
    for (const l of d.lines || []) {
      const good = (Number(l.received) || 0) - (Number(l.rejected) || 0);
      if (!l.size || !l.colour) { problems.push(`${d.id}: a line with no size or colour is not counted in stock`); continue; }
      if (l.unit === 'pack') moves.push({ date: d.date, size: l.size, colour: norm(l.colour), source: 'factory', baits: 0, packs: good, kind: 'delivery', entry: d.id, text: `${o.number}: ${l.received} packs arrived${l.rejected ? `, ${l.rejected} rejected` : ''}` });
      else if (l.unit === 'bait') moves.push({ date: d.date, size: l.size, colour: norm(l.colour), source: 'factory', baits: good, packs: 0, kind: 'delivery', entry: d.id, text: `${o.number}: ${l.received} arrived${l.rejected ? `, ${l.rejected} rejected` : ''}` });
      else problems.push(`${d.id}: a production line counted in "${l.unit}" cannot go into stock; count it in baits or packs`);
    }
  }
  for (const p of packing) {
    const per = baitsPerPack(products, p.size);
    if (per === null) { problems.push(`${p.id}: no pack size for ${p.size} in data/products`); continue; }
    moves.push({ date: p.date, size: p.size, colour: norm(p.colour), source: p.source, baits: -(Number(p.packs) || 0) * per, packs: Number(p.packs) || 0, kind: 'packing', entry: p.id, text: `Packed ${p.packs} packs (${per} baits each)` });
  }
  for (const s of stockout) {
    const q = Number(s.quantity) || 0;
    moves.push({ date: s.date, size: s.size, colour: norm(s.colour), source: s.source, baits: s.unit === 'bait' ? -q : 0, packs: s.unit === 'pack' ? -q : 0, kind: s.kind, entry: s.id, text: `${s.kind}: ${q} ${s.unit === 'pack' ? 'packs' : 'baits'} out` });
  }
  return { moves: moves.sort((a, b) => String(a.date).localeCompare(String(b.date))), problems };
}

// Stock on hand by size, colour and source, in loose baits and packs, as of a day.
export function stockOnHand(input, day = '9999-12-31') {
  const { moves, problems } = stockMoves(input);
  const rows = new Map();
  for (const m of moves.filter(m => m.date <= day)) {
    const k = [m.size, ckey(m.colour), m.source].join('|');
    const r = rows.get(k) || { size: m.size, colour: m.colour, source: m.source, baits: 0, packs: 0, moves: [] };
    r.baits += m.baits; r.packs += m.packs; r.moves.push(m); rows.set(k, r);
  }
  const list = [...rows.values()].sort((a, b) => a.size.localeCompare(b.size) || ckey(a.colour).localeCompare(ckey(b.colour)) || a.source.localeCompare(b.source));
  for (const r of list) if (r.baits < 0 || r.packs < 0) problems.push(`${r.size} ${r.colour} (${r.source}): more went out than came in (${r.baits} baits, ${r.packs} packs). Check the entries.`);
  return { rows: list, problems };
}

// What is still to come on open production orders, and whether it is due by a day.
export function stockOnOrder(orders, deliveries, byDay) {
  const out = [];
  for (const o of orders.filter(o => o.kind === 'production' && isOpen(o))) {
    for (const l of receivedLines(o, deliveries)) {
      if (!l.to_come || !l.size) continue;
      out.push({ order: o.id, number: o.number, size: l.size, colour: l.colour, unit: l.unit, qty: l.to_come, arrive: o.arrive_expected || null,
        by: !o.arrive_expected ? 'no date' : !byDay ? 'no checkpoint' : o.arrive_expected <= byDay ? 'in time' : 'late' });
    }
  }
  return out.sort((a, b) => String(a.arrive || '9').localeCompare(String(b.arrive || '9')));
}

// Totals for the scorecard: baits poured (good), hours poured, packs made,
// and packs or baits out by kind, in a date range (inclusive).
export function productionFigures(input, from, to) {
  const inRange = r => r.date >= from && r.date <= to;
  const pours = (input.pours || []).filter(inRange), packing = (input.packing || []).filter(inRange), out = (input.stockout || []).filter(inRange);
  const hoursKnown = pours.every(p => p.hours !== undefined && p.hours !== null && p.hours !== '');
  return {
    pour_sessions: pours.length,
    baits_poured_good: pours.reduce((a, p) => a + (Number(p.poured) || 0) - (Number(p.rejected) || 0), 0),
    pouring_hours: pours.length && hoursKnown ? Math.round(pours.reduce((a, p) => a + Number(p.hours), 0) * 100) / 100 : pours.length ? MISSING : 0,
    packs_made: packing.reduce((a, p) => a + (Number(p.packs) || 0), 0),
    out: Object.fromEntries(['sample', 'giveaway', 'sale', 'damaged', 'other'].map(k => [k, {
      packs: out.filter(s => s.kind === k && s.unit === 'pack').reduce((a, s) => a + Number(s.quantity), 0),
      baits: out.filter(s => s.kind === k && s.unit === 'bait').reduce((a, s) => a + Number(s.quantity), 0) }])),
    entries: [...pours, ...packing, ...out].map(r => r.id),
  };
}

// ---- Cost per pack ----
//
// Worked out only from entries. Each result is { size, colour?, cents|MISSING,
// lines: [text], missing: [what is missing] }. Nothing is estimated and no
// unit is converted: a price bought by the gallon does not price a supply
// used by the ounce.

// The average price paid per unit of an item, from money entries that give
// item, quantity and unit, and packaging order lines priced per item.
export function itemPrices(money = [], orders = []) {
  const acc = new Map();
  const add = (item, unit, c, q, src) => {
    const k = `${ckey(item)}|${ckey(unit)}`;
    const a = acc.get(k) || { item: norm(item), unit: norm(unit), cents: 0, qty: 0, entries: [] };
    a.cents += c; a.qty += q; a.entries.push(src); acc.set(k, a);
  };
  for (const m of money) if (m.direction === 'out' && m.item && Number(m.quantity) > 0 && cents(m.amount) !== null) add(m.item, m.unit, cents(m.amount), Number(m.quantity), m.id);
  // Packaging order lines price an item only when no purchase of it is in
  // Money (so one purchase is not counted twice), and only for orders placed.
  const fromMoney = new Set(acc.keys());
  for (const o of orders) if (o.kind === 'packaging' && !['cancelled', 'quoted'].includes(o.status)) for (const l of o.lines || []) {
    if (!l.item || priceCents(l.unit_price) === null || (l.per || l.unit) !== 'item' || fromMoney.has(`${ckey(l.item)}|item`)) continue;
    add(l.item, 'item', priceCents(l.unit_price) * Number(l.qty), Number(l.qty), o.id);
  }
  return acc;
}
function priceOf(prices, item, unit) {
  const a = prices.get(`${ckey(item)}|${ckey(unit)}`);
  if (a) return { each: a.cents / a.qty, from: a.entries };
  const other = [...prices.values()].filter(p => ckey(p.item) === ckey(item));
  return { each: null, why: other.length ? `price for ${norm(item)} per ${norm(unit) || 'unit'} (bought per ${other.map(p => p.unit || 'unit').join(', ')}; units are not converted)` : `a purchase of ${norm(item)} with quantity and unit in Money` };
}
const c4 = v => dollars(Math.round(v * 100) / 100, 4);

// Packaging cost per pack for a size and source, from packing entries.
function packagingPerPack(packing, prices, size, source) {
  const ps = packing.filter(p => p.size === size && p.source === source);
  if (!ps.length) return { cents: null, lines: [], missing: [`a packing entry for ${size} ${source === 'hand' ? 'hand-poured' : 'factory'} baits with the packaging used`] };
  let total = 0, packs = 0; const lines = [], missing = [];
  for (const p of ps) {
    packs += Number(p.packs) || 0;
    if (!(p.packaging || []).length) missing.push(`packaging used on packing entry ${p.id}`);
    for (const u of p.packaging || []) {
      const pr = priceOf(prices, u.item, u.unit);
      if (pr.each === null) { missing.push(pr.why); continue; }
      total += pr.each * Number(u.quantity);
      lines.push(`${u.quantity} ${u.unit || ''} ${u.item} × ${c4(pr.each)} = ${c4(pr.each * Number(u.quantity))} (${p.id})`.replace(/\s+/g, ' '));
    }
  }
  if (missing.length) return { cents: null, lines, missing: [...new Set(missing)] };
  return { cents: total / packs, lines: [...lines, `packaging ${c4(total)} ÷ ${packs} packs = ${c4(total / packs)} a pack`], missing: [] };
}

// Hand-poured cost per pack, by size: supplies used on every pour of that
// size ÷ good baits, × baits per pack, plus packaging per pack.
export function handCost({ pours = [], packing = [], money = [], orders = [], products = [] }) {
  const prices = itemPrices(money, orders);
  return [...new Set(pours.map(p => p.size))].sort().map(size => {
    const ps = pours.filter(p => p.size === size);
    const per = baitsPerPack(products, size);
    const lines = [], missing = [];
    let supplies = 0, good = 0;
    for (const p of ps) {
      good += (Number(p.poured) || 0) - (Number(p.rejected) || 0);
      if (!(p.supplies || []).length) missing.push(`supplies used on pour ${p.id}`);
      for (const s of p.supplies || []) {
        const pr = priceOf(prices, s.item, s.unit);
        if (pr.each === null) { missing.push(pr.why); continue; }
        supplies += pr.each * Number(s.quantity);
        lines.push(`${s.quantity} ${s.unit || ''} ${s.item} × ${c4(pr.each)} = ${c4(pr.each * Number(s.quantity))} (${p.id})`.replace(/\s+/g, ' '));
      }
    }
    if (per === null) missing.push(`baits per pack for ${size} in data/products`);
    if (!good) missing.push(`good baits poured for ${size}`);
    const pk = packagingPerPack(packing, prices, size, 'hand');
    missing.push(...pk.missing);
    if (missing.length) return { size, source: 'hand', cents: MISSING, lines: [...lines, ...pk.lines], missing: [...new Set(missing)] };
    const perBaitC = supplies / good;
    return { size, source: 'hand', cents: Math.round(perBaitC * per + pk.cents), missing: [],
      lines: [...lines, `supplies ${c4(supplies)} ÷ ${good} good baits = ${c4(perBaitC)} a bait`, `× ${per} baits a pack = ${c4(perBaitC * per)}`, ...pk.lines,
        `cost per pack = ${c4(perBaitC * per)} + ${c4(pk.cents)} = ${dollars(Math.round(perBaitC * per + pk.cents))}`] };
  });
}

// Factory cost per pack, by order line. What was paid for the baits that
// arrived (agreed price × arrived) is spread over the good ones, so rejects
// cost money unless a refund for the order is entered (money in, kind Refund,
// with the order number). Tooling is spread over the baits ordered; freight
// and duties (Money entries with the order number) over the good baits
// received; then packaging per pack unless it arrives packed. Nothing is
// read from a quote's free text: freight counts as in the price only when an
// owner ticked that on the order, and tooling as none only when ticked.
export function factoryCost({ orders = [], deliveries = [], money = [], quotes = [], packing = [], products = [] }) {
  const prices = itemPrices(money, orders);
  const out = [];
  const live = orders.filter(o => o.status !== 'cancelled');
  for (const o of orders.filter(o => o.kind === 'production' && o.status !== 'cancelled' && o.status !== 'quoted')) {
    const dup = live.filter(x => x.number === o.number).length > 1;
    const linked = money.filter(m => m.order === o.number);
    const sumCat = cat => linked.filter(m => m.direction === 'out' && m.category === cat).reduce((a, m) => a + (cents(m.amount) || 0), 0);
    const refunds = linked.filter(m => m.direction === 'in' && m.in_kind === 'refund').reduce((a, m) => a + (cents(m.amount) || 0), 0);
    const quote = quotes.find(q => q.id === o.quote);
    const origin = ckey(quote?.origin);
    const us = /^(us|usa|u\.s\.a?\.?|united states( of america)?)$/.test(origin);
    const rl = receivedLines(o, deliveries).filter(l => l.size);
    const bpp = l => baitsPerPack(products, l.size) || 0;
    const inBaits = (l, n) => l.unit === 'pack' ? bpp(l) * n : n;
    const orderedBaits = rl.reduce((a, l) => a + inBaits(l, l.ordered), 0);
    const goodBaits = rl.reduce((a, l) => a + inBaits(l, l.good), 0);
    const toolingMoney = sumCat('tooling');
    const tooling = cents(o.tooling) ?? (toolingMoney || null);
    const freight = sumCat('freight'), duties = sumCat('duties');
    for (const l of rl) {
      const per = baitsPerPack(products, l.size);
      const lines = [], missing = [];
      if (dup) missing.push(`a unique order number: more than one order is numbered ${o.number}, so its Money entries cannot be told apart`);
      if (per === null) missing.push(`baits per pack for ${l.size} in data/products`);
      const price = priceCents(l.unit_price);
      const pricePer = l.per || null;
      let unitBait = null;
      const arrivedBaits = inBaits(l, l.received), goodLine = inBaits(l, l.good);
      if (price === null) missing.push(`the agreed price on ${o.number} for ${lineName(l)}`);
      else if (!pricePer || (pricePer === 'pack' && !per) || !['bait', 'pack'].includes(pricePer)) missing.push(`what the price on ${o.number} for ${lineName(l)} is per (bait or pack)`);
      else if (!l.received) missing.push(`a delivery of ${lineName(l)} on ${o.number}`);
      else if (!goodLine) missing.push(`good baits of ${lineName(l)} received on ${o.number} (all were rejected)`);
      else {
        const perBaitPrice = pricePer === 'bait' ? price : price / per;
        const paid = perBaitPrice * arrivedBaits;
        unitBait = paid / goodLine;
        lines.push(`price ${dollars(Math.round(price * 100) / 100, 4)} a ${pricePer}${pricePer === 'pack' ? ` = ${c4(perBaitPrice)} a bait` : ''}`);
        lines.push(`paid for ${arrivedBaits} arrived = ${c4(paid)} ÷ ${goodLine} good = ${c4(unitBait)} a good bait${arrivedBaits > goodLine ? ' (rejects are paid for unless a refund is entered)' : ''}`);
      }
      let toolBait = 0;
      if (tooling) { toolBait = tooling / orderedBaits; lines.push(`tooling ${dollars(tooling)}${cents(o.tooling) === null ? ' (from Tooling entries in Money)' : ''} ÷ ${orderedBaits} baits ordered = ${c4(toolBait)} a bait`); }
      else if (o.no_tooling) lines.push(`tooling: none (ticked on ${o.number})`);
      else missing.push(`tooling on ${o.number}: enter the amount, or tick "No tooling on this order"`);
      let fdBait = 0;
      if (goodBaits) {
        if (freight) { fdBait += freight / goodBaits; lines.push(`freight ${dollars(freight)} ÷ ${goodBaits} good baits = ${c4(freight / goodBaits)} a bait`); }
        else if (o.freight_in_price) lines.push(`freight: in the agreed price (ticked on ${o.number})`);
        else missing.push(`freight on ${o.number}: a Money entry (category Freight) with the order number, or tick "Freight is in the agreed price"`);
        if (duties) { fdBait += duties / goodBaits; lines.push(`duties ${dollars(duties)} ÷ ${goodBaits} good baits = ${c4(duties / goodBaits)} a bait`); }
        else if (us) lines.push('duties: none, the quote says it ships from the US');
        else missing.push(origin ? `duties on ${o.number}: a Money entry (category Duties) with the order number` : `duties on ${o.number}, or where it ships from on its quote (the US means none)`);
        if (refunds) { fdBait -= refunds / goodBaits; lines.push(`refunds ${dollars(refunds)} ÷ ${goodBaits} good baits = −${c4(refunds / goodBaits)} a bait`); }
      }
      let pk = { cents: 0, lines: ['packaging: arrives packed, ready to sell'], missing: [] };
      if (!o.retail_ready) pk = packagingPerPack(packing, prices, l.size, 'factory');
      missing.push(...pk.missing);
      if (missing.length || unitBait === null || per === null) { out.push({ order: o.id, number: o.number, size: l.size, colour: l.colour, source: 'factory', cents: MISSING, lines: [...lines, ...pk.lines], missing: [...new Set(missing)] }); continue; }
      const baitTotal = unitBait + toolBait + fdBait;
      const total = Math.round(baitTotal * per + pk.cents);
      out.push({ order: o.id, number: o.number, size: l.size, colour: l.colour, source: 'factory', cents: total, missing: [],
        lines: [...lines, `a bait: ${c4(unitBait)} + ${c4(toolBait)} + ${c4(fdBait)} = ${c4(baitTotal)}`, `× ${per} baits a pack = ${c4(baitTotal * per)}`, ...pk.lines,
          `cost per pack = ${c4(baitTotal * per)} + ${c4(pk.cents)} = ${dollars(total)}`] });
    }
  }
  return out;
}
