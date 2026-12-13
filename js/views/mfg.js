// Manufacturing: quotes as given, samples, and orders with receiving (orders.js).
// Owners enter everything here; agents only read. Nothing is filled in from
// the plans or research: a field nobody has an answer for stays empty.
import { h, fill, icon, toast, sheet, chipGroup, today, niceDate, fileStamp, photoPicker } from '../util.js';
import { data, save, photoUrl, freePath } from '../store.js';
import { SAMPLE_STATUS } from '../schema.js';
import { ordersTab } from './orders.js';
import { landedTab } from './landed.js';
import { dollars, moneyText, priceText, COMPARE_ROWS, compareCell, tierText, perBait } from '../mfg-core.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const clean = r => { for (const k of Object.keys(r)) if (r[k] === '' || r[k] === undefined || r[k] === null || (Array.isArray(r[k]) && !r[k].length)) delete r[k]; return r; };
const vendors = () => data().contacts.filter(c => c.type === 'manufacturer' || c.type === 'packaging-vendor').sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
export const contactName = id => data().contacts.find(c => c.id === id)?.name || id || '(no contact)';
const TABS = { quotes: 'Quotes', landed: 'Landed cost', samples: 'Samples', orders: 'Orders' };
// The comparison's cells, with dates written the way the rest of the app writes them.
const cell = (q, k) => (k === 'date' || k === 'valid_until') && q[k] ? [niceDate(q[k], true)] : compareCell(q, k);

export function mfgView(root, ctx) {
  const tab = TABS[ctx.tab] ? ctx.tab : 'quotes';
  const tabs = chipGroup(TABS, tab, v => ctx.go({ tab: v || 'quotes' }), { label: 'Show' });
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Manufacturing')),
    tabs.el,
    ...(tab === 'quotes' ? quotesTab(ctx) : tab === 'landed' ? landedTab(ctx) : tab === 'orders' ? ordersTab(ctx) : samplesTab(ctx)));
}

// ---- Quotes ----

function quoteRow(q) {
  const first = (q.tiers || [])[0];
  const bits = [niceDate(q.date), q.for, first ? tierText(first, q.currency) + ((q.tiers || []).length > 1 ? ` +${q.tiers.length - 1} more` : '') : 'no prices yet'].filter(Boolean);
  return h('button.item', { type: 'button', 'data-quote': q.id, onclick: () => openQuote(q) },
    h('div.main', h('div.title', contactName(q.contact)), h('div.sub', bits.join(' · '), q.pending ? ' · waiting to send' : '')),
    (q.photos || []).length ? h('span.badge', `${q.photos.length} photo${q.photos.length > 1 ? 's' : ''}`) : null);
}

function quotesTab() {
  const qs = [...data().quotes].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return [
    h('p.small.muted', 'Record each quote exactly as the manufacturer gave it. Leave anything they did not say empty.'),
    h('button.primary.big.wide', { type: 'button', onclick: () => editQuote(null) }, icon('plus'), 'New quote'),
    qs.length > 1 ? h('button.wide', { type: 'button', style: 'margin-top:10px', onclick: () => compare(qs) }, 'Compare quotes side by side') : null,
    h('h2', 'Quotes'),
    qs.length ? h('div.list', ...qs.map(quoteRow)) : h('p.empty', 'No quotes yet.'),
  ];
}

function vendorPicker(value, label = 'Manufacturer') {
  const vs = vendors();
  const opts = Object.fromEntries(vs.map(c => [c.id, c.name]));
  if (value && !opts[value]) opts[value] = contactName(value);
  const g = chipGroup(opts, value || null, null, { label });
  return { el: vs.length ? g.el : h('p.empty', 'No manufacturers or packaging vendors in the CRM yet. Add one in the CRM first.'), get value() { return g.value; } };
}

