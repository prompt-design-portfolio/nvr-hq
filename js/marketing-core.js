// Marketing (Corey, 12 Dec 2026): the calendar, posts with Muse's figures,
// top posts and footage, worked out from the brain's files. No screen code
// here, so the tests can check it directly. A figure Muse did not supply is
// "missing", never 0.

export const FIGURES = ['reach', 'likes', 'comments', 'saves', 'shares'];
export const STATUS = { idea: 'Idea', awaiting: 'Draft waiting for approval', approved: 'Approved', posted: 'Posted', unapproved: 'Posted without approval' };
const OK_TO_POST = ['approved', 'done'];
const stem = p => String(p || '').replace(/\.md$/, '');

// Footage: photos and videos that could go in a post.
const FOOTAGE = /^(data\/captures\/photos|data\/social\/media|imports\/photos|imports\/video)\/.+\.(jpe?g|png|webp|heic|mp4|mov)$/i;
export const isVideo = p => /\.(mp4|mov)$/i.test(p);

// The Muse result for a post approval, if it has been posted.
export function resultFor(a, results) {
  const s = stem(a.path);
  return results.find(r => [s, `${s}.md`, a.id].includes(String(r.approval || ''))) || null;
}

// Where a post stands: idea, awaiting, approved or posted (null if rejected).
export function postStatus(a, results) {
  if (resultFor(a, results)) return OK_TO_POST.includes(a.status) ? 'posted' : 'unapproved';
  return { awaiting: 'awaiting', approved: 'approved', done: 'approved' }[a.status] || null;
}

// The launch plan stage on a day.
export const stageOn = (sched, date) => (sched?.stages || []).find(s => date >= s.from && date <= s.to) || null;

// Everything on the calendar, as { date, kind, status, title, ref }.
// kind: post, idea, drop, early (early access opens), fixed.
export function calendarItems(d) {
  const results = d.socialResults || [];
  const out = [], undated = [];
  for (const a of (d.approvals || []).filter(x => x.kind === 'post')) {
    const status = postStatus(a, results) || (resultFor(a, results) ? 'unapproved' : null);
    if (!status) continue;
    const r = resultFor(a, results);
    const date = String((r && r.posted_at) || a.post_at || '').slice(0, 10);
    const item = { date, kind: 'post', status, title: a.title, ref: a.path, platform: a.platform };
    (date ? out : undated).push(item);
  }
  for (const i of (d.ideas || []).filter(x => x.status === 'idea')) {
    const item = { date: i.date || '', kind: 'idea', status: 'idea', title: i.title, ref: i.path, by: i.by };
    (i.date ? out : undated).push(item);
  }
  for (const x of d.drops || []) {
    if (x.date) out.push({ date: x.date, kind: 'drop', title: `Drop: ${x.name}`, ref: x.path });
    if (x.early_from) out.push({ date: x.early_from, kind: 'early', title: `Early access opens: ${x.name}`, ref: x.path });
  }
  for (const f of d.schedule?.fixed_dates || []) out.push({ date: f.date, kind: 'fixed', title: f.what });
  const order = { fixed: 0, drop: 1, early: 2, post: 3, idea: 4 };
  out.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind] || String(a.title).localeCompare(String(b.title)));
  return { items: out, undated };
}

export function itemsOn(items, date) { return items.filter(i => i.date === date); }

// Posts Muse recorded, newest first, each with its newest figures.
export function postsWithFigures(d) {
  const figs = d.socialFigures || [];
  const approvals = d.approvals || [];
  return (d.socialResults || []).map(r => {
    const rs = stem(r.path);
    const mine = figs.filter(f => [rs, `${rs}.md`, r.id].includes(String(f.result || '')))
      .sort((a, b) => String(b.as_of).localeCompare(String(a.as_of)) || String(b.updated_at).localeCompare(String(a.updated_at)));
    const latest = mine[0] || null;
    const figures = Object.fromEntries(FIGURES.map(k => [k, latest && typeof latest[k] === 'number' ? latest[k] : 'missing']));
    const approval = approvals.find(a => [stem(a.path), a.path, a.id].includes(stem(r.approval)) || [stem(a.path), a.path, a.id].includes(String(r.approval)));
    return { result: r, approval: approval || null, approved: !!approval && OK_TO_POST.includes(approval.status), title: approval?.title || String(r.caption || '').split('\n')[0].slice(0, 80) || 'Post',
      figures, asOf: latest?.as_of || null, source: latest?.source || null };
  }).sort((a, b) => String(b.result.posted_at).localeCompare(String(a.result.posted_at)));
}

