// A short, skippable tour of the app (Corey, 12 Dec 2026), and the "What's
// new" card shown once on each phone after an update. Both describe features
// only: this file is public, so it never holds names, figures or contacts.
// Live counts come from the phone's own copy of the brain.
import { h } from './util.js';
import { data } from './store.js';
import { VERSION } from './version.js';

// What changed in recent updates, newest first, in plain words.
export const NEWS = [
  ['Routines run on', 'In More, System status: choose whose Claude runs the daily check, captures and Sunday briefing, Corey\'s or James\'s. The other account\'s runs stop at once and can send nothing. Each routine card says whose Claude ran it.'],
  ['Feedback and Improvements', 'Every screen has a Feedback button at the bottom right: pick wrong, harder than it should be, or idea, and say one line. Each week NVR HQ proposes up to five improvements from your feedback and your edits, in More, Owners\' office, Improvements. You approve; nothing is built until Corey says so.'],
  ['Marketing', 'In More, Marketing (and a card on Today): a week and month calendar of posts, ideas and drops; every post with Muse\'s figures and top posts; ideas you can turn into post drafts; footage marked used or unused; and Muse\'s switches.'],
  ['System status', 'A line at the top of Today says whether the routines, digest, send gate and Muse are working. Tap it for a card on each, in green, amber, red or grey, with what to do. Also in More, Owners\' office.'],
  ['Approvals by category', 'Buttons under Waiting and Decided narrow the list: guides, tackle shops, posts, emails and more, each with its count.'],
  ['Prospecting', 'In More, Sales: set how many guides and tackle shops to look for, and where. Then ask Claude to "run prospecting"; every find comes to Approvals with its sources, and nobody is contacted.'],
  ['Brief me', 'On every contact: who they are, every visit and what was said, the samples they hold, and three talking points from the logs. Read it in the car before you walk in.'],
  ['Samples out', 'Everyone holding NVR baits, oldest first, with how long they have had them and their feedback or "No feedback yet". In the CRM and in More, Sales.'],
  ['New contacts to approve', 'Maryland guides and tackle shops found by research wait in Approvals, each with the links its details came from. Approve to add one to the CRM (you pick whose contact it is); reject to drop it.'],
  ['Muse in Approvals', 'Meta Muse\'s drafts now arrive in Approvals like everything else. "Approve and post" is the only way a post goes up.'],
  ['Money, Manufacturing and Stock', 'In More: expenses and the 50/50 split, factory quotes exactly as given, samples, orders, pouring and stock.'],
  ['Morning digest', 'Each morning your own short digest comes to the company mailbox. Turn yours off in More.'],
  ['Tidier screens', 'Long lists show 10 with "Show more", and More is grouped by department.'],
];

const SEEN = 'nvr.seen';
export const newsUnseen = () => { try { return localStorage.getItem(SEEN) !== VERSION; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(SEEN, VERSION); } catch {} };

// What to look at first, with live counts from this phone's copy.
function startHere() {
  const d = data();
  const approvals = d.approvals.filter(a => a.status === 'awaiting').length;
  const noOwner = d.tasks.filter(t => t.owner === 'Unassigned' && t.status !== 'done').length;
  return [
    approvals ? ['#/approvals', `Approvals · ${approvals} waiting`, 'Muse\'s test post shows how posts will work. Then go through the new contacts: approve the ones worth adding.'] : null,
    noOwner ? ['#/tasks', `Tasks with no owner · ${noOwner}`, 'Tap "Take it" on the ones that are yours.'] : null,
    ['#/mfg', 'Manufacturing', 'Where a factory\'s quote is written down exactly as they give it, for example during a meeting.'],
    ['#/crm', 'CRM', 'Open a contact and tap Brief me to see it.'],
  ].filter(Boolean);
}

function newsBody(me, ctx, { card }) {
  return [
    h('ul.news', ...NEWS.map(([t, s]) => h('li', h('strong', t + ': '), s))),
    h('h3', 'Start here'),
    h('div.list', ...startHere().map(([href, t, s]) => h('a.item', { href, onclick: card ? markSeen : null }, h('div.main', h('div.title', t), h('div.sub', s))))),
    h('div.row', { style: 'margin-top:12px' },
      h('button.primary.grow', { type: 'button', 'data-tour-start': '', onclick: () => { markSeen(); startTour(); } }, 'Take the tour'),
      card ? h('button.grow', { type: 'button', 'data-news-done': '', onclick: () => { markSeen(); ctx.redraw(); } }, 'Got it') : null),
  ];
}

// The card at the top of Today, once per update on each phone.
export function newsCard(me, ctx) {
  if (!newsUnseen()) return null;
  return h('section.card.news-card', { 'data-whats-new': '', 'aria-label': "What's new" },
    h('div.row', { style: 'align-items:center' }, h('strong.grow', `What's new in ${VERSION.replace(/-.*/, '')}`),
      h('button.ghost.small', { type: 'button', 'aria-label': "Close what's new", onclick: () => { markSeen(); ctx.redraw(); } }, '✕')),
    ...newsBody(me, ctx, { card: true }));
}

// The same, as its own screen (More, Records and admin).
export function newsView(root, ctx) {
  markSeen();
  root.replaceChildren(
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, '‹'), h('h1', "What's new")),
    ...newsBody(ctx.me, ctx, { card: false }));
}