// A small editable list of price tiers: quantity, price, per.
function tiersEditor(tiers) {
  const rows = [];
  const box = h('div.stack');
  const add = (t = {}) => {
    const qty = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: t.qty ?? '', 'aria-label': 'Quantity', placeholder: 'Qty' });
    const price = h('input', { inputmode: 'decimal', value: t.price ?? '', 'aria-label': 'Unit price', placeholder: '$ each' });
    const per = h('input', { value: t.per ?? '', 'aria-label': 'Price per', placeholder: 'per bait / pack / 1000 baits', list: 'per-options' });
    const row = h('div.tier', qty, price, per, h('button.ghost', { type: 'button', 'aria-label': 'Remove this price', onclick: () => { rows.splice(rows.indexOf(r), 1); row.remove(); } }, '✕'));
    const r = { qty, price, per, row };
    rows.push(r); box.append(row);
  };
  (tiers?.length ? tiers : [{}]).forEach(add);
  return {
    el: h('div', h('datalist#per-options', ...['bait', 'pack', '1000 baits'].map(v => h('option', { value: v }))), box,
      h('button.wide', { type: 'button', onclick: () => add() }, icon('plus'), 'Another quantity')),
    // Returns [tiers, error]
    read() {
      const out = [];
      for (const r of rows) {
        const q = r.qty.value.trim(), p = r.price.value.trim(), per = r.per.value.trim();
        if (!q && !p && !per) continue;
        if (!/^\d+$/.test(q) || Number(q) < 1) return [null, 'Each price needs a whole-number quantity.'];
        const m = priceText(p);
        if (m === null) return [null, `"${p}" is not an amount. Write it like 0.185 (up to four decimals).`];
        out.push(clean({ qty: Number(q), price: m, per }));
      }
      return [out, null];
    },
  };
}

