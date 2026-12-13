// More, Improvements (owners, 12 Dec 2026): this week's proposals, the build
// list, what was built and whether it helped, and every piece of feedback
// with what became of it. Deciding here never builds or changes anything:
// approved items wait until Corey starts a build.
import { h, fill, icon, toast, sheet, nowStamp, niceDate, longDate, capped } from '../util.js';
import { data, save, readDoc } from '../store.js';
import { renderMarkdown } from '../markdown.js';
import { FEEDBACK_KINDS, PROPOSAL_KINDS, PROPOSAL_STATUS, SIZES_OF_WORK, MEASURES, RESULTS } from '../schema.js';
import { feedbackStatus, FEEDBACK_STATUS, fmtMeasure } from '../improve-core.js';
import { openFeedback } from './feedback.js';
import { CONFIG } from '../github.js';

const TABS = { week: 'This week', build: 'Build list', built: 'Built', feedback: 'Your feedback', backlog: 'Backlog' };
const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const byRank = (a, b) => String(b.week).localeCompare(String(a.week)) || (a.rank || 0) - (b.rank || 0);
// Each record opens on GitHub (the private repository; both owners are signed in there).
const recordLink = rel => h('a', { href: `https://github.com/${CONFIG.owner}/${CONFIG.repo}/blob/main/${rel}`, target: '_blank', rel: 'noopener' }, rel);
const RESULT_BADGE = { helped: 'badge.ok', 'no-difference': 'badge', worse: 'badge.late', unknown: 'badge' };

export function improveView(root, ctx) {
  const tab = TABS[ctx.tab] ? ctx.tab : 'week';
  const d = data();
  const proposals = d.proposals || [];
  const body = { week: weekTab, build: buildTab, built: builtTab, feedback: feedbackTab, backlog: backlogTab }[tab](d, proposals);
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Improvements')),
    h('div.chips', { role: 'tablist', 'aria-label': 'Improvements', 'data-tabs': '' }, ...Object.entries(TABS).map(([k, label]) =>
      h('button.chip', { type: 'button', role: 'tab', 'aria-pressed': String(k === tab), 'data-tab': k, onclick: () => ctx.go({ tab: k }) }, label))),
    ...body);
}

function card(p, { actions = true } = {}) {
  const kv = [];
  const add = (k, v) => { if (v != null && v !== '') kv.push(h('dt', k), h('dd', v)); };
  add('Kind', PROPOSAL_KINDS[p.kind]);
  add('Evidence', `${p.occurrences} time${p.occurrences === 1 ? '' : 's'}${(p.from_feedback || []).length ? `, including ${p.from_feedback.length} piece${p.from_feedback.length === 1 ? '' : 's'} of your feedback` : ''}`);
  add('Size', SIZES_OF_WORK[p.size]);
  add('What could go wrong', p.risk);
  add('How we will know', `${MEASURES[p.measure]?.label || p.measure} (${p.measure_of}): today ${fmtMeasure(p.measure, p.measure_now)}`);
  if (p.returning) add('Raised again', p.returning);
  if (p.undoes) add('Undoes', p.undoes);
  if (p.status !== 'proposed') add('Status', `${PROPOSAL_STATUS[p.status]}${p.decided_by ? ` (${p.decided_by}, ${niceDate(p.decided_at)})` : ''}${p.reason ? `: ${p.reason}` : ''}${p.held_reason ? `: ${p.held_reason}` : ''}`);
  if (p.built_at) add('Built', `${niceDate(p.built_at)}; measure before: ${fmtMeasure(p.measure, p.measure_before)}; checked ${p.check_due ? longDate(p.check_due) : ''}`);
  if (p.result) add('Result', `${RESULTS[p.result]}: ${fmtMeasure(p.measure, p.measure_before)} before, ${fmtMeasure(p.measure, p.measure_after)} four weeks later`);
  return h('div.card.proposal', { 'data-proposal': p.path },
    h('div.row', h('strong.grow', `${p.rank ? `${p.rank}. ` : ''}${p.title}`), p.result ? h(`span.${RESULT_BADGE[p.result]}`, RESULTS[p.result]) : p.discuss ? h('span.badge.late', 'To discuss') : null),
    p.body ? h('p', p.body) : null,
    h('dl.kv', ...kv),
    (p.evidence || []).length ? h('details', h('summary.small', `The records (${p.evidence.length})`), h('ul.evidence', ...p.evidence.map(e => h('li', recordLink(e))))) : null,
    p.pending ? h('p.small.muted', 'Waiting to send.') : null,
    actions ? decideRow(p) : null);
}

