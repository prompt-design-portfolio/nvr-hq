// NVR HQ: starts the hub, handles sign-in and moves between screens.
import { searchView, searchButton } from './views/search.js';
import { checkForUpdate, watchForUpdates, applyUpdate, NEEDS_UPDATE } from './update.js';
import { h, icon, onUpdateMessage } from './util.js';
import { hasVault } from './vault.js';
import * as store from './store.js';
import { setupScreen, unlockScreen } from './views/gate.js';
import { todayView } from './views/today.js';
import { crmView, contactView, logVisit } from './views/crm.js';
import { briefView, samplesView } from './views/brief.js';
import { tasksView, newTask } from './views/tasks.js';
import { capture, capturesView } from './views/capture.js';
import { moreView } from './views/more.js';
import { productsView } from './views/products.js';
import { guideView } from './views/guide.js';
import { approvalsView, awaitingFor } from './views/approvals.js';
import { briefingsView } from './views/briefings.js';
import { waitlistView } from './views/waitlist.js';
import { dropsView } from './views/drops.js';
import { labView, designsView, closeTool } from './views/lab.js';
import { libraryView } from './views/library.js';
import { scorecardView } from './views/scorecard.js';
import { mfgView } from './views/mfg.js';
import { moneyView } from './views/money.js';
import { stockView } from './views/stock.js';
import { museView } from './views/muse.js';
import { newsView, startTour } from './tour.js';
import { agentsView } from './views/agents.js';
import { meetingView } from './views/meeting.js';
import { prospectingView } from './views/prospecting.js';
import { statusView } from './views/status.js';
import { bayView } from './views/bay.js';
import { marketingView } from './views/marketing.js';
import { improveView } from './views/improve.js';
import { feedbackButton, watchProblems } from './views/feedback.js';
import { eventsView, showActive, showScreen } from './views/show.js';
import { mileageView } from './views/mileage.js';
import { checkAlerts } from './alerts.js';

const root = document.getElementById('root');
const LOCK_AFTER_MS = 10 * 60 * 1000;
let me = null;
const view = {}; // remembered filters per screen