export function editQuote(q) {
  sheet(close => {
    const me = data().me;
    const vendor = vendorPicker(q?.contact);
    const f = (k, label, attrs = {}) => { const el = h('input', { value: q?.[k] ?? '', 'aria-label': label, ...attrs }); return [h('label', label), el, el]; };
    const [lDate, , date] = f('date', 'Date given', { type: 'date', value: q?.date || today() });
    const [lBy, , by] = f('given_by', 'Given by (their name)');
    const [lFor, , what] = f('for', 'What was quoted', { placeholder: 'their words, e.g. 5 inch paddle tail' });
    const [lCur, , cur] = f('currency', 'Currency, as given', { placeholder: 'e.g. USD' });
    const tiers = tiersEditor(q?.tiers);
    const [lMin, , minOrder] = f('min_order', 'Minimum order', { placeholder: 'their words' });
    const [lTool, , tooling] = f('tooling', 'Tooling or mold cost ($)', { inputmode: 'decimal' });
    const [lToolN, , toolingNote] = f('tooling_note', 'Tooling, as they said it', { placeholder: 'their words' });
    const [lSample, , sample] = f('sample_cost', 'Sample cost ($)', { inputmode: 'decimal' });
    const [lLead, , lead] = f('lead_time', 'Lead time', { placeholder: 'their words' });
    const [lPay, , pay] = f('payment_terms', 'Payment terms', { placeholder: 'their words' });
    const [lMat, , mat] = f('material', 'Material');
    const [lCol, , cols] = f('colours', 'Colours');
    const [lPack, , pack] = f('packing', 'Packing', { placeholder: 'e.g. bulk bags, or retail-ready' });
    const [lInc, , inc] = f('includes', 'What is included');
    const [lFr, , freight] = f('freight', 'Freight, as given');
    const [lOr, , origin] = f('origin', 'Ships from (country)');
    const [lValid, , valid] = f('valid_until', 'Valid until', { type: 'date' });
    const photos = photoPicker(q?.photos || [], { label: 'Photo of the quote', photoUrl });
    const notes = h('textarea', { rows: 4, 'aria-label': 'Notes' }, q?.body || '');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!vendor.value) { err.textContent = 'Choose the manufacturer.'; return; }
      const [tl, terr] = tiers.read();
      if (terr) { err.textContent = terr; return; }
      const tool = moneyText(tooling.value), samp = moneyText(sample.value);
      if (tool === null || samp === null) { err.textContent = 'Write tooling and sample cost as amounts like 800 or 800.00, or leave them empty.'; return; }
      const base = q ? strip(q) : null;
      const path = q ? q.path : freePath('data/mfg/quotes', `${fileStamp()}-${me.toLowerCase()}`);
      const stamp = path.split('/').pop().replace(/\.md$/, '');
      const newPhotos = photos.files('data/mfg/photos', stamp);
      const rec = clean({ ...(base || {}), contact: vendor.value, date: date.value, given_by: by.value.trim(), for: what.value.trim(), currency: cur.value.trim(),
        tiers: tl, min_order: minOrder.value.trim(), tooling: tool, tooling_note: toolingNote.value.trim(), sample_cost: samp, lead_time: lead.value.trim(),
        payment_terms: pay.value.trim(), material: mat.value.trim(), colours: cols.value.trim(), packing: pack.value.trim(), includes: inc.value.trim(),
        freight: freight.value.trim(), origin: origin.value.trim(), valid_until: valid.value,
        photos: [...(q?.photos || []), ...newPhotos.map(p => p.path)], body: notes.value.trim() });
      if (!rec.date) { err.textContent = 'Give the date of the quote.'; return; }
      const errs = await save(path, rec, { base, photos: newPhotos, message: q ? 'Quote: update' : 'Quote: new' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast(q ? 'Saved' : 'Quote saved');
    };
    return [h('div.grab'), h('h3', q ? 'Edit quote' : 'New quote'),
      h('p.small.muted', 'Only what they said. Empty means not given.'),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Manufacturer'), vendor.el, lDate, date, lBy, by, lFor, what,
        h('h4', 'Price'), lCur, cur, h('label', 'Unit price at each quantity'), tiers.el, lMin, minOrder, lTool, tooling, lToolN, toolingNote, lSample, sample,
        h('h4', 'Terms'), lLead, lead, lPay, pay, lFr, freight, lOr, origin, lValid, valid,
        h('h4', 'What it includes'), lMat, mat, lCol, cols, lPack, pack, lInc, inc,
        h('h4', 'Photos and notes'), photos.el, h('label', 'Notes'), notes,
        err,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
          h('button.primary.grow', { type: 'submit' }, q ? 'Save' : 'Save quote')))];
  }, { full: true });
}

function photosEl(list) {
  if (!list?.length) return null;
  return h('div.photo-row', ...list.map(p => { const img = h('img.photo-small', { alt: 'Photo', loading: 'lazy' }); photoUrl(p).then(u => { if (u) { img.src = u; img.onclick = () => window.open(u, '_blank'); } }).catch(() => {}); return img; }));
}

export function openQuote(q) {
  sheet(close => {
    const kv = [];
    for (const [k, label] of COMPARE_ROWS) {
      const c = cell(q, k);
      if (c.length === 1 && c[0] === "not given") continue;
      kv.push(h('dt', label), h('dd', ...c.flatMap((x, i) => i ? [h('br'), x] : [x])));
    }
    const pb = (q.tiers || []).map(t => [t, perBait(t)]).filter(([, v]) => v !== null);
    const samples = data().samples.filter(s => s.quote === q.id);
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('h3', contactName(q.contact)),
      h('dl.kv.card', ...kv),
      pb.length ? h('p.small.muted', 'Per bait: ', pb.map(([t, v]) => `${Number(t.qty).toLocaleString('en-US')} at ${!q.currency || /^(usd|us\$|\$|us dollars?|dollars?)$/i.test(q.currency.trim()) ? dollars(v, 4) : `${q.currency.trim()} ${+(v / 100).toFixed(6)}`}`).join('; '), '. Worked out only from prices they gave per bait or per 1000 baits.') : null,
      h('p.small.muted', 'Anything not shown was not given.'),
      photosEl(q.photos),
      q.body ? [h('h2', 'Notes'), h('p', { style: 'white-space:pre-wrap' }, q.body)] : null,
      samples.length ? [h('h2', 'Samples'), h('div.list', ...samples.map(s => sampleRow(s, close)))] : null,
      h('div.sheet-actions.stack',
        h('button.primary.wide', { type: 'button', onclick: () => { close(); editQuote(q); } }, 'Edit the quote'),
        h('button.wide', { type: 'button', onclick: () => { close(); editSample(null, { contact: q.contact, quote: q.id }); } }, 'Ask for a sample'))];
  }, { full: true });
}

