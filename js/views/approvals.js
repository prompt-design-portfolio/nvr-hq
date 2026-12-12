// Approvals: every draft that would leave the company (an email, a post, a
// store change, spending) waits here for an owner's yes or no.
//
// Approving only records the decision in the draft's file. This app has no
// way to send an email, publish a post, change the store or spend money, and
// none must ever be added here. In Phase 3 an agent acts on approved items:
// an approved email becomes a draft in the NVR mailbox that an owner still sends by hand.
import { h, fill, icon, toast, sheet, niceDate, nowStamp } from '../util.js';
import { data, save } from '../store.js';
import { APPROVAL_KINDS, APPROVAL_STATUS, validate } from '../schema.js';

const strip = r => { const { path, id, pending, ...rec } = r; return rec; };
const forMe = (a, me) => !a.for || a.for === me || a.for === 'Both' || a.for === 'Unassigned';
const when = s => s ? `${niceDate(s)} ${s.slice(11, 16)}` : '';

export function awaitingFor(me) {
  return data().approvals.filter(a => a.status === 'awaiting' && forMe(a, me))
    .sort((a, b) => (a.drafted_at || a.updated_at).localeCompare(b.drafted_at || b.updated_at));
}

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
      : invalid(a) ? h('span.badge.late', 'Needs fixing') : h('span.badge', APPROVAL_STATUS[a.status]));
}

export function approvalsView(root, ctx) {
  const all = data().approvals;
  const show = ctx.show || 'waiting';
  const waiting = all.filter(a => a.status === 'awaiting').sort((a, b) => (a.drafted_at || a.updated_at).localeCompare(b.drafted_at || b.updated_at));
  const decided = all.filter(a => a.status !== 'awaiting').sort((a, b) => (b.decided_at || b.updated_at).localeCompare(a.decided_at || a.updated_at));
  const list = show === 'waiting' ? waiting : decided;
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Approvals')),
    h('p.small.muted', 'Nothing leaves NVR without a yes here. Approving never sends anything by itself.'),
    h('div.scroll-x', { role: 'group', 'aria-label': 'Which approvals' },
      h('button.chip', { 'aria-pressed': String(show === 'waiting'), onclick: () => ctx.go({ show: 'waiting' }) }, `Waiting ${waiting.length}`),
      h('button.chip', { 'aria-pressed': String(show === 'decided'), onclick: () => ctx.go({ show: 'decided' }) }, `Decided ${decided.length}`)),
    h('div', { style: 'height:14px' }),
    list.length ? h('div.list', ...list.map(approvalRow))
      : h('p.empty', show === 'waiting' ? 'Nothing is waiting for a decision.' : 'No decisions yet.'));
}

