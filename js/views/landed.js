// Landed cost (Corey, 13 Dec 2026): Manufacturing, Landed cost. One file
// per scenario in data/mfg/landed/; what each channel pays in
// data/money/settings/channels.md. Owners' entries only; the sums are in
// landed-core.js and every figure shows the arithmetic behind it.
import { h, icon, toast, sheet, chipGroup, today, niceDate, fileStamp } from '../util.js';
import { data, save, freePath } from '../store.js';
import { SIZES } from '../schema.js';
import { landed, rateAge, marginOn, COST_KINDS, STALE_DAYS } from '../landed-core.js';
import { dollars, handCost, priceText, moneyText, MISSING } from '../mfg-core.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const clean = r => { for (const k of Object.keys(r)) if (r[k] === '' || r[k] === undefined || r[k] === null || (Array.isArray(r[k]) && !r[k].length)) delete r[k]; return r; };
const c4 = v => v === MISSING || v === null || v === undefined ? 'missing' : dollars(Math.round(v * 100) / 100, 4);
const contactName = id => data().contacts.find(c => c.id === id)?.name || id || '(no contact)';
const quoteName = q => q ? `${contactName(q.contact)}, ${niceDate(q.date)}${q.for ? ` (${q.for})` : ''}` : '(quote not found)';
const n = v => Number(v).toLocaleString('en-US');

// Candidate retail prices: the decided price, or every option still open.
function retailPrices(size) {
  const p = data().products.find(x => x.size === size);
  if (!p) return [];
  if (p.price_status === 'decided' && p.price) return [String(p.price)];
  return (p.price_options || []).map(String);
}

export function landedTab() {
  const all = [...data().landed].sort((a, b) => a.quote.localeCompare(b.quote) || a.name.localeCompare(b.name));
  return [
    h('p.small.muted', 'Turn a quote into the cost of a pack landed in Maryland. Every rate is yours, with where it came from and when you checked it. Anything empty shows as missing.'),
    h('button.primary.big.wide', { type: 'button', 'data-new-landed': '', onclick: () => editLanded(null) }, icon('plus'), 'New scenario'),
    all.length > 1 ? h('button.wide', { type: 'button', style: 'margin-top:10px', 'data-compare-landed': '', onclick: () => compareLanded(all) }, 'Compare scenarios side by side') : null,
    h('button.wide', { type: 'button', style: 'margin-top:10px', 'data-channels': '', onclick: editChannels }, 'What each sales channel pays'),
    h('h2', 'Scenarios'),
    all.length ? h('div.list', ...all.map(s => {
      const q = data().quotes.find(x => x.id === s.quote);
      const r = landed(s, { quote: q, products: data().products, today: today() });
      const first = r.results[0];
      const age = r.age;
      return h('button.item', { type: 'button', 'data-landed': s.id, onclick: () => openLanded(s) },
        h('div.main', h('div.title', s.name), h('div.sub', [quoteName(q), s.size, s.kind === 'sample' ? 'sample shipment' : null,
          first ? `${n(first.packs)} packs: ${first.perPack === MISSING ? 'missing' : c4(first.perPack) + ' a pack'}` : 'no quantities yet'].filter(Boolean).join(' · '))),
        age.stale.length ? h('span.badge.gold', 'old rates') : null);
    })) : h('p.empty', 'No scenarios yet. Start from a quote.'),
  ];
}

// ---- One scenario ----

