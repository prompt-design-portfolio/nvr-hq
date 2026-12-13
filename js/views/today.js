// Today: what this owner should do now, drawn from tasks, the launch plan,
// CRM next steps and anything waiting for approval.
import { h, fill, icon, today, addDays, daysBetween, niceDate, longDate, sundayOf, capped } from '../util.js';
import { data, state, resolve, discard, sinceLastOpen } from '../store.js';
import { sinceGroups } from '../since-core.js';
import { taskRow, forPerson, newTask } from './tasks.js';
import { logVisit, contactRow } from './crm.js';
import { capture } from './capture.js';
import { newsCard } from '../tour.js';
import { meetingCards } from './meeting.js';
import { statusLine } from './status.js';
import { seasonReminder } from './bay.js';
import { marketingSummary } from '../marketing-core.js';
import { STAGE_LABELS } from '../schema.js';
import { awaitingFor, approvalRow } from './approvals.js';
import { latestSunday, briefingRow } from './briefings.js';
import { openDrop } from './drops.js';
import { openOrder } from './orders.js';
import { orderAlerts, stockReadyDate } from '../mfg-core.js';

// "Since you were last here", collapsed by default (Corey, 13 Dec 2026).
let since = null; // { from, groups, offline } once fetched
let sinceOpen = false;
function sinceCard(me) {
  const el = h('details.card.since', { 'data-since': '', style: 'margin-top:14px', ontoggle: e => { sinceOpen = e.currentTarget.open; } });
  if (sinceOpen) el.open = true;
  const draw = s => {
    const n = s ? s.groups.reduce((t, g) => t + g.items.length, 0) : 0;
    el.replaceChildren(...[
      h('summary', h('strong', 'Since you were last here'), h('span.muted', s ? ` · ${n ? `${n} change${n === 1 ? '' : 's'}` : 'nothing new'}` : ' · checking…')),
      s?.offline ? h('p.small.muted', 'No signal: showing what was found last time.') : null,
      s && !n ? h('p.small.muted', s.first ? 'This list starts from your next visit.' : `Nothing saved by ${me === 'Corey' ? 'James' : 'Corey'}, the routines or Muse since ${s.from ? niceDate(s.from.slice(0, 10)) + ' ' + new Date(s.from).toTimeString().slice(0, 5) : 'then'}.`) : null,
      ...(s ? s.groups.map(g => h('div', { 'data-since-who': g.who },
        h('h3', `${g.who} · ${g.items.length}`),
        h('ul.small', ...g.items.slice(0, 8).map(i => h('li', i.what))),
        g.items.length > 8 ? h('p.small.muted', `and ${g.items.length - 8} more`) : null)) : [])].filter(Boolean));
  };
  draw(since);
  if (!since) sinceLastOpen().then(r => { since = { ...r, groups: sinceGroups(r.commits, me) }; if (el.isConnected) draw(since); }).catch(() => {});
  return el;
}

