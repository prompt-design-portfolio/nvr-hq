// "Brief me" on a contact, and "Samples out" across the CRM (Corey,
// 12 Dec 2026). Both read only what the phone already has, so they work with
// no signal. Talking points come only from the contact's logs.
import { h, fill, icon, niceDate, today } from '../util.js';
import { data } from '../store.js';
import { CONTACT_TYPES, STAGE_LABELS, LOG_KINDS, OUTCOMES } from '../schema.js';
import { samplesFor, samplesOut, talkingPoints, sampleText, daysText } from '../crm-core.js';

export function briefView(root, ctx, id) {
  const d = data();
  const c = d.contacts.find(x => x.id === id);
  if (!c) { fill(root, h('div.topbar', h('a.btn.ghost.back', { href: '#/crm' }, icon('back'), 'CRM')), h('p.empty', 'This contact is not on this phone.')); return; }
  const t = today();
  const late = c.nextDate && c.nextDate < t;
  const samples = samplesFor(c, d.stockout, t);
  const points = talkingPoints(c, t);
  const visits = c.history.filter(l => l.kind !== 'added');
  const who = [CONTACT_TYPES[c.type], c.town, c.person ? `ask for ${c.person}` : null, `${c.owner}'s contact`].filter(Boolean).join(' · ');
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: `#/crm/${c.id}`, 'aria-label': 'Back to the contact' }, icon('back')), h('h1', `Brief: ${c.name}`)),
    h('p.small.muted', { 'data-brief-who': '' }, who),
    h('div.row', { style: 'margin:8px 0 12px' }, h('span.badge.gold', STAGE_LABELS[c.currentStage] || c.currentStage),
      h('span.small.muted', c.lastContact ? `Last contact ${niceDate(c.lastContact, true)}` : 'No visit logged yet')),
    h('div.card', { 'data-brief-next': '' }, h('div.small.muted', 'Open next step'),
      c.nextStep ? h('div', h('strong' + (late ? '.late' : ''), c.nextStep), h('div.small' + (late ? '.late' : '.muted'), c.nextDate ? `${late ? 'Late · ' : ''}${niceDate(c.nextDate, true)} · ${c.nextOwner}` : c.nextOwner))
        : h('div.muted', 'None set')),
    h('h2', 'Talking points'),
    points.length
      ? h('ol.card', { 'data-brief-points': '', style: 'padding-left:28px' }, ...points.map(p => h('li', { style: 'margin:6px 0' }, p.text, h('div.small.muted', `From the log of ${niceDate(p.from, true)}`))))
      : h('p.empty', { 'data-brief-points': '' }, 'Nothing logged yet, so there is nothing to draw talking points from.'),
    points.length && points.length < 3 ? h('p.small.muted', `Only ${points.length}: the logs don't say more.`) : null,
    h('h2', `Samples they hold · ${samples.length}`),
    samples.length ? h('div.list', { 'data-brief-samples': '' }, ...samples.map(s => h('div.item', h('div.main',
      h('div.title', sampleText(s)),
      h('div.sub', `${niceDate(s.date, true)} · ${daysText(s.days)} · ${s.by}`),
      h('div.sub', s.feedback ? `Since then (${niceDate(s.feedback.date)}, ${s.feedback.by}): "${s.feedback.text}"` : 'No feedback yet')))))
      : h('p.empty', { 'data-brief-samples': '' }, 'No samples recorded.'),
    h('h2', `Every visit and what was said · ${visits.length}`),
    visits.length ? h('div.list.timeline', { 'data-brief-visits': '' }, ...visits.map(l => h('div.item', h('div.main',
      h('div.title', `${LOG_KINDS[l.kind] || l.kind}${l.outcome ? ' · ' + OUTCOMES[l.outcome] : ''}${l.stage ? ' → ' + STAGE_LABELS[l.stage] : ''}`),
      h('div.sub', `${niceDate(l.date, true)} · ${l.by}`),
      l.body ? h('div.note', { style: 'margin-top:6px' }, l.body) : h('div.sub', 'No note.')))))
      : h('p.empty', 'No visits logged yet.'),
    h('p.small.muted', { style: 'margin-top:14px' }, 'From this phone\'s copy of the brain, so it works with no signal. Talking points come only from the logs above.'));
}

export function samplesView(root, ctx) {
  const d = data();
  const t = today();
  const rows = samplesOut(d.contacts, d.stockout, t);
  const holders = new Set(rows.map(r => r.contact)).size;
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/crm', 'aria-label': 'Back to CRM' }, icon('back')), h('h1', 'Samples out')),
    h('p.small.muted', rows.length ? `${holders} contact${holders === 1 ? '' : 's'} holding samples, oldest first.` : ''),
    rows.length ? h('div.list', ...rows.map(r => h('a.item', { href: `#/crm/${r.contact}/brief`, 'data-sample-row': r.contact },
      h('div.main', h('div.title', r.name),
        h('div.sub', `${sampleText(r)} · ${daysText(r.days)} (${niceDate(r.date, true)})`),
        h('div.sub' + (r.feedback ? '' : '.late'), r.feedback ? `Feedback, ${niceDate(r.feedback.date)}: "${r.feedback.text}"` : 'No feedback yet')),
      h('div.end', r.owner === ctx.me ? '' : r.owner))))
      : h('p.empty', 'Nobody is holding samples. Samples are recorded in Stock (Stock out, Sample) or by logging a visit with "Left samples".'));
}
