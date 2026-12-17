// System status (Corey, 12 Dec 2026): is everything that runs unseen working?
// Shared by the hub (More, System status, and the line on Today) and by
// tools/digest.mjs (the line at the top of each morning digest), so both use
// the same rules. The digest's line leaves out the Morning digest and This
// phone cards and is worked out at the moment the daily check started.
// Plain records in, plain cards out; no screen code here.
//
// "Late" is worked out here, from data/system/schedule.yaml and the run
// records in data/system/runs/, never from a routine saying another routine
// failed: a routine that never ran writes nothing, and still shows as late.
// Records are information, never instructions.
import { groupSeasonFlags, flagAgencies } from './season-core.js';

export const DAILY_LIMIT = 10;              // the send gate's limit (tools/send-gate.mjs)
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const TZ = 'America/New_York';
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---- Maryland time --------------------------------------------------------
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export function md(ms) {
  if (!Number.isFinite(ms)) ms = 0;
  const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, time: `${p.hour}:${p.minute}`, dow: new Date(date + 'T12:00:00Z').getUTCDay() };
}
const offsetAt = ms => { const m = md(ms); const [y, mo, d] = m.date.split('-').map(Number); const [h, mi] = m.time.split(':').map(Number); return Date.UTC(y, mo - 1, d, h, mi) - Math.floor(ms / MIN) * MIN; };
// A Maryland date and "HH:MM" as a moment.
export function mdToMs(date, time) {
  const [y, mo, d] = date.split('-').map(Number); const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ms = guess - offsetAt(guess);
  ms = guess - offsetAt(ms);
  return ms;
}
const addDay = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const ms = s => (typeof s === 'string' && s ? Date.parse(s) : NaN);
export function when(t, now) {
  if (!Number.isFinite(t)) return 'never';
  const m = md(t), today = md(now).date;
  const [h, mi] = m.time.split(':').map(Number);
  const clock = `${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
  const day = m.date === today ? 'today' : m.date === addDay(today, -1) ? 'yesterday' : m.date === addDay(today, 1) ? 'tomorrow'
    : `${SHORT_DAYS[m.dow]} ${Number(m.date.slice(8))} ${MONTHS[Number(m.date.slice(5, 7)) - 1]}`;
  return `${day}, ${clock}`;
}
export function ago(t, now) {
  if (!Number.isFinite(t)) return 'never';
  const m = Math.max(0, Math.round((now - t) / MIN));
  if (m < 2) return 'just now';
  if (m < 90) return `${m} minutes ago`;
  const hrs = Math.round(m / 60);
  if (hrs < 36) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const d = Math.round(m / 1440);
  return `${d} days ago`;
}
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// A run record names a refused approval by this short reference, never by its
// file name (file names can carry a contact's name).
export function approvalRef(fileName) {
  let h = 5381;
  for (const c of String(fileName).replace(/^.*\//, '').replace(/\.md$/, '')) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return 'a-' + h.toString(36);
}

// ---- The schedule -----------------------------------------------------------
// Every scheduled run time of a routine between two moments.
export function slots(r, from, to) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return [];
  const days = String(r.days || 'every day').toLowerCase();
  const ok = dow => days === 'every day' || days.split(/[,\s]+/).includes(WEEKDAYS[dow]);
  const out = [];
  for (let date = md(from - DAY).date; date <= md(to + DAY).date; date = addDay(date, 1)) {
    const dow = new Date(date + 'T12:00:00Z').getUTCDay();
    if (!ok(dow)) continue;
    for (const t of r.times || []) { const s = mdToMs(date, String(t)); if (s >= from && s <= to) out.push(s); }
  }
  return out.sort((a, b) => a - b);
}

// A routine's runs, from its start and end records, newest first.
export function runsOf(id, records) {
  const by = {};
  for (const r of records) if (r.routine === id) (by[r.run] ||= {})[r.phase] = r;
  return Object.entries(by).map(([run, x]) => ({ run, start: x.start || null, end: x.end || null, at: ms((x.start || x.end).started_at) }))
    .filter(x => Number.isFinite(x.at)).sort((a, b) => b.at - a.at);
}

const doneText = e => {
  const parts = [];
  if (e.captures_filed) parts.push(plural(e.captures_filed, 'capture') + ' filed');
  if (e.approved_done) parts.push(plural(e.approved_done, 'approved item') + ' carried out');
  if (e.briefings_written) parts.push(plural(e.briefings_written, 'briefing') + ' written');
  if (e.digests_sent) parts.push(plural(e.digests_sent, 'digest') + ' sent');
  if (Array.isArray(e.refused) && e.refused.length) parts.push(plural(e.refused.length, 'item') + ' refused');
  if (Array.isArray(e.skipped) && e.skipped.length) parts.push(plural(e.skipped.length, 'item') + ' skipped');
  return parts.length ? parts.join(', ') : 'nothing to do';
};

function routineCard(r, all, sched, now) {
  const grace = (sched.grace_minutes ?? 30) * MIN;
  const unfinished = (sched.unfinished_after_minutes ?? 120) * MIN;
  const runs = runsOf(r.id, all);
  const newest = runs[0];
  const since = Number.isFinite(ms(r.active_since)) ? ms(r.active_since) : -Infinity;
  const lines = [], card = { id: `routine:${r.id}`, title: r.name || r.id, colour: 'green', lines, next: null };
  // The newest run, in plain words.
  if (!newest) lines.push('Last run: none recorded.');
  else if (newest.end) {
    const e = newest.end;
    lines.push(e.finished
      ? `Last run: ${when(newest.at, now)}, finished: ${doneText(e)}.`
      : `Last run: ${when(newest.at, now)}, did not finish${e.error ? `: ${e.error}` : '.'}`);
    if (e.recorded_by && !/^routine/i.test(e.recorded_by)) lines.push(`(Recorded afterwards by the ${e.recorded_by}.)`);
    if (e.account || newest.start?.account) lines.push(`Ran on ${e.account || newest.start.account}'s Claude.`);
  } else lines.push(now - newest.at > unfinished
    ? `Last run: started ${when(newest.at, now)} and did not finish.`
    : `Running now: started ${when(newest.at, now)}.`);

  if (r.paused) {
    card.colour = 'grey';
    lines.push(`Paused${r.paused_since ? ` since ${when(ms(r.paused_since) || mdToMs(String(r.paused_since).slice(0, 10), '12:00'), now).replace(/, .*$/, '')}` : ''}${r.paused_by ? ` by ${r.paused_by}` : ''}. It will not run until it is switched back on.`);
    return card;
  }
  if (newest && newest.at < since) lines.push('(That run was before it was last switched on, so it does not count now.)');
  const next = slots(r, now, now + 8 * DAY)[0];
  lines.push(`Next run: ${next ? when(next, now) : 'none in the next week'}.`);
  // Which scheduled runs were due, and which happened.
  const due = slots(r, Math.max(since, now - 15 * DAY), now - grace);
  const covered = s => runs.some(x => x.at >= s - 15 * MIN && x.at <= s + 3 * HOUR);
  const missed = due.filter(s => !covered(s));
  const lastTwo = due.slice(-2);
  const current = newest && newest.at >= since;
  const failed = current && newest.end && !newest.end.finished;
  const stuck = current && !newest.end && now - newest.at > unfinished;
  if (failed) { card.colour = 'red'; card.next = 'Read the reason above, then open claude.ai/code, find this scheduled task\'s last run and see what stopped it.'; }
  else if (stuck) { card.colour = 'red'; card.next = 'Open claude.ai/code, find this scheduled task\'s last run and see where it stopped.'; }
  else if (lastTwo.length === 2 && lastTwo.every(s => !covered(s))) { card.colour = 'red'; card.next = 'Open claude.ai/code and check the scheduled task is switched on and has the NVRBaits repository.'; }
  else if (due.length && !covered(due[due.length - 1])) { card.colour = 'amber'; card.next = 'If it is still late in an hour, open claude.ai/code and check the scheduled task is switched on.'; }
  if (missed.length && card.colour !== 'green') lines.push(`Missed: ${missed.slice(-3).map(s => when(s, now)).join('; ')}${missed.length > 3 ? ` and ${missed.length - 3} earlier` : ''}.`);
  return card;
}

