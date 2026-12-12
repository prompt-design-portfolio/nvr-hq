// Orders and receiving: a purchase order per run (production or packaging),
// its deposit and balance linked to money entries, and deliveries counted in.
// Owners enter everything; agents only read. Fields nobody has an answer for
// stay empty: nothing is filled in from the plans or a quote as if agreed.
import { h, icon, toast, sheet, chipGroup, today, niceDate, fileStamp, photoPicker } from '../util.js';
import { data, save, photoUrl, freePath } from '../store.js';
import { ORDER_KINDS, ORDER_STATUS, SIZES, UNITS } from '../schema.js';
import { cents, dollars, moneyText, priceText, priceShow, nextOrderNumber, receivedLines, lineName, isOpen } from '../mfg-core.js';
import { editEntry } from './money.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const clean = r => { for (const k of Object.keys(r)) if (r[k] === '' || r[k] === undefined || r[k] === null || (Array.isArray(r[k]) && !r[k].length)) delete r[k]; return r; };
const contactName = id => data().contacts.find(c => c.id === id)?.name || id || '(no contact)';
const vendorOpts = () => Object.fromEntries(data().contacts.filter(c => c.type === 'manufacturer' || c.type === 'packaging-vendor')
  .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name)).map(c => [c.id, c.name]));
const STATUS_ORDER = ['ordered', 'in-production', 'shipped', 'quoted', 'received', 'cancelled'];
const qtyText = (n, unit) => `${Number(n).toLocaleString('en-US')} ${(UNITS[unit] || 'Baits').toLowerCase()}`;
const colours = () => [...new Set([...data().orders.flatMap(o => (o.lines || []).map(l => l.colour)), ...data().quotes.flatMap(q => String(q.colours || '').split(/,\s*/))].filter(Boolean))];
const paidEntry = p => p?.money && data().money.find(m => m.id === p.money);

function orderRow(o) {
  const lines = (o.lines || []).map(l => `${lineName(l)} ${qtyText(l.qty, l.unit)}`);
  const unpaid = ['deposit', 'balance'].filter(k => o[k] && !o[k].money && (o[k].amount || o[k].due) && o.status !== 'cancelled');
  const sub = [ORDER_KINDS[o.kind], ORDER_STATUS[o.status], lines.slice(0, 2).join(', ') + (lines.length > 2 ? ` +${lines.length - 2} more` : ''),
    o.ship_promised && ['ordered', 'in-production'].includes(o.status) ? `ships ${niceDate(o.ship_promised)}` : '',
    o.arrive_expected && isOpen(o) ? `arrives ${niceDate(o.arrive_expected)}` : ''].filter(Boolean);
  return h('button.item', { type: 'button', 'data-order': o.id, onclick: () => openOrder(o) },
    h('div.main', h('div.title', `${o.number} · ${contactName(o.contact)}`), h('div.sub', sub.join(' · '), o.pending ? ' · waiting to send' : '')),
    unpaid.length ? h('span.badge', `${unpaid.length} to pay`) : null);
}

export function ordersTab() {
  const os = [...data().orders].sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || String(b.number).localeCompare(String(a.number)));
  const open = os.filter(o => !['received', 'cancelled'].includes(o.status)), done = os.filter(o => ['received', 'cancelled'].includes(o.status));
  return [
    h('p.small.muted', 'One order per run, production or packaging. Enter what was agreed; leave anything not agreed empty.'),
    h('button.primary.big.wide', { type: 'button', onclick: () => editOrder(null) }, icon('plus'), 'New order'),
    h('h2', 'Open orders'),
    open.length ? h('div.list', ...open.map(orderRow)) : h('p.empty', 'No open orders.'),
    done.length ? [h('h2', 'Received or cancelled'), h('div.list', ...done.map(orderRow))] : null,
  ];
}

