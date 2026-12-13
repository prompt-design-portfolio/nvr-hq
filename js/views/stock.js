// Stock: hand-pour sessions, packing, stock out (samples, giveaways, sales),
// stock on hand worked out from those and factory deliveries, stock on order,
// and cost per pack with the sum behind it. Owners enter; agents only read.
import { h, fill, icon, toast, sheet, chipGroup, today, niceDate, fileStamp, photoPicker } from '../util.js';
import { data, save, photoUrl, freePath } from '../store.js';
import { SIZES, OUT_KINDS, STOCK_SOURCES } from '../schema.js';
import { batchesSection, editBatch } from './batches.js';
import { stockOnHand, stockOnOrder, stockReadyDate, handCost, factoryCost, baitsPerPack, dollars, MISSING } from '../mfg-core.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const clean = r => { for (const k of Object.keys(r)) if (r[k] === '' || r[k] === undefined || r[k] === null || (Array.isArray(r[k]) && !r[k].length)) delete r[k]; return r; };
const n = v => Number(v || 0).toLocaleString('en-US');
const SRC = { hand: 'Hand-poured', factory: 'Factory' };
const contactName = id => data().contacts.find(c => c.id === id)?.name || id || '';
const stockInput = () => { const d = data(); return { pours: d.pours, packing: d.packing, stockout: d.stockout, deliveries: d.deliveries, orders: d.orders, products: d.products }; };
const colours = () => { const d = data(); return [...new Set([...d.pours, ...d.packing, ...d.stockout].map(r => r.colour).concat(d.orders.flatMap(o => (o.lines || []).map(l => l.colour))).filter(Boolean))]; };
const items = () => { const d = data(); return [...new Set([...d.money.map(m => m.item), ...d.pours.flatMap(p => (p.supplies || []).map(s => s.item)), ...d.packing.flatMap(p => (p.packaging || []).map(s => s.item)), ...d.orders.flatMap(o => (o.lines || []).map(l => l.item))].filter(Boolean))]; };

