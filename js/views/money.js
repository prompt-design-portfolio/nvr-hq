// Money: expenses with receipt photos, money in, the ledger with filters,
// totals and the 50/50 split, and a CSV for the accountant. Owners enter
// these; agents only read them. No bank connection, no tax calculation.
import { h, fill, icon, toast, sheet, chipGroup, today, niceDate, fileStamp, photoPicker } from '../util.js';
import { data, save, photoUrl, freePath } from '../store.js';
import { MONEY_CATEGORIES, PAID_BY, MONEY_FROM, IN_KINDS, TAX_FLAGS } from '../schema.js';
import { cents, dollars, moneyText, ledger, moneyTotals, defaultFlags, toCsv, monthOf, shareOf } from '../mfg-core.js';
import { contactName } from './mfg.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const clean = r => { for (const k of Object.keys(r)) if (r[k] === '' || r[k] === undefined || r[k] === null || (Array.isArray(r[k]) && !r[k].length)) delete r[k]; return r; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = m => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const amt = r => dollars(cents(r.amount));

const OTHER = { Corey: 'James', James: 'Corey' };

function row(r) {
  const sign = r.direction === 'in' ? '+' : '';
  const between = r.direction === 'between';
  const who = between ? `${r.from} paid ${r.to}` : r.direction === 'out' ? (r.paid_by === 'Business' ? 'paid by the business' : `paid by ${r.paid_by}`) : `from ${(MONEY_FROM[r.from] || r.from).replace(/^A /, 'a ')}`;
  const kind = between ? 'Between owners, not spending' : r.direction === 'out' ? MONEY_CATEGORIES[r.category] : IN_KINDS[r.in_kind];
  return h('button.item', { type: 'button', 'data-money': r.id, onclick: () => openEntry(r) },
    h('div.main', h('div.title', r.what), h('div.sub', [niceDate(r.date), kind, who].filter(Boolean).join(' · '), r.receipt ? ' · receipt' : '', (r.flags || []).length ? ' · tax flag' : '', r.pending ? ' · waiting to send' : '')),
    h('span.amount' + (r.direction === 'in' ? '.in' : ''), (between ? '⇄ ' : sign) + amt(r)));
}

// A figure with the entries behind it: tap to see the sum.
function figure(label, f, sub) {
  return h('button.figure', { type: 'button', onclick: () => showSum(label, f) },
    h('div.small.muted', label), h('div.big-num', dollars(f.cents)), sub ? h('div.small.muted', sub) : null);
}
function showSum(label, f) {
  const recs = data().money.filter(r => f.entries.includes(r.id));
  sheet(close => [h('div.row', h('h3.grow', label), h('button.ghost', { type: 'button', onclick: close }, 'Close')),
    h('p', `${dollars(f.cents)} = ${recs.length ? recs.map(amt).join(' + ') : 'no entries'}`),
    recs.length ? h('div.list', ...recs.map(r => { const b = row(r); b.onclick = () => { close(); openEntry(r); }; return b; })) : h('p.empty', 'No entries yet.')], { full: true });
}