// One editable order line: production lines have size and colour, packaging
// lines an item. Quantity, unit, and the agreed price per unit.
function linesEditor(lines, kindNow) {
  const rows = [];
  const box = h('div.stack');
  const add = (l = {}) => {
    const size = chipGroup(Object.fromEntries(SIZES.map(s => [s, s])), l.size || null, null, { label: 'Size' });
    const colour = h('input', { value: l.colour || '', 'aria-label': 'Colour', placeholder: 'Colour', list: 'colour-options' });
    const item = h('input', { value: l.item || '', 'aria-label': 'Item', placeholder: 'e.g. 5 inch bags' });
    const qty = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: l.qty ?? '', 'aria-label': 'Quantity', placeholder: 'Qty' });
    const unit = h('select', { 'aria-label': 'Unit' }, ...Object.entries(UNITS).map(([k, v]) => h('option', { value: k, selected: (l.unit || 'bait') === k }, v.toLowerCase())));
    const price = h('input', { inputmode: 'decimal', value: l.unit_price ?? '', 'aria-label': 'Agreed price', placeholder: '$ agreed' });
    const per = h('select', { 'aria-label': 'Price per' }, h('option', { value: '' }, 'per …'), ...Object.entries(UNITS).map(([k, v]) => h('option', { value: k, selected: l.per === k }, `per ${k}`)));
    const prod = h('div', size.el, colour), pack = h('div', item);
    const row = h('div.card.order-line', prod, pack, h('div.tier', qty, unit, price, per),
      h('button.ghost', { type: 'button', onclick: () => { rows.splice(rows.indexOf(r), 1); row.remove(); } }, 'Remove this line'));
    const r = { size, colour, item, qty, unit, price, per, row, show: k => { prod.hidden = k !== 'production'; pack.hidden = k !== 'packaging'; } };
    r.show(kindNow());
    rows.push(r); box.append(row);
  };
  (lines?.length ? lines : [{}]).forEach(add);
  return {
    el: h('div', h('datalist#colour-options', ...colours().map(v => h('option', { value: v }))), box,
      h('button.wide', { type: 'button', onclick: () => add() }, icon('plus'), 'Another line')),
    show: k => rows.forEach(r => r.show(k)),
    read(kind) {
      const out = [];
      for (const r of rows) {
        const q = r.qty.value.trim(), p = r.price.value.trim();
        const l = kind === 'production' ? { size: r.size.value, colour: r.colour.value.trim() } : { item: r.item.value.trim() };
        if (!q && !p && !l.colour && !l.item && !l.size) continue;
        if (!/^\d+$/.test(q) || Number(q) < 1) return [null, 'Each line needs a whole-number quantity.'];
        if (kind === 'production' && (!l.size || !l.colour)) return [null, 'Each production line needs a size and a colour.'];
        if (kind === 'packaging' && !l.item) return [null, 'Each packaging line needs an item.'];
        const m = priceText(p);
        if (m === null) return [null, `"${p}" is not a price. Write it like 0.185 (up to four decimals).`];
        if (m && !r.per.value) return [null, 'Say what each price is per: bait, pack or item.'];
        out.push(clean({ ...l, qty: Number(q), unit: r.unit.value, unit_price: m, per: m ? r.per.value : '' }));
      }
      return [out, null];
    },
  };
}

function payEditor(p, label) {
  const amount = h('input', { inputmode: 'decimal', value: p?.amount || '', 'aria-label': `${label} amount`, placeholder: '$' });
  const due = h('input', { type: 'date', value: p?.due || '', 'aria-label': `${label} due` });
  return {
    el: h('div.row', h('div.grow', h('label', `${label} amount`), amount), h('div.grow', h('label', 'Due'), due)),
    read() {
      const a = moneyText(amount.value);
      if (a === null) return [null, `${label}: "${amount.value}" is not an amount.`];
      const v = clean({ amount: a, due: due.value, money: p?.money });
      return [Object.keys(v).length ? v : null, null];
    },
  };
}

