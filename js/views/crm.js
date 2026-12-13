// CRM: shops, guides, manufacturers, packaging vendors, customers.
// A contact's stage and next step come from its latest logged visit, so
// logging a visit only ever adds a new file and can never clash.
import { h, fill, icon, toast, sheet, chipGroup, today, addDays, niceDate, fileStamp, capped } from '../util.js';
import { data, save, state, freePath } from '../store.js';
import { CONTACT_TYPES, STAGES, STAGE_LABELS, LOG_KINDS, OUTCOMES, OWNERS, slugify, MILES_KINDS } from '../schema.js';
import { newTask } from './tasks.js';
import { samplesOut } from '../crm-core.js';

const strip = c => { const { path, id, pending, history, currentStage, nextStep, nextDate, nextOwner, lastContact, ...rec } = c; return rec; };
const TYPE_SHORT = { 'tackle-shop': 'Shops', 'guide': 'Guides', 'manufacturer': 'Makers', 'packaging-vendor': 'Packaging', 'media': 'Media', 'customer': 'Customers', 'club': 'Clubs', 'other': 'Other' };

export function contactRow(c, ctx, showNext = true) {
  const late = c.nextDate && c.nextDate < today();
  const sub = [STAGE_LABELS[c.currentStage] || c.currentStage];
  if (showNext && c.nextStep) sub.push(' · ', h('span' + (late ? '.late' : ''), `${c.nextStep}${c.nextDate ? ' · ' + (late ? 'late, ' : '') + niceDate(c.nextDate) : ''}`));
  return h('a.item', { href: `#/crm/${c.id}`, 'data-contact': c.id },
    h('div.main', h('div.title', c.name), h('div.sub', ...sub, c.town ? ` · ${c.town}` : '')),
    h('div.end', c.owner === ctx.me ? '' : c.owner));
}

export function crmView(root, ctx) {
  const d = data();
  const type = ctx.type || 'all';
  const q = (ctx.q || '').toLowerCase();
  const stage = ctx.stage || null;
  let list = d.contacts.filter(c => type === 'all' || c.type === type);
  const counts = {};
  for (const c of d.contacts) counts[c.type] = (counts[c.type] || 0) + 1;
  const stageCounts = {};
  for (const c of list) stageCounts[c.currentStage] = (stageCounts[c.currentStage] || 0) + 1;
  if (stage) list = list.filter(c => c.currentStage === stage);
  if (q) list = list.filter(c => [c.name, c.town, c.person, c.body, ...(c.tags || [])].join(' ').toLowerCase().includes(q));
  list.sort((a, b) => (a.nextDate || '9999').localeCompare(b.nextDate || '9999') || a.name.localeCompare(b.name));

  const search = h('input', { type: 'search', placeholder: 'Search contacts', value: ctx.q || '', 'aria-label': 'Search contacts',
    oninput: e => { ctx.q = e.target.value; ctx.redraw({ keepFocus: true }); } });
  fill(root, 
    h('div.topbar', h('h1', 'CRM'), h('button.primary', { onclick: () => contactForm(ctx.me) }, icon('plus'), 'Contact')),
    h('button.primary.big.wide', { onclick: () => logVisit(ctx.me), style: 'margin-bottom:10px' }, icon('visit'), 'Log a visit'),
    h('a.btn.wide', { href: '#/samples', style: 'margin-bottom:14px', 'data-samples-link': '' }, `Samples out · ${new Set(samplesOut(d.contacts, d.stockout, today()).map(r => r.contact)).size}`),
    search,
    h('div.scroll-x', { style: 'margin-top:12px', role: 'group', 'aria-label': 'Contact type' },
      h('button.chip', { 'aria-pressed': String(type === 'all'), onclick: () => ctx.go({ type: null, stage: null }) }, `All ${d.contacts.length}`),
      ...Object.keys(CONTACT_TYPES).map(k => h('button.chip', { 'aria-pressed': String(type === k), onclick: () => ctx.go({ type: k, stage: null }) }, `${TYPE_SHORT[k]} ${counts[k] || 0}`))),
    type !== 'all' ? h('div.scroll-x', { style: 'margin-top:8px', role: 'group', 'aria-label': 'Stage' },
      ...STAGES[type].map(s => h('button.chip', { 'aria-pressed': String(stage === s), onclick: () => ctx.go({ stage: stage === s ? null : s }) }, `${STAGE_LABELS[s]} ${stageCounts[s] || 0}`))) : null,
    h('div', { style: 'height:14px' }),
    list.length ? h('div.list', ...capped('crm', list.map(c => contactRow(c, ctx)))) :
      h('p.empty', d.contacts.some(c => c.type === type) || type === 'all' ? 'No contacts match.' : `No ${CONTACT_TYPES[type].toLowerCase()} contacts yet. Add the first with + Contact or Log a visit.`),
  );
  if (ctx.keepFocus) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
}