export function moneyView(root, ctx) {
  const all = data().money;
  const t = today();
  const T = moneyTotals(all, t);
  const months = [...new Set(all.map(r => monthOf(r.date)))].sort().reverse();
  const filter = { month: ctx.month || '', category: ctx.category || '', who: ctx.who || '', q: ctx.q || '' };
  const list = ledger(all, filter);
  const search = h('input', { type: 'search', value: filter.q, placeholder: 'Search the ledger', 'aria-label': 'Search the ledger',
    oninput: e => { ctx.remember({ q: e.target.value }); drawList(e.target.value); } });
  const listBox = h('div');
  const drawList = q => {
    const l = ledger(all, { ...filter, q });
    listBox.replaceChildren(l.length ? h('div.list', ...l.map(row)) : h('p.empty', all.length ? 'Nothing matches.' : 'No entries yet.'),
      l.length ? h('button.wide', { type: 'button', style: 'margin-top:12px', onclick: () => exportCsv(l, filter) }, `Export ${l.length === all.length ? 'the whole ledger' : `these ${l.length} entries`} as CSV`) : null);
  };
  drawList(filter.q);
  const S = T.split, O = T.owners;
  const pick = (opts, key, label) => { const g = chipGroup(opts, filter[key] || null, v => ctx.go({ [key]: v || '' }), { allowNone: true, label }); g.el.classList.add('scroll-x'); return g; };
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Money')),
    h('div.row', h('button.primary.big.grow', { type: 'button', onclick: () => editEntry(null, 'out') }, icon('plus'), 'Add expense'),
      h('button.big', { type: 'button', onclick: () => editEntry(null, 'in') }, 'Money in')),
    h('button.wide', { type: 'button', 'data-between-new': '', style: 'margin-top:10px', onclick: () => betweenEntry(null, { from: data().me }) }, 'One owner paid the other'),
    h('a.btn.wide', { href: '#/mileage', 'data-mileage-link': '', style: 'margin-top:10px' }, 'Mileage'),
    !T.entries ? h('p.empty', all.length ? 'No entries dated today or earlier yet.' : 'No money entries yet, so nothing is recorded: the totals appear after the first entry.') : [h('div.figures',
      figure(`Spent in ${MONTHS[Number(T.month.slice(5, 7)) - 1]}`, T.spent_this_month),
      figure('Spent to date', T.spent_to_date)),
    h('h2', 'Put in by each owner'),
    h('div.figures', ...['Corey', 'James'].map(o => figure(o, O[o].total, `${dollars(O[o].cash.cents)} cash, ${dollars(O[o].paid_personally.cents)} paid personally${O[o].repaid.cents ? `, less ${dollars(O[o].repaid.cents)} paid back` : ''}${O[o].paid_other.cents ? `, plus ${dollars(O[o].paid_other.cents)} paid to ${OTHER[o]}` : ''}${O[o].received_from_other.cents ? `, less ${dollars(O[o].received_from_other.cents)} from ${OTHER[o]}` : ''}`))),
    h('p.split', S.ahead ? `${S.ahead} has put in ${dollars(S.difference)} more than ${S.behind}. For 50/50, ${S.behind} would put in ${dollars(S.difference)} more.` : 'Even: both owners have put in the same.'),
    T.paid_by_business.entries.length ? h('p.small.muted', `Paid from the business: ${dollars(T.paid_by_business.cents)}.`) : null,
    Object.keys(T.by_category).length ? [h('h2', 'Spent by category, to date'),
      h('div.list', ...Object.entries(T.by_category).map(([k, f]) => h('button.item', { type: 'button', onclick: () => ctx.go({ category: k }) },
        h('div.main', h('div.title', MONEY_CATEGORIES[k] || k)), h('span.amount', dollars(f.cents)))))] : null],
    all.some(r => r.date > today()) ? h('p.small.muted', 'Entries dated after today are in the ledger but not in the totals yet.') : null,
    h('h2', 'Ledger'),
    search,
    months.length ? h('div.scroll-x', { role: 'group', 'aria-label': 'Month' }, ...['', ...months].map(m => h('button.chip', { type: 'button', 'aria-pressed': String((filter.month || '') === m), onclick: () => ctx.go({ month: m }) }, m ? monthName(m) : 'All months'))) : null,
    h('label', 'Category'), pick(MONEY_CATEGORIES, 'category', 'Category').el,
    h('label', 'Who paid, or who it came from'), pick({ Corey: 'Corey', James: 'James', Business: 'The business', Customer: 'A customer' }, 'who', 'Who').el,    listBox);
}

function exportCsv(list, filter) {
  const name = `nvr-ledger${filter.month ? '-' + filter.month : ''}-${today()}.csv`;
  const blob = new Blob([toCsv(list)], { type: 'text/csv' });
  const file = typeof File === 'function' ? new File([blob], name, { type: 'text/csv' }) : null;
  // On a phone, share the file (to email, Drive, Files); elsewhere download it.
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: name }).catch(() => {});
    return;
  }
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  toast(`Saved ${name}`);
}

const recentCategories = () => {
  const seen = [];
  for (const r of [...data().money].sort((a, b) => b.date.localeCompare(a.date))) if (r.category && !seen.includes(r.category)) seen.push(r.category);
  return [...seen.slice(0, 4), ...Object.keys(MONEY_CATEGORIES).filter(k => !seen.slice(0, 4).includes(k))];
};

