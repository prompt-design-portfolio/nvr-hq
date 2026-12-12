// Drops: limited releases with a date, a quantity and an early-access window
// for the waiting list. Each drop's announcement is written here and goes to
// Approvals; nothing is posted or sent from the app.
import { h, fill, icon, toast, sheet, chipGroup, today, niceDate, nowStamp, fileStamp } from '../util.js';
import { data, save } from '../store.js';
import { DROP_STATUS, APPROVAL_STATUS, slugify } from '../schema.js';
import { waitingFor } from './waitlist.js';
import { openApproval } from './approvals.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const clean = r => { for (const k of Object.keys(r)) if (r[k] === '' || r[k] === undefined || r[k] === null || Number.isNaN(r[k])) delete r[k]; return r; };
const SIZES = { '5 inch': '5 inch', '7 inch': '7 inch', Both: 'Both' };

function dropRow(d) {
  const n = waitingFor(d).length;
  const bits = [d.date ? niceDate(d.date, true) : 'No date yet', d.colour, d.size, d.quantity ? `${d.quantity} packs` : null, `${n} waiting`].filter(Boolean);
  return h('button.item', { type: 'button', 'data-drop': d.id, onclick: () => openDrop(d) },
    h('div.main', h('div.title', d.name), h('div.sub', bits.join(' · '), d.pending ? ' · waiting to send' : '')),
    h('span.badge' + (['early', 'live'].includes(d.status) ? '.gold' : ''), DROP_STATUS[d.status]));
}

export function dropsView(root, ctx) {
  const all = data().drops;
  const t = today();
  const done = d => ['sold-out', 'cancelled'].includes(d.status) || (d.date && d.date < t && d.status !== 'live' && d.status !== 'early');
  const upcoming = all.filter(d => !done(d)), past = all.filter(done).reverse();
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Drops')),
    h('p.small.muted', 'Limited releases. The waiting list gets early access first.'),
    h('button.primary.big.wide', { type: 'button', onclick: () => editDrop(null) }, icon('plus'), 'New drop'),
    h('h2', 'Coming up'),
    upcoming.length ? h('div.list', ...upcoming.map(dropRow)) : h('p.empty', 'No drops planned yet.'),
    past.length ? [h('h2', 'Past'), h('div.list', ...past.map(dropRow))] : null);
}

export function editDrop(d) {
  sheet(close => {
    const name = h('input', { value: d?.name || '', 'aria-label': 'Drop name', autofocus: !d, placeholder: 'For example: Spring drop 1' });
    const colour = h('input', { value: d?.colour || '', 'aria-label': 'Colour' });
    const size = chipGroup(SIZES, d?.size || null, null, { allowNone: true, label: 'Size' });
    const qty = h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: d?.quantity ?? '', 'aria-label': 'Packs' });
    const date = h('input', { type: 'date', value: d?.date || '', 'aria-label': 'Drop date' });
    const from = h('input', { type: 'date', value: d?.early_from || '', 'aria-label': 'Early access from' });
    const to = h('input', { type: 'date', value: d?.early_to || '', 'aria-label': 'Early access until' });
    const status = chipGroup(DROP_STATUS, d?.status || 'planned', null, { label: 'Status' });
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const base = d ? strip(d) : null;
      const rec = clean({ ...(base || {}), name: name.value.trim(), colour: colour.value.trim(), size: size.value,
        quantity: qty.value === '' ? undefined : Number(qty.value), date: date.value, early_from: from.value, early_to: to.value, status: status.value });
      if (!rec.name) { err.textContent = 'Give the drop a name.'; name.focus(); return; }
      const path = d ? d.path : `data/drops/${fileStamp()}-${slugify(rec.name).slice(0, 40)}.md`;
      const errs = await save(path, rec, { base, message: d ? `Drop: update ${rec.name}` : `Drop: new ${rec.name}` });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast(d ? 'Saved' : 'Drop added');
    };
    return [h('div.grab'), h('h3', d ? `Edit ${d.name}` : 'New drop'),
      h('form', { onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Name'), name,
        h('label', 'Colour'), colour,
        h('label', 'Size'), size.el,
        h('label', 'Packs'), qty,
        h('label', 'Drop date'), date,
        h('label', 'Waiting list early access from'), from,
        h('label', 'Early access until'), to,
        h('label', 'Status'), status.el,
        err,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
          h('button.primary.grow', { type: 'submit' }, d ? 'Save' : 'Add drop')))];
  });
}