export function stockView(root, ctx) {
  const d = data();
  const oh = stockOnHand(stockInput());
  const readyBy = stockReadyDate(d.schedule);
  const onOrder = stockOnOrder(d.orders, d.deliveries, readyBy);
  const costs = [...handCost({ pours: d.pours, packing: d.packing, money: d.money, orders: d.orders, products: d.products }),
    ...factoryCost({ orders: d.orders, deliveries: d.deliveries, money: d.money, quotes: d.quotes, packing: d.packing, products: d.products })];
  const recent = [...d.pours.map(r => ({ r, t: 'pour' })), ...d.packing.map(r => ({ r, t: 'packing' })), ...d.stockout.map(r => ({ r, t: 'out' }))]
    .sort((a, b) => b.r.date.localeCompare(a.r.date) || b.r.id.localeCompare(a.r.id)).slice(0, 15);
  const sizes = [...new Set(oh.rows.map(r => r.size))];
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Stock')),
    h('div.quick',
      h('button.primary', { type: 'button', onclick: () => editPour(null) }, icon('plus'), 'Pour'),
      h('button', { type: 'button', onclick: () => editPacking(null) }, icon('plus'), 'Pack'),
      h('button', { type: 'button', onclick: () => editOut(null) }, icon('plus'), 'Stock out')),
    oh.problems.length ? h('div.banner.warn', { role: 'alert' }, h('strong', 'Check these entries: '), ...oh.problems.map(p => h('p.small', p))) : null,
    h('h2', 'On hand'),
    oh.rows.length ? sizes.map(s => [h('h4', s), h('div.list', ...oh.rows.filter(r => r.size === s).map(r =>
      h('button.item', { type: 'button', 'data-stock': `${r.size}|${r.colour}|${r.source}`, onclick: () => showMoves(r) },
        h('div.main', h('div.title', r.colour), h('div.sub', SRC[r.source])),
        h('span.amount', `${n(r.packs)} packs · ${n(r.baits)} loose`))))]) : h('p.empty', 'No stock yet. It fills in from pour sessions, factory deliveries, packing and stock out.'),
    oh.rows.length ? h('p.small.muted', `In all: ${n(oh.rows.reduce((a, r) => a + r.packs, 0))} packs and ${n(oh.rows.reduce((a, r) => a + r.baits, 0))} loose baits. Tap a line to see every entry behind it.`) : null,
    h('h2', 'On order'),
    onOrder.length ? [h('div.list', ...onOrder.map(o => h('div.item', h('div.main',
      h('div.title', `${o.size} ${o.colour}: ${n(o.qty)} ${o.unit === 'pack' ? 'packs' : 'baits'}`),
      h(['late', 'no date'].includes(o.by) ? 'div.sub.late' : 'div.sub', `${o.number} · ${o.arrive ? `expected ${niceDate(o.arrive, true)}` : 'no arrival date'}${readyBy ? ` · ${o.by === 'in time' ? 'before' : o.by === 'late' ? 'after' : 'no date for'} the stock-ready date` : ''}`))))),
      readyBy ? h('p.small.muted', `By the stock-ready date (${niceDate(readyBy, true)}): ${byLaunch(oh.rows, onOrder)}`) : null]
      : h('p.empty', 'Nothing on order. Open production orders show here with what is still to come.'),
    ...batchesSection(),
    h('h2', 'Cost per pack'),
    costs.length ? h('div.list', ...costs.map(c => h('button.item', { type: 'button', 'data-cost': `${c.source}|${c.size}|${c.colour || ''}`, onclick: () => showCost(c) },
      h('div.main', h('div.title', `${c.size}${c.colour ? ' ' + c.colour : ''}, ${c.source === 'hand' ? 'hand-poured' : `factory ${c.number}`}`),
        h(c.cents === MISSING ? 'div.sub.late' : 'div.sub', c.cents === MISSING ? `Missing: ${c.missing[0]}${c.missing.length > 1 ? ` and ${c.missing.length - 1} more` : ''}` : 'Tap to see the sum')),
      h('span.amount', c.cents === MISSING ? 'missing' : dollars(c.cents)))))
      : h('p.empty', 'Nothing to cost yet. It comes from pour sessions (with supplies used) and factory orders, priced from Money entries.'),
    h('h2', 'Recent entries'),
    recent.length ? h('div.list', ...recent.map(({ r, t }) => h('button.item', { type: 'button', 'data-entry': r.id, onclick: () => (t === 'pour' ? editPour : t === 'packing' ? editPacking : editOut)(r) },
      h('div.main', h('div.title', t === 'pour' ? `Pour: ${r.size} ${r.colour}, ${n(r.poured)} poured` : t === 'packing' ? `Packed: ${r.size} ${r.colour}, ${n(r.packs)} packs` : `${OUT_KINDS[r.kind]}: ${r.size} ${r.colour}, ${n(r.quantity)} ${r.unit === 'pack' ? 'packs' : 'baits'}`),
        h('div.sub', [niceDate(r.date), t === 'pour' ? `by ${r.poured_by}` : `by ${r.by}`, r.contact ? contactName(r.contact) : '', r.pending ? 'waiting to send' : ''].filter(Boolean).join(' · '))))))
      : h('p.empty', 'No stock entries yet.'));
}

function byLaunch(rows, onOrder) {
  const t = { pack: 0, bait: 0 };
  for (const o of onOrder.filter(o => o.by === 'in time')) t[o.unit === 'pack' ? 'pack' : 'bait'] += o.qty;
  const packs = rows.reduce((a, r) => a + r.packs, 0), baits = rows.reduce((a, r) => a + r.baits, 0);
  const late = onOrder.filter(o => o.by !== 'in time').length;
  return `${n(packs + t.pack)} packs and ${n(baits + t.bait)} loose baits if orders arrive as expected (on hand now plus orders due by then)${late ? `; ${late} order line${late > 1 ? 's' : ''} due later or with no date not counted` : ''}.`;
}

function showMoves(r) {
  sheet(close => [h('div.row', h('h3.grow', `${r.size} ${r.colour}, ${SRC[r.source].toLowerCase()}`), h('button.ghost', { type: 'button', onclick: close }, 'Close')),
    h('p', `${n(r.packs)} packs and ${n(r.baits)} loose baits on hand.`),
    h('div.list', ...r.moves.map(m => h('div.item', h('div.main', h('div.title', m.text), h('div.sub', `${niceDate(m.date, true)} · ${m.entry}`)),
      h('span.amount', [m.packs ? `${m.packs > 0 ? '+' : ''}${n(m.packs)} packs` : '', m.baits ? `${m.baits > 0 ? '+' : ''}${n(m.baits)} baits` : ''].filter(Boolean).join(' '))))),
  ], { full: true });
}

