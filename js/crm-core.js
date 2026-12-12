// Samples a contact holds and the talking points for "Brief me" (Corey,
// 12 Dec 2026). Shared by the hub and the tests. Everything comes from what
// the phone already has: the contact's logs and the stock-out entries. No
// guessing: a talking point always names the log it came from.
const DAY = 864e5;
export const daysAgo = (date, today) => Math.round((new Date(today + 'T12:00:00Z') - new Date(date + 'T12:00:00Z')) / DAY);
const snippet = s => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > 120 ? t.slice(0, 117).trimEnd() + '…' : t; };
const realLogs = c => (c.history || []).filter(l => l.kind !== 'added');   // newest first
const newestFirst = (a, b) => (b.date + (b.id || '')).localeCompare(a.date + (a.id || ''));

// What a contact was given as samples: stock-out entries (kind sample, with
// size, colour and how many), and visits logged as "Left samples" that have
// no stock-out entry for that contact that day (size and colour not
// recorded). Each with its feedback: the newest note logged with them after
// the samples went out, if any.
export function samplesFor(c, stockout = [], today) {
  const out = [];
  const given = stockout.filter(s => s.kind === 'sample' && s.contact === c.id);
  for (const s of given) out.push({ date: s.date, by: s.by, size: s.size, colour: s.colour, quantity: s.quantity, unit: s.unit, from: 'stock', entry: s.id });
  for (const l of realLogs(c)) if (l.outcome === 'samples-left' && !given.some(s => s.date === l.date))
    out.push({ date: l.date, by: l.by, size: null, colour: null, quantity: null, unit: null, from: 'log', entry: l.id });
  const notes = realLogs(c).filter(l => String(l.body || '').trim()).sort(newestFirst);
  return out.sort((a, b) => a.date.localeCompare(b.date)).map(s => {
    const fb = notes.find(l => l.date > s.date);
    return { ...s, days: daysAgo(s.date, today), feedback: fb ? { date: fb.date, by: fb.by, text: snippet(fb.body) } : null };
  });
}

// Every contact holding baits, one line per lot of samples, oldest first.
export function samplesOut(contacts = [], stockout = [], today) {
  return contacts.flatMap(c => samplesFor(c, stockout, today).map(s => ({ ...s, contact: c.id, name: c.name, type: c.type, owner: c.owner })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

export const sampleText = s => s.size
  ? `${s.quantity} ${s.unit === 'pack' ? (s.quantity === 1 ? 'pack' : 'packs') : (s.quantity === 1 ? 'bait' : 'baits')}, ${s.size} ${s.colour}`
  : 'Samples (size and colour not recorded)';
export const daysText = d => d <= 0 ? 'today' : d === 1 ? '1 day ago' : `${d} days ago`;

const ASK = {
  'tackle-shop': 'Ask what it would take for them to stock NVR.',
  guide: 'Ask when they could fish NVR on a trip.',
};

// Up to three talking points, drawn only from the contact's logs. Each says
// which log it came from. Fewer than three when the logs don't say more.
export function talkingPoints(c, today) {
  const logs = realLogs(c).sort(newestFirst);
  const pts = [];
  const push = (text, from) => { if (pts.length < 3 && !pts.some(p => p.from === from && p.text === text)) pts.push({ text, from }); };
  // 1. The open next step.
  const withNext = logs.find(l => l.next_step !== undefined || l.next_date !== undefined);
  if (withNext && withNext.next_step && withNext.next_step !== 'None') {
    const late = withNext.next_date && withNext.next_date < today;
    push(`Open next step: ${withNext.next_step}${withNext.next_date ? ` (${late ? 'late, was due' : 'due'} ${withNext.next_date})` : ''}.`, withNext.date);
  }
  // 2. Samples left on a visit: how did they do?
  const left = logs.find(l => l.outcome === 'samples-left');
  if (left) {
    const after = logs.filter(l => l.date > left.date && String(l.body || '').trim());
    push(after.length
      ? `After the samples on ${left.date} they said: "${snippet(after[0].body)}" Follow up on that.`
      : `They got samples on ${left.date} (${daysText(daysAgo(left.date, today))}) and nothing is logged since: ask how they fished.`, left.date);
  }
  // 3. The latest outcome and what was said.
  const last = logs.find(l => l.outcome || String(l.body || '').trim());
  if (last) {
    const said = String(last.body || '').trim() ? ` "${snippet(last.body)}"` : '';
    const t = {
      interested: `They were interested on ${last.date}.${said} ${ASK[c.type] || 'Ask what they would like to do next.'}`,
      'not-yet': `On ${last.date} it was "not yet".${said} Ask whether anything has changed.`,
      ordered: `They ordered on ${last.date}.${said} Ask how it is selling and whether to reorder.`,
      'no-answer': `No answer on ${last.date}. Try again.`,
      no: `They said no on ${last.date}.${said} Only raise it again if something has changed.`,
    }[last.outcome] || (said ? `Last time (${last.date}, ${last.by}):${said} Pick up from there.` : null);
    if (t && last.outcome !== 'samples-left') push(t, last.date);
  }
  // 4. Earlier notes, newest first.
  for (const l of logs) if (String(l.body || '').trim() && l !== last) push(`Earlier (${l.date}, ${l.by}): "${snippet(l.body)}"`, l.date);
  return pts;
}