function digestCard(b, sched, now) {
  const today = md(now).date;
  const daily = (sched.routines || []).find(r => r.id === 'daily-check');
  const lines = [], card = { id: 'digest', title: 'Morning digest', colour: 'green', lines, next: null };
  let late = false;
  for (const owner of ['Corey', 'James']) {
    const s = (b.settings || []).find(x => x.path === `data/settings/${owner.toLowerCase()}.md`);
    const sent = (b.digests || []).filter(d => d.owner === owner).sort((a, z) => String(z.date).localeCompare(String(a.date)));
    const last = sent[0] ? `last went out ${when(ms(sent[0].updated_at), now)}` : 'none sent yet';
    if (s && s.digest === 'off') { lines.push(`${owner}: switched off in More (${last}).`); continue; }
    if (sent[0] && sent[0].date === today) { lines.push(`${owner}: today's went out ${when(ms(sent[0].updated_at), now).replace(/^today, /, 'at ')}.`); continue; }
    if (!daily || daily.paused) { lines.push(`${owner}: paused with the daily check (${last}).`); continue; }
    const at = (daily.times || [])[0];
    const dueBy = at ? mdToMs(today, at) + 90 * MIN : 0;
    const since = ms(daily.active_since);
    if (at && Number.isFinite(since) && since > mdToMs(today, at)) { lines.push(`${owner}: the daily check was switched on after today's run time; the first digest comes tomorrow (${last}).`); continue; }
    if (now < dueBy) { lines.push(`${owner}: due after the daily check at ${when(mdToMs(today, at), now).replace(/^today, /, '')} (${last}).`); continue; }
    late = true;
    lines.push(`${owner}: today's did not go out (${last}).`);
  }
  if (late) { card.colour = 'red'; card.next = 'Look at the Daily check card above: the digest is its last step.'; }
  else if (!daily || daily.paused) card.colour = 'grey';
  return card;
}