export function contactView(root, ctx, id) {
  const c = data().contacts.find(x => x.id === id);
  if (!c) { fill(root, h('div.topbar', h('a.btn.ghost.back', { href: '#/crm' }, icon('back'), 'CRM')), h('p.empty', 'This contact is not in the brain (it may have been renamed or removed).')); return; }
  const late = c.nextDate && c.nextDate < today();
  const kv = [];
  const add = (k, v) => v && kv.push(h('dt', k), h('dd', v));
  add('Type', CONTACT_TYPES[c.type]);
  add('Owner', c.owner);
  add('Ask for', c.person);
  add('Town', c.town);
  if (c.phone) add('Phone', h('a', { href: `tel:${c.phone.replace(/[^\d+]/g, '')}` }, c.phone));
  if (c.email) add('Email', h('a', { href: `mailto:${c.email}` }, c.email));
  if (c.instagram) add('Instagram', h('a', { href: `https://instagram.com/${c.instagram.replace(/^@/, '')}`, target: '_blank', rel: 'noopener' }, c.instagram));
  if (c.website) add('Website', h('a', { href: /^https?:/.test(c.website) ? c.website : `https://${c.website}`, target: '_blank', rel: 'noopener' }, c.website));
  add('Last contact', c.lastContact ? niceDate(c.lastContact, true) : 'None logged');
  add('Tags', (c.tags || []).join(', '));

  fill(root, 
    h('div.topbar', h('a.btn.ghost.back', { href: '#/crm', 'aria-label': 'Back to CRM' }, icon('back')), h('h1', c.name),
      h('button.ghost', { onclick: () => contactForm(ctx.me, c) }, 'Edit')),
    h('div.row', { style: 'margin-bottom:12px' }, h('span.badge.gold', STAGE_LABELS[c.currentStage] || c.currentStage), c.pending ? h('span.badge', 'waiting to send') : null),
    h('div.card', h('div.small.muted', 'Next step'),
      c.nextStep ? h('div', h('strong' + (late ? '.late' : ''), c.nextStep), h('div.small' + (late ? '.late' : '.muted'), c.nextDate ? `${late ? 'Late · ' : ''}${niceDate(c.nextDate, true)} · ${c.nextOwner}` : c.nextOwner))
        : h('div.muted', 'None set')),
    h('a.btn.big.wide', { href: `#/crm/${c.id}/brief`, style: 'margin-top:12px', 'data-brief-link': '' }, 'Brief me'),
    h('div.row', { style: 'margin-top:12px' },
      h('button.primary.big.grow', { onclick: () => logVisit(ctx.me, c) }, icon('visit'), 'Log a visit'),
      h('button.big', { onclick: () => newTask(ctx.me, { contact: c.id, title: '', owner: c.owner }), 'aria-label': 'Add a task for this contact' }, icon('plus'), 'Task')),
    h('h2', 'Details'), h('dl.kv.card', ...kv),
    c.body ? [h('h2', 'Notes'), h('div.card.note', c.body)] : null,
    h('h2', `History · ${c.history.length}`),
    h('div.list.timeline', ...c.history.map(l => h('div.item', h('div.main',
      h('div.title', `${LOG_KINDS[l.kind] || l.kind}${l.outcome ? ' · ' + OUTCOMES[l.outcome] : ''}${l.stage ? ' → ' + STAGE_LABELS[l.stage] : ''}${l.miles !== undefined && l.miles !== '' ? ` · ${l.miles} mi` : ''}`),
      h('div.sub', `${niceDate(l.date, true)} · ${l.by}${l.pending ? ' · waiting to send' : ''}`),
      l.body ? h('div.note', { style: 'margin-top:6px' }, l.body) : null,
      l.next_step ? h('div.sub', `Next: ${l.next_step}${l.next_date ? ', ' + niceDate(l.next_date) : ''}${l.next_owner ? ' (' + l.next_owner + ')' : ''}`) : null)))),
    c.source ? h('p.small.muted', { style: 'margin-top:14px' }, 'Details came from: ', c.source) : null,
  );
}

export function uniqueContactId(name) {
  const ids = new Set(data().contacts.map(c => c.id));
  let id = slugify(name), n = 2;
  while (ids.has(id)) id = `${slugify(name)}-${n++}`;
  return id;
}