// Add or edit one entry. Expense: amount, what, category, who paid, date and
// a receipt photo, in that order, so it is quick one-handed.
export function editEntry(r, direction = r?.direction || 'out', preset = {}, onSaved = null) {
  if (direction === 'between') return betweenEntry(r);
  sheet(close => {
    const me = data().me;
    const out = direction === 'out';
    const amount = h('input.big-input', { inputmode: 'decimal', value: r?.amount || preset.amount || '', 'aria-label': 'Amount in dollars', placeholder: '$0.00', autofocus: !r });
    const what = h('input', { value: r?.what || preset.what || (out ? '' : 'Owner contribution'), 'aria-label': 'What it was for', placeholder: out ? 'e.g. Plastisol, 1 gallon' : '' });
    const cats = Object.fromEntries(recentCategories().map(k => [k, MONEY_CATEGORIES[k]]));
    const flagBoxes = Object.entries(TAX_FLAGS).map(([k, label]) => { const c = h('input', { type: 'checkbox', value: k }); return { k, c, el: h('label.check', c, ' ', label) }; });
    let touched = !!r; // once the owner ticks or unticks, stop pre-ticking
    const refreshFlags = () => {
      if (touched) return;
      const d = defaultFlags({ direction, category: category?.value, in_kind: kind?.value, order: order?.value?.trim() }, { orders: data().orders, quotes: data().quotes });
      for (const f of flagBoxes) f.c.checked = d.includes(f.k);
    };
    const category = out ? chipGroup(cats, r?.category || preset.category || null, v => { toBox.hidden = v !== 'repayment'; if (v === 'repayment') paid.value = 'Business'; refreshFlags(); showFlags(); }, { label: 'Category' }) : null;
    const paid = out ? chipGroup(PAID_BY, r?.paid_by || me, null, { label: 'Who paid' }) : null;
    const to = chipGroup({ Corey: 'Corey', James: 'James' }, r?.to || null, null, { label: 'Paid back to' });
    const toBox = h('div', h('label', 'Paid back to'), to.el, h('p.small.muted', 'Paying an owner back comes from the business and takes it off what that owner has put in.'));
    toBox.hidden = (r?.category || preset.category) !== 'repayment';
    const kind = out ? null : chipGroup(IN_KINDS, r?.in_kind || 'contribution', v => { if (!r && v !== 'contribution' && what.value === 'Owner contribution') what.value = ''; refreshFlags(); }, { label: 'Kind' });
    const from = out ? null : chipGroup(MONEY_FROM, r?.from || me, null, { label: 'From' });
    const date = h('input', { type: 'date', value: r?.date || today(), 'aria-label': 'Date' });
    const receipt = photoPicker(r?.receipt ? [r.receipt] : [], { label: r?.receipt ? 'Replace the receipt' : 'Receipt photo', photoUrl });
    const item = h('input', { value: r?.item || '', 'aria-label': 'Item', placeholder: 'e.g. plastisol', list: 'item-options' });
    const qty = h('input', { inputmode: 'decimal', value: r?.quantity || '', 'aria-label': 'Quantity' });
    const unit = h('input', { value: r?.unit || '', 'aria-label': 'Unit', placeholder: 'e.g. gallon' });
    const order = h('input', { value: r?.order || preset.order || '', 'aria-label': 'Order number', placeholder: 'e.g. PO-2026-001', oninput: refreshFlags });
    const notes = h('textarea', { rows: 3, 'aria-label': 'Notes' }, r?.body || '');
    const flagLine = h('p.small.muted', { 'data-flag-line': '' });
    const showFlags = () => { const on = flagBoxes.filter(f => f.c.checked); flagLine.textContent = on.length ? `Tax flag: ${on.map(f => TAX_FLAGS[f.k]).join('; ')}. Change it under More.` : ''; };
    for (const f of flagBoxes) { f.c.checked = (r?.flags || []).includes(f.k); f.c.onchange = () => { touched = true; showFlags(); }; }
    refreshFlags(); showFlags();
    const items = [...new Set([...data().money.map(x => x.item), ...data().pours.flatMap(p => (p.supplies || []).map(s => s.item))].filter(Boolean))];
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const a = moneyText(amount.value);
      if (!a || !(cents(a) > 0)) { err.textContent = 'Type the amount, like 24.99.'; amount.focus(); return; }
      if (!what.value.trim()) { err.textContent = 'Say what it was for.'; what.focus(); return; }
      if (out && !category.value) { err.textContent = 'Choose a category.'; return; }
      if (out && category.value === 'repayment' && !to.value) { err.textContent = 'Choose who was paid back.'; return; }
      if (out && category.value === 'repayment' && paid.value !== 'Business') { err.textContent = 'Paying an owner back comes from the business: choose The business under Who paid.'; return; }
      if (qty.value.trim() && !item.value.trim()) { err.textContent = 'Say which item the quantity is for.'; return; }
      if (item.value.trim() && !/^\d+(\.\d{1,4})?$/.test(qty.value.trim())) { err.textContent = 'Give the quantity as a number, like 1 or 2.5.'; return; }
      const base = r ? strip(r) : null;
      const path = r ? r.path : freePath('data/money', `${fileStamp()}-${me.toLowerCase()}`);
      const stamp = path.split('/').pop().replace(/\.md$/, '');
      const shot = receipt.files('data/money/receipts', stamp).slice(-1).map(p => ({ ...p, path: `data/money/receipts/${stamp}${r?.receipt ? '-' + Date.now() : ''}.jpg` }));
      const rec = clean({ ...(base || {}), direction, amount: a, date: date.value, what: what.value.trim(),
        category: out ? category.value : undefined, paid_by: out ? paid.value : undefined, to: out && category.value === 'repayment' ? to.value : undefined,
        from: out ? undefined : from.value, in_kind: out ? undefined : kind.value,
        item: item.value.trim(), quantity: item.value.trim() ? qty.value.trim() : '', unit: item.value.trim() ? unit.value.trim() : '',
        order: order.value.trim(), flags: flagBoxes.filter(f => f.c.checked).map(f => f.k),
        receipt: shot[0]?.path || r?.receipt, body: notes.value.trim() });
      for (const k of ['category', 'paid_by', 'from', 'in_kind', 'to']) if (rec[k] === undefined) delete rec[k];
      const errs = await save(path, rec, { base, photos: shot, message: r ? 'Money: update an entry' : out ? 'Money: expense' : 'Money: money in' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast(r ? 'Saved' : out ? 'Expense saved' : 'Saved');
      if (onSaved) onSaved(stamp);
    };
    return [h('div.grab'), h('h3', r ? 'Edit entry' : out ? 'Add expense' : 'Money in'),
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Amount'), amount,
        h('label', out ? 'What it was for' : 'What'), what,
        out ? [h('label', 'Category'), category.el, flagLine, toBox, h('label', 'Who paid'), paid.el] : [h('label', 'Kind'), kind.el, h('label', 'From'), from.el],
        h('label', 'Date'), date,
        h('label', 'Receipt'), receipt.el,
        h('details', h('summary', 'More: supply item, order, tax flags, notes'),
          h('datalist#item-options', ...items.map(v => h('option', { value: v }))),
          h('label', 'Supply or packaging item (for cost per pack)'), item,
          h('div.row', h('div.grow', h('label', 'Quantity'), qty), h('div.grow', h('label', 'Unit'), unit)),
          h('label', 'Order it belongs to'), order,
          h('label', 'Tax flags (flags only, nothing is calculated)'), ...flagBoxes.map(f => f.el),
          h('label', 'Notes'), notes),
        err,
        r && out && r.category !== 'repayment' ? h('button.ghost.wide', { type: 'button', 'data-make-between': '', onclick: () => { close(); betweenEntry(r, { from: OTHER[r.paid_by] ? r.paid_by : me }); } },
          'This was one owner paying the other, not a cost') : null,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
          h('button.primary.grow', { type: 'submit' }, 'Save')))];
  }, { full: true });
}

