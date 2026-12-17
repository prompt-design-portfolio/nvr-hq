// Approvals: every draft that would leave the company (an email, a calendar
// invite, a Drive share, a post, a store change, spending) waits here for an
// owner's yes or no. Owners can edit it first.
//
// Approval here is the gate (owners' decision, 11 Dec 2026). The app itself
// only records the decision in the draft's file; it has no way to send,
// publish, change the store or spend, and none must ever be added here. The
// scheduled routines then carry out what was approved at their next run: an
// approved email is sent from the NVR mailbox, and an approved action
// (a calendar invite, a Drive share) is done with exactly the details shown.
// The send gate (tools/send-gate.mjs) refuses anything that does not match
// an approval exactly. An approved post goes on Muse's ready list
// (data/social/ready-to-post.md) at the next run and Meta Muse posts it
// (owners, 12 Dec 2026). Spending is done by hand. A store change with
// store_change details is prepared by a build session in an unpublished
// theme (owners, 13 Dec 2026; tools/store-gate.mjs); an owner publishes.
import { h, fill, icon, toast, sheet, chipGroup, niceDate, nowStamp, today, fileStamp, capped } from '../util.js';
import { data, save, state, onChange, photoUrl } from '../store.js';
import { openFeedback } from './feedback.js';
import { APPROVAL_KINDS, APPROVAL_STATUS, CONTACT_TYPES, STAGES, PLATFORMS, NVR_INSTAGRAM, notMessage, validate } from '../schema.js';
import { uniqueContactId } from './crm.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const forMe = (a, me) => !a.for || a.for === me || a.for === 'Both' || a.for === 'Unassigned';
const when = s => s ? `${niceDate(s)} ${s.slice(11, 16)}` : '';
export const RUN_TIMES = '7:40 am, 12:40 pm or 6:40 pm';
// What approving does: an email is sent, an action is done, anything else
// (spending, a store change with no details) is a yes that an owner then does
// by hand. A store change that lists what will change (store_change) is
// prepared by a build session in an unpublished theme; an owner publishes.
// A new contact is added to the CRM by the app the moment it is approved.
export const carriedOut = a => a.kind === 'contact' ? 'add' : a.kind === 'post' ? 'post' : a.kind === 'email' && !a.action_tool ? 'send' : a.action_tool ? 'do' : a.kind === 'store-change' && a.store_change ? 'store' : null;
// An Instagram message (Corey, 16 Dec 2026): Muse may send it, word for word
// to the accounts it names, only with "Send approved outbound DMs" on and when
// an owner tells it which approved draft to send. Otherwise sent by hand.
export const isIgMessage = a => a.kind === 'message' && a.platform === 'instagram';
const outboundOn = () => data().muse?.outbound_dms === 'on';
export const dmResults = a => {
  const stem = String(a.path || '').replace(/\.md$/, '');
  return (data().socialDms || []).filter(r => String(r.approval || '').replace(/\.md$/, '') === stem).sort((x, y) => String(x.sent_at).localeCompare(String(y.sent_at)));
};
const CONTACT_FIELDS = [['name', 'Name'], ['person', 'Person to ask for'], ['town', 'Town'], ['phone', 'Phone'], ['email', 'Email'], ['instagram', 'Instagram'], ['website', 'Website']];

// An action's details as plain lines, such as "Attendees: " and the addresses.
const label = k => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
const show = v => Array.isArray(v) ? v.map(x => x && typeof x === 'object' ? (x.email || x.displayName || JSON.stringify(x)) : String(x)).join(', ')
  : v && typeof v === 'object' ? JSON.stringify(v) : v === true ? 'Yes' : v === false ? 'No'
  : /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(v) ? new Date(v).toLocaleString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  : String(v);
const isEmailList = v => Array.isArray(v) && v.every(x => typeof x === 'string' || (x && typeof x === 'object' && typeof x.email === 'string'));

