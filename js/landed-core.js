// Landed cost (Corey, 13 Dec 2026): one factory quote turned into the true
// cost of a pack delivered to Maryland, at each quantity in a scenario.
//
// Rules, the same as the rest of NVR's money code:
// - Every input is an owner's entry in the scenario file. No rate, fee or
//   default is built in here: these change, and a built-in number would be a
//   wrong number waiting to happen.
// - Anything needed and empty makes the total MISSING, and `missing` says
//   exactly what. Nothing is estimated.
// - Every rate carries its source and the date it was checked; a rate with
//   neither counts as missing, and one checked more than 30 days ago is listed
//   as stale.
// - Duty is worked out on the declared value. The federal excise tax is kept
//   apart, on the basis the owners' tax adviser gives them, and stays
//   "unconfirmed" until an owner marks it confirmed.
// Amounts are cents (possibly fractional) inside; "12.50" text in the files.
import { cents, priceCents, dollars, MISSING } from './mfg-core.js';

export const STALE_DAYS = 30;
export const COST_KINDS = {
  freight: 'Freight', insurance: 'Insurance', payment: 'Payment and bank fees',
  inspection: 'Inspection', packaging: 'Packaging', other: 'Other',
};
// The costs every order needs before its total is known. Enter 0 with a
// source ("factory pays", "packed retail-ready") when one does not apply.
export const NEEDED_KINDS = ['freight', 'insurance', 'payment', 'inspection', 'packaging'];
const SAMPLE_NEEDED = ['freight'];

const pct = v => { const n = Number(String(v ?? '').trim()); return String(v ?? '').trim() !== '' && Number.isFinite(n) && n >= 0 ? n : null; };
const c4 = v => dollars(Math.round(v * 100) / 100, 4);
const c2 = v => dollars(Math.round(v));
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
const isUsd = cur => !String(cur || '').trim() || /^(usd|us\$|\$|us dollars?|dollars?)$/i.test(String(cur).trim());

// Every rate in a scenario, with its label, source and date checked.
export function rates(s) {
  const out = [];
  for (const [i, d] of (s.duty || []).entries()) out.push({ what: `duty: ${d.name || `layer ${i + 1}`}`, source: d.source, checked: d.checked });
  for (const [i, f] of (s.fees || []).entries()) out.push({ what: `fee: ${f.name || `fee ${i + 1}`}`, source: f.source, checked: f.checked });
  for (const c of s.costs || []) out.push({ what: `${(COST_KINDS[c.kind] || c.kind || 'cost').toLowerCase()}${c.name ? `: ${c.name}` : ''}`, source: c.source, checked: c.checked });
  if (s.tariff_code || s.tariff_checked) out.push({ what: 'tariff code', source: s.tariff_confirmed_by, checked: s.tariff_checked });
  if (s.excise_rate !== undefined || s.excise_basis !== undefined) out.push({ what: 'excise', source: s.excise_source, checked: s.excise_checked });
  if (s.reject !== undefined) out.push({ what: 'reject allowance', source: s.reject_source, checked: s.reject_checked });
  return out;
}

// "Rates last checked": the oldest date, and every rate older than 30 days.
export function rateAge(s, today) {
  const rs = rates(s);
  const dated = rs.filter(r => r.checked);
  const oldest = dated.length ? dated.map(r => r.checked).sort()[0] : null;
  const stale = dated.filter(r => daysBetween(r.checked, today) > STALE_DAYS).map(r => ({ ...r, days: daysBetween(r.checked, today) }));
  return { oldest, stale, undated: rs.filter(r => !r.checked).map(r => r.what) };
}