export function openLanded(s) {
  sheet(close => {
    const q = data().quotes.find(x => x.id === s.quote);
    const { results, age, perPack } = landed(s, { quote: q, products: data().products, today: today() });
    const hand = handCost(data()).find(x => x.size === s.size);
    const channels = data().channels?.channels || [];
    const prices = retailPrices(s.size);
    const exc = results[0]?.excise;
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('h3', s.name),
      h('p.small.muted', [quoteName(q), s.size, perPack ? `${perPack} baits a pack` : null, s.kind === 'sample' ? 'a sample shipment' : 'an order'].filter(Boolean).join(' · ')),
      // Rates last checked
      h('div.card', { 'data-rate-age': '' },
        h('strong', 'Rates last checked: '), age.oldest ? niceDate(age.oldest, true) : 'no dates yet',
        age.stale.length ? h('p.small', { style: 'color:var(--gold);margin:6px 0 0' }, `Older than ${STALE_DAYS} days, check again: `, age.stale.map(x => `${x.what} (${x.days} days)`).join('; '), '.') : null,
        age.undated.length ? h('p.small.muted', { style: 'margin:6px 0 0' }, 'No date checked: ', age.undated.join('; '), '.') : null),
      ...results.map(r => h('div.card', { 'data-landed-qty': r.packs, style: 'margin-top:12px' },
        h('h4', { style: 'margin:0' }, `${n(r.packs)} packs`),
        r.perPack === MISSING
          ? [h('p', h('strong', 'Landed a pack: missing')), h('p.small', 'Still needed:'), h('ul.small', ...r.missing.map(m => h('li', m)))]
          : [h('p.big-figure', { style: 'margin:6px 0' }, h('strong', `${c4(r.perPack)} a pack`), h('span.muted', ` · ${c4(r.perBait)} a bait`)),
            h('details', h('summary', 'The sum behind it'), h('ul.small', ...r.lines.map(l => h('li', h('strong', l.what + ': '), l.sum))))],
        r.excise ? h('p.small', { 'data-excise': '' }, h('strong', 'Excise, kept apart: '),
          r.excise.each === MISSING ? `missing (${r.excise.missing.join(', ')})` : `${c4(r.excise.each)} a pack · ${r.excise.sum}`,
          r.excise.confirmed ? ' · confirmed' : h('span', { style: 'color:var(--gold)' }, ' · unconfirmed until you mark it confirmed')) : null)),
      h('h2', 'Beside hand-poured'),
      h('p.small', { 'data-hand': '' }, hand ? (hand.cents === MISSING ? `Hand-poured ${s.size}: missing (${hand.missing.join('; ')}).` : `Hand-poured ${s.size}: ${dollars(hand.cents)} a pack, from your pour and packing entries.`) : `No pours of ${s.size} logged yet, so there is no hand-poured cost to compare.`),
      h('h2', 'Margin a pack'),
      !channels.length ? h('p.small.muted', 'Margins need what each channel pays. Tap "What each sales channel pays" on the Landed cost tab.')
        : !prices.length ? h('p.small.muted', 'No candidate retail price for this size in Price and colours.')
        : h('div.table-wrap', { style: 'overflow-x:auto' }, h('table.compare', { 'data-margins': '' },
          h('thead', h('tr', h('th', 'Packs · price'), ...channels.map(c => h('th', c.name)))),
          h('tbody', ...results.flatMap(r => prices.map(p => h('tr', h('th', `${n(r.packs)} · $${p}`),
            ...channels.map(c => { const m = marginOn(c, p, r.perPack, r.excise?.each); return h('td', m.cents === MISSING ? h('span.muted', 'missing') : [h('strong', c4(m.cents)), h('div.small.muted', m.sum)]); }))))))),
      exc && !exc.confirmed ? h('p.small.muted', 'Margins include the excise figure, which is unconfirmed.') : null,
      h('p.small.muted', 'Margins: what the channel pays, less its fees, the landed cost and the excise. Before advertising, shipping to customers and overheads.'),
      s.body ? [h('h2', 'Notes'), h('p', { style: 'white-space:pre-wrap' }, s.body)] : null,
      h('div.sheet-actions.stack',
        h('button.primary.wide', { type: 'button', onclick: () => { close(); editLanded(s); } }, 'Edit'),
        h('button.wide', { type: 'button', onclick: () => { close(); editLanded({ ...s, id: null, path: null, name: `${s.name} (copy)` }); } }, 'Copy as a new scenario'))];
  }, { full: true });
}

// ---- Editing ----

// A small list editor: one group of inputs per line, with "Another" and ✕.
function rowsEditor(rows, spec, addLabel) {
  const items = [];
  const box = h('div.stack');
  const add = (r = {}) => {
    const els = {};
    const parts = spec.map(f => {
      let el;
      if (f.options) el = h('select', { 'aria-label': f.label }, h('option', { value: '' }, `${f.label}…`), ...Object.entries(f.options).map(([v, t]) => h('option', { value: v, selected: String(r[f.k] ?? '') === v }, t)));
      else el = h('input', { 'aria-label': f.label, placeholder: f.label, value: r[f.k] ?? '', type: f.type === 'date' ? 'date' : 'text', inputmode: f.type === 'num' || f.type === 'count' ? 'decimal' : undefined });
      els[f.k] = el;
      return el;
    });
    const row = h('fieldset.card.rowgroup', { style: 'display:grid;gap:6px;padding:10px;margin:0' }, ...parts,
      h('button.ghost', { type: 'button', onclick: () => { items.splice(items.indexOf(it), 1); row.remove(); } }, 'Remove this line'));
    const it = { els, row };
    items.push(it); box.append(row);
  };
  (rows || []).forEach(add);
  return {
    el: h('div', box, h('button.wide', { type: 'button', onclick: () => add() }, icon('plus'), addLabel)),
    read() {
      const out = [];
      for (const it of items) {
        const o = {};
        for (const f of spec) {
          let v = it.els[f.k].value.trim();
          if (f.type === 'count') v = v === '' ? '' : (/^\d+$/.test(v.replace(/,/g, '')) ? Number(v.replace(/,/g, '')) : NaN);
          else if (f.type === 'money') { const m = moneyText(v); v = m === null ? NaN : m; }
          else if (f.type === 'price') { const m = priceText(v); v = m === null ? NaN : m; }
          else if (f.type === 'num') v = v.replace(/[%\s]/g, '');
          if (Number.isNaN(v)) return [null, `"${it.els[f.k].value}" is not a number (${f.label}).`];
          o[f.k] = v;
        }
        clean(o);
        if (Object.keys(o).length) out.push(o);
      }
      return [out, null];
    },
  };
}