function showCost(c) {
  sheet(close => [h('div.row', h('h3.grow', `Cost per pack: ${c.size}${c.colour ? ' ' + c.colour : ''}`), h('button.ghost', { type: 'button', onclick: close }, 'Close')),
    h('p', c.source === 'hand' ? 'Hand-poured: supplies used on every pour of this size, priced from Money entries, plus packaging.' : `Factory, order ${c.number}: the agreed price, tooling spread over the baits ordered, freight and duties spread over the good baits received, plus packaging.`),
    c.cents === MISSING ? [h('h4', 'Missing, so no figure'), h('ul', ...c.missing.map(x => h('li', x)))] : h('p.big-num', dollars(c.cents)),
    c.lines.length ? [h('h4', 'The sum'), h('ul', ...c.lines.map(x => h('li', x)))] : null,
    h('p.small.muted', 'Only real entries are used. Units are never converted and nothing is estimated.'),
  ], { full: true });
}

// Rows of item, quantity and unit (supplies used, packaging used).
function usedRows(list, label) {
  const rows = [], box = h('div.stack');
  const add = (u = {}) => {
    const item = h('input', { value: u.item || '', 'aria-label': `${label} item`, placeholder: 'Item', list: 'stock-items' });
    const qty = h('input', { inputmode: 'decimal', value: u.quantity ?? '', 'aria-label': `${label} quantity`, placeholder: 'Qty' });
    const unit = h('input', { value: u.unit || '', 'aria-label': `${label} unit`, placeholder: 'Unit' });
    const row = h('div.tier', item, qty, unit, h('button.ghost', { type: 'button', 'aria-label': 'Remove', onclick: () => { rows.splice(rows.indexOf(r), 1); row.remove(); } }, '✕'));
    const r = { item, qty, unit, row }; rows.push(r); box.append(row);
  };
  (list?.length ? list : [{}]).forEach(add);
  return {
    el: h('div', h('datalist#stock-items', ...items().map(v => h('option', { value: v }))), box, h('button.wide', { type: 'button', onclick: () => add() }, icon('plus'), 'Another')),
    read() {
      const out = [];
      for (const r of rows) {
        const i = r.item.value.trim(), q = r.qty.value.trim(), u = r.unit.value.trim();
        if (!i && !q && !u) continue;
        if (!i) return [null, `${label}: say which item.`];
        if (!/^\d+(\.\d{1,4})?$/.test(q)) return [null, `${label}: give the quantity of ${i} as a number, like 2 or 0.5.`];
        out.push(clean({ item: i, quantity: q, unit: u }));
      }
      return [out, null];
    },
  };
}

const sizePick = v => chipGroup(Object.fromEntries(SIZES.map(s => [s, s])), v || null, null, { label: 'Size' });
const colourInput = v => h('input', { value: v || '', 'aria-label': 'Colour', list: 'stock-colours', placeholder: 'Colour' });
const colourList = () => h('datalist#stock-colours', ...colours().map(v => h('option', { value: v })));
const whole = (v, min = 0) => /^\d+$/.test(String(v).trim()) && Number(v) >= min;
const actions = (close, label) => h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, label));