function decideRow(p) {
  if (!p.vetted_at && p.status === 'proposed') return h('p.small.muted', 'Not checked against the rules yet, so it can\'t be decided. The next weekly review checks it.');
  if (p.discuss && ['proposed', 'later'].includes(p.status)) return h('div', h('p.small.muted', 'For the two of you to discuss. It might touch a safety rule, so it never goes on the build list. If you both want it, Corey asks Claude for it directly.'),
    h('button', { type: 'button', 'data-close-discuss': '', onclick: () => rejectSheet(p, { title: 'Close this?', button: 'Close it', placeholder: 'What did you decide? One line.', status: 'closed' }) }, 'We discussed it: close it'));
  if (['approved', 'rejected', 'closed'].includes(p.status)) return h('button.ghost.small', { type: 'button', 'data-undecide': '', onclick: () => undecide(p) }, 'Change my mind');
  if (!['proposed', 'later'].includes(p.status)) return null;
  return h('div.row', { style: 'gap:8px;margin-top:10px' },
    h('button.primary.grow', { type: 'button', 'data-decide': 'approved', onclick: () => decide(p, 'approved') }, 'Approve'),
    h('button.grow', { type: 'button', 'data-decide': 'later', onclick: () => decide(p, 'later') }, 'Later'),
    h('button.grow.danger', { type: 'button', 'data-decide': 'rejected', onclick: () => rejectSheet(p) }, 'Reject'));
}

async function decide(p, status, reason) {
  const me = data().me;
  const rec = { ...strip(p), status, decided_by: me, decided_at: nowStamp(), updated_by: me, updated_at: nowStamp() };
  if (reason) rec.reason = reason; else delete rec.reason;
  const errs = await save(p.path, rec, { base: strip(p), message: `Improvement ${status}` });
  if (errs.length) { toast(errs.join('; ')); return false; }
  toast({ approved: 'On the build list. Nothing is built until Corey starts a build.', later: 'Left for later.', rejected: 'Rejected. It won\'t come back for eight weeks unless there is new evidence.', closed: 'Closed. It won\'t come back for eight weeks unless there is new evidence.' }[status]);
  return true;
}

// Back to waiting for a decision (only before it is built).
async function undecide(p) {
  const me = data().me;
  const { decided_by, decided_at, reason, ...rest } = strip(p);
  const errs = await save(p.path, { ...rest, status: 'proposed', updated_by: me, updated_at: nowStamp() }, { base: strip(p), message: 'Improvement decision taken back' });
  toast(errs.length ? errs.join('; ') : 'Back to waiting for a decision.');
}

function rejectSheet(p, { title = 'Reject this?', button = 'Reject', placeholder = 'Why not? One line.', status = 'rejected' } = {}) {
  sheet(close => {
    const why = h('textarea', { rows: 3, 'aria-label': 'Reason', placeholder });
    const err = h('p.field-error', { role: 'alert' });
    return [h('div.grab'), h('h3', title), h('p', p.title), why, err,
      h('div.sheet-actions.row', h('button.primary.grow.danger', { type: 'button', 'data-confirm-reject': '', onclick: async () => {
        if (!why.value.trim()) { err.textContent = 'Give a reason, so the review learns from it.'; return; }
        if (await decide(p, status, why.value.trim())) close();
      } }, button))];
  });
}