function parseHash() {
  const [p, q] = location.hash.replace(/^#\/?/, '').split('?');
  const parts = (p || 'today').split('/');
  const params = Object.fromEntries(new URLSearchParams(q || ''));
  return { parts, params };
}

function render(opts = {}) {
  // Show mode: nothing but the sign-up form until the owner's PIN.
  if (showActive() && !store.state().authError) {
    closeTool();
    if (location.hash !== '#/show') history.replaceState(null, '', '#/show');
    if (showScreen(root, me)) return;
  }
  const { parts, params } = parseHash();
  const screen = parts[0];
  // The lab and viewers sit in their own layer; leaving them closes it.
  if (!(screen === 'lab' || (screen === 'designs' && params.open))) closeTool();
  const main = h('main#app');
  const ctx = {
    me, ...(view[screen] || {}), ...params, ...opts,
    remember: (patch) => { view[screen] = { ...(view[screen] || {}), ...patch }; },
    go: (patch) => { view[screen] = { ...(view[screen] || {}), ...patch }; render(); },
    redraw: (o) => { view[screen] = { ...(view[screen] || {}), q: ctx.q }; render(o); },
  };
  if (screen === 'today') todayView(main, ctx);
  else if (screen === 'crm' && parts[1] && parts[2] === 'brief') briefView(main, ctx, parts[1]);
  else if (screen === 'crm' && parts[1]) contactView(main, ctx, parts[1]);
  else if (screen === 'samples') samplesView(main, ctx);
  else if (screen === 'crm') crmView(main, ctx);
  else if (screen === 'tasks') tasksView(main, ctx);
  else if (screen === 'captures') capturesView(main, ctx);
  else if (screen === 'more') moreView(main, ctx);
  else if (screen === 'products') productsView(main, ctx);
  else if (screen === 'guide') guideView(main, ctx);
  else if (screen === 'approvals') approvalsView(main, ctx);
  else if (screen === 'briefings') briefingsView(main, ctx, parts[1]);
  else if (screen === 'waitlist') waitlistView(main, ctx);
  else if (screen === 'drops') dropsView(main, ctx);
  else if (screen === 'lab') labView(main, ctx);
  else if (screen === 'designs') designsView(main, ctx);
  else if (screen === 'scorecard') scorecardView(main, ctx);
  else if (screen === 'mfg') mfgView(main, ctx);
  else if (screen === 'money') moneyView(main, ctx);
  else if (screen === 'stock') stockView(main, ctx);
  else if (screen === 'muse') museView(main, ctx);
  else if (screen === 'news') newsView(main, ctx);
  else if (screen === 'prospecting') prospectingView(main, ctx);
  else if (screen === 'status') statusView(main, ctx);
  else if (screen === 'bay') bayView(main, ctx);
  else if (screen === 'marketing') marketingView(main, ctx);
  else if (screen === 'improve') improveView(main, ctx);
  else if (screen === 'events') eventsView(main, ctx, parts[1]);
  else if (screen === 'mileage') mileageView(main, ctx);
  // Home-screen shortcuts and things shared from other apps (Corey, 13 Dec
  // 2026): Today, with the form open.
  else if (screen === 'do') { history.replaceState(null, '', '#/today'); todayView(main, ctx); setTimeout(() => doAction(parts[1]), 0); }
  else if (screen === 'tour') { history.replaceState(null, '', '#/today'); todayView(main, ctx); setTimeout(startTour, 0); }
  else if (screen === 'agents') agentsView(main, ctx);
  else if (screen === 'meeting') meetingView(main, ctx, parts[1], parts[2]);
  else if (screen === 'library') libraryView(main, ctx, parts.slice(1).join('/'));
  else if (screen === 'search') searchView(main, ctx);
  else todayView(main, ctx);
  const tab = (href, name, label) => h('a', { href, 'aria-current': screen === name || (name === 'crm' && screen === 'samples') || (name === 'more' && ['captures', 'products', 'guide', 'approvals', 'briefings', 'waitlist', 'drops', 'lab', 'designs', 'library', 'scorecard', 'mfg', 'money', 'stock', 'muse', 'news', 'prospecting', 'status', 'marketing', 'improve', 'agents', 'bay', 'events', 'mileage'].includes(screen)) ? 'page' : null }, icon(name), label);
  const nav = h('nav.tabs', { 'aria-label': 'Main' },
    tab('#/today', 'today', 'Today'), tab('#/crm', 'crm', 'CRM'),
    h('button.plus', { type: 'button', 'aria-label': 'Add: log a visit, capture or task', onclick: addMenu }, icon('plus')),
    tab('#/tasks', 'tasks', 'Tasks'), tab('#/more', 'more', 'More'));
  const S = store.state();
  // GitHub refused this phone's token: the phone's copy of the brain is
  // already gone. Show nothing but the way back in.
  if (S.authError) {
    closeTool();
    // Redrawing must not empty a token the owner has already pasted, nor
    // undo a check in progress.
    const old = root.querySelector('#newtoken');
    const busy = root.querySelector('#newtoken ~ button.primary')?.disabled;
    if (old && busy) return;
    const screen = tokenScreen(S);
    if (old?.value) screen.querySelector('#newtoken').value = old.value;
    root.replaceChildren(screen);
    return;
  }
  const scrollY = opts.keepScroll === false ? 0 : window.scrollY;
  root.replaceChildren(...[main, screen === 'search' ? null : searchButton(), feedbackButton(), nav].filter(Boolean));
  if (opts.keepFocus || opts.keepScroll !== false) window.scrollTo(0, scrollY);
}

function tokenScreen(S) {
  const unsent = S.queue.length;
  const input = h('input#newtoken', { type: 'password', autocomplete: 'off', placeholder: 'github_pat_…', 'aria-label': 'New token' });
  const msg = h('p.small', { role: 'status' });
  const go = h('button.primary.big.wide', { onclick: async () => {
    const t = input.value.trim();
    if (!t) { msg.textContent = 'Paste the new token first.'; return; }
    go.disabled = true; msg.textContent = 'Checking…';
    try { await store.replaceToken(t); render(); }
    catch (e) { go.disabled = false; msg.textContent = `That token did not work: ${e.message}`; }
  } }, 'Use this token');
  return h('main#app', h('div.stack',
    h('h1', 'Sign in again'),
    h('p', S.authError),
    h('p', 'For safety, this phone has dropped its copy of the records.'),
    unsent ? h('p', h('strong', `${unsent} save${unsent > 1 ? 's are' : ' is'} kept on this phone`), ' and will send once a new token works.') : null,
    h('p.small.muted', 'Make a new token (see docs/guides/hub-setup.md, step 4) and paste it here.'),
    input, go, msg,
    h('button.wide', { onclick: async () => {
      if (confirm(`Sign this phone out?${unsent ? ` ${unsent} unsent save${unsent > 1 ? 's' : ''} will be lost.` : ''}`)) { const { wipe } = await import('./vault.js'); await wipe(); location.reload(); }
    } }, 'Sign out this phone')));
}

async function doAction(what) {
  if (what === 'visit') return logVisit(me);
  if (what === 'capture') return capture(me);
  if (what === 'share') {
    let preset = {};
    try {
      const box = await caches.open('nvr-share-inbox');
      const meta = await box.match('shared.json');
      if (meta) preset.text = (await meta.json()).text || '';
      const photo = await box.match('shared-photo');
      if (photo) { const b = await photo.blob(); preset.file = new File([b], 'shared.jpg', { type: b.type || 'image/jpeg' }); }
      await caches.delete('nvr-share-inbox'); // kept only until it is in the form
    } catch {}
    return capture(me, preset);
  }
}

// The count of approvals waiting for this owner on the app's icon, where the
// phone allows it (see the user guide: not on Android, and on iPhone only
// once the owner allows NVR HQ's alerts, in More, Alerts).
function updateBadge() {
  try {
    const n = awaitingFor(me).length;
    if (!navigator.setAppBadge) return;
    (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  } catch {}
}

async function addMenu() {
  const { sheet } = await import('./util.js');
  sheet(close => [h('div.grab'), h('div.stack',
    h('button.primary.big.wide', { onclick: () => { close(); logVisit(me); } }, icon('visit'), 'Log a visit'),
    h('button.big.wide', { onclick: () => { close(); capture(me); } }, icon('note'), 'Quick capture'),
    h('button.big.wide', { onclick: () => { close(); newTask(me); } }, icon('plus'), 'New task'))]);
}

async function signedIn(session) {
  me = session.me;
  await store.start(session);
  watchProblems();
  let lastHash = location.hash;
  store.onChange(() => {
    // Re-draw the current screen when data changes, unless a form is open.
    // Not while someone is typing in a search box either: it would close the keyboard.
    if (!document.querySelector('.sheet') && document.activeElement?.type !== 'search') render({ keepScroll: true });
    updateBadge();
    checkAlerts(me);
  });
  window.addEventListener('hashchange', () => { if (location.hash !== lastHash) { lastHash = location.hash; render({ keepScroll: false }); } });
  render();
  store.sync();
  checkForUpdate();
  window.addEventListener('online', () => { store.sync(); checkForUpdate(); });
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (Date.now() - hiddenAt > LOCK_AFTER_MS && hiddenAt) location.reload();
    else { store.sync(); checkForUpdate(); }
  });
  setInterval(() => { if (!document.hidden) store.sync(); }, 120000);
}

function boot() {
  if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').then(watchForUpdates).catch(() => {});
  onUpdateMessage(NEEDS_UPDATE, applyUpdate);
  if (hasVault()) unlockScreen(root, signedIn);
  else setupScreen(root, signedIn);
}
boot();