export function editPour(r) {
  sheet(close => {
    const me = data().me;
    const date = h('input', { type: 'date', value: r?.date || today(), 'aria-label': 'Date' });
    const by = chipGroup({ Corey: 'Corey', James: 'James', Both: 'Both' }, r?.poured_by || me, null, { label: 'Poured by' });
    const size = sizePick(r?.size), colour = colourInput(r?.colour);
    const recipes = [...data().lab.recipes].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const recipe = h('select', { 'aria-label': 'Recipe' }, h('option', { value: '' }, 'No recipe'), ...recipes.map(x => h('option', { value: x.id, selected: r?.recipe === x.id }, `${x.name}${x.date ? ', ' + x.date : ''}`)));
    const poured = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: r?.poured ?? '', 'aria-label': 'Baits poured' });
    const rejected = h('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', value: r?.rejected ?? '', 'aria-label': 'Rejected' });
    const reason = h('input', { value: r?.reason || '', 'aria-label': 'Why rejected', placeholder: 'e.g. air bubbles' });
    const hours = h('input', { inputmode: 'decimal', value: r?.hours ?? '', 'aria-label': 'Hours', placeholder: 'e.g. 2.5' });
    const supplies = usedRows(r?.supplies, 'Supplies');
    const photos = photoPicker(r?.photos || [], { label: 'Add a photo', photoUrl });
    const notes = h('textarea', { rows: 3, 'aria-label': 'Notes' }, r?.body || '');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!size.value) { err.textContent = 'Choose the size.'; return; }
      if (!colour.value.trim()) { err.textContent = 'Type the colour.'; return; }
      if (!whole(poured.value, 1)) { err.textContent = 'Type how many baits were poured.'; return; }
      if (rejected.value.trim() && !whole(rejected.value)) { err.textContent = 'Rejected is a whole number.'; return; }
      if (Number(rejected.value || 0) > Number(poured.value)) { err.textContent = 'More rejected than poured.'; return; }
      if (Number(rejected.value || 0) > 0 && !reason.value.trim()) { err.textContent = 'Say why they were rejected.'; return; }
      if (hours.value.trim() && !/^\d+(\.\d{1,2})?$/.test(hours.value.trim())) { err.textContent = 'Hours as a number, like 2.5.'; return; }
      const [sup, e1] = supplies.read(); if (e1) { err.textContent = e1; return; }
      const base = r ? strip(r) : null;
      const path = r ? r.path : freePath('data/stock/pours', `${fileStamp()}-${me.toLowerCase()}`);
      const stamp = path.split('/').pop().replace(/\.md$/, '');
      const shots = photos.files('data/stock/photos', `pour-${stamp}`);
      const rec = clean({ ...(base || {}), date: date.value, poured_by: by.value, size: size.value, colour: colour.value.trim(), recipe: recipe.value,
        poured: Number(poured.value), rejected: rejected.value.trim() ? Number(rejected.value) : '', reason: reason.value.trim(), hours: hours.value.trim(),
        supplies: sup, photos: [...(r?.photos || []), ...shots.map(p => p.path)], body: notes.value.trim() });
      for (const k of ['rejected', 'reason', 'hours', 'recipe']) if (rec[k] === '' || rec[k] === undefined) delete rec[k];
      const errs = await save(path, rec, { base, photos: shots, message: r ? 'Stock: update a pour' : 'Stock: pour session' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Pour saved');
    };
    return [h('div.grab'), h('h3', r ? 'Edit pour session' : 'Hand-pour session'), colourList(),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Date'), date, h('label', 'Poured by'), by.el, h('label', 'Size'), size.el, h('label', 'Colour'), colour,
        h('label', 'Recipe from the Pour Lab'), recipe,
        h('div.row', h('div.grow', h('label', 'Baits poured'), poured), h('div.grow', h('label', 'Rejected'), rejected)),
        h('label', 'Why rejected'), reason, h('label', 'Hours'), hours,
        h('label', 'Supplies used (for cost per pack)'), supplies.el,
        h('label', 'Photos'), photos.el, h('label', 'Notes'), notes, err, actions(close, 'Save pour'),
        r && !r.pending && !data().batches.some(b => b.from === r.id) ? h('button.wide', { type: 'button', 'data-batch-from-pour': '', onclick: () => { close(); editBatch({ source: 'hand', from: r.id, date: r.date, size: r.size, colour: r.colour, quantity: r.poured - (r.rejected || 0) }); } }, 'Make a batch code for this pour') : null)];
  }, { full: true });
}