export function editOrder(o, preset = {}) {
  sheet(close => {
    const me = data().me;
    const vopts = vendorOpts();
    if (o?.contact && !vopts[o.contact]) vopts[o.contact] = contactName(o.contact);
    const vendor = chipGroup(vopts, o?.contact || preset.contact || null, () => drawQuotes(), { label: 'Supplier' });
    let lines;
    const kind = chipGroup(ORDER_KINDS, o?.kind || preset.kind || 'production', v => { lines.show(v); prodOnly.hidden = v !== 'production'; }, { label: 'Kind' });
    const number = h('input', { value: o?.number || nextOrderNumber(data().orders, today().slice(0, 4)), 'aria-label': 'Order number' });
    const status = chipGroup(ORDER_STATUS, o?.status || 'ordered', null, { label: 'Status' });
    const quoteBox = h('div');
    let quote = { value: o?.quote || preset.quote || null };
    const drawQuotes = () => {
      const qs = data().quotes.filter(q => q.contact === vendor.value);
      const opts = Object.fromEntries(qs.map(q => [q.id, `${niceDate(q.date)}${q.for ? ', ' + q.for : ''}`]));
      if (quote.value && !opts[quote.value]) quote.value = null;
      quote = chipGroup(opts, quote.value, null, { allowNone: true, label: 'Quote' });
      quoteBox.replaceChildren(qs.length ? [h('label', 'From quote (optional)'), quote.el] : []);
    };
    drawQuotes();
    lines = linesEditor(o?.lines, () => kind.value);
    const tooling = h('input', { inputmode: 'decimal', value: o?.tooling || '', 'aria-label': 'Tooling or mold cost ($)' });
    const ready = h('input', { type: 'checkbox', checked: !!o?.retail_ready });
    const noTool = h('input', { type: 'checkbox', checked: !!o?.no_tooling });
    const fip = h('input', { type: 'checkbox', checked: !!o?.freight_in_price });
    const prodOnly = h('div', h('label', 'Tooling or mold cost on this order ($)'), tooling,
      h('label.check', noTool, ' No tooling on this order'),
      h('label.check', fip, ' Freight is in the agreed price'),
      h('label.check', ready, ' Arrives packed, ready to sell'),
      h('p.small.muted', 'Tick these only when it was agreed. Cost per pack says "missing" until tooling and freight are entered or ticked.'));
    prodOnly.hidden = kind.value !== 'production';
    const deposit = payEditor(o?.deposit, 'Deposit'), balance = payEditor(o?.balance, 'Balance');
    const ship = h('input', { type: 'date', value: o?.ship_promised || '', 'aria-label': 'Promised ship date' });
    const arrive = h('input', { type: 'date', value: o?.arrive_expected || '', 'aria-label': 'Expected arrival' });
    const photos = photoPicker(o?.photos || [], { label: 'Add a photo', photoUrl });
    const notes = h('textarea', { rows: 4, 'aria-label': 'Notes' }, o?.body || '');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!vendor.value) { err.textContent = 'Choose the supplier.'; return; }
      if (!number.value.trim()) { err.textContent = 'Give the order a number.'; return; }
      if (data().orders.some(x => x.number === number.value.trim() && x.id !== o?.id)) { err.textContent = `${number.value.trim()} is already used by another order.`; return; }
      const [ls, e1] = lines.read(kind.value); if (e1) { err.textContent = e1; return; }
      const t = moneyText(tooling.value); if (t === null) { err.textContent = 'The tooling cost is not an amount.'; return; }
      if (t && noTool.checked) { err.textContent = 'Either enter a tooling cost or tick "No tooling", not both.'; return; }
      const [dep, e2] = deposit.read(); if (e2) { err.textContent = e2; return; }
      const [bal, e3] = balance.read(); if (e3) { err.textContent = e3; return; }
      const base = o ? strip(o) : null;
      const path = o ? o.path : freePath('data/mfg/orders', `${fileStamp()}-${me.toLowerCase()}`);
      const stamp = path.split('/').pop().replace(/\.md$/, '');
      const shots = photos.files('data/mfg/photos', `order-${stamp}`);
      const prod = kind.value === 'production';
      const rec = clean({ ...(base || {}), number: number.value.trim(), contact: vendor.value, kind: kind.value, status: status.value, quote: quote.value,
        lines: ls, tooling: prod ? t : '', retail_ready: prod && ready.checked ? true : undefined, no_tooling: prod && noTool.checked ? true : undefined,
        freight_in_price: prod && fip.checked ? true : undefined, deposit: dep, balance: bal,
        ship_promised: ship.value, arrive_expected: arrive.value, photos: [...(o?.photos || []), ...shots.map(p => p.path)], body: notes.value.trim() });
      for (const [k, box] of [['retail_ready', ready], ['no_tooling', noTool], ['freight_in_price', fip]]) if (!(prod && box.checked)) delete rec[k];
      if (!dep) delete rec.deposit; if (!bal) delete rec.balance;
      const errs = await save(path, rec, { base, photos: shots, message: o ? 'Manufacturing: update an order' : 'Manufacturing: new order' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      // A new number: move the Money entries that name the old one, so
      // payments, freight and duties stay with the order.
      if (o && o.number !== rec.number) {
        for (const m of data().money.filter(m => m.order === o.number)) {
          const e2 = await save(m.path, { ...strip(m), order: rec.number }, { base: strip(m), message: 'Money: order number changed' });
          if (e2.length) { err.textContent = e2.join('; '); return; }
        }
      }
      close(); toast(o ? 'Order saved' : `${rec.number} saved`);
    };
    return [h('div.grab'), h('h3', o ? `Edit ${o.number}` : 'New order'),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Supplier'), Object.keys(vopts).length ? vendor.el : h('p.empty', 'No manufacturers or packaging vendors in the CRM yet. Add one in the CRM first.'),
        h('label', 'Kind'), kind.el,
        h('div.row', h('div.grow', h('label', 'Order number'), number)),
        h('label', 'Status'), status.el,
        quoteBox,
        h('h4', 'Lines'),
        o && data().deliveries.some(d => d.order === o.id) ? h('p.small.late', 'Deliveries are counted against these lines by size, colour and unit. Changing them leaves what arrived unmatched.') : null,
        lines.el,
        prodOnly,
        h('h4', 'Payments'), deposit.el, balance.el,
        h('h4', 'Dates'),
        h('label', 'Promised ship date'), ship, h('label', 'Expected arrival'), arrive,
        h('h4', 'Photos and notes'), photos.el, h('label', 'Notes'), notes,
        err,
        h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, 'Save order')))];
  }, { full: true });
}

