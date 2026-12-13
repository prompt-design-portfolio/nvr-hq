// Waiting list: people who want NVR baits, with how we met and how they
// agreed to hear from us. Online sign-ups come from the store's export
// (pasted here); people met in person are added by hand.
import { h, fill, icon, toast, sheet, chipGroup, today, niceDate, fileStamp } from '../util.js';
import { data, save } from '../store.js';
import { WAIT_SOURCES, CONSENT, WAIT_STATUS } from '../schema.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const clean = r => { for (const k of Object.keys(r)) if (r[k] === '' || r[k] === undefined || r[k] === null) delete r[k]; return r; };
// File names and save messages never carry a person's name or contact details.
const pathFor = (n = '') => `data/waitlist/${fileStamp()}${n}-${Math.random().toString(36).slice(2, 6)}.md`;
const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i;
const digits = s => String(s || '').replace(/\D/g, '');

// How many people are waiting for a drop: those who asked for the drop by
// name, plus those who asked for its colour.
export function waitingFor(drop) {
  const lc = s => String(s || '').trim().toLowerCase();
  return data().waitlist.filter(p => p.status === 'waiting' &&
    ((p.drop && (p.drop === drop.id || lc(p.drop) === lc(drop.name))) || (drop.colour && lc(p.colour) === lc(drop.colour))));
}

function counts(list, key, labels = null) {
  const m = new Map();
  for (const p of list) { const k = p[key] ? (labels ? labels[p[key]] || p[key] : p[key]) : 'Not said'; m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function waitlistView(root, ctx) {
  const all = data().waitlist;
  const waiting = all.filter(p => p.status === 'waiting');
  const q = (ctx.q || '').trim().toLowerCase();
  const shown = all.filter(p => !q || [p.name, p.email, p.phone, p.instagram, p.colour, p.drop].some(v => String(v || '').toLowerCase().includes(q)))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.name.localeCompare(b.name));
  const search = h('input', { type: 'search', placeholder: 'Search the waiting list', value: ctx.q || '', 'aria-label': 'Search the waiting list',
    oninput: e => { ctx.q = e.target.value; ctx.redraw({ keepFocus: true }); } });
  const tally = (title, rows) => rows.length ? [h('h3', title), h('div.chips', ...rows.map(([k, n]) => h('span.chip.static', `${k} · ${n}`)))] : [];
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Waiting list')),
    h('div.card', { 'data-waiting-count': String(waiting.length) },
      h('strong', `${waiting.length} ${waiting.length === 1 ? 'person' : 'people'} waiting`),
      all.length > waiting.length ? h('div.small.muted', `${all.length} on the list in all`) : null,
      ...tally('Where we met them', counts(waiting, 'source', WAIT_SOURCES)),
      ...tally('Colour wanted', counts(waiting, 'colour'))),
    h('div.stack', { style: 'margin-top:14px' },
      h('button.primary.big.wide', { type: 'button', onclick: () => editPerson(null, ctx.me) }, icon('plus'), 'Add a person'),
      h('a.btn.wide', { href: '#/events', 'data-show-mode': '' }, 'Show mode: sign-ups at an event'),
      h('button.wide', { type: 'button', onclick: () => pasteStore(ctx.me) }, 'Paste from the store')),
    h('div', { style: 'height:14px' }),
    all.length ? search : null,
    shown.length ? h('div.list', { style: 'margin-top:10px' }, ...shown.map(p => h('button.item', { type: 'button', 'data-person': p.id, onclick: () => editPerson(p, ctx.me) },
      h('div.main', h('div.title', p.name),
        h('div.sub', [p.colour || p.drop || 'No colour said', WAIT_SOURCES[p.source] || p.source, p.date ? niceDate(p.date) : ''].filter(Boolean).join(' · '), p.pending ? ' · waiting to send' : '')),
      p.status !== 'waiting' ? h('span.badge', WAIT_STATUS[p.status]) : null)))
      : h('p.empty', all.length ? 'Nobody matches.' : 'Nobody on the waiting list yet. Add people you meet, or paste the store\'s sign-ups.'));
  if (ctx.keepFocus) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
}