const RATE = { source: { k: 'source', label: 'Where it came from' }, checked: { k: 'checked', label: 'Date checked', type: 'date' } };

export function editLanded(s) {
  sheet(close => {
    const me = data().me;
    const quotes = [...data().quotes].sort((a, b) => b.date.localeCompare(a.date));
    const quote = chipGroup(Object.fromEntries(quotes.map(q => [q.id, quoteName(q)])), s?.quote || null, id => {
      // Starting from a quote fills the price lines from its tiers; check that
      // each quantity is in packs before you save.
      const q = quotes.find(x => x.id === id);
      if (q && !goodsBox.dataset.touched) { goodsBox.replaceChildren(); goods = rowsEditor((q.tiers || []).map(t => ({ packs: t.qty, price: t.price, per: ['pack', 'bait', '1000 baits'].includes(t.per) ? t.per : '' })), GOODS, 'Another quantity'); goodsBox.append(goods.el); }
      // The quote's tooling and sample costs, where the boxes are still empty.
      if (q && q.tooling != null && tooling.value === '') tooling.value = q.tooling;
      if (q && q.samples != null && samples.value === '') samples.value = q.samples;
    }, { label: 'Quote' });
    const name = h('input', { value: s?.name || '', 'aria-label': 'Scenario name', placeholder: 'e.g. Freight extra, by sea' });
    const kind = chipGroup({ order: 'An order', sample: 'A sample shipment' }, s?.kind || 'order', null, { label: 'What it is' });
    const size = chipGroup(Object.fromEntries(SIZES.map(x => [x, x])), s?.size || null, null, { label: 'Size' });
    const GOODS = [{ k: 'packs', label: 'Packs', type: 'count' }, { k: 'price', label: 'Price ($)', type: 'price' }, { k: 'per', label: 'Per', options: { pack: 'a pack', bait: 'a bait', '1000 baits': '1000 baits' } }];
    let goods = rowsEditor(s?.goods || [{ packs: 500 }, { packs: 2500 }, { packs: 10000 }], GOODS, 'Another quantity');
    const goodsBox = h('div', { oninput: () => { goodsBox.dataset.touched = '1'; } }, goods.el);
    const tooling = h('input', { value: s?.tooling ?? '', inputmode: 'decimal', 'aria-label': 'Tooling ($)', placeholder: '0 if none' });
    const samples = h('input', { value: s?.samples ?? '', inputmode: 'decimal', 'aria-label': 'Samples ($)' });
    const declared = chipGroup({ quoted: 'The factory price as quoted', entered: 'A value I enter' }, s?.declared || null, null, { label: 'Declared value for customs' });
    const declaredValue = h('input', { value: s?.declared_value ?? '', inputmode: 'decimal', 'aria-label': 'Declared value a pack ($)', placeholder: 'only if you enter one' });
    const tariff = h('input', { value: s?.tariff_code ?? '', 'aria-label': 'Tariff code' });
    const tariffBy = h('input', { value: s?.tariff_confirmed_by ?? '', 'aria-label': 'Confirmed by', placeholder: 'e.g. our customs broker' });
    const tariffChecked = h('input', { type: 'date', value: s?.tariff_checked ?? '', 'aria-label': 'Tariff code checked' });
    const duty = rowsEditor(s?.duty, [{ k: 'name', label: 'Layer, e.g. base duty' }, { k: 'rate', label: 'Rate %', type: 'num' }, RATE.source, RATE.checked], 'Another duty layer');
    const fees = rowsEditor(s?.fees, [{ k: 'name', label: 'Fee, e.g. processing' }, { k: 'rate', label: 'Rate % of declared value', type: 'num' }, { k: 'amount', label: 'Or a fixed amount ($)', type: 'money' }, { k: 'min', label: 'Minimum ($)', type: 'money' }, { k: 'max', label: 'Maximum ($)', type: 'money' }, RATE.source, RATE.checked], 'Another fee');
    const costs = rowsEditor(s?.costs || ['freight', 'insurance', 'payment', 'inspection', 'packaging'].map(k => ({ kind: k })),
      [{ k: 'kind', label: 'What', options: COST_KINDS }, { k: 'name', label: 'Details (optional)' }, { k: 'amount', label: 'Amount ($)', type: 'price' }, { k: 'per', label: 'Per', options: { shipment: 'the shipment', pack: 'a pack', payment: 'a payment' } }, { k: 'payments', label: 'How many payments', type: 'count' }, { k: 'percent', label: 'Or a % ', type: 'num' }, { k: 'of', label: '% of', options: { goods: 'the goods', declared: 'the declared value' } }, RATE.source, RATE.checked], 'Another cost');
    const reject = h('input', { value: s?.reject ?? '', inputmode: 'decimal', 'aria-label': 'Reject allowance %' });
    const rejectSrc = h('input', { value: s?.reject_source ?? '', 'aria-label': 'What the reject allowance rests on' });
    const rejectChecked = h('input', { type: 'date', value: s?.reject_checked ?? '', 'aria-label': 'Reject allowance checked' });
    const exRate = h('input', { value: s?.excise_rate ?? '', inputmode: 'decimal', 'aria-label': 'Excise rate %' });
    const exBasis = h('input', { value: s?.excise_basis ?? '', inputmode: 'decimal', 'aria-label': 'Excise basis a pack ($)', placeholder: 'from your tax adviser' });
    const exSrc = h('input', { value: s?.excise_source ?? '', 'aria-label': 'Excise: where it came from' });
    const exChecked = h('input', { type: 'date', value: s?.excise_checked ?? '', 'aria-label': 'Excise checked' });
    const exStatus = chipGroup({ unconfirmed: 'Unconfirmed', confirmed: 'Confirmed by our tax adviser' }, s?.excise_status || 'unconfirmed', null, { label: 'Excise' });
    const notes = h('textarea', { rows: 3, 'aria-label': 'Notes' }, s?.body || '');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!quote.value) { err.textContent = 'Choose the quote.'; return; }
      if (!name.value.trim()) { err.textContent = 'Give the scenario a name.'; return; }
      if (!size.value) { err.textContent = 'Choose the size.'; return; }
      const read = {};
      for (const [k, ed] of Object.entries({ goods, duty, fees, costs })) { const [v, e] = ed.read(); if (e) { err.textContent = e; return; } read[k] = v; }
      const money = [tooling, samples].map(x => moneyText(x.value));
      if (money.includes(null)) { err.textContent = 'Write tooling and samples as amounts like 150 or 150.00.'; return; }
      const dv = priceText(declaredValue.value), eb = priceText(exBasis.value);
      if (dv === null || eb === null) { err.textContent = 'Write the declared value and the excise basis as amounts like 0.90.'; return; }
      const num = x => x.value.trim().replace(/[%\s]/g, '');
      const base = s?.path ? strip(s) : null;
      const path = s?.path || freePath('data/mfg/landed', `${fileStamp()}-${me.toLowerCase()}`);
      const rec = clean({ quote: quote.value, name: name.value.trim(), kind: kind.value || 'order', size: size.value, goods: read.goods,
        tooling: money[0], samples: money[1], declared: declared.value || '', declared_value: dv,
        tariff_code: tariff.value.trim(), tariff_confirmed_by: tariffBy.value.trim(), tariff_checked: tariffChecked.value,
        duty: read.duty, fees: read.fees, costs: read.costs, reject: num(reject), reject_source: rejectSrc.value.trim(), reject_checked: rejectChecked.value,
        excise_rate: num(exRate), excise_basis: eb, excise_source: exSrc.value.trim(), excise_checked: exChecked.value, excise_status: exStatus.value || 'unconfirmed',
        body: notes.value.trim() });
      const errs = await save(path, rec, { base, message: s?.path ? 'Landed cost: update' : 'Landed cost: new scenario' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Saved');
    };
    return [h('div.grab'), h('h3', s?.path ? 'Edit scenario' : 'New scenario'),
      h('p.small.muted', 'Only figures you have from a quote, a broker, a forwarder or your tax adviser, each with where it came from and the date you checked it. Leave anything you don\'t have empty: it shows as missing.'),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Quote'), quote.el, h('label', 'Scenario name'), name, h('label', 'What it is'), kind.el, h('label', 'Size'), size.el,
        h('h4', 'Price at each quantity'), h('p.small.muted', 'In packs. Filled from the quote when you pick it: check each quantity is packs, not baits.'), goodsBox,
        h('label', 'Tooling ($), spread over the packs in each order'), tooling, h('label', 'Samples ($)'), samples,
        h('h4', 'Customs'), h('label', 'Declared value'), declared.el, declaredValue,
        h('label', 'Tariff code'), tariff, h('label', 'Tariff code confirmed by'), tariffBy, h('label', 'Tariff code checked'), tariffChecked,
        h('label', 'Duty layers, each on the declared value'), duty.el,
        h('label', 'Customs fees (processing, harbour)'), fees.el,
        h('h4', 'Other costs'), h('p.small.muted', 'Freight, insurance, payment and bank fees, inspection and packaging are all needed. Enter 0 with a source when one does not apply.'), costs.el,
        h('h4', 'Rejects'), h('label', 'Reject allowance %'), reject, h('label', 'What it rests on'), rejectSrc, h('label', 'Checked'), rejectChecked,
        h('h4', 'Federal excise tax, kept apart'), h('p.small.muted', 'Worked out on a selling price, not the factory price, and different for direct sales. Use the basis your tax adviser gives you.'),
        h('label', 'Rate %'), exRate, h('label', 'Basis a pack ($)'), exBasis, h('label', 'Where it came from'), exSrc, h('label', 'Checked'), exChecked, h('label', 'Status'), exStatus.el,
        h('h4', 'Notes'), notes, err,
        h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, 'Save')))];
  }, { full: true });
}