export function todayView(root, ctx) {
  const d = data();
  const S = state();
  const who = ctx.who || ctx.me;
  const t = today();
  const sched = d.schedule;
  const launch = sched.launch_latest || null; // never guess the launch date
  const left = launch ? daysBetween(t, launch) : null;
  const stage = (sched.stages || []).find(s => t >= s.from && t <= s.to);
  const first = sched.plan_start;

  const open = d.tasks.filter(x => x.status !== 'done' && forPerson(x, who));
  const late = open.filter(x => x.due && x.due < t).sort((a, b) => a.due.localeCompare(b.due));
  const due = open.filter(x => x.due === t);
  const soon = open.filter(x => x.due && x.due > t && x.due <= addDays(sundayOf(t), 7)).sort((a, b) => a.due.localeCompare(b.due));
  const blocked = open.filter(x => x.status === 'blocked');
  // Owners assign themselves (11 Dec 2026): unowned work due by next Sunday is
  // shown to both, with a one-tap "Take it".
  const noOwner = d.tasks.filter(x => x.status !== 'done' && x.owner === 'Unassigned').sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const grabs = noOwner.filter(x => x.due && x.due <= addDays(sundayOf(t), 7));
  const unowned = noOwner.filter(x => !grabs.includes(x) && x.due && x.due <= addDays(t, 45));

  const crm = d.contacts.filter(c => c.nextDate && c.nextOwner === who);
  const crmLate = crm.filter(c => c.nextDate < t);
  const crmToday = crm.filter(c => c.nextDate === t);
  const approvals = awaitingFor(who);
  const captures = d.captures.filter(c => c.status === 'new' && c.by === who);
  const fixed = (sched.fixed_dates || []).filter(f => (f.end || f.date) >= t && f.date <= addDays(t, 45));
  const checks = (sched.checkpoints || []).filter(c => c.date >= t && c.date <= addDays(t, 45));
  const inWindow = x => x && x >= t && x <= addDays(t, 45);
  const drops = d.drops.filter(x => x.status !== 'cancelled' && x.status !== 'sold-out' && (inWindow(x.date) || inWindow(x.early_from)));

  // Orders (shown to both owners): ships and arrivals in the next 7 days or
  // late, payments due, and anything due after the stock-ready checkpoint.
  const cname = id => d.contacts.find(c => c.id === id)?.name || id;
  const mfg = orderAlerts(d.orders, t, { readyBy: stockReadyDate(sched), name: cname });
  const mfgRow = a => { const o = d.orders.find(x => x.id === a.order);
    return h('button.item', { type: 'button', 'data-alert': a.kind, onclick: () => o && openOrder(o) },
      h('div.main', h('div.title', a.text), h(a.late ? 'div.sub.late' : 'div.sub', a.kind === 'after-ready' ? 'Later than the launch plan allows' : a.kind === 'no-date' ? 'Ask the supplier for a date' : a.late ? 'Late' : a.kind === 'payment' ? 'Payment due' : 'This week'))); };

  const conflicts = S.queue.filter(o => o.conflict);
  const waiting = S.queue.filter(o => !o.conflict);

  const show = v => v === undefined || v === null || v === '' ? '(empty)' : typeof v === 'object' ? JSON.stringify(v).slice(0, 120) : String(v);
  const section = (title, items, empty) => items.length ? [h('h2', title), h('div.list', ...capped(`today:${title.split(' · ')[0]}`, items))] : (empty ? [h('h2', title), h('p.empty', empty)] : []);

  fill(root, 
    h('div.topbar', h('div', { style: 'flex:1' }, h('h1', 'Today'), h('div.small.muted', longDate(t))),
      h('div.who', { role: 'group', 'aria-label': 'Show today for' }, ...['Corey', 'James'].map(n =>
        h('button.chip', { 'aria-pressed': String(n === who), onclick: () => ctx.go({ who: n }) }, n)))),

    ...conflicts.map(op => h('div.banner.warn', { role: 'alert' },
      h('p', h('strong', 'Two changes clashed. '), `Someone else changed ${op.conflict.fields.map(f => f.field).join(', ')} in "${op.next.title || op.next.name || op.path}" while you did.`),
      ...op.conflict.fields.map(f => h('p.small', `${f.field}: yours "${show(f.mine)}", theirs "${show(f.theirs)}"`)),
      h('p.small.muted', 'Your other changes to this record are kept either way.'),
      h('div.row', h('button.grow', { onclick: () => resolve(op.id, 'theirs') }, 'Use theirs here'), h('button.primary.grow', { onclick: () => resolve(op.id, 'mine') }, 'Keep mine here')))),
    waiting.some(o => o.error) ? h('div.banner.warn', h('p', 'A save could not be sent: ', waiting.find(o => o.error).error),
      h('button', { onclick: () => { const o = waiting.find(x => x.error); if (confirm('Throw this save away?')) discard(o.id); } }, 'Throw it away')) : null,
    waiting.length ? h('div.banner', { role: 'status' }, `${waiting.length} save${waiting.length > 1 ? 's' : ''} waiting to send. `, S.error === 'offline' ? 'No signal; they go when you are back online.' : 'Sending…') : null,

    newsCard(ctx.me, ctx),
    statusLine(),
    seasonReminder(),
    ...meetingCards(t, addDays(t, 1)),
    sinceCard(ctx.me),
    h('section.hero', { 'aria-label': 'Countdown to launch' },
      h('div.count', left === null ? '?' : left >= 0 ? String(left) : 'Live'),
      h('div', left === null ? 'Launch date missing from data/launch/schedule.yaml' : left >= 0 ? `days to launch · ${niceDate(launch)} at the latest` : 'Launched'),
      h('div.stage.small.muted', stage ? `${stage.name}: "${stage.message}"` : first && t < first ? `The 16-week plan starts ${niceDate(first, true)}` : '')),

    h('div.quick',
      h('button.primary', { onclick: () => logVisit(ctx.me) }, icon('visit'), 'Log a visit'),
      h('button', { onclick: () => capture(ctx.me) }, icon('note'), 'Capture'),
      h('button', { onclick: () => newTask(ctx.me) }, icon('plus'), 'Task')),

    ...((b => b ? section('Sunday briefing', [briefingRow(b)]) : [])(latestSunday(t))),
    ...(approvals.length ? section(`Waiting for your yes or no · ${approvals.length}`, approvals.map(approvalRow)) : []),
    ...section('Late', [...late.map(x => taskRow(x, { showOwner: false })), ...crmLate.map(c => contactRow(c, ctx, true))]),
    ...section('Today', [...due.map(x => taskRow(x, { showOwner: false })), ...crmToday.map(c => contactRow(c, ctx, true))],
      late.length ? null : 'Nothing due today.'),
    ...section('This week and next', soon.map(x => taskRow(x, { showOwner: false }))),
    ...section('Manufacturing', mfg.map(mfgRow)),
    ...section(`No owner yet · ${grabs.length}`, grabs.map(x => taskRow(x, { takeAs: ctx.me }))),
    ...section('Blocked', blocked.filter(x => !late.includes(x)).map(x => taskRow(x, { showOwner: false }))),
    ...section('Coming up', [...fixed.map(f => h('div.item', h('div.main', h('div.title', f.what), h('div.sub', niceDate(f.date, true) + (f.end ? ` to ${niceDate(f.end)}` : ''))), h('span.badge.gold', 'Fixed'))),
      ...checks.map(c => h('div.item', h('div.main', h('div.title', c.what), h('div.sub', niceDate(c.date, true))), h('span.badge', 'Checkpoint'))),
      ...drops.map(x => h('button.item', { type: 'button', onclick: () => openDrop(x) }, h('div.main', h('div.title', x.name), h('div.sub', [x.early_from && inWindow(x.early_from) ? `Early access ${niceDate(x.early_from, true)}` : null, x.date ? `Drop ${niceDate(x.date, true)}` : null].filter(Boolean).join(' · '))), h('span.badge.gold', 'Drop')))]),
    ((m => h('a.card', { href: '#/marketing', 'data-marketing-card': '', style: 'display:block;margin-top:22px;text-decoration:none;color:inherit' },
      h('strong', 'Marketing'),
      h('div.small', m.next ? `Next: ${m.next.title}, ${niceDate(m.next.date, true)} (${m.next.kind === 'idea' ? 'idea' : { awaiting: 'waiting for approval', approved: 'approved' }[m.next.status] || m.next.status})` : 'Nothing planned with a date yet.'),
      h('div.small.muted', [`${m.ideas} idea${m.ideas === 1 ? '' : 's'}`, `${m.waiting} post draft${m.waiting === 1 ? '' : 's'} waiting`, m.lastPosted ? `last post ${niceDate(m.lastPosted.result.posted_at, true)}` : 'nothing posted yet'].join(' · '))))(marketingSummary(d, t))),
    unowned.length ? h('a.card', { href: '#/tasks?filter=Unassigned', style: 'display:block;margin-top:22px;text-decoration:none;color:inherit' },
      h('strong', `${unowned.length} more task${unowned.length > 1 ? 's' : ''} in the next 45 days ${unowned.length > 1 ? 'have' : 'has'} no owner`), h('div.small.muted', 'Tap to see them and take yours.')) : null,
    captures.length ? h('a.card', { href: '#/captures', style: 'display:block;margin-top:10px;text-decoration:none;color:inherit' },
      h('strong', `${captures.length} capture${captures.length > 1 ? 's' : ''} waiting to be filed`), h('div.small.muted', 'The chief of staff files them three times a day.')) : null,
    h('p.small.muted', { style: 'margin-top:26px' }, S.syncedAt ? `Up to date as of ${niceDate(S.syncedAt)} ${S.syncedAt.slice(11, 16)}` : 'Not synced yet', S.error === 'offline' ? ' · no signal' : ''),
  );
}