export function editPerson(p, me) {
  sheet(close => {
    const f = {};
    const inp = (k, label, attrs = {}) => { f[k] = h('input', { value: p?.[k] || '', 'aria-label': label, ...attrs }); return [h('label', label), f[k]]; };
    const drops = data().drops.filter(d => d.status !== 'cancelled');
    f.drop = h('select', { 'aria-label': 'Drop wanted' }, h('option', { value: '' }, 'Any drop'),
      ...drops.map(d => h('option', { value: d.id, selected: p?.drop === d.id }, d.name)));
    const source = chipGroup(WAIT_SOURCES, p?.source || null, null, { label: 'Where we met' });
    const consent = chipGroup(CONSENT, p?.consent || null, null, { label: 'How they agreed to hear from us' });
    const status = chipGroup(WAIT_STATUS, p?.status || 'waiting', null, { label: 'Status' });
    const date = h('input', { type: 'date', value: p?.date || today(), 'aria-label': 'Date added' });
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const base = p ? strip(p) : null;
      const rec = clean({ ...(base || {}), name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(),
        instagram: f.instagram.value.trim().replace(/^@/, ''), colour: f.colour.value.trim(), drop: f.drop.value,
        source: source.value, consent: consent.value, date: date.value, status: status.value, by: base?.by || me });
      if (!rec.name) { err.textContent = 'Give their name.'; f.name.focus(); return; }
      if (!rec.email && !rec.phone && !rec.instagram) { err.textContent = 'Add an email, phone or Instagram so we can reach them.'; return; }
      if (rec.email && !EMAIL.test(rec.email)) { err.textContent = 'That email does not look right.'; f.email.focus(); return; }
      if (!rec.source) { err.textContent = 'Choose where you met them.'; return; }
      if (!rec.consent) { err.textContent = 'Choose how they agreed to hear from us.'; return; }
      const errs = await save(p ? p.path : pathFor(), rec, { base, message: p ? 'Waiting list: update a person' : 'Waiting list: add a person' });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast(p ? 'Saved' : 'Added to the waiting list');
    };
    return [h('div.grab'), h('h3', p ? p.name : 'Add a person'),
      h('form', { onsubmit: e => { e.preventDefault(); go(); } },
        ...inp('name', 'Name', { autofocus: !p, autocomplete: 'off' }),
        ...inp('email', 'Email', { type: 'email', inputmode: 'email', autocapitalize: 'off' }),
        ...inp('phone', 'Phone', { type: 'tel', inputmode: 'tel' }),
        ...inp('instagram', 'Instagram', { autocapitalize: 'off' }),
        ...inp('colour', 'Colour wanted (optional)'),
        h('label', 'Drop wanted (optional)'), f.drop,
        h('label', 'Where we met'), source.el,
        h('label', 'How they agreed to hear from us'), consent.el,
        p ? [h('label', 'Status'), status.el] : null,
        h('label', 'Date added'), date,
        p ? h('p.small.muted', `Added by ${p.by}. Last changed by ${p.updated_by}, ${niceDate(p.updated_at)}`) : null,
        err,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
          h('button.primary.grow', { type: 'submit' }, p ? 'Save' : 'Add')))];
  });
}

// ---- Paste from the store ----
// Reads a CSV export (Shopify's customer export, or any sheet with a Name or
// First Name/Last Name column, an Email or Phone column, and a column saying
// whether they accept marketing). Keeps someone only if the export says they
// agreed: by email (Accepts Email Marketing) or by text (Accepts SMS
// Marketing, for their phone). Refuses an export with no such column. Skips
// people already on the list (same email or phone). Shows what it will do
// before it does it.
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0];
  const sep = !first.includes(',') && !first.includes('\t') && first.includes(';') ? ';' : null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === '\t' || (sep && c === sep)) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}