// One owner paying the other (Corey, 13 Dec 2026): for example James paid
// $150 and Corey paid James his half. It is not spending and not money in:
// it adds to what the payer has put in and takes it off the other owner.
// `r` edits an existing entry in place, including turning a wrongly entered
// expense into one of these. `preset.for` links it to the entry it pays
// a share of.
export function betweenEntry(r, preset = {}) {
  sheet(close => {
    const me = data().me;
    const was = r && r.direction === 'between' ? r : null;
    const amount = h('input.big-input', { inputmode: 'decimal', value: r?.amount || preset.amount || '', 'aria-label': 'Amount in dollars', placeholder: '$0.00' });
    const from = chipGroup({ Corey: 'Corey', James: 'James' }, was?.from || preset.from || me, v => { toLine.textContent = `Paid to ${OTHER[v]}`; }, { label: 'Who paid' });
    const toLine = h('p.small.muted', { 'data-between-to': '' }, `Paid to ${OTHER[from.value]}`);
    const what = h('input', { value: (was ? r.what : preset.what) || (r ? r.what : ''), 'aria-label': 'What it was for', placeholder: 'e.g. Half of the sample cost' });
    const date = h('input', { type: 'date', value: r?.date || preset.date || today(), 'aria-label': 'Date' });
    const linked = preset.for || was?.for || '';
    const target = linked && data().money.find(x => x.id === linked);
    const notes = h('textarea', { rows: 2, 'aria-label': 'Notes' }, r?.body || '');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const a = moneyText(amount.value);
      if (!a || !(cents(a) > 0)) { err.textContent = 'Type the amount, like 75.00.'; amount.focus(); return; }
      if (!what.value.trim()) { err.textContent = 'Say what it was for.'; what.focus(); return; }
      const base = r ? strip(r) : null;
      const path = r ? r.path : freePath('data/money', `${fileStamp()}-${me.toLowerCase()}`);
      // Only the fields a payment between owners uses; a receipt photo is kept.
      const rec = clean({ direction: 'between', amount: a, date: date.value, what: what.value.trim(), from: from.value, to: OTHER[from.value],
        for: linked, receipt: r?.receipt, body: notes.value.trim() });
      const errs = await save(path, rec, { base, message: r ? 'Money: payment between owners (changed)' : 'Money: payment between owners' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Saved: not counted as spending');
    };
    return [h('div.grab'), h('h3', was ? 'Edit payment between owners' : r ? 'Change to a payment between owners' : 'One owner paid the other'),
      h('p.small.muted', 'Not a business cost and not money in. It adds to what the payer has put in and takes it off the other owner, so the 50/50 split stays right.'),
      r && !was ? h('p.small', { 'data-between-convert': '' }, `This changes "${r.what}" (${amt(r)}) from an expense into a payment between owners. It will no longer count as spending.`) : null,
      target ? h('p.small', { 'data-between-for': '' }, `For: ${target.what}, ${amt(target)} paid by ${PAID_BY[target.paid_by] || target.paid_by} on ${niceDate(target.date)}`) : null,
      h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Amount'), amount,
        h('label', 'Who paid'), from.el, toLine,
        h('label', 'What it was for'), what,
        h('label', 'Date'), date,
        h('label', 'Notes'), notes,
        err,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
          h('button.primary.grow', { type: 'submit', 'data-between-save': '' }, 'Save')))];
  }, { full: true });
}