// The price of one pack from a goods line: per pack, per bait × baits a pack,
// or per 1000 baits. Null when it cannot be worked out without assuming.
function packPrice(line, perPack) {
  const p = priceCents(line?.price);
  if (p === null) return null;
  const per = String(line.per || '').trim().toLowerCase();
  if (per === 'pack') return { each: p, how: `${c4(p)} a pack` };
  if (!perPack) return null;
  if (per === 'bait') return { each: p * perPack, how: `${c4(p)} a bait × ${perPack} baits a pack = ${c4(p * perPack)}` };
  if (per === '1000 baits') return { each: p / 1000 * perPack, how: `${c4(p)} per 1000 baits ÷ 1000 × ${perPack} baits a pack = ${c4(p / 1000 * perPack)}` };
  return null;
}

// One quantity of one scenario. Returns { packs, lines, missing, perPack,
// perBait, total, excise }. Each line: { what, amount (cents, whole order),
// sum (the arithmetic in words) }.
export function landedAt(s, goods, { quote = null, perPack = null } = {}) {
  const lines = [], missing = [];
  const packs = Number(goods?.packs) || 0;
  const add = (what, amount, sum) => lines.push({ what, amount, sum });
  const need = (cond, what) => { if (!cond) missing.push(what); return cond; };
  if (!packs) return { packs, lines, missing: ['how many packs'], perPack: MISSING, perBait: MISSING, total: MISSING, excise: null };
  if (quote && !isUsd(quote.currency)) missing.push(`prices in US dollars (the quote is in ${quote.currency})`);
  if (!perPack) missing.push(`baits per pack for ${s.size || 'this size'} in Price and colours`);
  const sample = s.kind === 'sample';
  const n = packs.toLocaleString('en-US');

  // 1. Goods.
  const pp = packPrice(goods, perPack);
  let goodsTotal = null;
  if (need(pp, `the price at ${n} packs, and whether it is per pack, per bait or per 1000 baits`)) {
    goodsTotal = pp.each * packs;
    add('Goods', goodsTotal, `${pp.how} × ${n} packs = ${c2(goodsTotal)}`);
  }

  // 2. Tooling and samples, spread over the packs in this order.
  if (!sample) {
    const t = cents(s.tooling);
    if (s.tooling === undefined || s.tooling === '') missing.push('tooling (enter 0 if there is none)');
    else if (t !== null) add('Tooling', t, `${c2(t)} spread over ${n} packs = ${c4(t / packs)} a pack`);
  }
  if (s.samples !== undefined && s.samples !== '') {
    const sc = cents(s.samples);
    if (sc !== null && sc > 0) add('Samples', sc, `${c2(sc)} spread over ${n} packs = ${c4(sc / packs)} a pack`);
  }

  // 3. Declared value, then duty layer by layer, then customs fees.
  let declared = null;
  if (s.declared === 'quoted') { if (pp) declared = pp.each * packs; }
  else if (s.declared === 'entered') {
    const dv = priceCents(s.declared_value);
    if (need(dv !== null, 'the declared value per pack')) declared = dv * packs;
  } else missing.push('the declared value for customs (the factory price as quoted, or a value you enter)');
  if (declared !== null) add('Declared value (for duty, not a cost)', null, `${s.declared === 'quoted' ? 'the factory price as quoted' : `${c4(declared / packs)} a pack as entered`} × ${n} packs = ${c2(declared)}`);
  const duty = s.duty || [];
  if (!duty.length) missing.push('the duty layers (base duty for the tariff code and each additional tariff; 0 with a source if none)');
  if (!s.tariff_code) missing.push('the tariff code used');
  else if (!s.tariff_confirmed_by) missing.push(`who confirmed tariff code ${s.tariff_code}`);
  let dutyTotal = 0;
  for (const [i, d] of duty.entries()) {
    const r = pct(d.rate), name = d.name || `duty layer ${i + 1}`;
    if (!need(r !== null, `the rate for ${name}`) || declared === null) continue;
    const amt = declared * r / 100;
    dutyTotal += amt;
    add(`Duty: ${name}`, amt, `${c2(declared)} × ${r}% = ${c2(amt)}`);
  }
  if (duty.length > 1 && declared !== null && !missing.some(m => m.startsWith('the rate for'))) add('Duty, all layers', null, `total duty ${c2(dutyTotal)} = ${c4(dutyTotal / packs)} a pack`);
  const fees = s.fees || [];
  if (!fees.length) missing.push('customs processing and harbour fees (0 with a source if none apply)');
  for (const [i, f] of fees.entries()) {
    const name = f.name || `fee ${i + 1}`;
    const r = pct(f.rate), fixed = cents(f.amount);
    if (!need(r !== null || fixed !== null, `the rate or amount for ${name}`)) continue;
    let amt, sum;
    if (r !== null) {
      if (declared === null) continue;
      amt = declared * r / 100; sum = `${c2(declared)} × ${r}% = ${c2(amt)}`;
    } else { amt = fixed; sum = `${c2(fixed)} for the shipment`; }
    const lo = cents(f.min), hi = cents(f.max);
    if (lo !== null && amt < lo) { sum += `, below the minimum, so ${c2(lo)}`; amt = lo; }
    if (hi !== null && amt > hi) { sum += `, above the maximum, so ${c2(hi)}`; amt = hi; }
    add(`Fee: ${name}`, amt, sum);
  }

  // 4. Freight, insurance, payment fees, inspection, other: per shipment,
  // per pack, per payment, or a % of the goods or the declared value.
  // Packaging comes after rejects (only good packs are packed).
  const costs = s.costs || [];
  for (const k of sample ? SAMPLE_NEEDED : NEEDED_KINDS) if (!costs.some(c => c.kind === k)) missing.push(`${COST_KINDS[k].toLowerCase()} (0 with a source if none)`);
  let packagingEach = 0;
  for (const c of costs) {
    const label = `${COST_KINDS[c.kind] || 'Cost'}${c.name ? `: ${c.name}` : ''}`;
    const r = pct(c.percent), amt = priceCents(c.amount);
    if (c.kind === 'packaging') {
      if (need(amt !== null && (c.per || 'pack') === 'pack', 'packaging per pack')) { packagingEach += amt; }
      continue;
    }
    if (r !== null) {
      const base = c.of === 'declared' ? declared : c.of === 'goods' ? goodsTotal : undefined;
      if (base === undefined) { missing.push(`what the ${label.toLowerCase()} % is of (the goods or the declared value)`); continue; }
      if (base === null) continue;
      const v = base * r / 100;
      add(label, v, `${c2(base)} (${c.of === 'declared' ? 'declared value' : 'goods'}) × ${r}% = ${c2(v)}`);
      continue;
    }
    if (!need(amt !== null, `the amount for ${label.toLowerCase()}`)) continue;
    if (c.per === 'pack') add(label, amt * packs, `${c4(amt)} a pack × ${n} packs = ${c2(amt * packs)}`);
    else if (c.per === 'payment') {
      const times = Number(c.payments) || null;
      if (!need(times, `how many payments for ${label.toLowerCase()}`)) continue;
      add(label, amt * times, `${c2(amt)} × ${times} payment${times > 1 ? 's' : ''} = ${c2(amt * times)}`);
    } else add(label, amt, `${c2(amt)} for the shipment`);
  }

  // 5. Rejects: the good packs carry the cost of the bad ones.
  const rej = s.reject === undefined || s.reject === '' ? null : pct(s.reject);
  if (rej === null) missing.push('the reject allowance (0 with what it rests on, if none)');
  else if (rej >= 100) missing.push('a reject allowance below 100%');

  // 6. Excise, kept apart.
  let excise = null;
  const er = pct(s.excise_rate), eb = priceCents(s.excise_basis);
  if (er !== null && eb !== null) excise = { each: eb * er / 100, sum: `${c4(eb)} (basis from your tax adviser) × ${er}% = ${c4(eb * er / 100)} a pack`, confirmed: s.excise_status === 'confirmed' };
  else excise = { each: MISSING, missing: [er === null ? 'the excise rate' : null, eb === null ? 'the excise basis per pack (from your tax adviser)' : null].filter(Boolean), confirmed: false };

  // Every rate needs its source and date checked.
  for (const r of rates(s)) {
    if (!r.source) missing.push(`where the ${r.what} came from`);
    if (!r.checked) missing.push(`when the ${r.what} was checked`);
  }

  if (missing.length || rej === null || rej >= 100) return { packs, lines, missing: [...new Set(missing)], perPack: MISSING, perBait: MISSING, total: MISSING, excise };
  const total = lines.reduce((a, l) => a + (l.amount || 0), 0);
  const good = packs * (1 - rej / 100);
  const beforePackaging = total / good;
  const perPackC = beforePackaging + packagingEach;
  lines.push({ what: 'Landed, before rejects', amount: total, sum: `${c2(total)} ÷ ${n} packs = ${c4(total / packs)} a pack` });
  lines.push({ what: 'Rejects', amount: null, sum: rej ? `${c2(total)} ÷ ${+good.toFixed(2)} good packs (${n} less ${rej}%) = ${c4(beforePackaging)} a good pack` : 'none allowed for: 0%' });
  lines.push({ what: 'Packaging', amount: null, sum: `${c4(packagingEach)} a pack` });
  lines.push({ what: 'Landed cost a pack', amount: null, sum: `${c4(beforePackaging)} + ${c4(packagingEach)} = ${c4(perPackC)}` });
  return { packs, lines, missing: [], perPack: perPackC, perBait: perPackC / perPack, total, excise };
}