// Side by side: one column per chosen quote, each line exactly as given.
function compare(all) {
  // Start with the newest quote from each manufacturer.
  const chosen = new Set();
  for (const q of all) if (![...chosen].some(id => all.find(x => x.id === id).contact === q.contact)) chosen.add(q.id);
  sheet(close => {
    const table = h('div.compare-wrap');
    const draw = () => {
      const qs = all.filter(q => chosen.has(q.id));
      if (!qs.length) { table.replaceChildren(h('p.empty', 'Choose at least one quote above.')); return; }
      table.replaceChildren(h('table.compare',
        h('thead', h('tr', h('th', ''), ...qs.map(q => h('th', { scope: 'col' }, contactName(q.contact))))),
        h('tbody', ...COMPARE_ROWS.map(([k, label]) => h('tr', h('th', { scope: 'row' }, label),
          ...qs.map(q => { const c = cell(q, k); return h('td' + (c[0] === 'not given' ? '.muted' : ''), ...c.flatMap((x, i) => i ? [h('br'), x] : [x])); }))))));
    };
    const picks = h('div.chips', { role: 'group', 'aria-label': 'Quotes to compare' }, ...all.map(q => {
      const b = h('button.chip', { type: 'button', 'aria-pressed': String(chosen.has(q.id)), onclick: () => { chosen.has(q.id) ? chosen.delete(q.id) : chosen.add(q.id); b.setAttribute('aria-pressed', String(chosen.has(q.id))); draw(); } },
        `${contactName(q.contact)}, ${niceDate(q.date)}`);
      return b;
    }));
    draw();
    return [h('div.row', h('h3.grow', 'Compare quotes'), h('button.ghost', { type: 'button', onclick: close }, 'Close')),
      picks, h('p.small.muted', 'Each line is as the manufacturer gave it. "not given" means they did not say. Prices in different currencies or per different units are not comparable as they stand.'),
      table];
  }, { full: true });
}

// ---- Samples ----

function sampleRow(s, after) {
  const bits = [s.what, s.received ? `received ${niceDate(s.received)}` : s.requested ? `requested ${niceDate(s.requested)}` : null].filter(Boolean);
  return h('button.item', { type: 'button', 'data-sample': s.id, onclick: () => { after && after(); openSample(s); } },
    h('div.main', h('div.title', contactName(s.contact)), h('div.sub', bits.join(' · '), s.pending ? ' · waiting to send' : '')),
    h('span.badge' + (s.status === 'approved' ? '.gold' : ''), SAMPLE_STATUS[s.status]));
}

function samplesTab() {
  const ss = [...data().samples].sort((a, b) => (b.received || b.requested || b.id).localeCompare(a.received || a.requested || a.id));
  const open = ss.filter(s => ['requested', 'received'].includes(s.status)), done = ss.filter(s => !open.includes(s));
  return [
    h('p.small.muted', 'Samples asked for and received, with your notes and photos.'),
    h('button.primary.big.wide', { type: 'button', onclick: () => editSample(null) }, icon('plus'), 'New sample'),
    h('h2', 'Waiting or to judge'), open.length ? h('div.list', ...open.map(s => sampleRow(s))) : h('p.empty', 'None.'),
    done.length ? [h('h2', 'Decided'), h('div.list', ...done.map(s => sampleRow(s)))] : null,
  ];
}