export function contactForm(me, c = null) {
  sheet(close => {
    const base = c ? strip(c) : null;
    const f = {};
    const inp = (k, label, attrs = {}) => { f[k] = h('input', { value: c?.[k] || '', 'aria-label': label, ...attrs }); return [h('label', label), f[k]]; };
    const type = chipGroup(CONTACT_TYPES, c?.type || 'tackle-shop', null, { label: 'Type' });
    const owner = chipGroup({ Corey: 'Corey', James: 'James' }, c?.owner || me, null, { label: 'Owner' });
    const notes = h('textarea', { placeholder: 'Anything worth remembering' }, c?.body || '');
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      const name = f.name.value.trim();
      if (!name) { err.textContent = 'A contact needs a name.'; f.name.focus(); return; }
      const rec = { ...(base || {}), name, type: type.value, owner: owner.value, body: notes.value.trim() };
      for (const k of ['person', 'town', 'phone', 'email', 'instagram', 'website']) { const v = f[k].value.trim(); if (v) rec[k] = v; else delete rec[k]; }
      if (!c || !STAGES[rec.type].includes(rec.stage)) rec.stage = STAGES[rec.type][0];
      let errs;
      if (c) errs = await save(c.path, rec, { base, message: `Edit contact: ${name}` });
      else {
        const id = uniqueContactId(name);
        errs = await save(`data/crm/${id}/contact.md`, rec, { message: `New contact: ${name}` });
        if (!errs.length) await save(`data/crm/${id}/log/${fileStamp()}-${me.toLowerCase()}.md`, { date: today(), by: me, kind: 'added' }, { message: `Added ${name}` });
        if (!errs.length) location.hash = `#/crm/${id}`;
      }
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast(c ? 'Saved' : 'Contact added');
    };
    return [h('div.grab'), h('h3', c ? `Edit ${c.name}` : 'New contact'),
      h('form', { onsubmit: e => { e.preventDefault(); go(); } },
        ...inp('name', 'Name', { autofocus: !c }), h('label', 'Type'), type.el, h('label', 'Owner'), owner.el,
        ...inp('person', 'Person to ask for'), ...inp('town', 'Town'),
        ...inp('phone', 'Phone', { type: 'tel', inputmode: 'tel' }), ...inp('email', 'Email', { type: 'email', inputmode: 'email', autocapitalize: 'off' }),
        ...inp('instagram', 'Instagram', { autocapitalize: 'off' }), ...inp('website', 'Website', { inputmode: 'url', autocapitalize: 'off' }),
        h('label', 'Notes'), notes, err,
        h('div.sheet-actions.row', h('button.grow', { type: 'button', onclick: close }, 'Cancel'), h('button.primary.grow', { type: 'submit' }, c ? 'Save' : 'Add contact')))];
  }, { full: true });
}

// ---- log a visit: pick the contact, tap the outcome, save -------------------
const OUTCOME_DEFAULTS = {
  'interested': { next: 'Follow up', days: 7 },
  'samples-left': { next: 'Ask what they thought', days: 7, stage: { 'tackle-shop': 'samples-left', 'guide': 'baits-given', 'manufacturer': 'samples', 'packaging-vendor': 'samples' } },
  'ordered': { next: 'Deliver the order', days: 3, stage: { 'tackle-shop': 'opening-order', 'customer': 'bought' } },
  'not-yet': { next: 'Follow up', days: 7, stage: { 'tackle-shop': 'visited' } },
  'no': { next: 'None', days: null, stage: Object.fromEntries(Object.keys(STAGES).map(k => [k, 'no'])) },
  'no-answer': { next: 'Try again', days: 2 },
  'info': { next: 'Follow up', days: 7 },
};
const NEXT_STEPS = ['Follow up', 'Drop samples', 'Send info', 'Call back', 'Ask for the order', 'None'];