// What NVR keeps on one channel at one retail price, for a landed cost.
// channel: { name, basis: retail|share|fixed, share, fixed, fee_percent, fee_fixed, source, checked }
export function marginOn(channel, retail, landed, excise) {
  const missing = [];
  const r = priceCents(retail);
  let gets = null, how = '';
  if (channel.basis === 'retail') { gets = r; how = `the retail price ${c4(r)}`; }
  else if (channel.basis === 'share') { const p = pct(channel.share); if (p === null) missing.push(`the share of retail for ${channel.name}`); else { gets = r * p / 100; how = `${p}% of ${c4(r)} = ${c4(gets)}`; } }
  else if (channel.basis === 'fixed') { const f = cents(channel.fixed); if (f === null) missing.push(`the price ${channel.name} pays`); else { gets = f; how = `${c4(f)} a pack`; } }
  else missing.push(`what NVR receives on ${channel.name}`);
  if (!channel.source) missing.push(`where the ${channel.name} figures came from`);
  if (!channel.checked) missing.push(`when the ${channel.name} figures were checked`);
  const fp = pct(channel.fee_percent ?? 0), ff = cents(channel.fee_fixed ?? '0') ?? 0;
  if (landed === MISSING || landed === null) missing.push('the landed cost');
  if (excise === MISSING || excise === null || excise === undefined) missing.push('the excise per pack');
  if (missing.length) return { cents: MISSING, missing, sum: '' };
  const fee = gets * (fp || 0) / 100 + ff;
  const keep = gets - fee - landed - excise;
  return { cents: keep, missing: [], sum: `receives ${how}; fees ${c4(fee)}; landed ${c4(landed)}; excise ${c4(excise)}; keeps ${c4(keep)} (${gets ? Math.round(keep / gets * 1000) / 10 : 0}% of what it receives)` };
}

// A whole scenario: one result per goods line.
export function landed(s, { quote = null, products = [], today }) {
  const product = products.find(p => p.size === s.size);
  const perPack = product && Number(product.pack) > 0 ? Number(product.pack) : null;
  return { results: (s.goods || []).map(g => landedAt(s, g, { quote, perPack })), age: rateAge(s, today), perPack };
}