export function planImport(text, existing) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { error: 'Paste the whole export, including its first line of column names.' };
  const head = rows[0].map(x => x.trim().toLowerCase());
  const col = (...names) => head.findIndex(x => names.includes(x));
  const iFirst = col('first name'), iLast = col('last name'), iName = col('name', 'full name');
  const iEmail = col('email', 'email address'), iPhone = col('phone', 'default address phone');
  const iOkEmail = col('accepts email marketing', 'accepts marketing', 'email marketing');
  const iOkSms = col('accepts sms marketing', 'sms marketing');
  if (iEmail < 0 && iPhone < 0) return { error: 'No Email or Phone column found in the first line.' };
  if (iFirst < 0 && iName < 0) return { error: 'No Name or First Name column found in the first line.' };
  if (iOkEmail < 0 && iOkSms < 0) return { error: 'This export has no "Accepts Email Marketing" column, so it does not say who agreed to hear from us. Nothing was added. Export again from Shopify with that column.' };
  const seenEmail = new Set(existing.map(p => String(p.email || '').trim().toLowerCase()).filter(Boolean));
  const seenPhone = new Set(existing.map(p => digits(p.phone)).filter(d => d.length >= 7));
  const add = [], skip = { already: 0, noConsent: 0, noContact: 0 };
  const yes = v => /^(yes|true|1|subscribed)$/i.test(v);
  for (const r of rows.slice(1)) {
    const get = i => (i >= 0 ? (r[i] || '').trim() : '');
    const name = get(iName) || [get(iFirst), get(iLast)].filter(Boolean).join(' ');
    let email = get(iEmail).toLowerCase(), phone = get(iPhone);
    if (email && !EMAIL.test(email)) email = '';
    if (!email && !phone) { skip.noContact++; continue; }
    // Keep only the ways they agreed to be reached.
    if (!yes(get(iOkEmail))) email = '';
    if (!yes(get(iOkSms))) phone = email ? phone : '';
    if (!email && !phone) { skip.noConsent++; continue; }
    const d = digits(phone);
    if ((email && seenEmail.has(email)) || (d.length >= 7 && seenPhone.has(d))) { skip.already++; continue; }
    if (email) seenEmail.add(email);
    if (d.length >= 7) seenPhone.add(d);
    add.push(clean({ name: name || 'Name not given', email, phone }));
  }
  return { add, skip };
}

function pasteStore(me) {
  sheet(close => {
    const box = h('textarea', { rows: 8, 'aria-label': 'Pasted export', placeholder: 'Paste the CSV here' });
    // Sign-ups from the store's password page at an event count for that event.
    const events = data().events;
    const eventSel = h('select', { 'aria-label': 'From an event' }, h('option', { value: '' }, 'Not from an event'),
      ...events.map(e => h('option', { value: e.path.split('/').pop().replace(/\.md$/, '') }, `${e.name} (${niceDate(e.date)})`)));
    const out = h('div');
    let plan = null;
    const check = () => {
      plan = planImport(box.value, data().waitlist);
      if (plan.error) { fill(out, h('p.field-error', plan.error)); return; }
      const { add, skip } = plan;
      fill(out,
        h('p', h('strong', `Will add ${add.length} ${add.length === 1 ? 'person' : 'people'}.`)),
        h('ul.small.muted',
          h('li', `${skip.already} already on the list (same email)`),
          h('li', `${skip.noConsent} did not agree to hear from us, so left out`),
          h('li', `${skip.noContact} had no email or phone`)),
        add.length ? h('button.primary.big.wide', { type: 'button', onclick: run }, `Add ${add.length}`) : null);
    };
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      out.querySelectorAll('button').forEach(b => { b.disabled = true; b.textContent = 'Adding…'; });
      const d = today();
      let n = 0;
      for (const p of plan.add) {
        const rec = { ...p, source: 'store', consent: 'store-form', date: d, status: 'waiting', by: me };
        if (eventSel.value) rec.event = eventSel.value;
        if (rec.email) rec.consent_email = 'yes';
        const errs = await save(pathFor(`-${String(++n).padStart(3, '0')}`), rec, { message: 'Waiting list: add a person from the store' });
        if (errs.length) { toast(`Stopped after ${n - 1}: ${errs[0]}`); return; }
      }
      close(); toast(`${n} added to the waiting list`);
    };
    return [h('div.grab'), h('h3', 'Paste from the store'),
      h('p.small.muted', 'In Shopify: Customers, Export, as a CSV file. Open the file, copy everything and paste it here. Nothing is changed in the store.'),
      box, events.length ? [h('label', 'Signed up at an event? (optional)'), eventSel] : null,
      h('button.wide', { type: 'button', style: 'margin-top:10px', onclick: check }, 'Check it'), out,
      h('div.sheet-actions', h('button.wide', { type: 'button', onclick: close }, 'Cancel'))];
  });
}
