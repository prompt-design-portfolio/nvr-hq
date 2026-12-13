// Tasks: one owner, one date, one status. Ticking the circle marks it done.
import { h, fill, icon, toast, sheet, chipGroup, today, addDays, sundayOf, mondayOf, niceDate, plainDate, nowStamp, fileStamp, capped } from '../util.js';
import { data, save } from '../store.js';
import { TASK_OWNERS, WORKSTREAMS, TASK_STATUS, slugify } from '../schema.js';

const strip = t => { const { path, id, pending, ...rec } = t; return rec; };
// The launch plan's first Monday and last Sunday, read from schedule.yaml.
function planSpan() {
  const st = data().schedule.stages || [];
  if (!st.length) return [null, null];
  return [st[0].from, sundayOf(st[st.length - 1].to)];
}
const inPlan = d => { const [a, b] = planSpan(); return !!(a && b && d >= a && d <= b); };

export function isLate(t) { return t.status !== 'done' && t.due && t.due < today(); }
export const forPerson = (t, who) => who === 'All' || t.owner === who || (t.owner === 'Both' && (who === 'Corey' || who === 'James'));

export async function setStatus(t, status, extra = {}) {
  const base = strip(t);
  const next = { ...base, status, ...extra };
  if (status === 'done') next.done_at = nowStamp(); else delete next.done_at;
  if (status !== 'blocked') delete next.blocked_reason;
  const errs = await save(t.path, next, { base, message: `${TASK_STATUS[status]}: ${t.title}` });
  if (errs.length) { toast(errs[0]); return false; }
  return true;
}

export function taskRow(t, { showOwner = true, takeAs = null } = {}) {
  const done = t.status === 'done';
  const late = isLate(t);
  const tick = h('button.tick', {
    type: 'button', 'aria-pressed': String(done), 'aria-label': done ? `Mark not done: ${t.title}` : `Mark done: ${t.title}`,
    onclick: async e => {
      e.stopPropagation();
      const was = t.status;
      if (await setStatus(t, done ? 'todo' : 'done')) {
        toast(done ? 'Back on the list' : 'Done', { label: 'Undo', run: () => setStatus({ ...t, status: done ? 'done' : 'todo' }, was) });
      }
    },
  });
  const bits = [];
  if (t.due) bits.push(h('span' + (late ? '.late' : ''), late ? `Late · ${niceDate(t.due)}` : niceDate(t.due)));
  if (showOwner || t.owner === 'Unassigned') bits.push(' · ', t.owner === 'Unassigned' ? 'No owner yet' : t.owner);
  if (t.owner === 'Unassigned' && t.plan_lead) bits.push(h('span.muted', ` · plan suggests ${t.plan_lead}`));
  if (t.status === 'blocked') bits.push(' · ', h('span.late', 'Blocked'));
  if (t.status === 'doing') bits.push(' · ', h('span.gold', 'Doing'));
  if (t.pending) bits.push(' · ', h('span.muted', 'waiting to send'));
  return h('div.item' + (done ? '.done' : ''), { 'data-task': t.id },
    tick,
    h('button.main', { type: 'button', onclick: () => openTask(t) },
      h('div.title', t.title), h('div.sub', ...bits)),
    takeAs && t.owner === 'Unassigned' && !done ? h('button.take', { type: 'button', 'aria-label': `Take it: ${t.title}`, onclick: async e => {
      e.stopPropagation();
      const base = strip(t);
      const errs = await save(t.path, { ...base, owner: takeAs }, { base, message: `${takeAs} takes: ${t.title}` });
      if (errs.length) toast(errs[0]);
      else toast(`Yours, ${takeAs}`, { label: 'Undo', run: () => save(t.path, { ...base }, { base: { ...base, owner: takeAs }, message: `Back to no owner: ${t.title}` }) });
    } }, 'Take') : null);
}

// "Take the tasks the plan suggests for me" (Corey, 13 Dec 2026): shows the
// open, unassigned tasks whose plan_lead is this owner, and assigns them only
// when the owner confirms. Nothing else ever sets an owner.
export const suggestedFor = (tasks, me) => tasks.filter(t => t.status !== 'done' && t.owner === 'Unassigned' && t.plan_lead === me)
  .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title));