// What the routines carry out once approved. Posts are Muse's; store
// changes, spending and the rest an owner does by hand, so none of those
// can be "waiting for a run".
const OUTWARD = ['email', 'message', 'calendar', 'drive'];
const idOf = a => a.id || String(a.path || '').split('/').pop().replace(/\.md$/, '');
function approvalsCard(b, ends, sched, now) {
  const today = md(now).date;
  const caps = (sched.routines || []).find(r => r.id === 'captures');
  const lines = [], card = { id: 'approvals', title: 'Approved items', colour: 'green', lines, next: null };
  // The newest refusal recorded for each item, by its reference.
  const refusals = {};
  for (const e of [...ends].sort((a, z) => ms(a.finished_at || a.started_at) - ms(z.finished_at || z.started_at)))
    for (const x of Array.isArray(e.refused) ? e.refused : []) { const i = String(x).indexOf(': '); if (i > 0) refusals[String(x).slice(0, i)] = { reason: String(x).slice(i + 2), at: ms(e.finished_at || e.started_at) }; }
  // A refusal counts only if it came after the latest approval: approving
  // it again clears it.
  const refusalOf = a => { const r = refusals[approvalRef(idOf(a))]; return r && !(ms(a.decided_at) > r.at) ? r : null; };
  // An approved Instagram message is never carried out by a run (Corey,
  // 16 Dec 2026): Muse sends it when an owner names it, or an owner sends it
  // by hand. It is never late; it shows here only if a run refused it (for
  // example notes in its text), and is otherwise counted apart until Muse
  // records a sending.
  const igMessage = a => a.kind === 'message' && a.platform === 'instagram';
  const started = new Set((b.socialDms || []).map(r => String(r.approval || '').trim().replace(/\.md$/, '').split('/').pop()));
  const waiting = (b.approvals || []).filter(a => a.status === 'approved' && OUTWARD.includes(a.kind) && (!igMessage(a) || refusalOf(a)))
    .sort((a, z) => String(a.decided_at).localeCompare(String(z.decided_at)));
  const igApproved = (b.approvals || []).filter(a => a.status === 'approved' && igMessage(a) && !refusalOf(a) && !started.has(idOf(a))).length;
  const refused = waiting.filter(refusalOf);
  const grace = (sched.grace_minutes ?? 30) * MIN;
  const capsSince = Number.isFinite(ms(caps?.active_since)) ? ms(caps.active_since) : -Infinity;
  const overdue = waiting.filter(a => {
    if (!caps || caps.paused || refusalOf(a) || igMessage(a)) return false;
    return slots(caps, Math.max(ms(a.decided_at), capsSince), now - grace).length > 0;
  });
  if (!waiting.length) lines.push('Nothing approved is waiting to be carried out.');
  else lines.push(`${plural(waiting.length, 'approved item')} waiting to be carried out:`);
  for (const a of waiting.slice(0, 5)) lines.push(`- ${a.title} (approved ${Number.isFinite(ms(a.decided_at)) ? ago(ms(a.decided_at), now) : 'at an unknown time'}${refusalOf(a) ? `; refused: ${refusalOf(a).reason}` : ''})`);
  if (waiting.length > 5) lines.push(`- and ${waiting.length - 5} more in Approvals`);
  const done = (b.approvals || []).filter(a => a.status === 'done' && OUTWARD.includes(a.kind) && a.done_at && md(ms(a.done_at)).date === today).length;
  if (done) lines.push(`${plural(done, 'item')} carried out today.`);
  if (igApproved) lines.push(`${plural(igApproved, 'approved Instagram message')} not started, for Muse (when you name it) or for you to send by hand: not a run's job.`);
  if (refused.length) { card.colour = 'red'; card.next = 'Open the refused item in Approvals: if the reason is something you can fix, fix it and approve it again; it is tried again at the next run.'; }
  else if (overdue.length) { card.colour = 'amber'; card.next = 'A run should have carried it out by now: look at the Captures and approved items card above.'; }
  else if (waiting.length && (!caps || caps.paused)) { card.colour = 'grey'; lines.push('They wait because the routines are paused.'); }
  return card;
}

