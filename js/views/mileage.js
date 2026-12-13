// The mileage log (owners, 13 Dec 2026): trips from logged visits, totals by
// owner, month and year, the estimated deduction from the rate an owner
// typed, a CSV for the accountant, and adding miles to past visits.
// No address is sent anywhere; no rate is ever filled in for the owners.
import { h, fill, icon, toast, sheet, today, niceDate } from '../util.js';
import { data, save } from '../store.js';
import { tripsFrom, mileageTotals, mileageCsv, backfillList, rateFor, roundMiles } from '../mileage-core.js';

const RATES = 'data/money/settings/mileage.md';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = m => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const usd = c => `$${(c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const stripRec = r => { const { path, id, pending, ...rec } = r; return rec; };
const stripContact = c => { const { path, id, pending, history, currentStage, nextStep, nextDate, nextOwner, lastContact, ...rec } = c; return rec; };
const stripLog = l => { const { path, id, pending, ...rec } = l; return rec; };

export function mileageView(root, ctx) {
  const d = data();
  const all = tripsFrom(d.contacts);
  const owner = ctx.owner || 'all', year = ctx.year || 'all';
  const trips = all.filter(t => (owner === 'all' || t.owner === owner) && (year === 'all' || t.date.startsWith(year)));
  const totals = mileageTotals(all, d.mileageRates);
  const years = [...new Set(all.map(t => t.date.slice(0, 4)))].sort().reverse();
  const todo = backfillList(d.contacts);
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/money', 'aria-label': 'Back to Money' }, icon('back')), h('h1', 'Mileage')),
    h('p.small.muted', 'Miles come from logged visits (Log a visit, Miles). Nothing is looked up from an address.'),
    h('section.card', { 'data-mileage-totals': '' },
      h('h2', 'Totals'),
      totals.length ? totals.map(Y => [
        h('h3', Y.year),
        h('p.small', Y.rate ? `Rate: $${Y.rate.rate} a mile${Y.rate.source ? `, from ${Y.rate.source}` : ''} (typed by ${Y.rate.set_by || 'an owner'}${Y.rate.set_at ? ', ' + niceDate(Y.rate.set_at) : ''})` : `No rate entered for ${Y.year}, so no deduction is shown.`),
        h('div.list', ...Y.owners.map(o => h('div.item', { 'data-mileage-owner': `${Y.year}-${o.owner}` }, h('div.main',
          h('div.title', `${o.owner}: ${o.miles} miles, ${o.trips} trip${o.trips === 1 ? '' : 's'}`),
          h('div.sub', o.estimate_cents === null ? 'Deduction: missing (no rate for this year)' : `Estimated deduction ${usd(o.estimate_cents)}: ${o.sum}. Estimate: confirm with your accountant.`))))),
        h('details', h('summary.small.muted', 'By month'), h('div.list', ...Y.months.map(m => h('div.item', h('div.main', h('div.title', monthName(m.month)),
          h('div.sub', Object.entries(m.by).map(([o, mi]) => `${o} ${mi} mi`).join(' · ')))))))]) : h('p.empty', 'No miles logged yet.'),
      h('button.wide', { type: 'button', 'data-mileage-rate': '', style: 'margin-top:10px', onclick: () => editRate(ctx.me) }, 'Rate per mile')),
    todo.length ? h('button.primary.wide', { type: 'button', 'data-backfill': '', style: 'margin-top:14px', onclick: () => backfill(ctx.me, () => ctx.redraw()) },
      `Add miles to past visits (${todo.reduce((n, x) => n + x.logs.length, 0)})`) : null,
    h('h2', 'Trips'),
    h('div.chips', ...['all', 'Corey', 'James'].map(o => h('button.chip', { type: 'button', 'aria-pressed': String(owner === o), onclick: () => ctx.go({ owner: o }) }, o === 'all' ? 'Both' : o))),
    years.length > 1 ? h('div.chips', ...['all', ...years].map(y => h('button.chip', { type: 'button', 'aria-pressed': String(year === y), onclick: () => ctx.go({ year: y }) }, y === 'all' ? 'All years' : y))) : null,
    trips.length ? h('div.list', { 'data-trips': '' }, ...trips.map(t => h('a.item', { href: `#/crm/${t.contactId}` },
      h('div.main', h('div.title', `${t.contact}: ${t.miles} mi`), h('div.sub', `${niceDate(t.date)} · ${t.owner} · ${t.kind === 'show' ? 'At a show' : 'Visit'}`)))))
      : h('p.empty', 'No trips with miles yet.'),
    all.length ? h('button.wide', { type: 'button', 'data-mileage-csv': '', style: 'margin-top:14px', onclick: () => exportCsv(tripsFrom(data().contacts), data().mileageRates) }, 'Export CSV for the accountant') : null);
}