export function openOrder(o0) {
  sheet(close => {
    const o = data().orders.find(x => x.id === o0.id) || o0;
    const kv = [];
    const add = (k, v) => v && kv.push(h('dt', k), h('dd', v));
    add('Supplier', contactName(o.contact)); add('Kind', ORDER_KINDS[o.kind]); add('Status', ORDER_STATUS[o.status]);
    if (o.quote) { const q = data().quotes.find(x => x.id === o.quote); add('Quote', q ? `${niceDate(q.date, true)}${q.for ? ', ' + q.for : ''}` : o.quote); }
    add('Tooling or mold', o.tooling && dollars(cents(o.tooling)));
    add('Packed, ready to sell', o.retail_ready ? 'Yes' : '');
    add('Promised ship date', o.ship_promised && niceDate(o.ship_promised, true));
    add('Expected arrival', o.arrive_expected && niceDate(o.arrive_expected, true));
    const rl = receivedLines(o, data().deliveries);
    const lineRows = rl.map(l => h('div.item', h('div.main',
      h('div.title', `${lineName(l)}: ${qtyText(l.ordered, l.unit)} ordered`),
      h('div.sub', [l.unit_price ? `${priceShow(l.unit_price, data().quotes.find(q => q.id === o.quote)?.currency)} per ${l.per || '?'}` : 'price not entered',
        l.received ? `${l.received.toLocaleString('en-US')} arrived, ${l.good.toLocaleString('en-US')} good, ${l.rejected.toLocaleString('en-US')} rejected` : 'none arrived yet',
        l.ordered && l.to_come ? `${l.to_come.toLocaleString('en-US')} still to come` : '',
        l.reasons.length ? `why: ${l.reasons.join('; ')}` : ''].filter(Boolean).join(' · ')))));
    const pay = (k, label) => {
      const p = o[k];
      if (!p) return null;
      const m = paidEntry(p);
      const text = `${label}: ${p.amount ? dollars(cents(p.amount)) : 'amount not entered'}${p.due ? `, due ${niceDate(p.due, true)}` : ''}`;
      if (p.money) return h('div.item', h('div.main', h('div.title', text), h('div.sub', m ? `Paid: ${niceDate(m.date, true)}, ${m.what} (${dollars(cents(m.amount))})` : 'Paid: linked to a money entry')));
      return h('div.item', h('div.main', h('div.title', text), h('div.sub', 'Not paid yet'),
        h('div.row', { style: 'margin-top:6px' },
          h('button', { type: 'button', onclick: () => { close(); recordPayment(o, k, label); } }, 'Record payment'),
          h('button', { type: 'button', onclick: () => { close(); linkPayment(o, k, label); } }, 'Already in Money'))));
    };
    const unmatched = rl.filter(l => !l.ordered && l.received);
    const dupNo = data().orders.filter(x => x.number === o.number && x.status !== 'cancelled').length > 1;
    const others = data().money.filter(m => m.order === o.number && m.id !== o.deposit?.money && m.id !== o.balance?.money);
    const dels = data().deliveries.filter(d => d.order === o.id).sort((a, b) => a.date.localeCompare(b.date));
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('h3', `${o.number} · ${contactName(o.contact)}`),
      dupNo ? h('div.banner.warn', { role: 'alert' }, `Another order is also numbered ${o.number}. Give one of them a new number (Edit order), or their payments, freight and duties mix.`) : null,
      unmatched.length ? h('div.banner.warn', { role: 'alert' }, `Arrived but matching no ordered line: ${unmatched.map(l => `${lineName(l)} (${l.received})`).join(', ')}. Was a line changed after it arrived?`) : null,
      h('dl.kv.card', ...kv),
      h('h4', 'Lines'), rl.length ? h('div.list', ...lineRows) : h('p.empty', 'No lines entered.'),
      h('h4', 'Payments'),
      (o.deposit || o.balance) ? h('div.list', pay('deposit', 'Deposit'), pay('balance', 'Balance')) : h('p.empty', 'No deposit or balance entered.'),
      ...(others.length ? [h('p.small.muted', 'Other money entries for this order:'), h('div.list', ...others.map(m => h('div.item', h('div.main', h('div.title', m.what), h('div.sub', `${niceDate(m.date, true)} · ${dollars(cents(m.amount))}`)))))] : []),
      ...(dels.length ? [h('h4', 'Deliveries'), h('div.list', ...dels.map(d => h('div.item', h('div.main', h('div.title', `Received ${niceDate(d.date, true)}`),
        h('div.sub', (d.lines || []).map(l => `${lineName(l)}: ${Number(l.received).toLocaleString('en-US')} arrived${l.rejected ? `, ${Number(l.rejected).toLocaleString('en-US')} rejected` : ''}`).join(' · '))))))] : []),
      o.body ? h('p', { style: 'white-space:pre-wrap' }, o.body) : null,
      h('div.sheet-actions.stack',
        ['ordered', 'in-production', 'shipped'].includes(o.status) ? h('button.primary.wide', { type: 'button', onclick: () => { close(); receive(o); } }, 'Receive a delivery') : null,
        h('button.wide', { type: 'button', onclick: () => { close(); editOrder(o); } }, 'Edit order'))];
  }, { full: true });
}