export function takeSuggested(me) {
  const list = suggestedFor(data().tasks, me);
  if (!list.length) { toast('The plan suggests no unassigned tasks for you.'); return; }
  sheet(close => {
    const err = h('p.field-error', { role: 'alert' });
    const go = async e => {
      e.currentTarget.disabled = true;
      let n = 0;
      for (const t of list) {
        const fresh = data().tasks.find(x => x.path === t.path);
        if (!fresh || fresh.owner !== 'Unassigned') continue; // taken by the other owner meanwhile
        const base = strip(fresh);
        const errs = await save(t.path, { ...base, owner: me }, { base, message: `${me} takes: ${t.title}` });
        if (errs.length) { err.textContent = errs[0]; e.currentTarget.disabled = false; return; }
        n++;
      }
      close(); toast(`You took ${n} task${n === 1 ? '' : 's'}.`);
    };
    return [h('div.grab'), h('h3', `The plan suggests these ${list.length} for you`),
      h('p.small.muted', `Nothing is assigned until you tap the button below. Each becomes yours (${me}).`),
      h('div.list', { 'data-suggested': '' }, ...list.map(t => h('div.item', h('div.main', h('div.title', t.title), h('div.sub', t.due ? niceDate(t.due) : 'No date'))))),
      err,
      h('div.sheet-actions.row',
        h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
        h('button.primary.grow', { type: 'button', 'data-take-all': '', onclick: go }, `Take all ${list.length}`))];
  });
}

export function openTask(t) {
  sheet(close => {
    const base = strip(t);
    let rec = { ...base };
    const reason = h('input', { value: t.blocked_reason || '', placeholder: 'What is it waiting on?' });
    const reasonWrap = h('div' + (t.status === 'blocked' ? '' : '.hidden'), h('label', 'Blocked because'), reason);
    const status = chipGroup(TASK_STATUS, t.status, v => reasonWrap.classList.toggle('hidden', v !== 'blocked'), { label: 'Status' });
    const owner = chipGroup(Object.fromEntries(TASK_OWNERS.map(o => [o, o])), t.owner, null, { label: 'Owner' });
    const due = h('input', { type: 'date', value: t.due || '' });
    const notes = h('textarea', { placeholder: 'Notes' }, t.body || '');
    const err = h('p.field-error', { role: 'alert' });
    return [h('div.grab'), h('h3', t.title),
      h('p.small.muted', WORKSTREAMS[t.workstream] || t.workstream, t.week ? ` · launch plan week of ${plainDate(t.week)}` : '', t.fixed_date ? ' · fixed date' : ''),
      h('label', 'Status'), status.el, reasonWrap,
      h('label', 'Owner'), owner.el,
      t.plan_lead && t.owner === 'Unassigned' ? h('p.small.muted', `The launch plan suggests ${t.plan_lead}.`) : null,
      h('label', 'Due'), due,
      h('label', 'Notes'), notes,
      t.source ? h('p.small.muted', { style: 'margin-top:10px' }, 'Source: ', t.source) : null,
      h('p.small.muted', `Last changed by ${t.updated_by}, ${niceDate(t.updated_at)}`),
      err,
      h('div.sheet-actions.row',
        h('button.grow', { type: 'button', onclick: close }, 'Cancel'),
        h('button.primary.grow', { type: 'button', onclick: async () => {
          rec = { ...base, status: status.value, owner: owner.value, due: due.value || undefined, body: notes.value.trim() };
          if (status.value === 'blocked') rec.blocked_reason = reason.value.trim(); else delete rec.blocked_reason;
          if (status.value === 'done' && base.status !== 'done') rec.done_at = nowStamp();
          if (status.value !== 'done') delete rec.done_at;
          if (rec.due && inPlan(rec.due) && !base.week) rec.week = mondayOf(rec.due);
          const errs = await save(t.path, rec, { base, message: `Update task: ${t.title}` });
          if (errs.length) { err.textContent = errs.join('; '); return; }
          close(); toast('Saved');
        } }, 'Save'))];
  });
}