// ---- Channels ----

export function editChannels() {
  sheet(close => {
    const cur = data().channels;
    const rows = rowsEditor(cur?.channels || [{ name: 'Own store', basis: 'retail' }, { name: 'Tackle shop', basis: 'share' }],
      [{ k: 'name', label: 'Channel' }, { k: 'basis', label: 'NVR receives', options: { retail: 'the retail price', share: 'a % of retail', fixed: 'a fixed price a pack' } },
        { k: 'share', label: '% of retail', type: 'num' }, { k: 'fixed', label: 'Fixed price a pack ($)', type: 'money' },
        { k: 'fee_percent', label: 'Fees, % of what it receives', type: 'num' }, { k: 'fee_fixed', label: 'Fees, fixed a pack ($)', type: 'money' }, RATE.source, RATE.checked], 'Another channel');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const [list, e] = rows.read();
      if (e) { err.textContent = e; return; }
      if (!list.length) { err.textContent = 'Add at least one channel.'; return; }
      const errs = await save('data/money/settings/channels.md', { channels: list }, { base: cur ? strip(cur) : null, message: 'Channels: update' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Saved');
    };
    return [h('div.grab'), h('h3', 'What each sales channel pays'),
      h('p.small.muted', 'For the margins on landed cost. Your own figures, with where each came from. Nothing is filled in from the plans.'),
      rows.el, err,
      h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'button', onclick: go }, 'Save'))];
  }, { full: true });
}

