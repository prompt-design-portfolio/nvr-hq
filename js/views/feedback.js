// The Feedback button (owners, 12 Dec 2026): on every screen and every
// draft. Pick a kind, add a line, save. Who, when, which screen or record
// and the app version are added on their own. Works with no signal.
// Also notes screens that fail and saves that clash, at most 10 a day per
// phone, for the weekly review. Nothing private goes in the app's code.
import { h, icon, toast, sheet, nowStamp, fileStamp, chipGroup, today } from '../util.js';
import { data, save, state, onProblem } from '../store.js';
import { FEEDBACK_KINDS } from '../schema.js';
import { VERSION } from '../version.js';
import { screenOf } from '../improve-core.js';

const where = () => screenOf(location.hash);

export function openFeedback({ record = null, screen = where() } = {}) {
  const me = data().me;
  sheet(close => {
    const kind = chipGroup(FEEDBACK_KINDS, null, null, { label: 'Kind of feedback' });
    const text = h('textarea', { rows: 3, 'aria-label': 'Feedback', placeholder: 'One line is enough. Tap the mic on your keyboard to talk.' });
    const err = h('p.field-error', { role: 'alert' });
    const btn = h('button.primary.big.grow', { type: 'button', 'data-save-feedback': '', onclick: async () => {
      if (!kind.value) { err.textContent = 'Pick one: wrong, harder than it should be, or idea.'; return; }
      if (!text.value.trim()) { err.textContent = 'Add a few words so we know what you mean.'; return; }
      btn.disabled = true;
      const rec = { kind: kind.value, by: me, at: nowStamp(), screen, ...(record ? { record } : {}), version: VERSION, updated_by: me, updated_at: nowStamp(), body: text.value.trim() };
      const path = `data/feedback/${fileStamp()}-${me.toLowerCase()}-${Math.random().toString(36).slice(2, 6)}.md`;
      const errs = await save(path, rec, { message: 'Feedback' });
      if (errs.length) { err.textContent = errs.join('; '); btn.disabled = false; return; }
      close();
      toast(state().error === 'offline' || !navigator.onLine ? 'Feedback kept on this phone; it sends when you have signal.' : 'Thanks: the weekly review will read it.');
    } }, 'Send feedback');
    return [h('div.grab'), h('h3', 'Feedback'),
      h('p.small.muted', record ? `About this draft, on ${screen}.` : `About the ${screen} screen.`),
      kind.el, text, err, h('div.sheet-actions.row', btn)];
  });
}

// The small button every screen shows, just above the tab bar.
export const feedbackButton = () => h('button.feedback-fab', { type: 'button', 'data-feedback': '', 'aria-label': 'Send feedback about this screen', onclick: () => openFeedback() }, icon('note'), 'Feedback');

// Screens that throw and saves that clash become small records, at most 10
// a day on each phone, so a broken screen can't flood the repository.
const LIMIT = 10;
function note(what, extra = {}) {
  try {
    const me = data().me;
    if (!me) return;
    const key = `nvr-problems-${today()}`;
    const n = Number(localStorage.getItem(key) || 0);
    if (n >= LIMIT) return;
    localStorage.setItem(key, String(n + 1));
    const rec = { what, by: me, at: nowStamp(), screen: where(), version: VERSION, ...extra, updated_by: me, updated_at: nowStamp() };
    save(`data/system/errors/${fileStamp()}-${me.toLowerCase()}-${what}${n}.md`, rec, { message: what === 'clash' ? 'Save clash noted' : 'Screen error noted' }).catch(() => {});
  } catch {}
}
let started = false;
export function watchProblems() {
  if (started) return; started = true;
  const text = e => String(e?.name ? `${e.name}: ${e.message}` : e?.message || e || 'error').split('\n')[0].slice(0, 160);
  window.addEventListener('error', e => note('error', { error: text(e.error || e) }));
  // No signal is not a fault of the app: those are left out.
  const offline = r => /Offline|AbortError|Failed to fetch|NetworkError|Load failed/i.test(`${r?.name} ${r?.message || r}`);
  window.addEventListener('unhandledrejection', e => { if (!offline(e.reason)) note('error', { error: text(e.reason) }); });
  onProblem(p => note('clash', { record: p.record }));
}