export function logVisit(me, preset = null) {
  sheet(close => {
    const body = h('div');
    const pick = () => {
      const d = data();
      const t = today();
      const mine = d.contacts.filter(c => c.nextOwner === me || c.owner === me);
      const ranked = [
        ...mine.filter(c => c.nextDate && c.nextDate <= addDays(t, 1)).sort((a, b) => a.nextDate.localeCompare(b.nextDate)),
        ...[...d.contacts].sort((a, b) => (b.lastContact || '').localeCompare(a.lastContact || '') || a.name.localeCompare(b.name)),
      ].filter((c, i, arr) => arr.indexOf(c) === i);
      const results = h('div.list');
      const search = h('input', { type: 'search', placeholder: 'Who did you see?', 'aria-label': 'Search contacts' });
      const draw = () => {
        const q = search.value.trim().toLowerCase();
        const list = (q ? ranked.filter(c => [c.name, c.town, c.person].join(' ').toLowerCase().includes(q)) : ranked).slice(0, 8);
        results.replaceChildren(
          ...list.map(c => h('button.item', { type: 'button', onclick: () => details(c) },
            h('div.main', h('div.title', c.name), h('div.sub', `${CONTACT_TYPES[c.type]} · ${STAGE_LABELS[c.currentStage]}${c.town ? ' · ' + c.town : ''}`)))),
          h('button.item', { type: 'button', onclick: () => quickNew(search.value.trim()) },
            h('div.main', h('div.title.gold', q ? `+ New contact "${search.value.trim()}"` : '+ New contact'), h('div.sub', 'Just a name and a type; add the rest later'))));
      };
      search.addEventListener('input', draw);
      draw();
      body.replaceChildren(h('h3', 'Log a visit'), h('div', { style: 'height:10px' }), search, h('div', { style: 'height:12px' }), results);
    };

    const quickNew = (name) => {
      const n = h('input', { value: name, placeholder: 'Shop, guide or company name', 'aria-label': 'Name', autofocus: true });
      const type = chipGroup(CONTACT_TYPES, 'tackle-shop', null, { label: 'Type' });
      const town = h('input', { placeholder: 'Town (optional)', 'aria-label': 'Town' });
      const err = h('p.field-error', { role: 'alert' });
      body.replaceChildren(h('h3', 'New contact'),
        h('form', { onsubmit: e => {
          e.preventDefault();
          if (!n.value.trim()) { err.textContent = 'A name is needed.'; return; }
          const c = { id: uniqueContactId(n.value.trim()), name: n.value.trim(), type: type.value, owner: me, stage: STAGES[type.value][0], currentStage: STAGES[type.value][0], town: town.value.trim() || undefined, isNew: true };
          details(c);
        } }, h('label', 'Name'), n, h('label', 'Type'), type.el, h('label', 'Town'), town, err,
          h('div.sheet-actions', h('button.primary.big.wide', { type: 'submit' }, 'Next'))));
      setTimeout(() => n.focus(), 30);
    };

    const details = (c) => {
      const stages = STAGES[c.type];
      const kind = chipGroup({ visit: 'Visit', call: 'Call', text: 'Text', email: 'Email', show: 'At a show' }, 'visit', null, { label: 'How' });
      const stage = chipGroup(Object.fromEntries(stages.map(s => [s, STAGE_LABELS[s]])), c.currentStage, null, { label: 'Stage now' });
      const nextText = h('input', { value: 'Follow up', 'aria-label': 'Next step', placeholder: 'Next step' });
      const t = today();
      const whenOpts = { [addDays(t, 1)]: 'Tomorrow', [addDays(t, 7)]: '1 week', [addDays(t, 14)]: '2 weeks', [addDays(t, 30)]: '1 month', pick: 'Pick' };
      const picker = h('input.hidden', { type: 'date', 'aria-label': 'Next step date' });
      const when = chipGroup(whenOpts, addDays(t, 7), v => picker.classList.toggle('hidden', v !== 'pick'), { allowNone: true, label: 'When' });
      const nextChips = chipGroup(Object.fromEntries(NEXT_STEPS.map(s => [s, s])), 'Follow up', v => { nextText.value = v || ''; if (v === 'None') when.value = null; }, { allowNone: true, label: 'Next step' });
      const nextOwner = chipGroup({ Corey: 'Corey', James: 'James' }, me, null, { label: 'Whose next step' });
      const outcome = chipGroup(OUTCOMES, null, v => {
        const def = OUTCOME_DEFAULTS[v];
        if (!def) return;
        if (def.stage?.[c.type]) stage.value = def.stage[c.type];
        else if (c.type === 'tackle-shop' && c.currentStage === 'target' && kind.value === 'visit') stage.value = 'visited';
        nextChips.value = NEXT_STEPS.includes(def.next) ? def.next : null; nextText.value = def.next;
        when.value = def.days ? addDays(t, def.days) : null;
      }, { allowNone: true, label: 'How did it go' });
      const note = h('textarea', { placeholder: 'What did they say? Tap the mic on your keyboard to talk.', 'aria-label': 'Note', rows: 3 });
      // Miles (owners, 13 Dec 2026): filled in from the contact's remembered
      // round trip; changed here for this visit only unless they tick Remember.
      const known = c.miles_round_trip !== undefined && c.miles_round_trip !== null && c.miles_round_trip !== '' ? Number(c.miles_round_trip) : null;
      const miles = h('input', { type: 'number', inputmode: 'decimal', min: '0', step: '0.1', value: known ?? '', placeholder: 'Round trip, e.g. 34', 'aria-label': 'Miles (round trip)' });
      const remember = h('input', { type: 'checkbox' });
      const rememberRow = h('label.check-row', { hidden: true }, remember, h('span', ''));
      const milesBox = h('div', { 'data-miles': '' }, h('label', 'Miles (round trip)'), miles, rememberRow);
      const drawRemember = () => {
        const v = miles.value.trim();
        const differs = v !== '' && Number(v) !== known;
        rememberRow.hidden = !differs;
        if (differs) { rememberRow.lastChild.textContent = known === null ? `Remember ${v} miles for ${c.name}` : `Remember ${v} miles for ${c.name} (now ${known})`; }
        if (!differs) remember.checked = false;
      };
      miles.addEventListener('input', () => { if (known === null && !remember.dataset.touched) remember.checked = true; drawRemember(); });
      remember.addEventListener('change', () => { remember.dataset.touched = '1'; });
      const kindWatch = () => { milesBox.hidden = !MILES_KINDS.includes(kind.value); };
      kind.el.addEventListener('click', () => setTimeout(kindWatch, 0));
      const err = h('p.field-error', { role: 'alert' });
      const saveBtn = h('button.primary.big.wide', { type: 'button' }, 'Save visit');
      saveBtn.addEventListener('click', async () => {
        saveBtn.disabled = true;
        const me_ = me.toLowerCase();
        const nextStep = nextText.value.trim() || 'None';
        const nextDate = when.value === 'pick' ? picker.value : when.value;
        const rec = { date: t, by: me, kind: kind.value };
        if (outcome.value) rec.outcome = outcome.value;
        if (stage.value && stage.value !== c.currentStage) rec.stage = stage.value;
        rec.next_step = nextStep;
        if (nextStep !== 'None') { if (nextDate) rec.next_date = nextDate; rec.next_owner = nextOwner.value; }
        if (note.value.trim()) rec.body = note.value.trim();
        const mi = miles.value.trim();
        if (mi !== '' && MILES_KINDS.includes(rec.kind)) {
          if (!(Number(mi) >= 0 && Number(mi) <= 2000)) { err.textContent = 'Miles must be between 0 and 2,000.'; saveBtn.disabled = false; return; }
          rec.miles = Math.round(Number(mi) * 10) / 10;
        }
        const keep = rec.miles !== undefined && remember.checked && rec.miles !== known;
        if (c.isNew) {
          const crec = { name: c.name, type: c.type, owner: me, stage: c.stage, ...(c.town ? { town: c.town } : {}), ...(keep ? { miles_round_trip: rec.miles } : {}) };
          const e1 = await save(`data/crm/${c.id}/contact.md`, crec, { message: `New contact: ${c.name}` });
          if (e1.length) { err.textContent = e1.join('; '); saveBtn.disabled = false; return; }
        }
        // Two visits saved in the same second never share a file.
        const errs = await save(freePath(`data/crm/${c.id}/log`, `${fileStamp()}-${me_}`), rec, { message: `${LOG_KINDS[rec.kind]} logged: ${c.name}` });
        if (errs.length) { err.textContent = errs.join('; '); saveBtn.disabled = false; return; }
        if (keep && !c.isNew) {
          const base = strip(c);
          await save(`data/crm/${c.id}/contact.md`, { ...base, miles_round_trip: rec.miles }, { base, message: `Round-trip miles remembered: ${c.name}` });
        }
        close();
        const s = state();
        toast(s.error === 'offline' ? 'Saved on this phone. It will send when you have signal.' : 'Visit logged');
      });
      body.replaceChildren(
        h('div.row', h('div.grow', h('h3', c.name), h('div.small.muted', `${CONTACT_TYPES[c.type]} · ${STAGE_LABELS[c.currentStage]}`)),
          preset ? null : h('button.ghost', { type: 'button', onclick: pick }, 'Change')),
        h('label', 'How did it go?'), outcome.el,
        h('label', 'Note'), note,
        h('label', 'Next step'), nextChips.el, h('div', { style: 'height:8px' }), nextText,
        h('label', 'When'), when.el, picker,
        milesBox,
        h('details', { style: 'margin-top:14px' }, h('summary.small.muted', { style: 'min-height:44px;display:flex;align-items:center' }, 'More: how, stage, whose next step'),
          h('label', 'How'), kind.el, h('label', 'Stage now'), stage.el, h('label', 'Whose next step'), nextOwner.el),
        err,
        h('div.sheet-actions', saveBtn));
    };

    if (preset) details(preset); else pick();
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')), body];
  }, { full: true });
}