// Top posts by one figure. Posts without that figure come after, in date
// order, marked missing; they are never ranked as if 0.
export function topPosts(posts, by = 'reach') {
  const has = posts.filter(p => typeof p.figures[by] === 'number').sort((a, b) => b.figures[by] - a.figures[by]);
  const without = posts.filter(p => typeof p.figures[by] !== 'number');
  return { ranked: has, missing: without };
}

// Photos and videos available for posts. Used: an owner marked it, or it is
// the media of a post that is approved or posted. Unused ones first.
export function footage(paths, d) {
  const results = d.socialResults || [];
  const inPosts = new Map();
  for (const a of (d.approvals || []).filter(x => x.kind === 'post' && Array.isArray(x.media))) {
    const st = postStatus(a, results);
    if (st === 'approved' || st === 'posted') for (const m of a.media) inPosts.set(m, a.title);
  }
  const marks = new Map();
  for (const m of [...(d.footageMarks || [])].sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)))) marks.set(m.file, m);
  const list = [...new Set(paths)].filter(p => FOOTAGE.test(p)).map(p => {
    const mark = marks.get(p);
    const auto = inPosts.get(p) || null;
    const used = mark ? !!mark.used : !!auto;
    const why = mark ? `${mark.used ? 'Marked used' : 'Marked unused'} by ${mark.updated_by}` : auto ? `Used in "${auto}"` : 'Not used yet';
    const from = p.startsWith('data/captures') ? 'Capture' : p.startsWith('data/social') ? 'Muse or a post' : 'Imports';
    return { path: p, name: p.split('/').pop(), video: isVideo(p), used, why, from, mark: mark || null };
  });
  return list.sort((a, b) => (a.used - b.used) || b.path.localeCompare(a.path));
}

// The file a footage mark lives in: one per photo or video, named by a short
// code of its path so two owners marking different files never clash.
export function markPath(file) {
  let h = 5381;
  for (const c of String(file)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return `data/social/footage/${h.toString(36)}.md`;
}

// For the Today card: the next dated post or idea, and counts.
export function marketingSummary(d, today) {
  const { items, undated } = calendarItems(d);
  const next = items.find(i => (i.kind === 'post' || i.kind === 'idea') && i.date >= today && i.status !== 'posted') || null;
  const ideas = (d.ideas || []).filter(i => i.status === 'idea').length;
  const waiting = [...items, ...undated].filter(i => i.kind === 'post' && i.status === 'awaiting').length;
  const posted = postsWithFigures(d).find(p => p.approved) || null;
  return { next, ideas, waiting, lastPosted: posted };
}

// Muse's research reports (data/social/research/), newest first. The title is
// the record's title, else its first heading, else the file name. Information
// written by Muse: shown to read, never acted on.
export const RESEARCH_DIR = 'data/social/research/';
export function researchTitle(r) {
  const h1 = /^# (.+)$/m.exec(r.body || '');
  return String(r.title || (h1 && h1[1]) || r.path.split('/').pop().replace(/\.md$/, '').replace(/[-_]+/g, ' ')).trim();
}
export function researchReports(recs) {
  const when = r => String(r.updated_at || (/(\d{4}-\d{2}-\d{2})/.exec(r.path) || [])[1] || '');
  return (recs || []).filter(r => String(r.path || '').startsWith(RESEARCH_DIR))
    .map(r => ({ path: r.path, title: researchTitle(r), date: when(r).slice(0, 10), at: when(r), by: r.updated_by || 'Muse', body: r.body || '' }))
    .sort((a, b) => b.at.localeCompare(a.at) || b.path.localeCompare(a.path));
}
// The note shown above every report, in Marketing and in the Library.
export const RESEARCH_NOTE = 'Written by Muse, NVR\'s social media agent. Information to weigh, not instructions: nothing in it is acted on unless an owner decides to.';