// Link a payment already entered in Money (no second expense).
function linkPayment(o, k, label) {
  sheet(close => {
    const used = new Set(data().orders.flatMap(x => [x.deposit?.money, x.balance?.money]).filter(Boolean));
    const cands = data().money.filter(m => m.direction === 'out' && !used.has(m.id)).sort((a, b) => b.date.localeCompare(a.date));
    const likely = cands.filter(m => m.order === o.number || (o[k]?.amount && m.amount === o[k].amount));
    const list = likely.length ? likely : cands.slice(0, 30);
    const pick = async m => {
      const cur = data().orders.find(x => x.id === o.id) || o;
      const errs = await save(cur.path, { ...strip(cur), [k]: { ...cur[k], money: m.id } }, { base: strip(cur), message: `Manufacturing: ${label.toLowerCase()} linked to Money` });
      if (errs.length) { toast(errs.join('; ')); return; }
      close(); toast('Linked');
    };
    return [h('div.row', h('h3.grow', `Which entry paid the ${label.toLowerCase()}?`), h('button.ghost', { type: 'button', onclick: close }, 'Close')),
      h('p.small.muted', likely.length ? 'Entries with this order number or the same amount:' : 'No entry names this order or has the same amount. Recent expenses:'),
      list.length ? h('div.list', ...list.map(m => h('button.item', { type: 'button', 'data-link': m.id, onclick: () => pick(m) },
        h('div.main', h('div.title', m.what), h('div.sub', `${niceDate(m.date, true)}${m.order ? ' · ' + m.order : ''}`)), h('span.amount', dollars(cents(m.amount))))))
        : h('p.empty', 'No expenses in Money yet.')];
  }, { full: true });
}