export function editPacking(r) {
  sheet(close => {
    const me = data().me;
    const date = h('input', { type: 'date', value: r?.date || today(), 'aria-label': 'Date' });
    const by = chipGroup({ Corey: 'Corey', James: 'James', Both: 'Both' }, r?.by || me, null, { label: 'Packed by' });
    const per = h('p.small.muted');
    const size = chipGroup(Object.fromEntries(SIZES.map(s => [s, s])), r?.size || null, v => { const b = baitsPerPack(data().products, v); per.textContent = b ? `${b} baits a pack (from the product file).` : 'No pack size for this size in the product files.'; }, { label: 'Size' });
    const colour = colourInput(r?.colour);
    const source = chipGroup(STOCK_SOURCES, r?.source || 'hand', null, { label: 'Baits from' });
    const packs = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: r?.packs ?? '', 'aria-label': 'Packs made' });
    const packaging = usedRows(r?.packaging, 'Packaging');
    // Which batch the packs came from, so each pack carries its batch code.
    const batches = [...data().batches].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const batch = h('select', { 'aria-label': 'Batch code', 'data-pack-batch': '', onchange: e => {
      const b = batches.find(x => x.code === e.target.value);
      if (b) { size.value = b.size; colour.value = b.colour; source.value = b.source; }
    } }, h('option', { value: '' }, 'No batch code'), ...batches.map(b => h('option', { value: b.code, selected: r?.batch === b.code }, `${b.code}: ${b.size} ${b.colour}`)));
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!size.value) { err.textContent = 'Choose the size.'; return; }
      const bt = batches.find(x => x.code === batch.value);
      if (bt && (bt.size !== size.value || bt.colour !== colour.value.trim())) { err.textContent = `Batch ${bt.code} is ${bt.size} ${bt.colour}; the size and colour must match it.`; return; }
      if (!baitsPerPack(data().products, size.value)) { err.textContent = 'No pack size for this size in the product files.'; return; }
      if (!colour.value.trim()) { err.textContent = 'Type the colour.'; return; }
      if (!whole(packs.value, 1)) { err.textContent = 'Type how many packs were made.'; return; }
      const [pk, e1] = packaging.read(); if (e1) { err.textContent = e1; return; }
      const base = r ? strip(r) : null;
      const path = r ? r.path : freePath('data/stock/packing', `${fileStamp()}-${me.toLowerCase()}`);
      const rec = clean({ ...(base || {}), date: date.value, by: by.value, size: size.value, colour: colour.value.trim(), source: source.value, batch: batch.value, packs: Number(packs.value), packaging: pk });
      const errs = await save(path, rec, { base, message: r ? 'Stock: update packing' : 'Stock: packing' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Packing saved');
    };
    return [h('div.grab'), h('h3', r ? 'Edit packing' : 'Packing'), colourList(),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Batch code'), batch,
        h('label', 'Date'), date, h('label', 'Packed by'), by.el, h('label', 'Size'), size.el, per, h('label', 'Colour'), colour,
        h('label', 'Baits from'), source.el, h('label', 'Packs made'), packs,
        h('label', 'Packaging used (for cost per pack)'), packaging.el, err, actions(close, 'Save packing'))];
  }, { full: true });
}

export function editOut(r) {
  sheet(close => {
    const me = data().me;
    const kind = chipGroup(OUT_KINDS, r?.kind || 'sample', v => { who.hidden = v !== 'sample' && v !== 'sale'; }, { label: 'Kind' });
    const size = sizePick(r?.size), colour = colourInput(r?.colour);
    const unit = chipGroup({ pack: 'Packs', bait: 'Loose baits' }, r?.unit || 'pack', null, { label: 'Packs or baits' });
    const qty = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: r?.quantity ?? '', 'aria-label': 'How many' });
    const source = chipGroup(STOCK_SOURCES, r?.source || 'hand', null, { label: 'From' });
    const cs = data().contacts.filter(c => ['tackle-shop', 'guide', 'customer', 'club', 'media'].includes(c.type)).sort((a, b) => a.name.localeCompare(b.name));
    const contact = h('select', { 'aria-label': 'Contact' }, h('option', { value: '' }, 'No contact'), ...cs.map(c => h('option', { value: c.id, selected: r?.contact === c.id }, c.name)));
    const who = h('div', h('label', 'To (CRM contact)'), contact);
    who.hidden = !['sample', 'sale'].includes(kind.value);
    const date = h('input', { type: 'date', value: r?.date || today(), 'aria-label': 'Date' });
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!size.value) { err.textContent = 'Choose the size.'; return; }
      if (!colour.value.trim()) { err.textContent = 'Type the colour.'; return; }
      if (!whole(qty.value, 1)) { err.textContent = 'Type how many.'; return; }
      const base = r ? strip(r) : null;
      const path = r ? r.path : freePath('data/stock/out', `${fileStamp()}-${me.toLowerCase()}`);
      const rec = clean({ ...(base || {}), date: date.value, by: r?.by || me, kind: kind.value, size: size.value, colour: colour.value.trim(), unit: unit.value,
        quantity: Number(qty.value), source: source.value, contact: who.hidden ? '' : contact.value });
      const errs = await save(path, rec, { base, message: r ? 'Stock: update stock out' : 'Stock: out' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Saved');
    };
    return [h('div.grab'), h('h3', r ? 'Edit stock out' : 'Stock out'), colourList(),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Kind'), kind.el, h('label', 'Size'), size.el, h('label', 'Colour'), colour,
        h('label', 'Packs or loose baits'), unit.el, h('label', 'How many'), qty, h('label', 'From'), source.el, who,
        h('label', 'Date'), date, err, actions(close, 'Save'))];
  }, { full: true });
}