export function newTask(me, preset = {}) {
  sheet(close => {
    const title = h('input', { placeholder: 'What needs doing?', autofocus: true, 'aria-label': 'Task', value: preset.title || '' });
    const owner = chipGroup(Object.fromEntries(TASK_OWNERS.map(o => [o, o])), preset.owner || me, null, { label: 'Owner' });
    const t = today();
    const dueOpts = { [t]: 'Today', [addDays(t, 1)]: 'Tomorrow', [sundayOf(t)]: 'This week', [addDays(sundayOf(t), 7)]: 'Next week', pick: 'Pick a date' };
    const picker = h('input.hidden', { type: 'date', 'aria-label': 'Due date' });
    const due = chipGroup(dueOpts, preset.due || null, v => picker.classList.toggle('hidden', v !== 'pick'), { allowNone: true, label: 'Due' });
    const ws = h('select', { 'aria-label': 'Workstream' }, ...Object.entries(WORKSTREAMS).map(([k, v]) => h('option', { value: k, selected: k === (preset.workstream || 'other') }, v)));
    const err = h('p.field-error', { role: 'alert' });
    const go = async () => {
      if (!title.value.trim()) { err.textContent = 'Give the task a name.'; title.focus(); return; }
      let d = due.value === 'pick' ? picker.value : due.value;
      const rec = { title: title.value.trim(), owner: owner.value, status: 'todo', workstream: ws.value };
      if (d) { rec.due = d; if (inPlan(d)) rec.week = mondayOf(d); }
      if (preset.contact) rec.contact = preset.contact;
      const path = `data/tasks/${fileStamp()}-${slugify(rec.title).slice(0, 40)}.md`;
      const errs = await save(path, rec, { message: `New task for ${rec.owner}: ${rec.title}` });
      if (errs.length) { err.textContent = errs.join('; '); return; }
      close(); toast('Task added');
    };
    return [h('div.grab'), h('h3', 'New task'),
      h('form', { onsubmit: e => { e.preventDefault(); go(); } },
        h('label', 'Task'), title, h('label', 'Owner'), owner.el, h('label', 'Due'), due.el, picker,
        h('label', 'Workstream (optional)'), ws, err,
        h('div.sheet-actions', h('button.primary.big.wide', { type: 'submit' }, 'Add task')))];
  });
}

export function tasksView(root, ctx) {
  const d = data();
  const who = ctx.filter || ctx.me;
  const showDone = ctx.showDone;
  const list = d.tasks.filter(t => who === 'Unassigned' ? t.owner === 'Unassigned' : forPerson(t, who));
  const t = today(), sun = sundayOf(t);
  const open = list.filter(x => x.status !== 'done').sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title));
  const groups = [
    ['Late', open.filter(x => x.due && x.due < t)],
    ['This week', open.filter(x => x.due && x.due >= t && x.due <= sun)],
    ['Next week', open.filter(x => x.due && x.due > sun && x.due <= addDays(sun, 7))],
    ['Later', open.filter(x => x.due && x.due > addDays(sun, 7))],
    ['No date', open.filter(x => !x.due)],
  ];
  if (showDone) groups.push(['Done', list.filter(x => x.status === 'done').sort((a, b) => (b.done_at || '').localeCompare(a.done_at || ''))]);
  const filters = ['Corey', 'James', 'Unassigned', 'All'];
  fill(root, 
    h('div.topbar', h('h1', 'Tasks'), h('button.primary', { onclick: () => newTask(ctx.me) }, icon('plus'), 'Task')),
    h('div.scroll-x', { role: 'group', 'aria-label': 'Whose tasks' }, ...filters.map(f => h('button.chip', { 'aria-pressed': String(f === who), onclick: () => ctx.go({ filter: f }) }, f === ctx.me ? `Mine (${f})` : f)),
      h('button.chip', { 'aria-pressed': String(!!showDone), onclick: () => ctx.go({ showDone: !showDone }) }, 'Show done')),
    ...groups.filter(([, items]) => items.length).map(([name, items]) => [
      h('h2', `${name} · ${items.length}`), h('div.list', ...capped(`tasks:${name}`, items.map(x => taskRow(x, { showOwner: who !== ctx.me, takeAs: ctx.me }))))]),
    open.length ? null : h('p.empty', 'Nothing open here.'),
    (n => n && (who === 'Unassigned' || who === ctx.me) ? h('button.wide', { style: 'margin-top:18px', 'data-take-suggested': '', onclick: () => takeSuggested(ctx.me) }, `Take the tasks the plan suggests for me (${n})`) : null)(suggestedFor(d.tasks, ctx.me).length),
    who !== 'Unassigned' && who !== 'All' ? (n => n ? h('button.wide', { style: 'margin-top:18px', 'data-unowned': '', onclick: () => ctx.go({ filter: 'Unassigned' }) }, `${n} task${n > 1 ? 's have' : ' has'} no owner yet: take yours`) : null)(d.tasks.filter(x => x.status !== 'done' && x.owner === 'Unassigned').length) : null,
  );
}