function exportCsv(trips, rates) {
  const name = `nvr-mileage-${today()}.csv`;
  const blob = new Blob([mileageCsv(trips, rates)], { type: 'text/csv' });
  const file = typeof File === 'function' ? new File([blob], name, { type: 'text/csv' }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).catch(() => {}); return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  toast(`Saved ${name}`);
}

// The rate is the owners' entry: typed with its year, and where it came from.
function editRate(me) {
  const cur = data().mileageRates;
  sheet(close => {
    const y0 = String(new Date().getFullYear());
    const year = h('input', { type: 'number', inputmode: 'numeric', value: y0, 'aria-label': 'Year' });
    const rate = h('input', { type: 'number', inputmode: 'decimal', step: '0.001', min: '0', placeholder: 'e.g. the IRS business rate for that year', 'aria-label': 'Rate per mile ($)' });
    const source = h('input', { placeholder: 'Where it came from (optional)', 'aria-label': 'Where it came from' });
    const fillYear = () => { const r = rateFor(cur, year.value); rate.value = r ? r.rate : ''; source.value = r ? r.source : ''; };
    year.addEventListener('input', fillYear); fillYear();
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const y = Number(year.value), r = Number(rate.value);
      if (!(y >= 2020 && y <= 2100)) { err.textContent = 'Give the year the rate applies to.'; return; }
      if (!(r > 0 && r < 10)) { err.textContent = 'Type the rate per mile in dollars, for example 0.70.'; return; }
      const base = cur ? stripRec(cur) : null;
      const rates = (base?.rates || []).filter(x => Number(x.year) !== y);
      rates.push({ year: y, rate: r, ...(source.value.trim() ? { source: source.value.trim() } : {}), set_by: me, set_at: today() });
      rates.sort((a, b) => b.year - a.year);
      const errs = await save(RATES, { ...(base || {}), rates }, { base, message: 'Mileage: rate per mile' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Rate saved');
    };
    return [h('div.grab'), h('h3', 'Rate per mile'),
      h('p.small.muted', 'You type this; NVR HQ never fills it in. The deduction it gives is an estimate for your accountant to confirm.'),
      h('form', { onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Year'), year, h('label', 'Rate per mile ($)'), rate, h('label', 'Where it came from'), source, err,
        (cur?.rates || []).length ? h('p.small.muted', 'Saved: ' + cur.rates.map(x => `${x.year} $${x.rate}`).join(' · ')) : null,
        h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, 'Save')))];
  });
}

// Past visits with no miles: type a contact's round trip once and apply it.
function backfill(me, after) {
  sheet(close => {
    const body = h('div');
    const draw = () => {
      const todo = backfillList(data().contacts);
      if (!todo.length) { fill(body, h('p', 'Every logged visit has its miles.')); return; }
      fill(body, ...todo.map(({ contact: c, logs }) => {
        const known = c.miles_round_trip !== undefined && c.miles_round_trip !== '' ? c.miles_round_trip : '';
        const mi = h('input', { type: 'number', inputmode: 'decimal', step: '0.1', min: '0', value: known, placeholder: 'Round trip miles', 'aria-label': `Miles for ${c.name}` });
        const msg = h('p.field-error', { role: 'alert' });
        const btn = h('button.primary', { type: 'button', 'data-apply': c.id, onclick: async () => {
          const v = Number(mi.value);
          if (mi.value.trim() === '' || !(v >= 0 && v <= 2000)) { msg.textContent = 'Type the round trip in miles.'; return; }
          btn.disabled = true;
          const m = roundMiles(v);
          for (const l of logs) {
            const base = stripLog(l);
            const errs = await save(l.path, { ...base, miles: m }, { base, message: `Mileage: miles added to a past visit: ${c.name}` });
            if (errs.length) { msg.textContent = errs.join('; '); btn.disabled = false; return; }
          }
          if (Number(known) !== m) { const cb = stripContact(c); await save(`data/crm/${c.id}/contact.md`, { ...cb, miles_round_trip: m }, { base: cb, message: `Round-trip miles remembered: ${c.name}` }); }
          toast(`${logs.length} visit${logs.length === 1 ? '' : 's'} updated`);
          draw();
        } }, `Apply to ${logs.length} visit${logs.length === 1 ? '' : 's'}`);
        return h('section.card', { 'data-backfill-contact': c.id, style: 'margin-top:10px' },
          h('div.title', c.name), h('div.small.muted', logs.map(l => niceDate(l.date)).join(' · ')), mi, msg, h('div.row', { style: 'margin-top:8px' }, btn));
      }));
    };
    draw();
    return [h('div.grab'), h('h3', 'Add miles to past visits'),
      h('p.small.muted', 'One row per contact. Type the round trip once; it is added to each listed visit and remembered for next time. Skip any you are not sure of.'),
      body, h('div.sheet-actions', h('button.wide', { type: 'button', onclick: () => { close(); after && after(); } }, 'Done'))];
  }, { full: true });
}