export function openApproval(a) {
  sheet(close => {
    const me = data().me;
    const base = strip(a);
    const box = h('div');
    const decide = async (status, extra = {}) => {
      const rec = { ...base, ...extra, status };
      if (status === 'awaiting') { delete rec.decided_by; delete rec.decided_at; delete rec.decision_note; }
      else { rec.decided_by = me; rec.decided_at = nowStamp(); }
      const verb = { approved: 'Approved', rejected: 'Rejected', awaiting: 'Back to waiting' }[status];
      // The decision only counts for the text on screen: if the draft changed
      // since this was opened, nothing is saved and the owner looks again.
      const errs = await save(a.path, rec, { base, message: `${verb}: ${a.title}`, mustMatch: ['body', 'subject', 'to', 'kind'] });
      if (errs.length) { toast(errs[0]); return false; }
      close();
      toast(status === 'approved' ? 'Approved. Nothing has been sent.' : status === 'rejected' ? 'Rejected' : 'Back to waiting');
      return true;
    };

    const view = () => {
      const kv = [];
      const add = (k, v) => v && kv.push(h('dt', k), h('dd', v));
      add('Kind', APPROVAL_KINDS[a.kind] || a.kind);
      add('To', a.to);
      add('Subject', a.subject);
      add('Drafted by', `${a.drafted_by}${a.drafted_at ? ', ' + when(a.drafted_at) : ''}`);
      add('Checked by', a.reviewed_by);
      add('For', a.for);
      add('Edited by', a.edited_by);
      add('Status', APPROVAL_STATUS[a.status] + (a.decided_by ? ` by ${a.decided_by}, ${when(a.decided_at)}` : ''));
      add('Note', a.decision_note);
      if (a.status === 'done') add('Carried out', `${a.done_by || ''} ${when(a.done_at)}`.trim());
      if (a.status === 'done' && a.done_note) add('What was done', a.done_note);
      const actions = a.status === 'awaiting'
        ? h('div.stack',
            h('button.primary.big.wide', { type: 'button', onclick: approve }, 'Approve'),
            h('div.row', h('button.big.grow', { type: 'button', onclick: edit }, 'Edit'), h('button.big.grow.danger', { type: 'button', onclick: reject }, 'Reject')))
        : a.status === 'done' ? null
        : h('button.wide', { type: 'button', onclick: () => decide('awaiting') }, 'Undo the decision');
      box.replaceChildren(
        h('h3', a.title),
        h('dl.kv.card', ...kv),
        h('h2', a.kind === 'email' ? 'The email' : 'The draft'),
        h('div.card.note', { 'data-draft': '' }, a.body || '(empty)'),
        (a.sources || []).length ? [h('h2', 'Where the facts came from'), h('ul.small.muted', ...a.sources.map(s => h('li', s)))] : null,
        h('div.sheet-actions', actions || h('button.wide', { type: 'button', onclick: close }, 'Close')));
    };

    const approve = () => {
      const note = h('input', { placeholder: 'Note (optional)', 'aria-label': 'Note with the approval' });
      box.replaceChildren(h('h3', 'Approve this?'),
        h('p', `"${a.title}"`),
        h('p.small.muted', a.kind === 'email'
          ? 'This records your yes. Nothing is sent by the app. Once the agents are running, an approved email becomes a draft in the NVR mailbox and one of you presses send.'
          : 'This records your yes. Nothing is sent, posted, changed or paid by the app.'),
        note,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: view }, 'Back'),
          h('button.primary.grow', { type: 'button', onclick: () => decide('approved', note.value.trim() ? { decision_note: note.value.trim() } : {}) }, 'Yes, approve')));
    };

    const reject = () => {
      const note = h('input', { placeholder: 'Why? (optional, helps the agent redraft)', 'aria-label': 'Reason for rejecting' });
      box.replaceChildren(h('h3', 'Reject this?'), h('p', `"${a.title}"`), note,
        h('div.sheet-actions.row',
          h('button.grow', { type: 'button', onclick: view }, 'Back'),
          h('button.primary.grow.danger', { type: 'button', onclick: () => decide('rejected', note.value.trim() ? { decision_note: note.value.trim() } : {}) }, 'Reject')));
    };

    const edit = () => {
      const subject = a.kind === 'email' ? h('input', { value: a.subject || '', 'aria-label': 'Email subject' }) : null;
      const text = h('textarea', { rows: 12, 'aria-label': 'Draft text' }, a.body || '');
      const err = h('p.field-error', { role: 'alert' });
      const changed = () => {
        const rec = { ...base, body: text.value.trim(), edited_by: me };
        if (subject) { if (subject.value.trim()) rec.subject = subject.value.trim(); else delete rec.subject; }
        return rec;
      };
      box.replaceChildren(h('h3', 'Edit the draft'),
        subject ? [h('label', 'Subject'), subject] : null,
        h('label', 'Text'), text, err,
        h('div.sheet-actions.stack',
          h('button.primary.big.wide', { type: 'button', onclick: async () => {
            const { body, edited_by, subject: subj } = changed();
            await decide('approved', { body, edited_by, subject: subj });
          } }, 'Save and approve'),
          h('div.row',
            h('button.grow', { type: 'button', onclick: view }, 'Back'),
            h('button.grow', { type: 'button', onclick: async () => {
              const errs = await save(a.path, { ...changed(), status: 'awaiting' }, { base, message: `Edited draft: ${a.title}` });
              if (errs.length) { err.textContent = errs.join('; '); return; }
              close(); toast('Changes saved; still waiting for a decision');
            } }, 'Save, decide later'))));
    };

    view();
    return [h('div.row', h('div.grow'), h('button.ghost', { type: 'button', onclick: close, 'aria-label': 'Close' }, 'Close')), box];
  }, { full: true });
}