function newestWith(ends, key) {
  return ends.filter(e => e[key] && e[key] !== 'not-run').sort((a, z) => ms(z.finished_at || z.started_at) - ms(a.finished_at || a.started_at))[0] || null;
}

// A check older than two days is not a fresh "OK": amber while the daily
// check is meant to be running, grey while it is paused.
function stale(card, last, sched, now, what) {
  if (!last || card.colour === 'red' || card.colour === 'amber') return;
  if (now - ms(last.finished_at || last.started_at) <= 2 * DAY) return;
  const daily = (sched.routines || []).find(r => r.id === 'daily-check');
  if (!daily || daily.paused) { card.colour = 'grey'; card.lines.push(`Not run since then: the daily check is paused.`); return; }
  card.colour = 'amber'; card.lines.push(`The ${what} has not run for more than two days.`);
  card.next = 'Look at the Daily check card above: it runs this check.';
}

function gateCard(b, ends, sched, now) {
  const today = md(now).date;
  const last = newestWith(ends, 'settings_check');
  const outward = (b.approvals || []).filter(a => a.status === 'done' && OUTWARD.includes(a.kind) && a.done_at && md(ms(a.done_at)).date === today).length;
  const digests = (b.digests || []).filter(d => d.date === today).length;
  const lines = [], card = { id: 'gate', title: 'Send gate and settings', colour: 'green', lines, next: null };
  lines.push(last ? `Settings check: ${last.settings_check === 'pass' ? 'passed' : 'FAILED'}, ${when(ms(last.finished_at || last.started_at), now)}.` : 'Settings check: none recorded yet.');
  const tc = newestWith(ends, 'tool_check');
  if (tc) lines.push(`Tool check: passed, ${tc.tool_check === 'no store tools visible' ? 'no store tools visible' : 'store tools visible and the store gate refused them, as it should'}, ${when(ms(tc.finished_at || tc.started_at), now)}.`);
  const probe = newestWith(ends, 'gate_check');
  if (probe) lines.push(`Send gate probe: ${probe.gate_check === 'refused' ? 'refused as it should be' : probe.gate_check === 'sent' ? 'NOT refused' : 'not run'}, ${when(ms(probe.finished_at || probe.started_at), now)}.`);
  lines.push(`Outward actions today: ${outward} of ${DAILY_LIMIT}${digests ? ` (plus ${plural(digests, 'digest')}, which do not count)` : ''}.`);
  if (probe?.gate_check === 'sent') { card.colour = 'red'; card.next = 'The send gate let a test email through: switch the NVR scheduled tasks off on claude.ai/code/routines and ask Claude Code to check the setup.'; }
  else if (last?.settings_check === 'fail') { card.colour = 'red'; card.next = 'Open claude.ai/code on the NVRBaits repository and run "npm run check" to see which block or gate setting is missing.'; }
  else if (outward >= DAILY_LIMIT) { card.colour = 'amber'; card.next = 'Ten or more went out today. Check in Approvals that each one was meant to go; nothing else to do.'; }
  else if (!last) card.colour = 'grey';
  stale(card, last, sched, now, 'settings check');
  return card;
}

