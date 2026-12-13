// The mileage log (owners, 13 Dec 2026): miles on logged visits, totals by
// owner, month and year, and the estimated deduction from the rate an owner
// typed for that year. No addresses, no map service, no rate filled in for
// the owners: a year with no rate shows as missing, never estimated.
import { MILES_KINDS } from './schema.js';

export const MILES_KIND_SET = new Set(MILES_KINDS);
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
// Miles to one decimal place, as a plain number.
export const roundMiles = n => Math.round(Number(n) * 10) / 10;

// Every logged visit that carries miles, newest first.
export function tripsFrom(contacts = []) {
  const out = [];
  for (const c of contacts) for (const l of c.history || c.logs || []) {
    const m = num(l.miles);
    if (m === null || Number.isNaN(m) || !MILES_KIND_SET.has(l.kind)) continue;
    out.push({ date: String(l.date || ''), owner: l.by, contact: c.name, contactId: c.id, kind: l.kind, miles: m, path: l.path });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || String(a.contact).localeCompare(String(b.contact)));
}

export function rateFor(rates, year) {
  const r = (rates?.rates || []).find(x => Number(x.year) === Number(year));
  return r ? { rate: Number(r.rate), source: r.source || '', set_by: r.set_by || '', set_at: r.set_at || '' } : null;
}

// Miles by owner for each year and month, and each year's estimate:
// miles × that year's rate, or missing when no rate was typed.
export function mileageTotals(trips = [], rates = null) {
  const years = {};
  for (const t of trips) {
    const y = t.date.slice(0, 4), m = t.date.slice(0, 7);
    const Y = (years[y] ||= { year: y, owners: {}, months: {} });
    const O = (Y.owners[t.owner] ||= { miles: 0, trips: 0 });
    O.miles = roundMiles(O.miles + t.miles); O.trips++;
    const M = (Y.months[m] ||= {});
    M[t.owner] = roundMiles((M[t.owner] || 0) + t.miles);
  }
  return Object.values(years).sort((a, b) => b.year.localeCompare(a.year)).map(Y => {
    const r = rateFor(rates, Y.year);
    const owners = Object.entries(Y.owners).sort((a, b) => a[0].localeCompare(b[0])).map(([owner, o]) => ({
      owner, miles: o.miles, trips: o.trips,
      // Whole cents, rounded once at the end.
      estimate_cents: r ? Math.round(o.miles * r.rate * 100) : null,
      sum: r ? `${o.miles} mi × $${r.rate} (your ${Y.year} rate)` : `No rate entered for ${Y.year}`,
    }));
    return { year: Y.year, rate: r, owners, months: Object.entries(Y.months).sort((a, b) => b[0].localeCompare(a[0])).map(([month, by]) => ({ month, by })) };
  });
}

const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export function mileageCsv(trips = [], rates = null) {
  const lines = ['Date,Owner,Contact,Kind,Miles,Rate per mile,Estimate (USD)'];
  for (const t of [...trips].sort((a, b) => a.date.localeCompare(b.date))) {
    const r = rateFor(rates, t.date.slice(0, 4));
    lines.push([t.date, t.owner, t.contact, t.kind, t.miles, r ? r.rate : 'missing', r ? (Math.round(t.miles * r.rate * 100) / 100).toFixed(2) : 'missing'].map(csvCell).join(','));
  }
  return lines.join('\n') + '\n';
}

// Contacts with logged visits that have no miles yet, for the backfill.
export function backfillList(contacts = []) {
  return contacts.map(c => ({ contact: c, logs: (c.history || []).filter(l => MILES_KIND_SET.has(l.kind) && num(l.miles) === null) }))
    .filter(x => x.logs.length).sort((a, b) => b.logs.length - a.logs.length || a.contact.name.localeCompare(b.contact.name));
}
