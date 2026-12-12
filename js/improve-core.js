// The self-improvement loop's shared rules (owners, 12 Dec 2026), used by the
// app (More, Improvements) and by tools/signals.mjs and tools/improvements.mjs.
// The safety-rule check lives in tools/, not here: this file is public.
import { MEASURES } from './schema.js';

export const CAP = 5;                  // proposals a week, at most
export const HOLD_DAYS = 56;           // a rejected idea waits eight weeks
export const CHECK_DAYS = 28;          // the result is checked four weeks after a build
export const RECHECK_DAYS = 56;        // "can't tell yet" is checked again weekly, up to eight weeks after a build
export const LOOP_START = '2026-12-12'; // feedback, screen errors and clashes are recorded from this day
export const MIN_DRAFTS = 3;           // a share of drafts needs at least this many decided drafts

// The app's screens, for measures "of" a screen.
export const SCREENS = ['today', 'crm', 'tasks', 'captures', 'more', 'products', 'guide', 'approvals', 'briefings', 'waitlist', 'drops', 'lab', 'designs', 'scorecard', 'mfg', 'money', 'stock', 'muse', 'news', 'prospecting', 'status', 'marketing', 'improve'];

// Where a feedback note stands, worked out from the proposals and reviews
// (never stored on the note, so two phones never clash over it).
export function feedbackStatus(fb, proposals = [], reviews = []) {
  const p = fb.path;
  const mine = proposals.filter(x => (x.from_feedback || []).includes(p) || (x.evidence || []).includes(p));
  if (mine.some(x => x.status === 'built')) return 'built';
  if (mine.some(x => x.status === 'undone')) return 'undone';
  if (mine.some(x => ['proposed', 'later', 'approved'].includes(x.status))) return 'proposal';
  if (mine.length || reviews.some(r => (r.feedback || []).includes(p))) return 'not-taken';
  if (reviews.some(r => (r.left_out || []).includes(p))) return 'left-out';
  return 'new';
}
export const FEEDBACK_STATUS = { new: 'New: the next weekly review reads it', proposal: 'In a proposal', built: 'Built', undone: 'Built, then undone', 'not-taken': 'Not taken up', 'left-out': 'Left out: it was not saved from the app' };

// Helped, no difference or worse. A count that starts under 3 can't tell. Else a change must move
// the measure by at least a fifth, and by at least 1 (a count), 10 points (a
// share of drafts) or 1 hour (waiting time), to count either way.
export function judge(measure, before, after) {
  const b = Number(before), a = Number(after);
  if (!MEASURES[measure] || before === 'missing' || after === 'missing' || before == null || after == null || before === '' || after === '' || isNaN(b) || isNaN(a)) return 'unknown';
  // A count that starts under 3 is too small to tell either way.
  if (MEASURES[measure].unit === '' && b < 3) return 'unknown';
  const gain = MEASURES[measure].better === 'lower' ? b - a : a - b;
  const floor = MEASURES[measure].unit === '%' ? 10 : 1;
  const enough = Math.max(floor, Math.abs(b) * 0.2);
  if (gain >= enough) return 'helped';
  if (-gain >= enough) return 'worse';
  return 'no-difference';
}

// The screen a phone is on, from the address: "#/crm/deale-tackle" -> "crm".
export const screenOf = hash => (String(hash || '').replace(/^#\/?/, '').split(/[/?]/)[0] || 'today');

export const fmtMeasure = (m, v) => v === 'missing' || v == null || v === '' ? 'missing' : `${v}${MEASURES[m]?.unit === '%' ? '%' : MEASURES[m]?.unit === 'hours' ? ' hours' : ''}`;