// ---- The tour ----------------------------------------------------------
// Each step opens a screen and points at one thing. A step whose thing is
// not on the screen (for example no contacts yet) is skipped.
const firstContact = () => {
  const cs = data().contacts;
  return (cs.find(c => c.type === 'tackle-shop') || cs.find(c => c.type === 'guide') || cs[0])?.id;
};
const STEPS = [
  { route: '#/today', sel: 'section.hero', title: 'Today', text: 'Days to launch, and this week\'s stage of the launch plan. Below it: what is late, due today and this week, and what waits for your yes or no.' },
  { route: '#/today', sel: '.who', title: 'Your day or your partner\'s', text: 'Today opens on your own. Tap the other name to see theirs.' },
  { route: '#/today', sel: '.quick', title: 'The fastest buttons', text: 'Log a shop visit, capture a note or photo, or add a task. They all work with no signal and send when you are back online.' },
  { route: '#/today', sel: 'nav.tabs button.plus', title: 'The gold +', text: 'The same three on every screen, one thumb away.' },
  { route: '#/crm', sel: 'nav.tabs a[href="#/crm"]', title: 'CRM', text: 'Every shop, guide, supplier and customer. Search, or filter by type and stage.' },
  { route: '#/crm', sel: '[data-samples-link]', title: 'Samples out', text: 'Who is holding NVR baits, for how long, and whether they have told you how they fished.' },
  { route: () => firstContact() && `#/crm/${firstContact()}`, sel: '[data-brief-link]', title: 'Brief me', text: 'Before a visit or call: who they are, what was said, samples they hold and three talking points, all from what you logged.' },
  { route: '#/tasks', sel: '[data-unowned], button.take', title: 'Take a task', text: 'Tasks opens on yours. Tasks start with no owner: this button lists them, and "Take it" makes one yours. Nobody else assigns them.' },
  { route: '#/approvals', sel: '[data-approval]', title: 'Approvals', text: 'Every draft waits here: emails, invites, posts, new contacts. Read it, edit it, then approve or reject. Nothing goes out without a yes from one of you.' },
  { route: '#/more', sel: '[data-dept]', title: 'More', text: 'Everything else, grouped like a company\'s departments: money, stock, manufacturing, marketing, the Pour Lab and the Library.' },
  { route: '#/more', sel: '[data-digest-switch]', title: 'Your morning digest', text: 'A short email each morning with your day. Turn yours off here.' },
  { route: '#/today', sel: null, title: 'That\'s it', text: 'Replay this tour any time: More, Records and admin, Take the tour. The full user guide is there too.' },
];

let layer = null;
const wait = ms => new Promise(r => setTimeout(r, ms));

export function startTour() {
  endTour();
  layer = h('div.tour', { 'data-tour': '', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tour of the app' });
  document.body.append(layer);
  document.addEventListener('keydown', onKey);
  show(0, 1);
}
function onKey(e) { if (e.key === 'Escape') endTour(); }
export function endTour() {
  if (!layer) return;
  layer.remove(); layer = null;
  document.removeEventListener('keydown', onKey);
  window.removeEventListener('resize', place);
}

let current = null;
async function show(i, dir) {
  if (!layer) return;
  if (i < 0) i = 0;
  if (i >= STEPS.length) { endTour(); location.hash = '#/today'; return; }
  const s = STEPS[i];
  const route = typeof s.route === 'function' ? s.route() : s.route;
  if (s.sel && !route) return show(i + dir, dir);
  if (route && location.hash !== route) location.hash = route;
  let el = null;
  if (s.sel) {
    for (let k = 0; k < 40 && !el; k++) { await wait(50); el = document.querySelector(s.sel); }
    if (!layer) return;
    if (!el) return show(i + dir, dir);
    el.scrollIntoView({ block: 'center' });
    await wait(120);
  }
  current = { i, el };
  const last = i === STEPS.length - 1;
  layer.replaceChildren(
    h('div.tour-ring'),
    h('div.tour-card', { role: 'document' },
      h('div.small.muted', `${i + 1} of ${STEPS.length}`),
      h('h3', s.title),
      h('p', s.text),
      h('div.row',
        last ? null : h('button.ghost', { type: 'button', 'data-tour-skip': '', onclick: endTour }, 'Skip'),
        i > 0 ? h('button', { type: 'button', 'data-tour-back': '', onclick: () => show(i - 1, -1) }, 'Back') : null,
        h('button.primary.grow', { type: 'button', 'data-tour-next': '', onclick: () => show(i + 1, 1) }, last ? 'Done' : 'Next'))));
  window.addEventListener('resize', place);
  place();
  layer.querySelector('[data-tour-next]').focus();
}

function place() {
  if (!layer || !current) return;
  const ring = layer.querySelector('.tour-ring'), card = layer.querySelector('.tour-card');
  const el = current.el;
  if (!el || !el.isConnected) { ring.style.cssText = 'display:none'; card.style.cssText = 'top:30%'; layer.classList.add('dim'); return; }
  layer.classList.remove('dim');
  const r = el.getBoundingClientRect(), pad = 6;
  ring.style.cssText = `top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
  // The card goes on the side of the screen with more room.
  card.style.cssText = r.top + r.height / 2 > innerHeight / 2 ? 'top:max(12px, env(safe-area-inset-top))' : 'bottom:calc(12px + env(safe-area-inset-bottom))';
}