export function openDrop(d) {
  sheet(close => {
    const people = waitingFor(d);
    const notes = data().approvals.filter(a => a.drop === d.id);
    const kv = [];
    const add = (k, v) => v && kv.push(h('dt', k), h('dd', v));
    add('Status', DROP_STATUS[d.status]);
    add('Drop date', d.date ? niceDate(d.date, true) : 'Not set');
    add('Colour', d.colour);
    add('Size', d.size);
    add('Packs', d.quantity ? String(d.quantity) : null);
    add('Early access', d.early_from ? `${niceDate(d.early_from)}${d.early_to ? ' to ' + niceDate(d.early_to) : ''}` : null);
    add('Waiting for it', `${people.length} ${people.length === 1 ? 'person' : 'people'}`);
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')),
      h('h3', d.name),
      h('dl.kv.card', ...kv),
      h('p.small.muted', 'Waiting for it counts people on the waiting list who asked for this drop or its colour.'),
      h('h2', 'Announcement'),
      notes.length ? h('div.list', ...notes.map(a => h('button.item', { type: 'button', onclick: () => { close(); openApproval(a); } },
        h('div.main', h('div.title', a.title), h('div.sub', `${a.to} · ${APPROVAL_STATUS[a.status]}`))))) : h('p.empty', 'No announcement written yet.'),
      h('div.sheet-actions.stack',
        h('button.primary.big.wide', { type: 'button', onclick: () => { close(); announce(d); } }, 'Write the announcement'),
        h('button.wide', { type: 'button', onclick: () => { close(); editDrop(d); } }, 'Edit the drop'))];
  }, { full: true });
}

// A starting text built only from the drop's own fields: no price and no
// claims that are not in the record. The owner edits it, then it waits in
// Approvals like every other draft.
export function starterText(d) {
  const what = [d.colour, d.size && d.size !== 'Both' ? d.size : null].filter(Boolean).join(' ');
  const lines = [`${d.name}${what ? `: ${what} Peanut Bunker Paddle Tail` : ''}.`];
  if (d.quantity) lines.push(`${d.quantity} packs only.`);
  if (d.date) lines.push(`Drops ${niceDate(d.date, true)}.`);
  if (d.early_from) lines.push(`Waiting list gets early access${d.early_to ? ` from ${niceDate(d.early_from)} to ${niceDate(d.early_to)}` : ` from ${niceDate(d.early_from)}`}.`);
  lines.push('Never Baits. Never Miss.');
  return lines.join(' ');
}

function announce(d) {
  sheet(close => {
    const KINDS = { post: 'Social post', email: 'Email to the waiting list' };
    const kind = chipGroup(KINDS, 'post', null, { label: 'Kind' });
    const text = h('textarea', { rows: 8, 'aria-label': 'Announcement text' }, starterText(d));
    const err = h('p.field-error', { role: 'alert' });
    const me = data().me;
    const go = async () => {
      const body = text.value.trim();
      if (!body) { err.textContent = 'Write the announcement first.'; return; }
      const rec = {
        title: `${d.name} announcement`, kind: kind.value,
        to: kind.value === 'email' ? 'The waiting list' : 'NVR Instagram',
        ...(kind.value === 'post' ? { platform: 'instagram' } : {}),
        ...(kind.value === 'email' ? { subject: d.name } : {}),
        drafted_by: me, drafted_at: nowStamp(), for: 'Both', status: 'awaiting', drop: d.id,
        sources: [d.path], body,
      };
      const errs = await save(`data/approvals/${fileStamp()}-drop-${d.id.slice(0, 40)}.md`, rec, { message: `Approval: ${rec.title}` });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Sent to Approvals. Nothing is posted or sent.');
    };
    return [h('div.grab'), h('h3', `Announce ${d.name}`),
      h('label', 'Kind'), kind.el,
      h('label', 'Text'), text,
      h('p.small.muted', 'A starting text from the drop\'s details. Edit it freely. It waits in Approvals for a yes; the app never posts or sends it.'),
      err,
      h('div.sheet-actions.row',
        h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
        h('button.primary.grow', { type: 'button', onclick: go }, 'Send for approval'))];
  });
}