// ---- Side by side ----

function compareLanded(all) {
  sheet(close => {
    const res = all.map(s => ({ s, r: landed(s, { quote: data().quotes.find(q => q.id === s.quote), products: data().products, today: today() }) }));
    const qtys = [...new Set(res.flatMap(x => x.r.results.map(r => r.packs)))].sort((a, b) => a - b);
    const cell = (x, packs) => { const r = x.r.results.find(y => y.packs === packs); return !r ? '—' : r.perPack === MISSING ? h('span.muted', 'missing') : c4(r.perPack); };
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('h3', 'Scenarios side by side'),
      h('p.small.muted', 'Landed cost a pack. Excise is not included; open a scenario for it and for the sum behind each figure.'),
      h('div', { style: 'overflow-x:auto' }, h('table.compare', { 'data-landed-compare': '' },
        h('thead', h('tr', h('th', ''), ...res.map(x => h('th', x.s.name)))),
        h('tbody',
          h('tr', h('th', 'Quote'), ...res.map(x => h('td', quoteName(data().quotes.find(q => q.id === x.s.quote))))),
          h('tr', h('th', 'Size'), ...res.map(x => h('td', x.s.size))),
          ...qtys.map(p => h('tr', h('th', `${n(p)} packs`), ...res.map(x => h('td', cell(x, p))))),
          h('tr', h('th', 'Rates last checked'), ...res.map(x => h('td', x.r.age.oldest ? niceDate(x.r.age.oldest, true) : 'no dates', x.r.age.stale.length ? h('div.small', { style: 'color:var(--gold)' }, 'some older than 30 days') : null)))))),
    ];
  }, { full: true });
}
