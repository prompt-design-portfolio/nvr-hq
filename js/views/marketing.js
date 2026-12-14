// Marketing (Corey, 12 Dec 2026), More, Marketing: the content calendar,
// posts with Muse's figures, ideas, footage, and Muse's switches. Everything
// lives in data/social/ and works offline like the rest of the hub. Nothing
// here posts anything: a post goes up only through Approvals.
import { h, fill, icon, toast, sheet, nowStamp, fileStamp, niceDate, plainDate, longDate, today, addDays, mondayOf, chipGroup, capped, shrink } from '../util.js';
import { data, save, state, photoUrl, fileUrl } from '../store.js';
import { PLATFORMS } from '../schema.js';
import { calendarItems, itemsOn, stageOn, postsWithFigures, topPosts, footage, markPath, FIGURES, STATUS, isVideo, researchReports, RESEARCH_NOTE } from '../marketing-core.js';
import { renderMarkdown } from '../markdown.js';
import { museSwitches } from './muse.js';
import { currentStatus } from './status.js';
import { openApproval, approvalsBody, keepCategoryInSight, isMarketing, MARKETING_APPROVALS } from './approvals.js';

const TABS = { calendar: 'Calendar', approvals: 'Approvals', posts: 'Posts', ideas: 'Ideas', footage: 'Footage', research: 'Research', muse: 'Muse' };
const KIND_LABEL = { post: null, idea: 'Idea', drop: 'Drop', early: 'Early access', fixed: 'Fixed date' };
const BADGE = { idea: 'badge', awaiting: 'badge.gold', approved: 'badge.gold', posted: 'badge.ok' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtNum = v => typeof v === 'number' ? v.toLocaleString('en-US') : 'missing';
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'idea';
const strip = r => r ? (({ path: _p, id: _i, pending: _x, ...f }) => f)(r) : null;

// A date and time typed on this phone, with this phone's offset.
function withOffset(local) {
  const d = new Date(local);
  const off = -d.getTimezoneOffset(), a = Math.abs(off);
  return `${local.length === 16 ? local + ':00' : local}${off < 0 ? '-' : '+'}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}

export function marketingView(root, ctx) {
  const tab = TABS[ctx.tab] ? ctx.tab : 'calendar';
  const d = data();
  const body = { calendar: calendarTab, approvals: approvalsTab, posts: postsTab, ideas: ideasTab, footage: footageTab, research: researchTab, muse: museTab }[tab](d, ctx);
  fill(root,
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Marketing')),
    h('div.chips', { role: 'tablist', 'aria-label': 'Marketing', 'data-tabs': '' }, ...Object.entries(TABS).map(([k, label]) =>
      h('button.chip', { type: 'button', role: 'tab', 'aria-pressed': String(k === tab), 'aria-selected': String(k === tab), 'data-tab': k, onclick: () => ctx.go({ tab: k }) }, label))),
    ...body);
  if (tab === 'approvals') keepCategoryInSight(root);
}

// ---- Approvals (Corey, 14 Dec 2026) ----------------------------------------------
// Posts and content drafts, from Muse and the agents, waiting for a yes or no.
// The same list, buttons and rules as the main Approvals screen.
function approvalsTab(d, ctx) {
  return [h('p.small.muted', { style: 'margin-top:10px' }, 'Posts and content waiting for a yes or no. Approved posts go to Muse to post, exactly as approved. Emails, contacts and the rest are in More, Approvals.'),
    ...approvalsBody(ctx, (d.approvals || []).filter(isMarketing), 'marketing')];
}

// ---- Calendar -----------------------------------------------------------------
function itemRow(i) {
  const label = i.kind === 'post' ? STATUS[i.status] : KIND_LABEL[i.kind];
  const open = () => {
    if (i.kind === 'post') { const a = data().approvals.find(x => x.path === i.ref); if (a) openApproval(a); }
    else if (i.kind === 'idea') { const x = data().ideas.find(y => y.path === i.ref); if (x) openIdea(x); }
    else if (i.kind === 'drop' || i.kind === 'early') location.hash = '#/drops';
  };
  return h('button.cal-item', { type: 'button', 'data-cal-item': i.kind, 'data-status': i.status || i.kind, onclick: open },
    h('span.cal-title', i.title), label ? h(`span.${BADGE[i.status] || 'badge'}`, label) : null);
}

function daySheet(date) {
  sheet(close => {
    const { items } = calendarItems(data());
    const here = itemsOn(items, date);
    const st = stageOn(data().schedule, date);
    return [h('div.grab'), h('h3', longDate(date)),
      st ? h('p.small.muted', `Launch plan stage: ${st.name}, "${st.message}"`) : null,
      here.length ? h('div.cal-day-items', ...here.map(itemRow)) : h('p.empty', 'Nothing on this day yet.'),
      h('div.sheet-actions.row', h('button.primary.big.grow', { type: 'button', 'data-add-idea-day': date, onclick: () => { close(); addIdea({ date }); } }, icon('plus'), 'Add an idea for this day'))];
  });
}

function calendarTab(d, ctx) {
  const mode = ctx.mode === 'month' ? 'month' : 'week';
  const t = today();
  const anchor = ctx.anchor || t;
  const { items, undated } = calendarItems(d);
  const mondays = [];
  let title;
  if (mode === 'week') {
    const m = mondayOf(anchor); mondays.push(m);
    title = `Week of ${plainDate(m)}`;
  } else {
    const first = anchor.slice(0, 8) + '01';
    title = `${MONTHS[Number(first.slice(5, 7)) - 1]} ${first.slice(0, 4)}`;
    for (let m = mondayOf(first); m.slice(0, 7) <= first.slice(0, 7); m = addDays(m, 7)) mondays.push(m);
  }
  const step = dir => ctx.go({ anchor: mode === 'week' ? addDays(mondayOf(anchor), 7 * dir) : (() => { const [y, mo] = anchor.split('-').map(Number); const n = new Date(Date.UTC(y, mo - 1 + dir, 1)); return n.toISOString().slice(0, 10); })() });
  const nav = h('div.row.cal-nav',
    h('button.ghost', { type: 'button', 'aria-label': mode === 'week' ? 'Previous week' : 'Previous month', onclick: () => step(-1) }, '‹'),
    h('strong.grow', { 'data-cal-title': '' }, title),
    h('button.ghost', { type: 'button', 'aria-label': mode === 'week' ? 'Next week' : 'Next month', onclick: () => step(1) }, '›'),
    anchor !== t ? h('button.ghost', { type: 'button', onclick: () => ctx.go({ anchor: t }) }, 'Today') : null);
  const modes = chipGroup({ week: 'Week', month: 'Month' }, mode, v => ctx.go({ mode: v }), { label: 'Calendar view' });

  // The launch plan stage for each week shown.
  const stageLine = m => { const s = stageOn(d.schedule, m) || stageOn(d.schedule, addDays(m, 6)); return s ? `${s.name}: "${s.message}"` : null; };
  let grid;
  if (mode === 'week') {
    const m = mondays[0];
    grid = h('div.cal-week', { 'data-cal': 'week' },
      stageLine(m) ? h('p.small.muted', { 'data-stage': '' }, `Launch plan: ${stageLine(m)}`) : null,
      ...[0, 1, 2, 3, 4, 5, 6].map(k => {
        const day = addDays(m, k);
        const here = itemsOn(items, day);
        return h('div.cal-row', { 'data-day': day, class: day === t ? 'today' : '' },
          h('button.cal-date', { type: 'button', 'aria-label': `${longDate(day)}: ${here.length ? `${here.length} item${here.length > 1 ? 's' : ''}` : 'nothing yet'}. Tap to add an idea.`, onclick: () => daySheet(day) },
            h('span.dow', longDate(day).split(' ')[0].slice(0, 3)), h('span.dnum', String(Number(day.slice(8))))),
          h('div.cal-items', ...here.map(itemRow), here.length ? null : h('button.ghost.small.cal-add', { type: 'button', onclick: () => addIdea({ date: day }) }, '+ Idea')));
      }));
  } else {
    const month = anchor.slice(0, 7);
    grid = h('div', { 'data-cal': 'month' },
      ...[...new Set(mondays.map(stageLine).filter(Boolean))].map(s => h('p.small.muted', { 'data-stage': '' }, `Launch plan: ${s}`)),
      h('div.cal-month', h('div.cal-head', ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => h('span', x))),
        ...mondays.flatMap(m => [0, 1, 2, 3, 4, 5, 6].map(k => {
          const day = addDays(m, k);
          const here = itemsOn(items, day);
          const out = day.slice(0, 7) !== month;
          return h('button.cal-cell', { type: 'button', 'data-day': day, class: [out ? 'out' : '', day === t ? 'today' : ''].join(' ').trim(),
            'aria-label': `${longDate(day)}: ${here.length} item${here.length === 1 ? '' : 's'}`, onclick: () => daySheet(day) },
            h('span.dnum', String(Number(day.slice(8)))),
            h('span.dots', ...here.slice(0, 4).map(i => h('span.dot', { 'data-k': i.kind === 'post' ? i.status : i.kind }))));
        }))),
      h('p.small.muted', 'Dots: gold for a post, white for an idea, grey for drops and fixed dates. Tap a day to see it or add an idea.'));
  }
  return [h('div.row', { style: 'align-items:center;gap:8px;margin-top:10px' }, modes.el, h('button.primary', { type: 'button', style: 'margin-left:auto', onclick: () => addIdea({}) }, icon('plus'), 'Idea')),
    nav, grid,
    ...(undated.length ? [h('h2', `No date yet · ${undated.length}`), h('div.list', ...capped('mkt:undated', undated.map(i => h('div.item', itemRow(i)))))] : [])];
}

// ---- Posts ----------------------------------------------------------------------
function postCard(p) {
  return h('div.card', { 'data-post': p.result.path },
    h('div.row', h('strong.grow', p.title), p.approved ? h('span.badge.ok', 'Posted') : h('span.badge.late', { 'data-unapproved': '' }, 'Posted without approval')),
    p.approved ? null : h('p.small.late', 'No owner approved this post. The daily Muse check lists it; ask Muse why and take it down if it should not be up.'),
    h('p.small.muted', `${PLATFORMS[p.result.platform] || p.result.platform}, ${niceDate(p.result.posted_at, true)} ${String(p.result.posted_at).slice(11, 16)}`),
    h('dl.kv.figs', ...FIGURES.flatMap(k => [h('dt', k[0].toUpperCase() + k.slice(1)), h(typeof p.figures[k] === 'number' ? 'dd' : 'dd.muted', { 'data-fig': k }, fmtNum(p.figures[k]))])),
    h('p.small.muted', p.asOf ? `Figures as of ${niceDate(p.asOf)}, from ${p.source}.` : 'No figures from Muse yet.'),
    /^https:\/\//.test(p.result.link || '') ? h('a.btn', { href: p.result.link, target: '_blank', rel: 'noopener' }, 'Open the post') : null);
}

function postsTab(d, ctx) {
  const posts = postsWithFigures(d);
  const view = ctx.pview === 'top' ? 'top' : 'newest';
  const by = FIGURES.includes(ctx.pby) ? ctx.pby : 'reach';
  const chips = chipGroup({ newest: 'Newest', top: 'Top posts' }, view, v => ctx.go({ pview: v }), { label: 'Posts' });
  if (!posts.length) return [h('div', { style: 'margin-top:10px' }, chips.el), h('p.empty', 'Nothing posted yet. When Muse posts something you approved, it shows here with its link and figures.')];
  if (view === 'newest') return [h('div', { style: 'margin-top:10px' }, chips.el), h('div', { 'data-posts': 'newest' }, ...capped('mkt:posts', posts.map(postCard)))];
  const { ranked, missing } = topPosts(posts, by);
  return [h('div', { style: 'margin-top:10px' }, chips.el),
    h('label', 'Rank by'), chipGroup(Object.fromEntries(FIGURES.map(k => [k, k[0].toUpperCase() + k.slice(1)])), by, v => ctx.go({ pby: v }), { label: 'Rank by' }).el,
    h('div', { 'data-posts': 'top' }, ...ranked.map(postCard)),
    missing.length ? [h('h2', `No ${by} figure yet · ${missing.length}`), h('p.small.muted', 'Not ranked: Muse has not reported this figure for them.'), ...missing.map(postCard)] : null];
}

// ---- Ideas ----------------------------------------------------------------------
export function addIdea({ date = '' } = {}) {
  const me = data().me;
  sheet(close => {
    const title = h('input', { type: 'text', placeholder: 'The idea in a few words', 'aria-label': 'Idea', autofocus: true });
    const note = h('textarea', { rows: 4, placeholder: 'More detail (optional). Tap the mic on your keyboard to talk.', 'aria-label': 'Note' });
    const when = h('input', { type: 'date', value: date, 'aria-label': 'For the day (optional)' });
    const platform = chipGroup(PLATFORMS, null, null, { allowNone: true, label: 'Platform' });
    let photo = null;
    const preview = h('div');
    const file = h('input.sr', { type: 'file', accept: 'image/*', 'aria-label': 'Add a photo', onchange: async e => {
      const f = e.target.files[0]; if (!f) return;
      try { photo = await shrink(f); preview.replaceChildren(h('img.photo-thumb', { src: `data:image/jpeg;base64,${photo}`, alt: 'Photo for the idea' })); }
      catch { preview.replaceChildren(h('p.field-error', 'That photo could not be read. Try another.')); }
    } });
    const err = h('p.field-error', { role: 'alert' });
    const btn = h('button.primary.big.grow', { type: 'button', 'data-save-idea': '', onclick: async () => {
      if (!title.value.trim()) { err.textContent = 'Write the idea first.'; return; }
      btn.disabled = true;
      const stamp = `${fileStamp()}-${me.toLowerCase()}`;
      const rec = { title: title.value.trim(), by: me, status: 'idea', ...(when.value ? { date: when.value } : {}), ...(platform.value ? { platform: platform.value } : {}),
        updated_by: me, updated_at: nowStamp(), body: note.value.trim() };
      let ph = null;
      if (photo) { rec.photo = `data/social/media/ideas/${stamp}.jpg`; ph = { path: rec.photo, b64: photo }; }
      const errs = await save(`data/social/ideas/${stamp}.md`, rec, { message: 'Marketing idea', photo: ph });
      if (errs.length) { err.textContent = errs.join('; '); btn.disabled = false; return; }
      close();
      toast(state().error === 'offline' ? 'Idea saved on this phone; it will send when you have signal.' : 'Idea saved');
    } }, 'Save idea');
    return [h('div.grab'), h('h3', 'New idea'), title, note, h('label', 'For the day (optional)'), when, h('label', 'Platform (optional)'), platform.el, preview, err,
      h('div.sheet-actions.row', h('label.btn', { style: 'margin:0;color:var(--white)' }, icon('camera'), 'Photo', file), btn)];
  });
}

function photoImg(path, alt) {
  const img = h('img.photo-thumb', { alt, loading: 'lazy' });
  photoUrl(path).then(u => { if (u) img.src = u; }).catch(() => {});
  return img;
}

function openIdea(i) {
  sheet(close => [h('div.grab'), h('h3', i.title),
    h('p.small.muted', [`By ${i.by}`, i.date ? `for ${niceDate(i.date, true)}` : null, i.platform ? PLATFORMS[i.platform] : null, i.status !== 'idea' ? `(${i.status === 'drafted' ? 'turned into a draft' : 'dropped'})` : null].filter(Boolean).join(', ')),
    i.body ? h('p', i.body) : null,
    i.photo && !isVideo(i.photo) ? photoImg(i.photo, 'Photo for the idea') : null,
    i.status === 'idea' ? h('div.sheet-actions.row',
      h('button.grow', { type: 'button', onclick: async () => {
        const errs = await save(i.path, { ...strip(i), status: 'dropped', updated_by: data().me, updated_at: nowStamp() }, { base: strip(i), message: 'Marketing idea dropped' });
        if (errs.length) { toast(errs[0]); return; }
        close(); toast('Idea dropped');
      } }, 'Drop it'),
      h('button.primary.grow', { type: 'button', 'data-make-draft': '', onclick: () => { close(); makeDraft(i); } }, 'Turn into a draft'))
      : i.draft ? h('p.small', 'Its draft is in Approvals.') : null]);
}

// An idea becomes a post draft in Approvals, waiting for a yes like any other.
function makeDraft(i) {
  const me = data().me;
  const shots = footage(Object.keys(state().paths || {}), data());
  sheet(close => {
    const caption = h('textarea', { rows: 6, 'aria-label': 'Caption' }, [i.title, i.body].filter(Boolean).join('\n\n'));
    // Muse posts to Instagram only for now (no Facebook page: docs/muse.md).
    const platform = chipGroup({ instagram: PLATFORMS.instagram }, 'instagram', null, { label: 'Platform' });
    // A post's media must be in data/social/ or data/captures/ (the post
    // check in schema.js); imports stay out of the picker.
    const postable = f => /^data\/(social|captures)\//.test(f);
    const media = h('select', { 'aria-label': 'Photo or video' },
      h('option', { value: '' }, 'No photo or video'),
      ...(i.photo && postable(i.photo) ? [h('option', { value: i.photo, selected: true }, 'The idea\'s photo')] : []),
      ...shots.filter(f => f.path !== i.photo && postable(f.path)).map(f => h('option', { value: f.path }, `${f.used ? '(used) ' : ''}${f.name} · ${f.from}`)));
    const at = h('input', { type: 'datetime-local', value: i.date && i.date > today() ? `${i.date}T12:00` : '', 'aria-label': 'Post at (optional)' });
    const err = h('p.field-error', { role: 'alert' });
    const path = `data/approvals/${fileStamp()}-post-${slug(i.title)}.md`;
    let saved = false;
    const btn = h('button.primary.big.grow', { type: 'button', 'data-save-draft': '', onclick: async () => {
      const body = caption.value.trim();
      if (!body) { err.textContent = 'Write the caption first.'; return; }
      if (platform.value === 'instagram' && !media.value) { err.textContent = 'Instagram needs a photo or video: pick one.'; return; }
      btn.disabled = true;
      const rec = { title: i.title, kind: 'post', to: `NVR ${PLATFORMS[platform.value]}`, platform: platform.value,
        ...(media.value ? { media: [media.value] } : {}), ...(at.value ? { post_at: withOffset(at.value) } : {}),
        drafted_by: me, drafted_at: nowStamp(), for: 'Both', status: 'awaiting', sources: [i.path], updated_by: me, updated_at: nowStamp(), body };
      let errs = saved ? [] : await save(path, rec, { message: `Approval: ${rec.title}` });
      if (!errs.length) saved = true;
      if (!errs.length) errs = await save(i.path, { ...strip(i), status: 'drafted', draft: path, updated_by: me, updated_at: nowStamp() }, { base: strip(i), message: 'Marketing idea turned into a draft' });
      if (errs.length) { err.textContent = errs.join('; '); btn.disabled = false; return; }
      close(); toast('Sent to Approvals. Nothing is posted until one of you approves it.');
    } }, 'Send to Approvals');
    return [h('div.grab'), h('h3', 'Post draft'),
      h('label', 'Caption, word for word'), caption,
      h('label', 'Platform'), platform.el,
      h('label', 'Photo or video'), media,
      h('label', 'Post at (optional)'), at,
      h('p.small.muted', 'It goes to Approvals. Muse posts it only after one of you taps Approve and post.'),
      err, h('div.sheet-actions.row', btn)];
  });
}

function ideasTab(d, ctx) {
  const show = ctx.ishow === 'done' ? 'done' : 'open';
  const all = [...(d.ideas || [])].sort((a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')) || String(b.updated_at).localeCompare(String(a.updated_at)));
  const list = all.filter(i => show === 'open' ? i.status === 'idea' : i.status !== 'idea');
  const row = i => h('button.item', { type: 'button', 'data-idea': i.path, onclick: () => openIdea(i) },
    h('div.main', h('div.title', i.title), h('div.sub', [i.by === 'Muse' ? 'From Muse' : `From ${i.by}`, i.date ? niceDate(i.date, true) : 'No date', i.photo ? 'Photo' : null, i.pending ? 'Waiting to send' : null].filter(Boolean).join(' · '))),
    i.status === 'idea' ? null : h('span.badge', i.status === 'drafted' ? 'Drafted' : 'Dropped'));
  return [h('div.row', { style: 'align-items:center;margin-top:10px' },
      chipGroup({ open: `Open · ${all.filter(i => i.status === 'idea').length}`, done: 'Drafted or dropped' }, show, v => ctx.go({ ishow: v }), { label: 'Ideas' }).el,
      h('button.primary', { type: 'button', style: 'margin-left:auto', 'data-new-idea': '', onclick: () => addIdea({}) }, icon('plus'), 'Idea')),
    list.length ? h('div.list', { 'data-ideas': '' }, ...capped(`mkt:ideas:${show}`, list.map(row))) : h('p.empty', show === 'open' ? 'No ideas yet. Add one, or ask Muse for some.' : 'None yet.')];
}

// ---- Footage --------------------------------------------------------------------
function footageTab(d, ctx) {
  const all = footage(Object.keys(state().paths || {}), d);
  const show = ['unused', 'used', 'all'].includes(ctx.fshow) ? ctx.fshow : 'unused';
  const list = all.filter(f => show === 'all' || (show === 'used') === f.used);
  const mark = async (f, used) => {
    const path = markPath(f.path);
    const cur = data().footageMarks.find(m => m.path === path);
    const errs = await save(path, { file: f.path, used, updated_by: data().me, updated_at: nowStamp() }, { base: cur ? strip(cur) : null, message: `Footage marked ${used ? 'used' : 'unused'}` });
    if (errs.length) { toast(errs[0]); return; }
    toast(used ? 'Marked used' : 'Marked unused'); ctx.redraw();
  };
  const row = f => {
    const thumb = h('div.foot-thumb');
    if (f.video) thumb.append(h('span.badge', 'Video'));
    else thumb.append(h('button.ghost.small', { type: 'button', onclick: e => { e.currentTarget.replaceWith(photoImg(f.path, f.name)); } }, 'Show'));
    return h('div.card.foot', { 'data-footage': f.path, 'data-used': String(f.used) },
      h('div.row', { style: 'align-items:flex-start;gap:10px' }, thumb,
        h('div.grow', h('div', h('strong', f.name)), h('div.small.muted', `${f.from} · ${f.why}`))),
      h('div.row', { style: 'gap:8px;margin-top:8px' },
        f.video ? h('button.grow', { type: 'button', onclick: async () => { try { window.open(await fileUrl(f.path), '_blank'); } catch (e) { toast(e.message); } } }, 'Open') : null,
        h('button.grow', { type: 'button', 'data-mark': f.used ? 'unused' : 'used', onclick: () => mark(f, !f.used) }, f.used ? 'Mark unused' : 'Mark used')));
  };
  return [h('div', { style: 'margin-top:10px' }, chipGroup({ unused: `Unused · ${all.filter(f => !f.used).length}`, used: `Used · ${all.filter(f => f.used).length}`, all: 'All' }, show, v => ctx.go({ fshow: v }), { label: 'Footage' }).el),
    h('p.small.muted', 'Photos and videos from captures, Muse and the imports. A photo used in an approved post counts as used unless you mark it otherwise. Tap Show to load a photo.'),
    list.length ? h('div', { 'data-footage-list': '' }, ...capped(`mkt:foot:${show}`, list.map(row))) : h('p.empty', 'Nothing here.')];
}

// ---- Research ------------------------------------------------------------------
// Muse's reports from data/social/research/, newest first, readable offline.
function researchTab(d, ctx) {
  const all = researchReports(d.socialResearch);
  const open = ctx.report ? all.find(r => r.path === ctx.report) : null;
  if (open) {
    return [h('div.row', { style: 'margin-top:10px' }, h('button.ghost', { type: 'button', 'data-research-back': '', onclick: () => ctx.go({ report: '' }) }, icon('back'), 'All research')),
      h('h2', open.title),
      h('p.small.muted', [`By ${open.by}`, open.date ? niceDate(open.date, true) : null].filter(Boolean).join(' · ')),
      h('div.banner', { 'data-research-note': '' }, RESEARCH_NOTE),
      h('div.doc', { 'data-research-doc': open.path }, ...renderMarkdown(open.body.replace(/^\s*# .*\n/, '')))];
  }
  const row = r => h('button.item', { type: 'button', 'data-research': r.path, onclick: () => { ctx.go({ report: r.path }); window.scrollTo(0, 0); } },
    h('div.main', h('div.title', r.title), h('div.sub', [r.date ? niceDate(r.date, true) : 'No date', `By ${r.by}`].join(' · '))),
    h('span.badge', r.by === 'Muse' ? 'Muse' : 'Research'));
  return [h('p.small.muted', { style: 'margin-top:10px' }, RESEARCH_NOTE),
    all.length ? h('div.list', { 'data-research-list': '' }, ...capped('mkt:research', all.map(row))) : h('p.empty', 'No research yet. Muse saves its reports in data/social/research/.')];
}

// ---- Muse -----------------------------------------------------------------------
function museTab(d, ctx) {
  const card = currentStatus().cards.find(c => c.id === 'muse');
  const drafts = (d.approvals || []).filter(a => a.drafted_by === 'Muse' && a.status === 'awaiting' && isMarketing(a)).length;
  return [h('h2', 'Last activity'),
    h('div.card', { 'data-muse-activity': '' }, ...card.lines.map(l => h('p.small', l)), card.next ? h('p.small', h('strong', 'What to do: '), card.next) : null),
    h('div.list', h('a.item', { href: MARKETING_APPROVALS, onclick: () => ctx.go({ tab: 'approvals' }) }, h('div.main', h('div.title', 'Muse\'s drafts waiting'), h('div.sub', 'Approve, edit or reject them in the Approvals tab')), h(drafts ? 'span.badge.gold' : 'span.badge', String(drafts)))),
    h('h2', 'Switches'), ...museSwitches(ctx)];
}
