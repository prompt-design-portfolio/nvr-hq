// More: who is signed in, sync, lock, sign out.
import { h, fill, icon, niceDate, toast } from '../util.js';
import { state, sync, flush, data, save } from '../store.js';
import { CONFIG } from '../github.js';
import { wipe } from '../vault.js';
import { VERSION } from '../version.js';
import { ALERT_TYPES } from '../alerts-core.js';
import { alertsSupported, alertsAllowed } from '../alerts.js';
import { pushOn, turnOnPush, turnOffPush } from '../push.js';
import { isMarketing } from './approvals.js';

// More, grouped like the departments of a company (Corey, 12 Dec 2026).
const badge = n => n ? h('span.badge.gold', String(n)) : null;
const awaiting = () => badge(data().approvals.filter(a => a.status === 'awaiting' && !isMarketing(a)).length);
const marketingAwaiting = () => badge(data().approvals.filter(a => a.status === 'awaiting' && isMarketing(a)).length);
const DEPARTMENTS = [
  ["Owners' office", [
    ['#/approvals', 'Approvals', 'Drafts waiting for a yes or no', awaiting],
    ['#/briefings', 'Briefings', 'The Sunday briefing and other notes from the agents'],
    ['#/scorecard', 'Scorecard', "This week against the launch targets; enter the week's numbers"],
    ['#/status', 'System status', 'Whether the routines, digest, send gate and Muse are working'],
    ['#/improve', 'Improvements', 'Weekly proposals to make NVR HQ better, the build list, your feedback and the backlog', () => (n => n ? h('span.badge.gold', String(n)) : null)((data().proposals || []).filter(p => p.status === 'proposed' && p.vetted_at && !p.discuss).length)]]],
  ['Sales', [
    ['#/samples', 'Samples out', 'Who holds samples, how long, and their feedback'],
    ['#/waitlist', 'Waiting list', 'People waiting for baits, and store sign-ups'],
    ['#/prospecting', 'Prospecting', 'What Claude looks for when finding new guides and shops']]],
  ['Marketing', [
    ['#/marketing', 'Marketing', 'Calendar, posts and content approvals, figures, ideas, footage', marketingAwaiting],
    ['#/bay', 'Bay report', 'The daily Chesapeake report, its sources, the season calendar and the auto-post switch'],
    ['#/muse', 'Muse', "Muse's switches and drafts waiting"],
    ['#/drops', 'Drops', 'Limited releases, early access and announcements']]],
  ['Finance', [
    ['#/money', 'Money', 'Expenses, money in, the 50/50 split, CSV for the accountant'],
    ['#/products', 'Price and colours', 'Set the price and launch colours for each size']]],
  ['Operations and manufacturing', [
    ['#/mfg', 'Manufacturing', 'Quotes as given, samples, orders and receiving'],
    ['#/stock', 'Stock', 'Pouring, packing, stock on hand and on order, cost per pack']]],
  ['Product development', [
    ['#/lab', 'Pour Recipe Lab', 'Dye shelf, colour mixer, pour log with photos'],
    ['#/designs', '3D viewers', 'Bait and mold, V5.4 first, older versions kept']]],
  ['Records and admin', [
    ['#/library', 'Library', 'Search plans, research, vendors, drawings, CAD and brand files'],
    ['#/captures', 'Captures', 'Notes and photos waiting to be filed'],
    ['#/news', "What's new", 'What changed in the latest update, and where to start'],
    ['#/tour', 'Take the tour', 'A one-minute, skippable tour of the app'],
    ['#/agents', 'Build your own agents', 'Step-by-step lessons: a prospecting and sales workflow, your own agents and skills'],
    ['#/guide', 'User guide', 'How to use every feature']]],
];

export function moreView(root, ctx) {
  const S = state();
  const waiting = S.queue.length;
  fill(root, 
    h('div.topbar', h('h1', 'More')),
    ...DEPARTMENTS.map(([dept, links]) => [h('h2', dept), h('div.list', { 'data-dept': dept },
      ...links.map(([href, title, sub, badge]) => h('a.item', { href }, h('div.main', h('div.title', title), h('div.sub', sub)), badge ? badge() : null)))]),
    digestCard(S.me, ctx),
    alertsCard(S.me, ctx),
    h('h2', 'This phone'),
    h('dl.kv.card',
      h('dt', 'Signed in as'), h('dd', `${S.me} (GitHub: ${S.login})`),
      h('dt', 'Brain'), h('dd', `${CONFIG.owner}/${CONFIG.repo}, ${CONFIG.branch}`),
      h('dt', 'Last synced'), h('dd', S.syncedAt ? `${niceDate(S.syncedAt)} ${S.syncedAt.slice(11, 16)}` : 'Never'),
      h('dt', 'Waiting to send'), h('dd', String(waiting)),
      S.error ? [h('dt', 'Problem'), h('dd.late', S.error === 'offline' ? 'No signal' : S.error)] : null,
      h('dt', 'Version'), h('dd', VERSION)),
    h('div.stack', { style: 'margin-top:14px' },
      h('button.wide', { onclick: async () => { await flush(); await sync(); ctx.redraw(); } }, icon('sync'), S.syncing ? 'Syncing…' : 'Sync now'),
      h('button.wide', { onclick: () => location.reload() }, 'Lock now'),
      h('button.wide.danger', { onclick: async () => {
        const warn = waiting ? `${waiting} save(s) have not been sent yet and will be lost. ` : '';
        if (confirm(`${warn}Sign this phone out of NVR HQ? You will need your token again.`)) { await wipe(); location.reload(); }
      } }, 'Sign out this phone')),
    h('p.small.muted', { style: 'margin-top:18px' }, 'If this phone is lost: sign in to github.com on any device, go to Settings → Developer settings → Personal access tokens, and delete the NVR HQ token. The hub on the lost phone stops working at once.'),
  );
}