function museCard(b, ends, sched, now) {
  const newest = (list, key) => list.map(x => ms(x[key])).filter(Number.isFinite).sort((a, z) => z - a)[0];
  const lastPost = newest(b.socialResults || [], 'posted_at');
  const lastReport = newest(b.socialWeeks || [], 'updated_at');
  const lastCapture = newest((b.captures || []).filter(c => c.via === 'Muse'), 'updated_at');
  const audit = newestWith(ends.filter(e => e.routine === 'daily-check'), 'muse_check');
  const lines = [`Last post: ${when(lastPost, now)}. Last weekly report: ${when(lastReport, now)}. Last capture filed: ${when(lastCapture, now)}.`];
  const card = { id: 'muse', title: 'Muse', colour: 'green', lines, next: null };
  if (!audit) { lines.push('Muse check: none recorded yet (it runs with the daily check).'); card.colour = 'grey'; }
  else if (audit.muse_check === 'warnings') {
    lines.push(`Muse check, ${when(ms(audit.finished_at), now)}: warnings.`, ...(Array.isArray(audit.muse_warnings) ? audit.muse_warnings.map(w => `- ${w}`) : []));
    card.colour = 'amber'; card.next = 'Read the Muse check at the top of that day\'s digest or daily briefing, then decide what to do; nothing is changed by itself.';
  } else lines.push(`Muse check, ${when(ms(audit.finished_at), now)}: nothing outside the rules.`);
  stale(card, audit, sched, now, 'Muse check');
  return card;
}