export function openEntry(r) {
  sheet(close => {
    const kv = [];
    const add = (k, v) => v && kv.push(h('dt', k), h('dd', v));
    const between = r.direction === 'between';
    add('Amount', `${between ? 'Between owners: ' : r.direction === 'in' ? 'In: ' : 'Out: '}${amt(r)}`);
    add('Date', niceDate(r.date, true)); add('What', r.what);
    if (between) {
      add('Paid', `${r.from} paid ${r.to}`);
      add('Counts as', `Not spending. Adds ${amt(r)} to what ${r.from} has put in and takes it off ${r.to}.`);
      const target = r.for && data().money.find(x => x.id === r.for);
      add('For', target ? `${target.what} (${amt(target)}, ${niceDate(target.date)})` : r.for);
    } else {
      add('Category', MONEY_CATEGORIES[r.category]); add('Who paid', PAID_BY[r.paid_by]); add('Paid back to', r.to);
      add('From', MONEY_FROM[r.from]); add('Kind', IN_KINDS[r.in_kind]);
    }
    // An expense one owner paid: what the other owner has paid towards it.
    const shared = r.direction === 'out' && OTHER[r.paid_by] ? shareOf(r, data().money) : null;
    if (shared) for (const x of shared.linked) add(`${x.from} paid ${x.to}`, `${amt(x)} on ${niceDate(x.date)}`);
    add('Item', r.item && `${r.quantity || '?'} ${r.unit || ''} ${r.item}`.replace(/\s+/g, ' '));
    add('Order', r.order); add('Contact', r.contact && contactName(r.contact));
    add('Tax flags', (r.flags || []).map(f => TAX_FLAGS[f]).join('; '));
    add('Entered', `${r.updated_by}, ${niceDate(r.updated_at.slice(0, 10))}`);
    const img = r.receipt ? h('img.photo-thumb', { alt: 'Receipt' }) : null;
    if (img) photoUrl(r.receipt).then(u => { if (u) { img.src = u; img.onclick = () => window.open(u, '_blank'); } }).catch(() => {});
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('h3', r.what), h('dl.kv.card', ...kv), img,
      r.body ? h('p', { style: 'white-space:pre-wrap' }, r.body) : null,
      h('div.sheet-actions.stack',
        shared ? h('button.wide', { type: 'button', 'data-share': '', onclick: () => { close(); betweenEntry(null, { from: OTHER[r.paid_by], for: r.id, amount: shared.left_cents ? (shared.left_cents / 100).toFixed(2) : '', what: `${OTHER[r.paid_by]}'s share of: ${r.what}` }); } },
          `${OTHER[r.paid_by]} paid ${r.paid_by} their share`) : null,
        h('button.primary.wide', { type: 'button', onclick: () => { close(); editEntry(r); } }, 'Edit'))];
  }, { full: true });
}
