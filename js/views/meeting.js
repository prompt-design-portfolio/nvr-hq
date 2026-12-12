// Meeting notes and scorecard (Corey, 12 Dec 2026). A meeting's questions are
// in data/meetings/<slug>/meeting.md (written by the build or an agent): its
// body has "## Group" headings and one question per "1." or "-" line. Each
// owner's answers are saved as their own entry, notes-<owner>.md, and their
// scorecard as score-<owner>.md. Typing is kept on the phone as you go, so
// nothing is lost with no signal; Save sends it. This file is public: the
// questions and answers come from the private brain, never from here.
import { h, fill, icon, toast } from '../util.js';
import { data, save } from '../store.js';

const ME = me => String(me || '').toLowerCase();

import { parseQuestions, parseAnswers, answersBody } from '../meeting-core.js';
export { parseQuestions, parseAnswers, answersBody };


const findMeeting = slug => (data().meetings || []).find(m => m.path === `data/meetings/${slug}/meeting.md`);
const ownFile = (slug, kind, me) => `data/meetings/${slug}/${kind}-${ME(me)}.md`;
const draftKey = (slug, me) => `nvr.meeting.${slug}.${ME(me)}`;

function header(m, title, back) {
  return h('div.topbar', h('a.btn.ghost.back', { href: back, 'aria-label': 'Back' }, icon('back')), h('h1', title));
}
const docLink = (p, label) => p ? h('a.btn.wide', { href: `#/library/${p}`, style: 'margin-top:8px' }, label) : null;

export function meetingView(root, ctx, slug, sub) {
  const m = findMeeting(slug);
  if (!m) return fill(root, header(null, 'Meeting', '#/today'), h('p.muted', 'This meeting is not on this phone yet. Sync with signal, then try again.'));
  if (sub === 'score') return scoreView(root, ctx, slug, m);
  const me = ctx.me;
  const groups = parseQuestions(m.body);
  const mine = (data().meetingNotes || []).find(r => r.path === ownFile(slug, 'notes', me));
  let ans = parseAnswers(mine?.body);
  try { const d = JSON.parse(localStorage.getItem(draftKey(slug, me)) || 'null'); if (d) ans = { ...ans, ...d }; } catch {}
  const keep = () => { try { localStorage.setItem(draftKey(slug, me), JSON.stringify(ans)); } catch {} };
  const status = h('span.small.muted', mine ? 'Saved notes loaded.' : 'Type as you go; it is kept on this phone until you save.');
  const box = (key, label) => {
    const t = h('textarea', { rows: 2, 'aria-label': label, 'data-answer': String(key), placeholder: 'Answer' });
    t.value = ans[key] || '';
    const grow = () => { t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight, 48) + 'px'; };
    t.addEventListener('input', () => { ans[key] = t.value; keep(); grow(); status.textContent = 'Not saved yet.'; });
    setTimeout(grow, 0);
    return t;
  };
  const doSave = async () => {
    const errs = await save(ownFile(slug, 'notes', me), { meeting: m.path, by: me, body: answersBody(groups, ans) }, { message: `Meeting notes: ${m.title}` });
    if (errs?.length) return toast(errs.join(' '));
    try { localStorage.removeItem(draftKey(slug, me)); } catch {}
    status.textContent = 'Saved.'; toast('Notes saved. They send when you have signal.');
  };
  const answered = groups.flatMap(g => g.qs).filter(q => (ans[q.n] || '').trim()).length;
  const total = groups.reduce((a, g) => a + g.qs.length, 0);
  fill(root,
    header(m, m.title, '#/today'),
    h('p.small.muted', [m.date, m.time, m.with].filter(Boolean).join(' · ')),
    h('div.row', { style: 'gap:8px' }, docLink(m.brief, 'One-page brief'), docLink(m.dossier, 'Full dossier')),
    h('div.row', { style: 'margin:12px 0 4px;align-items:center' }, h('strong.grow', `Your notes · ${answered} of ${total} answered`),
      h('a.btn', { href: `#/meeting/${slug}/score`, 'data-score-link': '' }, 'Scorecard')),
    ...groups.map(g => h('section.card.meeting-group', { 'data-group': g.title },
      h('h3', g.title),
      ...g.qs.map(q => h('div.q', { 'data-q': String(q.n) }, h('label.q-text', `${q.n}. ${q.text}`), box(q.n, `Answer to question ${q.n}`))))),
    h('section.card', h('h3', 'Other notes'), box('other', 'Other notes')),
    h('div.sticky-save', status, h('button.primary.big.wide', { type: 'button', 'data-save-notes': '', onclick: doSave }, 'Save notes')));
}