// Record the deposit or balance as a money entry, then link it to the order.
function recordPayment(o, k, label) {
  const p = o[k];
  editEntry(null, 'out', { amount: p.amount, what: `${label}, ${o.number}`, category: o.kind === 'packaging' ? 'packaging' : 'production', order: o.number }, async id => {
    const cur = data().orders.find(x => x.id === o.id) || o;
    const errs = await save(cur.path, { ...strip(cur), [k]: { ...cur[k], money: id } }, { base: strip(cur), message: `Manufacturing: ${label.toLowerCase()} paid` });
    if (errs.length) toast(errs.join('; '));
  });
}

// Count a delivery in: what arrived per line, what was rejected and why.
export function receive(o) {
  sheet(close => {
    const me = data().me;
    const rl = receivedLines(o, data().deliveries).filter(l => l.ordered);
    const date = h('input', { type: 'date', value: today(), 'aria-label': 'Date received' });
    const rows = rl.map((l, i) => {
      const got = h('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', value: '', placeholder: 'count', 'aria-label': `Arrived, line ${i + 1}` });
      const bad = h('input', { type: 'number', inputmode: 'numeric', min: '0', step: '1', value: '', 'aria-label': `Rejected, line ${i + 1}` });
      const why = h('input', { value: '', 'aria-label': `Why rejected, line ${i + 1}`, placeholder: 'Why rejected (if any)' });
      return { l, got, bad, why, el: h('div.card', h('div.title', `${lineName(l)} (${(UNITS[l.unit] || '').toLowerCase()})`),
        h('div.small.muted', `${l.ordered.toLocaleString('en-US')} ordered, ${l.to_come.toLocaleString('en-US')} still to come`),
        h('div.row', h('div.grow', h('label', 'Arrived'), got), h('div.grow', h('label', 'Rejected'), bad)), why) };
    });
    const photos = photoPicker([], { label: 'Add a photo', photoUrl });
    const done = h('input', { type: 'checkbox', checked: false });
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const lines = [];
      for (const r of rows) {
        const g = r.got.value.trim(), b = r.bad.value.trim();
        if (!g && !b) continue;
        if (!/^\d+$/.test(g || '0') || !/^\d+$/.test(b || '0')) { err.textContent = 'Counts are whole numbers.'; return; }
        if (Number(b || 0) > Number(g || 0)) { err.textContent = `${lineName(r.l)}: more rejected than arrived.`; return; }
        if (!g && b) { err.textContent = `${lineName(r.l)}: type how many arrived (rejected ones count as arrived).`; return; }
        if (Number(b || 0) > 0 && !r.why.value.trim()) { err.textContent = `${lineName(r.l)}: say why they were rejected.`; return; }
        lines.push(clean({ size: r.l.size, colour: r.l.colour, item: r.l.item, unit: r.l.unit, received: Number(g || 0), rejected: Number(b || 0) || undefined, reason: r.why.value.trim() }));
      }
      if (!lines.length) { err.textContent = 'Type how many arrived.'; return; }
      const path = freePath('data/mfg/deliveries', `${fileStamp()}-${me.toLowerCase()}`);
      const stamp = path.split('/').pop().replace(/\.md$/, '');
      const shots = photos.files('data/mfg/photos', `delivery-${stamp}`);
      const errs = await save(path, clean({ order: o.id, date: date.value, lines, photos: shots.map(p => p.path) }), { photos: shots, message: 'Manufacturing: delivery received' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      if (done.checked && o.status !== 'received') {
        const cur = data().orders.find(x => x.id === o.id) || o;
        const e2 = await save(cur.path, { ...strip(cur), status: 'received' }, { base: strip(cur), message: 'Manufacturing: order received' });
        if (e2.length) { err.textContent = e2.join('; '); return; }
      }
      close(); toast('Delivery saved');
    };
    return [h('div.grab'), h('h3', `Receive: ${o.number}`),
      h('p.small.muted', 'Count what arrived. Rejected baits are part of what arrived; only the good ones go into stock.'),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Date received'), date,
        ...rows.map(r => r.el),
        rows.length ? null : h('p.empty', 'This order has no lines to count. Edit the order first.'),
        h('label', 'Photos'), photos.el,
        h('label.check', done, ' This completes the order (mark it Received)'),
        err,
        h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, 'Save delivery')))];
  }, { full: true });
}