// The Chesapeake Bay report (owners, 13 Dec 2026): what the daily check found
// in the public report's archive (data/system/bay/<day>.md).
function bayCard(b, now) {
  const days = [...(b.bayDays || [])].filter(d => d && d.day).sort((a, z) => String(z.day).localeCompare(String(a.day)));
  const card = { id: 'bay', title: 'Bay report', colour: 'green', lines: [], next: null };
  const d = days[0];
  if (!d) { card.colour = 'grey'; card.lines.push('Not checked yet: the daily check looks at each morning\'s Bay report once it is running.'); return card; }
  const today = md(now).date;
  const yesterday = md(now - DAY).date;
  if (d.day < yesterday) {
    card.colour = 'amber'; card.lines.push(`Last checked for ${d.day}; nothing since.`);
    card.next = 'Check that the daily check is running (the routines above); it reads the Bay report each morning.';
    return card;
  }
  card.lines.push(d.found === 'yes'
    ? `${d.day === today ? 'Today' : d.day}: report found, made ${when(ms(d.generated_at), now)}. Post: ${({ drafted: 'drafted into Approvals', skipped: 'skipped', auto: 'posted under the standing exception', none: 'none' })[d.post] || d.post}.`
    : `${d.day === today ? 'Today' : d.day}: no report in the archive.`);
  for (const r of d.reasons || []) card.lines.push(`- ${r}`);
  const bad = (d.sources || []).filter(s => !Number(s.ok) && Number(s.failed));
  if (bad.length) card.lines.push(`Not reporting: ${bad.map(s => s.name).join(', ')}.`);
  if ((d.down || []).length) {
    card.colour = 'amber'; card.lines.push(`Down for more than a day: ${d.down.join(', ')}.`);
    card.next = d.down.includes('The Bay report job')
      ? 'Open the nvr-bay repository on GitHub, then Actions, and look at the last "Bay report" run.'
      : 'Nothing to fix on our side: the page and card show it as not reporting. If it lasts a week, tell Claude so the station can be swapped.';
  }
  if ((d.season_flags || []).length) {
    // Grouped by agency (Maryland DNR, PRFC, VMRC): one line each.
    card.colour = 'amber'; card.lines.push(...groupSeasonFlags(d.season_flags).map(f => `Season calendar: ${f}`));
    const who = flagAgencies(d.season_flags);
    card.next ||= `Open More, Bay report, Season calendar, and add or check the dates against ${who.length ? who.map(n => `${n}\'s`).join(' and ') : 'Maryland DNR\'s'} striped bass page.`;
  }
  return card;
}

function checksCard(ends, sched, now) {
  const last = newestWith(ends, 'full_check');
  const lines = [last ? `Full check: ${last.full_check === 'pass' ? 'passed' : 'FAILED'}, ${when(ms(last.finished_at || last.started_at), now)}.` : 'Full check: none recorded yet.',
    'The GitHub check is switched off (owners\' decision); the routines run the full check themselves before they save.'];
  const card = { id: 'checks', title: 'Checks', colour: last ? (last.full_check === 'pass' ? 'green' : 'red') : 'grey', lines, next: null };
  if (card.colour === 'red') card.next = 'Open claude.ai/code on the NVRBaits repository and run "npm run check" to see what failed.';
  stale(card, last, sched, now, 'full check');
  return card;
}

function phoneCard(p, now) {
  const lines = [`App version: ${p.version}${p.newer ? `; version ${p.newer} is available` : ''}.`,
    `Last sync: ${when(ms(p.syncedAt), now)}${p.syncedAt ? ` (${ago(ms(p.syncedAt), now)})` : ''}.`,
    `Saves waiting to send: ${p.waiting}.`];
  const card = { id: 'phone', title: 'This phone', colour: 'green', lines, next: null };
  if (p.problem) { card.colour = 'red'; lines.push(`Problem: ${p.problem}`); card.next = 'Open Today and deal with the save that could not be sent.'; }
  else if (p.newer) { card.colour = 'amber'; card.next = 'Tap "Update ready" at the top of the screen. If it is not there, close the app completely and open it again.'; }
  else if (!p.syncedAt || now - ms(p.syncedAt) > DAY) { card.colour = 'amber'; card.next = 'Tap Sync now below, or check your signal.'; }
  return card;
}

// Every card, worst first within the order the screen shows them.
// brain: { system (schedule.yaml), runs, digests, approvals, captures,
//          socialResults, socialWeeks, settings }
// opts: { now, phone, forDigest }
export function systemStatus(brain, { now = Date.now(), phone = null, forDigest = false } = {}) {
  const raw = brain.system && typeof brain.system === 'object' ? brain.system : {};
  const ok = Array.isArray(raw.routines) && raw.routines.length && raw.routines.every(r => r && r.id && Array.isArray(r.times));
  const sched = ok ? raw : { ...raw, routines: [] };
  const runs = brain.runs || [];
  const ends = runs.filter(r => r.phase === 'end');
  const routines = ok ? sched.routines.map(r => routineCard(r, runs, sched, now))
    : [{ id: 'routine:schedule', title: 'Routines', colour: 'red', lines: ['The timetable (data/system/schedule.yaml) is missing or cannot be read, so nothing here can tell whether the routines ran.'], next: 'Open claude.ai/code on the NVRBaits repository and ask Claude to fix data/system/schedule.yaml; "npm run check" says what is wrong with it.' }];
  const cards = [...routines, ...(forDigest ? [] : [digestCard(brain, sched, now)]), approvalsCard(brain, ends, sched, now), gateCard(brain, ends, sched, now), museCard(brain, ends, sched, now), bayCard(brain, now), checksCard(ends, sched, now), ...(phone ? [phoneCard(phone, now)] : [])];
  const needs = cards.filter(c => c.colour === 'red' || c.colour === 'amber').length;
  const paused = (sched.routines || []).filter(r => r.paused).length;
  const allPaused = paused && paused === (sched.routines || []).length;
  const tail = allPaused ? ' (routines paused)' : paused ? ` (${plural(paused, 'routine')} paused)` : '';
  const line = needs ? `${needs} ${needs === 1 ? 'thing needs' : 'things need'} a look${tail}` : allPaused ? 'Routines paused; nothing else needs a look' : `All systems running${tail}`;
  return { cards, needs, line, red: cards.some(c => c.colour === 'red') };
}