function weekTab(d, all) {
  const weeks = [...new Set(all.map(p => p.week))].sort().reverse();
  const week = weeks[0];
  const open = all.filter(p => ['proposed', 'later'].includes(p.status) && !p.discuss).sort(byRank);
  const discuss = all.filter(p => p.discuss && ['proposed', 'later'].includes(p.status)).sort(byRank);
  const held = all.filter(p => p.week === week && p.status === 'held').sort(byRank);
  const decided = all.filter(p => ['approved', 'rejected', 'closed'].includes(p.status)).sort((a, b) => String(b.decided_at).localeCompare(String(a.decided_at)));
  return [
    h('p.small.muted', week ? `Proposals from the weekly review of the week of ${longDate(week)}, plus anything left for later. Approving puts an item on the build list; nothing changes until Corey starts a build.` : 'No proposals yet. The weekly review writes up to five each Sunday, before the briefing.'),
    open.length ? h('div.stack', { 'data-open': '' }, ...open.map(p => card(p))) : week ? h('p.empty', 'Nothing waiting for a decision.') : null,
    discuss.length ? h('h2', 'For the owners to discuss') : null,
    discuss.length ? h('div.stack', { 'data-discuss': '' }, ...discuss.map(p => card(p))) : null,
    held.length ? h('details', h('summary.small', `Held back this week (${held.length})`), h('div.stack', ...held.map(p => card(p, { actions: false })))) : null,
    decided.length ? h('details', { 'data-decided': '' }, h('summary.small', `Decided (${decided.length}): approved, rejected and closed`), h('div.stack', ...decided.map(p => card(p)))) : null,
  ];
}

function buildTab(d, all) {
  const list = all.filter(p => p.status === 'approved' && !p.discuss).sort(byRank);
  return [h('p.small.muted', 'Approved, waiting to be built. Corey starts a build by telling Claude Code: "build the approved improvements". They are done one at a time, with tests.'),
    list.length ? h('div.stack', { 'data-build-list': '' }, ...list.map(p => card(p))) : h('p.empty', 'The build list is empty.')];
}

function builtTab(d, all) {
  const list = all.filter(p => ['built', 'undone'].includes(p.status)).sort((a, b) => String(b.built_at).localeCompare(String(a.built_at)));
  return [h('p.small.muted', 'Each built change is checked four weeks later against its measure: helped, no difference or made it worse. The running log is docs/improvements.md in the Library.'),
    list.length ? h('div.stack', { 'data-built': '' }, ...list.map(p => card(p, { actions: false }))) : h('p.empty', 'Nothing built yet.')];
}

function feedbackTab(d, all) {
  const list = [...(d.feedback || [])].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return [h('div.row', h('p.small.muted.grow', 'Everything either of you sent, and what became of it.'), h('button', { type: 'button', onclick: () => openFeedback() }, 'Send feedback')),
    list.length ? h('div.list', { 'data-feedback-list': '' }, ...capped('improve:feedback', list.map(f => {
      const st = feedbackStatus(f, all, d.reviews || []);
      return h('div.item', { 'data-fb': f.path }, h('div.main',
        h('div.title', f.body || '(no text)'),
        h('div.sub', `${FEEDBACK_KINDS[f.kind]} · ${f.by}, ${niceDate(f.at)} · ${f.screen}${f.record ? ' (a draft)' : ''}`),
        h('div.sub', { 'data-fb-status': st }, `${FEEDBACK_STATUS[st]}${f.pending ? ' · waiting to send' : ''}`)));
    }))) : h('p.empty', 'No feedback yet. Every screen has a Feedback button at the bottom right.')];
}

// Backlog (owners, 13 Dec 2026): ideas only, read from docs/backlog.md.
// Nothing on it is built until an owner asks for it by name.
function backlogTab() {
  const body = h('div.doc', { 'data-backlog': '' }, h('p.small.muted', 'Loading…'));
  readDoc('docs/backlog.md').then(r => {
    body.replaceChildren(...renderMarkdown(r.text.replace(/^# .*\n/, '')),
      r.fresh ? null : h('p.small.muted', 'Saved copy from the last sync.'));
  }).catch(() => body.replaceChildren(h('p.small.muted', 'The backlog could not be loaded. Try again with signal.')));
  return [h('p.small.muted', 'Ideas we want to keep. None is built until one of you asks for it by name.'), body];
}