function scoreView(root, ctx, slug, m) {
  const me = ctx.me;
  const criteria = String(m.criteria || '').split('|').map(s => s.trim()).filter(Boolean);
  const mine = (data().meetingNotes || []).find(r => r.path === ownFile(slug, 'score', me));
  const scores = String(mine?.scores || '').split('|').map(s => Number(s.trim()) || 0);
  let verdict = mine?.verdict || '';
  const note = h('textarea', { rows: 3, 'aria-label': 'Why', placeholder: 'One or two lines: why these scores' });
  note.value = mine?.body || '';
  const row = (c, i) => h('div.score-row', { 'data-criterion': String(i) },
    h('div.q-text', c),
    h('div.chips', { role: 'radiogroup', 'aria-label': c }, ...[1, 2, 3, 4, 5].map(v => h('button.chip', {
      type: 'button', role: 'radio', 'aria-checked': String(scores[i] === v), 'aria-pressed': String(scores[i] === v), 'data-score': String(v),
      onclick: e => { scores[i] = v; e.target.parentNode.querySelectorAll('button').forEach(b => { const on = b === e.target; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-checked', String(on)); }); },
    }, String(v)))));
  fill(root,
    header(m, 'Scorecard', `#/meeting/${slug}`),
    h('p', `${m.title}. Rate each from 1 (poor) to 5 (excellent), on your own, within an hour of the call. Your partner does the same; compare after.`),
    h('section.card', ...criteria.map(row)),
    h('section.card', h('h3', 'Overall'),
      h('div.chips', { role: 'radiogroup', 'aria-label': 'Overall' }, ...['go on', 'slow down', 'stop'].map(v => h('button.chip', {
        type: 'button', role: 'radio', 'aria-pressed': String(verdict === v), 'aria-checked': String(verdict === v), 'data-verdict': v,
        onclick: e => { verdict = v; e.target.parentNode.querySelectorAll('button').forEach(b => { const on = b === e.target; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-checked', String(on)); }); },
      }, v[0].toUpperCase() + v.slice(1)))),
      h('h3', 'Why'), note),
    h('button.primary.big.wide', { type: 'button', 'data-save-score': '', onclick: async () => {
      if (criteria.some((_, i) => !scores[i])) return toast('Rate every line first.');
      const rec = { meeting: m.path, by: me, scores: criteria.map((_, i) => scores[i]).join(' | '), body: note.value.trim() };
      if (verdict) rec.verdict = verdict;
      const errs = await save(ownFile(slug, 'score', me), rec, { message: `Meeting scorecard: ${m.title}` });
      if (errs?.length) return toast(errs.join(' '));
      toast('Scorecard saved.'); location.hash = `#/meeting/${slug}`;
    } }, 'Save scorecard'),
    partnerScores(slug, me, criteria));
}

// Shown once both have scored, so neither is swayed before rating.
function partnerScores(slug, me, criteria) {
  const all = (data().meetingNotes || []).filter(r => r.path.startsWith(`data/meetings/${slug}/score-`));
  if (all.length < 2) return h('p.small.muted', { style: 'margin-top:10px' }, 'Your partner\'s scores show here once you have both saved yours.');
  return h('section.card', { style: 'margin-top:12px', 'data-both-scores': '' }, h('h3', 'Both scorecards'),
    ...criteria.map((c, i) => h('div.row', h('span.grow', c), ...all.map(r => h('span.small', `${r.by}: ${String(r.scores).split('|')[i]?.trim() || '-'}`)))),
    ...all.map(r => r.verdict ? h('p.small', `${r.by}: ${r.verdict}`) : null));
}

// A card on Today for a meeting today or tomorrow.
export function meetingCards(today, tomorrow) {
  return (data().meetings || []).filter(m => m.date === today || m.date === tomorrow).map(m => {
    const slug = m.path.split('/')[2];
    return h('a.card.meeting-card', { href: `#/meeting/${slug}`, 'data-meeting-card': slug },
      h('div.small.muted', m.date === today ? `Today${m.time ? ', ' + m.time : ''}` : `Tomorrow${m.time ? ', ' + m.time : ''}`),
      h('strong', m.title), h('div.small', 'Brief, questions and notes for the call'));
  });
}