export function editSample(s, preset = {}) {
  sheet(close => {
    const me = data().me;
    const vendor = vendorPicker(s?.contact || preset.contact, 'From');
    const what = h('input', { value: s?.what || '', 'aria-label': 'What', placeholder: 'e.g. 5 inch, three colours' });
    const status = chipGroup(SAMPLE_STATUS, s?.status || 'requested', null, { label: 'Status' });
    const req = h('input', { type: 'date', value: s?.requested || (s ? '' : today()), 'aria-label': 'Requested' });
    const rec_ = h('input', { type: 'date', value: s?.received || '', 'aria-label': 'Received' });
    const quotes = () => data().quotes.filter(q => q.contact === vendor.value);
    const qopts = Object.fromEntries(data().quotes.map(q => [q.id, `${contactName(q.contact)}, ${niceDate(q.date)}`]));
    const quote = chipGroup(qopts, s?.quote || preset.quote || null, null, { allowNone: true, label: 'Quote' });
    const photos = photoPicker(s?.photos || [], { label: 'Add a photo', photoUrl });
    const notes = h('textarea', { rows: 5, 'aria-label': 'Notes' }, s?.body || '');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!vendor.value) { err.textContent = 'Choose who it is from.'; return; }
      if (!what.value.trim()) { err.textContent = 'Say what the sample is.'; what.focus(); return; }
      const base = s ? strip(s) : null;
      const path = s ? s.path : freePath('data/mfg/samples', `${fileStamp()}-${me.toLowerCase()}`);
      const stamp = path.split('/').pop().replace(/\.md$/, '');
      const newPhotos = photos.files('data/mfg/photos', stamp);
      const q = quote.value && quotes().some(x => x.id === quote.value) ? quote.value : (quote.value || '');
      const rec = clean({ ...(base || {}), contact: vendor.value, what: what.value.trim(), status: status.value, requested: req.value, received: rec_.value,
        quote: q, photos: [...(s?.photos || []), ...newPhotos.map(p => p.path)], body: notes.value.trim() });
      if (rec.status === 'received' && !rec.received) rec.received = today();
      const errs = await save(path, rec, { base, photos: newPhotos, message: s ? 'Sample: update' : 'Sample: new' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast(s ? 'Saved' : 'Sample saved');
    };
    return [h('div.grab'), h('h3', s ? 'Edit sample' : 'New sample'),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'From'), vendor.el, h('label', 'What'), what, h('label', 'Status'), status.el,
        h('label', 'Requested'), req, h('label', 'Received'), rec_,
        Object.keys(qopts).length ? [h('label', 'From which quote (optional)'), quote.el] : null,
        h('label', 'Photos'), photos.el, h('label', 'Your notes'), notes, err,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
          h('button.primary.grow', { type: 'submit' }, s ? 'Save' : 'Save sample')))];
  }, { full: true });
}

export function openSample(s) {
  sheet(close => {
    const kv = [];
    const add = (k, v) => v && kv.push(h('dt', k), h('dd', v));
    add('From', contactName(s.contact)); add('What', s.what); add('Status', SAMPLE_STATUS[s.status]);
    add('Requested', s.requested && niceDate(s.requested, true)); add('Received', s.received && niceDate(s.received, true));
    const q = s.quote && data().quotes.find(x => x.id === s.quote);
    add('Quote', q ? `${contactName(q.contact)}, ${niceDate(q.date)}` : null);
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('h3', `Sample: ${s.what}`), h('dl.kv.card', ...kv), photosEl(s.photos),
      s.body ? [h('h2', 'Notes'), h('p', { style: 'white-space:pre-wrap' }, s.body)] : h('p.empty', 'No notes yet.'),
      h('div.sheet-actions.stack',
        h('button.primary.wide', { type: 'button', onclick: () => { close(); editSample(s); } }, 'Edit, add notes or photos'),
        q ? h('button.wide', { type: 'button', onclick: () => { close(); openQuote(q); } }, 'Open the quote') : null)];
  }, { full: true });
}