// Web addresses in a source line become links (opened outside the app).
const linked = s => String(s).split(/(https?:\/\/[^\s"')]+)/).map((part, i) => i % 2
  ? h('a', { href: part, target: '_blank', rel: 'noopener noreferrer' }, part) : part);

// A post's photos (shown) and videos (named).
function mediaEl(list) {
  if (!list?.length) return h('p.small.muted', 'None: a caption only.');
  return h('div.photo-row', ...list.map(p => {
    if (/\.(mp4|mov)$/i.test(p)) return h('p.small', `Video: ${p.split('/').pop()}`);
    const img = h('img.photo-small', { alt: 'Photo for the post', loading: 'lazy' });
    photoUrl(p).then(u => { if (u) { img.src = u; img.onclick = () => window.open(u, '_blank'); } }).catch(() => {});
    return img;
  }));
}
// A local date and time from the phone, with Maryland's offset on that day.
function withOffset(local) {
  const d = new Date(local + ':00Z');
  const ny = new Date(d.toLocaleString('en-US', { timeZone: 'America/New_York' }) + ' UTC');
  const off = Math.round((ny - d) / 60000), sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return `${local}:00${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}

export function awaitingFor(me) {
  return data().approvals.filter(a => a.status === 'awaiting' && forMe(a, me))
    .sort((a, b) => (a.drafted_at || a.updated_at).localeCompare(b.drafted_at || b.updated_at));
}

// What Muse did with an approved post: its result file, if any, and whether
// the post's time has passed by more than an hour with no result.
export function postResult(a) {
  if (a.kind !== 'post') return null;
  const stem = String(a.path || '').replace(/\.md$/, '');
  return data().socialResults.find(r => [stem, `${stem}.md`, a.id].includes(String(r.approval || ''))) || null;
}
export const postOverdue = a => a.kind === 'post' && a.status === 'approved' && a.post_at && !postResult(a)
  && Date.now() > Date.parse(a.post_at) + 60 * 60 * 1000;

const invalid = a => { const { path, id, pending, body, ...f } = a; return validate('approval', f).length > 0; };
export function approvalRow(a) {
  const sub = [`${APPROVAL_KINDS[a.kind] || a.kind} to ${a.to}`, ` · drafted by ${a.drafted_by}`];
  if (a.status !== 'awaiting') sub.push(` · ${APPROVAL_STATUS[a.status]}${a.decided_by ? ' by ' + a.decided_by : ''}`);
  if (a.pending) sub.push(' · waiting to send');
  return h('button.item', { type: 'button', 'data-approval': a.id, onclick: () => openApproval(a) },
    h('div.main', h('div.title', a.title), h('div.sub', ...sub)),
    a.status === 'awaiting' ? h('span.badge.gold', 'Decide')
      // A file edited by hand that breaks the rules (say "approved" with no one
      // named) is never shown as approved.
      : invalid(a) ? h('span.badge.late', 'Needs fixing')
      : postOverdue(a) ? h('span.badge.late', 'Not posted')
      : postResult(a) ? h('span.badge', 'Posted')
      : h('span.badge', APPROVAL_STATUS[a.status]));
}

// Categories for finding your way through a long queue (Corey, 12 Dec 2026).
// Each approval belongs to exactly one.
export const CATEGORIES = [
  ['guides', 'Guides', a => a.kind === 'contact' && a.new_contact?.type === 'guide'],
  ['shops', 'Tackle shops', a => a.kind === 'contact' && a.new_contact?.type === 'tackle-shop'],
  ['contacts', 'Other contacts', a => a.kind === 'contact' && !['guide', 'tackle-shop'].includes(a.new_contact?.type)],
  ['posts', 'Posts and content', a => a.kind === 'post' || a.kind === 'content'],
  ['emails', 'Emails and messages', a => a.kind === 'email' || a.kind === 'message'],
  ['invites', 'Invites and shares', a => a.kind === 'calendar' || a.kind === 'drive'],
  ['money', 'Money and store', a => a.kind === 'spend' || a.kind === 'store-change'],
  ['other', 'Other', a => !['contact', 'post', 'content', 'email', 'message', 'calendar', 'drive', 'spend', 'store-change'].includes(a.kind)],
];
export const categoryOf = a => CATEGORIES.find(([, , test]) => test(a))[0];
// Marketing's drafts (posts and content) have their own Approvals tab in
// Marketing (Corey, 14 Dec 2026); the main Approvals screen holds the rest.
export const isMarketing = a => categoryOf(a) === 'posts';
export const MARKETING_APPROVALS = '#/marketing?tab=approvals';
const CAT_LABEL = Object.fromEntries(CATEGORIES.map(([k, l]) => [k, l]));

export function approvalsView(root, ctx) {
  const all = data().approvals;
  const mkt = all.filter(a => isMarketing(a) && a.status === 'awaiting').length;
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Approvals')),
    h('p.small.muted', `Nothing leaves NVR without a yes here. Approved emails are sent, and approved invites and shares are done, at the next run (${RUN_TIMES}).`),
    h('div.list', { style: 'margin-bottom:10px' }, h('a.item', { href: MARKETING_APPROVALS, 'data-marketing-approvals': '' },
      h('div.main', h('div.title', 'Posts and content'), h('div.sub', 'In Marketing, Approvals. Approved posts go to Muse to post.')),
      h(mkt ? 'span.badge.gold' : 'span.badge', String(mkt)))),
    ...approvalsBody(ctx, all.filter(a => !isMarketing(a)), 'approvals'));
  keepCategoryInSight(root);
}

// The Waiting and Decided chips, the category chips and the list, for the
// main Approvals screen and for Marketing's own Approvals tab.
export function approvalsBody(ctx, all, key) {
  const show = ctx.show || 'waiting';
  const waiting = all.filter(a => a.status === 'awaiting').sort((a, b) => (a.drafted_at || a.updated_at).localeCompare(b.drafted_at || b.updated_at));
  const decided = all.filter(a => a.status !== 'awaiting').sort((a, b) => (b.decided_at || b.updated_at).localeCompare(a.decided_at || a.updated_at));
  const inTab = show === 'waiting' ? waiting : decided;
  const counts = Object.fromEntries(CATEGORIES.map(([k]) => [k, inTab.filter(a => categoryOf(a) === k).length]));
  const cat = ctx.cat && counts[ctx.cat] ? ctx.cat : 'all';
  const list = cat === 'all' ? inTab : inTab.filter(a => categoryOf(a) === cat);
  const cats = CATEGORIES.filter(([k]) => counts[k]);
  return [
    h('div.scroll-x', { role: 'group', 'aria-label': 'Which approvals' },
      h('button.chip', { 'aria-pressed': String(show === 'waiting'), onclick: () => ctx.go({ show: 'waiting' }) }, `Waiting ${waiting.length}`),
      h('button.chip', { 'aria-pressed': String(show === 'decided'), onclick: () => ctx.go({ show: 'decided' }) }, `Decided ${decided.length}`)),
    cats.length > 1 ? h('div.scroll-x', { role: 'group', 'aria-label': 'Category', 'data-categories': '', style: 'margin-top:8px' },
      h('button.chip', { 'aria-pressed': String(cat === 'all'), 'data-cat': 'all', onclick: () => ctx.go({ cat: 'all' }) }, `All ${inTab.length}`),
      ...cats.map(([k, label]) =>
        h('button.chip', { 'aria-pressed': String(cat === k), 'data-cat': k, onclick: () => ctx.go({ cat: k }) }, `${label} ${counts[k]}`))) : null,
    h('div', { style: 'height:14px' }),
    list.length ? h('div.list', { 'data-approval-list': key }, ...capped(`${key}:${show}:${cat}`, list.map(approvalRow)))
      : h('p.empty', show === 'waiting' ? 'Nothing is waiting for a decision.' : 'No decisions yet.')];
}

// Keep the chosen category in sight in its sideways-scrolling row.
export function keepCategoryInSight(root) {
  const on = root.querySelector('[data-categories] [aria-pressed="true"]');
  if (on) on.parentNode.scrollLeft = Math.max(0, on.offsetLeft - 16);
}

// Reviewing a queue (Corey, 13 Dec 2026): after a yes, a no or a skip, the
// next draft waiting in the same category opens at once, and the sheet shows
// how far through you are ("12 of 38"). The queue is fixed when you open the
// first one, so the count does not jump as you decide.
const byDrafted = (x, y) => (x.drafted_at || x.updated_at || '').localeCompare(y.drafted_at || y.updated_at || '');
export function reviewRun(a, all = data().approvals) {
  const cat = categoryOf(a);
  return all.filter(x => x.status === 'awaiting' && categoryOf(x) === cat).sort(byDrafted).map(x => x.path);
}
export function nextInRun(run, path, all = data().approvals) {
  const i = run.indexOf(path);
  for (const p of run.slice(i + 1)) { const x = all.find(y => y.path === p); if (x && x.status === 'awaiting') return x; }
  return null;
}
// The owner last chosen for a new contact, remembered on this phone.
const OWNER_KEY = 'nvr.contactOwner';
const lastOwner = () => { try { const v = localStorage.getItem(OWNER_KEY); return ['Corey', 'James'].includes(v) ? v : null; } catch { return null; } };
const rememberOwner = v => { try { localStorage.setItem(OWNER_KEY, v); } catch {} };

export function openApproval(a, opts = {}) {
  const run = a.status === 'awaiting' ? (opts.run || reviewRun(a)) : null;
  sheet(close => {
    const me = data().me;
    // Close, then open the next draft waiting in this category, if any.
    const finish = msg => {
      close();
      const next = run ? nextInRun(run, a.path) : null;
      if (next) { openApproval(next, { run }); if (msg) toast(msg); }
      else if (msg || run) toast([msg, run && run.length > 1 ? `That was the last one in ${CAT_LABEL[categoryOf(a)]}.` : null].filter(Boolean).join(' '));
    };
    const base = strip(a);
    const box = h('div');
    const panelOpen = () => box.isConnected;
    // Lists of parts (a heading and its list) are laid out flat; empty parts are left out.
    const put = (...kids) => box.replaceChildren(...kids.flat(3).filter(k => k != null && k !== false));
    const decide = async (status, extra = {}) => {
      const rec = { ...base, ...extra, status };
      if (status === 'awaiting') { delete rec.decided_by; delete rec.decided_at; delete rec.decision_note; }
      else { rec.decided_by = me; rec.decided_at = nowStamp(); }
      if (status === 'approved' && carriedOut(rec) === 'add') return addContact(rec);
      const verb = { approved: 'Approved', rejected: 'Rejected', awaiting: 'Back to waiting' }[status];
      // The decision only counts for the text on screen: if the draft changed
      // since this was opened, nothing is saved and the owner looks again.
      const errs = await save(a.path, rec, { base, message: `${verb}: ${a.title}`, mustMatch: ['body', 'subject', 'to', 'kind', 'action_tool', 'action_args', 'platform', 'media', 'post_at', 'recipients'] });
      if (errs.length) { toast(errs[0]); return false; }
      const how = carriedOut(rec);
      finish(status === 'approved' ? (how === 'send' ? `Approved. It is sent at the next run (${RUN_TIMES}).` : how === 'do' ? `Approved. It is done at the next run (${RUN_TIMES}).` : how === 'post' ? `Approved. Muse posts it after the next run (${RUN_TIMES}).` : how === 'store' ? 'Approved. Claude Code may prepare it for 24 hours. You publish it yourself.' : isIgMessage(rec) && notMessage(rec.body) ? 'Approved, but its text has notes, so Muse will not be given it: ask Muse to redraft it with the message only.' : isIgMessage(rec) && outboundOn() && (rec.recipients || []).length ? `Approved. It is on Muse's list after the next run (${RUN_TIMES}); Muse sends it only when one of you tells it to send this draft.` : 'Approved. One of you does it by hand.')
        : status === 'rejected' ? 'Rejected' : 'Back to waiting');
      return true;
    };

    // Approving a new contact: the contact and its first log entry are written,
    // then the draft is marked carried out. The owner who approves picks
    // whose contact it is.
    const addContact = async (rec) => {
      const c = rec.new_contact || {};
      const owner = rec._owner; delete rec._owner;
      const id = uniqueContactId(c.name);
      const contact = { name: c.name, type: c.type, owner, stage: STAGES[c.type][0], tags: ['found by research'],
        source: `Public web pages found by an agent; approved by ${me}. Links in the first log entry.` };
      for (const [k] of CONTACT_FIELDS) if (k !== 'name' && c[k]) contact[k] = String(c[k]);
      const log = { date: today(), by: me, kind: 'added', body: [c.fit, '', 'Where the details came from:', ...(rec.sources || []).map(s => `- ${s}`)].filter(x => x != null).join('\n').trim() };
      const st = { updated_by: me, updated_at: nowStamp() };
      const bad = [...validate('contact', { ...contact, ...st }), ...validate('log', { ...log, ...st })];
      if (bad.length) { toast(bad[0]); return false; }
      // The draft is marked first: if the other owner already decided it,
      // this stops here and the contact is not added twice.
      const done = { ...rec, status: 'done', decided_by: me, decided_at: nowStamp(), done_by: me, done_at: nowStamp(), done_note: `Added to the CRM as data/crm/${id}`, contact: id };
      let errs = await save(a.path, done, { base, message: `Approved and added: ${a.title}`, mustMatch: ['body', 'kind', 'new_contact'] });
      if (!errs.length) errs = await save(`data/crm/${id}/contact.md`, contact, { message: `New contact from research: ${c.name}` });
      if (!errs.length) errs = await save(`data/crm/${id}/log/${fileStamp()}-${me.toLowerCase()}.md`, log, { message: `Added ${c.name}` });
      if (errs.length) { toast(errs[0]); return false; }
      rememberOwner(owner);
      finish(`Added to the CRM as ${owner}'s contact.`);
      return true;
    };

    const view = () => {
      const kv = [];
      const add = (k, v) => v && kv.push(h('dt', k), h('dd', v));
      add('Kind', APPROVAL_KINDS[a.kind] || a.kind);
      add('To', a.to);
      add('Subject', a.subject);
      if (a.kind === 'post') { add('Platform', PLATFORMS[a.platform] || a.platform); add('Post at', a.post_at ? when(a.post_at) : 'Any time after approval'); }
      if (a.kind === 'message' && a.platform) add('Platform', PLATFORMS[a.platform] || a.platform);
      if (isIgMessage(a)) {
        const list = a.recipients || [];
        kv.push(h('dt', 'Send to'), h('dd', { 'data-recipients': '' }, list.length
          ? `${list.length} account${list.length === 1 ? '' : 's'}: ${list.map((x, i) => `${i + 1}. ${x}`).join(', ')}`
          : 'No accounts named. Muse sends nothing for this draft; send it by hand, or Edit it to list the accounts.'));
        for (const r of dmResults(a))
          kv.push(h('dt', 'Sent'), h('dd', { 'data-dm-sent': '' }, `By Muse from ${r.account || NVR_INSTAGRAM}, ${when(r.sent_at)}: ${r.sent} sent${r.failed ? `, ${r.failed} not sent (${(r.failures || []).join('; ')})` : ''}`));
      }
      add('Drafted by', `${a.drafted_by === 'Muse' ? 'Muse' : a.drafted_by === 'build session' ? 'Claude Code (a build session)' : `${a.drafted_by} (an NVR agent)`}${a.drafted_at ? ', ' + when(a.drafted_at) : ''}`);
      add('Checked by', a.reviewed_by);
      add('For', a.for);
      add('Edited by', a.edited_by);
      add('Status', APPROVAL_STATUS[a.status] + (a.decided_by ? ` by ${a.decided_by}, ${when(a.decided_at)}` : ''));
      add('Note', a.decision_note);
      if (a.status === 'done') add('Carried out', `${a.done_by || ''} ${when(a.done_at)}`.trim());
      const res = postResult(a);
      if (res) { kv.push(h('dt', 'Posted'), h('dd', { 'data-posted': '' }, `By Muse, ${when(res.posted_at)} · `, ...linked(res.link))); }
      if (postOverdue(a)) kv.push(h('dt', 'Not posted'), h('dd.late', { 'data-overdue': '' }, `Its time (${when(a.post_at)}) has passed and Muse has not recorded posting it. Ask Muse, or undo the decision.`));
      if (res && String(res.caption || '').trim() !== String(a.body || '').trim()) kv.push(h('dt', 'Caption'), h('dd.late', 'What Muse recorded posting differs from what was approved. The daily check lists it.'));
      if (a.status === 'done' && a.done_note) add('What was done', a.done_note);
      const unsent = a.status === 'awaiting' && a.pending && !state().files?.[a.path]?.sha;
      if (unsent) {
        // Reopen with the buttons as soon as it has reached GitHub.
        const stop = onChange(() => {
          if (!panelOpen()) return stop();
          if (!state().files?.[a.path]?.sha) return;
          stop(); const fresh = (data().approvals || []).find(x => x.path === a.path);
          close(); if (fresh) openApproval(fresh);
        });
      }
      const actions = unsent
        ? h('p.small.muted', { 'data-wait-sync': '' }, 'This draft has not reached GitHub yet. Approve it once it has sent (the next time you have signal), so the routines can see it was waiting first.')
        : a.status === 'awaiting'
        ? h('div.stack',
            h('button.primary.big.wide', { type: 'button', onclick: approve }, { send: 'Approve and send', do: 'Approve and do it', add: 'Approve and add to the CRM', post: 'Approve and post', store: 'Approve for Claude to prepare' }[carriedOut(a)] || 'Approve'),
            h('div.row', h('button.big.grow', { type: 'button', onclick: edit }, 'Edit'), h('button.big.grow.danger', { type: 'button', onclick: reject }, 'Reject')),
            run && run.length > 1 && nextInRun(run, a.path) ? h('button.ghost.wide', { type: 'button', 'data-skip': '', onclick: () => finish('') }, 'Skip for now') : null)
        : a.status === 'done' ? null
        : h('button.wide', { type: 'button', onclick: () => decide('awaiting') }, 'Undo the decision');
      const nc = a.kind === 'contact' ? (a.new_contact || {}) : null;
      const pos = run ? run.indexOf(a.path) + 1 : 0;
      put(
        pos && run.length > 1 ? h('p.small.muted', { 'data-progress': '' }, `${CAT_LABEL[categoryOf(a)]}: ${pos} of ${run.length}`) : null,
        h('h3', a.title),
        h('dl.kv.card', ...kv),
        nc ? [h('h2', 'The contact'), h('dl.kv.card', { 'data-new-contact': '' },
          h('dt', 'Type'), h('dd', CONTACT_TYPES[nc.type] || nc.type || ''),
          ...CONTACT_FIELDS.flatMap(([k, l]) => nc[k] ? [h('dt', l), h('dd', String(nc[k]))] : []),
          nc.fit ? [h('dt', 'Why a fit'), h('dd', nc.fit)] : null)] : null,
        a.action_tool ? [h('h2', 'What will be done'),
          h('dl.kv.card', { 'data-action': '' }, ...Object.entries(a.action_args || {}).flatMap(([k, v]) => [h('dt', label(k)), h('dd', show(v))]))] : null,
        carriedOut(a) === 'store' ? [h('h2', 'What will change in the store'),
          h('dl.kv.card', { 'data-store-change': '' },
            h('dt', 'New theme'), h('dd', `${a.store_change.theme_name} (an unpublished copy; the live theme is not touched)`),
            h('dt', 'Files'), h('dd', (a.store_change.files || []).join(', ')),
            a.store_change.page ? [h('dt', 'Hidden page'), h('dd', `${a.store_change.page.title} (/pages/${a.store_change.page.handle}), not visible until you make it so`)] : null,
            h('dt', 'To undo'), h('dd', a.store_change.undo || '')),
          h('p.small.muted', 'Approving lets a Claude Code build session do exactly this, within 24 hours, and nothing else in the store. Nothing is published: you publish the theme yourself in Shopify. The routines never do this.')] : null,
        a.kind === 'post' ? [h('h2', 'Photo or video'), mediaEl(a.media)] : null,
        h('h2', a.kind === 'email' ? 'The email' : a.kind === 'post' ? 'The caption' : a.action_tool || nc ? 'Note from the agent' : 'The draft'),
        h('div.card.note', { 'data-draft': '' }, a.body || '(empty)'),
        (a.sources || []).length ? [h('h2', 'Where the facts came from'), h('ul.small.muted', { 'data-sources': '' }, ...a.sources.map(s => h('li', ...linked(s))))] : null,
        h('div.sheet-actions', actions || h('button.wide', { type: 'button', onclick: close }, 'Close')),
        h('button.ghost.wide', { type: 'button', 'data-draft-feedback': '', onclick: () => { close(); openFeedback({ record: a.path, screen: 'approvals' }); } }, icon('note'), 'Feedback on this draft'));
    };

    const approve = () => {
      if (carriedOut(a) === 'add') return approveContact(base);
      const note = h('input', { placeholder: 'Note (optional)', 'aria-label': 'Note with the approval' });
      put(h('h3', 'Approve this?'),
        h('p', `"${a.title}"`),
        h('p.small.muted', { send: `This email is sent from the NVR mailbox to ${a.to}, exactly as shown, at the next run (${RUN_TIMES}). Until then, Undo the decision stops it.`,
          do: `This is done exactly as shown at the next run (${RUN_TIMES}). Until then, Undo the decision stops it.`,
          post: `This goes on Muse's ready list at the next run (${RUN_TIMES}). Muse posts it to ${PLATFORMS[a.platform] || a.platform} exactly as shown${a.post_at ? `, at ${when(a.post_at)}` : ''}. Until it is posted, Undo the decision stops it.` }[carriedOut(a)]
          || (isIgMessage(a) ? (notMessage(a.body) ? 'Its text has notes that are not part of the message (a "---" line or "not part of the message"), and Muse sends the whole text, so it will not be listed for Muse: ask Muse to redraft it with the message only.'
            : outboundOn() && (a.recipients || []).length
            ? `This records your yes. Muse sends it from ${NVR_INSTAGRAM}, word for word, once to each of the ${a.recipients.length} account${a.recipients.length === 1 ? '' : 's'} listed, but only when one of you tells Muse to send this draft, after it is on Muse's list at the next run (${RUN_TIMES}). Nothing goes out by itself. Until Muse sends it, Undo the decision tells Muse not to: Muse checks before each account.`
            : `This records your yes. ${outboundOn() ? 'It names no accounts, so Muse will not send it' : '"Send approved outbound DMs" is off (More, Muse), so Muse will not send it'}: one of you sends it by hand.`) : '')
          || (carriedOut(a) === 'store' ? 'For the next 24 hours a Claude Code build session may make the unpublished theme and the hidden page listed, and nothing else in the store. The live store does not change: you publish the theme yourself in Shopify. Undo the decision stops it.' : '')
          || 'This records your yes. Nothing is sent, posted, changed or paid by the app or the agents: one of you does it by hand.'),
        note,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: view }, 'Back'),
          h('button.primary.grow', { type: 'button', onclick: () => decide('approved', note.value.trim() ? { decision_note: note.value.trim() } : {}) }, { send: 'Yes, send it', do: 'Yes, do it', post: 'Yes, post it' }[carriedOut(a)] || 'Yes, approve')));
    };

    // A new contact: pick whose contact it is, then it is added at once.
    const approveContact = (rec) => {
      const owner = chipGroup({ Corey: 'Corey', James: 'James' }, lastOwner(), null, { label: 'Whose contact' });
      const err = h('p.field-error', { role: 'alert' });
      put(h('h3', 'Add this contact?'), h('p', `"${rec.new_contact?.name || a.title}"`),
        h('p.small.muted', 'It goes into the CRM now as a Target. The app sends nothing and contacts no one.'),
        h('label', 'Whose contact is it?'), owner.el, err,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: view }, 'Back'),
          h('button.primary.grow', { type: 'button', onclick: async () => {
            if (!owner.value) { err.textContent = 'Choose Corey or James.'; return; }
            await decide('approved', { ...rec, _owner: owner.value });
          } }, 'Yes, add it')));
    };

    const reject = () => {
      const note = h('input', { placeholder: 'Why? (optional, helps the agent redraft)', 'aria-label': 'Reason for rejecting' });
      put(h('h3', 'Reject this?'), h('p', `"${a.title}"`), note,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: view }, 'Back'),
          h('button.primary.grow.danger', { type: 'button', onclick: () => decide('rejected', note.value.trim() ? { decision_note: note.value.trim() } : {}) }, 'Reject')));
    };

    const edit = () => {
      if (a.kind === 'contact') return editContact();
      const email = a.kind === 'email' && !a.action_tool;
      const to = email ? h('input', { type: 'email', value: a.to || '', 'aria-label': 'Send to', autocomplete: 'off' }) : null;
      const subject = a.kind === 'email' ? h('input', { value: a.subject || '', 'aria-label': 'Email subject' }) : null;
      const text = h('textarea', { rows: 12, 'aria-label': a.kind === 'post' ? 'Caption' : 'Draft text' }, a.body || '');
      const postAt = a.kind === 'post' ? h('input', { type: 'datetime-local', value: (a.post_at || '').slice(0, 16), 'aria-label': 'Post at' }) : null;
      const recips = isIgMessage(a) ? h('textarea', { rows: 4, 'aria-label': 'Send to (Instagram accounts)', autocomplete: 'off' }, (a.recipients || []).join('\n')) : null;
      const err = h('p.field-error', { role: 'alert' });
      // An action's details: text, numbers and address lists can be changed
      // here; anything else is shown as it is (the agent redrafts it).
      const args = a.action_args || {};
      const inputs = Object.entries(args).map(([k, v]) => {
        const editable = typeof v === 'string' || typeof v === 'number' || isEmailList(v);
        return { k, v, el: editable ? h('input', { value: Array.isArray(v) ? show(v) : String(v), 'aria-label': label(k) }) : null };
      });
      const readArgs = () => {
        const out = { ...args };
        for (const { k, v, el } of inputs) {
          if (!el) continue;
          const t = el.value.trim();
          if (typeof v === 'number') out[k] = Number(t);
          else if (Array.isArray(v)) {
            const list = t.split(/[,;\s]+/).filter(Boolean);
            out[k] = v.length && typeof v[0] === 'object' ? list.map(e => v.find(x => x.email === e) || { email: e }) : list;
          } else out[k] = t;
        }
        return out;
      };
      const changed = () => {
        const rec = { ...base, body: text.value.trim(), edited_by: me };
        if (to) rec.to = to.value.trim();
        if (subject) { if (subject.value.trim()) rec.subject = subject.value.trim(); else delete rec.subject; }
        if (a.action_tool) rec.action_args = readArgs();
        if (postAt) { if (postAt.value) rec.post_at = withOffset(postAt.value); else delete rec.post_at; }
        if (recips) {
          const list = recips.value.split(/[\s,;]+/).map(x => x.trim()).filter(Boolean).map(x => x.startsWith('@') ? x : `@${x}`);
          if (list.length) rec.recipients = list; else delete rec.recipients;
        }
        return rec;
      };
      put(h('h3', 'Edit the draft'),
        to ? [h('label', 'To'), to, h('p.small.muted', 'Only an address already in the CRM or on the waiting list is sent to.')] : null,
        subject ? [h('label', 'Subject'), subject] : null,
        inputs.length ? [h('h2', 'What will be done'), ...inputs.map(({ k, v, el }) => [h('label', label(k)), el || h('p.small', show(v))])] : null,
        postAt ? [h('label', 'Post at (empty: any time after approval)'), postAt] : null,
        recips ? [h('label', 'Send to: Instagram accounts, one per line, like @name'), recips, h('p.small.muted', 'Muse sends only to the accounts listed here, and only with "Send approved outbound DMs" on.')] : null,
        h('label', a.action_tool ? 'Note' : a.kind === 'post' ? 'Caption' : 'Text'), text, err,
        h('div.sheet-actions.stack',
          h('button.primary.big.wide', { type: 'button', onclick: async () => {
            const { body, edited_by, subject: subj, to: t, action_args, post_at, recipients } = changed();
            const extra = { body, edited_by, subject: subj };
            if (recips) extra.recipients = recipients;
            if (postAt) extra.post_at = post_at;
            if (to) extra.to = t;
            if (a.action_tool) extra.action_args = action_args;
            await decide('approved', extra);
          } }, { send: 'Save and send', do: 'Save and do it', post: 'Save and post' }[carriedOut(a)] || 'Save and approve'),
          h('div.row',
            h('button.grow', { type: 'button', onclick: view }, 'Back'),
            h('button.grow', { type: 'button', onclick: async () => {
              const errs = await save(a.path, { ...changed(), status: 'awaiting' }, { base, message: `Edited draft: ${a.title}` });
              if (errs.length) { err.textContent = errs.join('; '); return; }
              close(); toast('Changes saved; still waiting for a decision');
            } }, 'Save, decide later'))));
    };

    // Edit a proposed contact's details before approving it.
    const editContact = () => {
      const nc = a.new_contact || {};
      const f = Object.fromEntries(CONTACT_FIELDS.map(([k, l]) => [k, h('input', { value: nc[k] || '', 'aria-label': l, autocomplete: 'off' })]));
      const err = h('p.field-error', { role: 'alert' });
      const changed = () => {
        const next = { ...nc };
        for (const [k] of CONTACT_FIELDS) { const v = f[k].value.trim(); if (v) next[k] = v; else delete next[k]; }
        return { ...base, new_contact: next, edited_by: me };
      };
      put(h('h3', 'Edit the contact'),
        ...CONTACT_FIELDS.map(([k, l]) => [h('label', l), f[k]]), err,
        h('div.sheet-actions.stack',
          h('button.primary.big.wide', { type: 'button', onclick: () => {
            const rec = changed();
            if (!rec.new_contact.name) { err.textContent = 'A contact needs a name.'; return; }
            approveContact(rec);
          } }, 'Save and add'),
          h('div.row',
            h('button.grow', { type: 'button', onclick: view }, 'Back'),
            h('button.grow', { type: 'button', onclick: async () => {
              const rec = changed();
              if (!rec.new_contact.name) { err.textContent = 'A contact needs a name.'; return; }
              const errs = await save(a.path, { ...rec, status: 'awaiting' }, { base, message: `Edited draft: ${a.title}` });
              if (errs.length) { err.textContent = errs.join('; '); return; }
              close(); toast('Changes saved; still waiting for a decision');
            } }, 'Save, decide later'))));
    };

    view();
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')), box];
  }, { full: true });
}