// Morning digest (owners' decision, 11 Dec 2026): each owner turns their own
// email on or off. data/settings/<owner>.md; on unless it says off.
function digestCard(me, ctx) {
  if (me !== 'Corey' && me !== 'James') return null;
  const path = `data/settings/${me.toLowerCase()}.md`;
  const rec = data().settings.find(r => r.path === path);
  const on = !rec || rec.digest !== 'off';
  const flip = async () => {
    const base = rec ? (({ path: _p, id: _i, pending: _x, body: _b, ...f }) => f)(rec) : null;
    await save(path, { ...(base || {}), owner: me, digest: on ? 'off' : 'on' }, { base, message: `${me}: morning digest ${on ? 'off' : 'on'}` });
    ctx.redraw();
  };
  return [h('h2', 'Morning digest'),
    h('div.card',
      h('div.row', { style: 'align-items:center' },
        h('div.grow', h('div', h('strong', on ? 'On' : 'Off')),
          h('div.small.muted', on ? `Each morning about 7 am, "${me}: NVR digest" comes to the company mailbox: your tasks, CRM next steps, approvals waiting, tasks with no owner and dates.` : 'No digest email for you. James and Corey each have their own switch.')),
        h('button', { role: 'switch', 'aria-checked': String(on), 'aria-label': 'Morning digest email', 'data-digest-switch': '', onclick: flip }, on ? 'Turn off' : 'Turn on')))];
}

// Alerts on the phone (owners, 13 Dec 2026): each owner picks the types,
// saved in data/settings/<owner>.md; all off until chosen. The phone must
// also allow NVR HQ to show alerts, once, on each phone.
function alertsCard(me, ctx) {
  if (me !== 'Corey' && me !== 'James') return null;
  const path = `data/settings/${me.toLowerCase()}.md`;
  const rec = data().settings.find(r => r.path === path);
  const base = rec ? (({ path: _p, id: _i, pending: _x, body: _b, ...f }) => f)(rec) : null;
  const flip = async (type) => {
    const f = ALERT_TYPES[type].field;
    const on = rec?.[f] === 'on';
    await save(path, { ...(base || { owner: me, digest: 'on' }), owner: me, [f]: on ? 'off' : 'on' }, { base, message: `${me}: alert ${on ? 'off' : 'on'}` });
    ctx.redraw();
  };
  const phoneState = !alertsSupported() ? 'This phone cannot show alerts from NVR HQ. On an iPhone, open NVR HQ from its home-screen icon (iOS 16.4 or later).'
    : alertsAllowed() ? 'This phone shows NVR HQ alerts.'
    : Notification.permission === 'denied' ? 'Alerts are blocked for NVR HQ in this phone\'s settings. Allow them there (Settings, Notifications) to see any.'
    : null;
  return [h('h2', 'Alerts'),
    h('div.card', { 'data-alerts': '' },
      ...Object.entries(ALERT_TYPES).map(([type, t]) => {
        const on = rec?.[t.field] === 'on';
        return h('div.row', { style: 'align-items:center;margin-bottom:8px' },
          h('div.grow', h('div', t.label), h('div.small.muted', on ? 'On' : 'Off')),
          h('button', { role: 'switch', 'aria-checked': String(on), 'aria-label': t.label, 'data-alert-switch': type, onclick: () => flip(type) }, on ? 'Turn off' : 'Turn on'));
      }),
      phoneState ? h('p.small', { 'data-alert-phone': '' }, phoneState)
        : h('button.wide', { type: 'button', 'data-alert-allow': '', onclick: async () => { await Notification.requestPermission(); ctx.redraw(); } }, 'Allow alerts on this phone'),
      pushBox(me, ctx),
      h('p.small.muted', 'An alert says only how many and what kind, never a name or an amount. The switches above choose which kinds you get, on this phone and with the app closed. The morning digest email lists the same things each day.'))];
}

// Alerts with the app closed: this phone signs up (or off). They are sent
// by the alert job in the private repository: after a save that adds
// something waiting in Approvals or a routine needing a look, and at 7:30 am.
function pushBox(me, ctx) {
  const box = h('div', { 'data-push': '', style: 'margin:10px 0' });
  const msg = h('p.small', { role: 'status' });
  const draw = on => box.replaceChildren(
    h('div', h('strong', 'With the app closed'), h('div.small.muted', { 'data-push-state': '' }, on ? 'On for this phone.' : 'Off for this phone.')),
    on ? h('button.wide', { type: 'button', 'data-push-off': '', onclick: async () => { await turnOffPush(); toast('Alerts with the app closed: off'); ctx.redraw(); } }, 'Turn off for this phone')
      : h('button.wide', { type: 'button', 'data-push-on': '', onclick: async e => { e.target.disabled = true; msg.textContent = 'Asking the phone…'; const err = await turnOnPush(me); msg.textContent = err; e.target.disabled = false; if (!err) { toast('Alerts with the app closed: on'); ctx.redraw(); } } }, 'Get alerts with the app closed'),
    msg);
  draw(false);
  pushOn().then(draw).catch(() => {});
  return box;
}
