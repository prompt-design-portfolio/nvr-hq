// The Chesapeake Bay report (owners, 13 Dec 2026): More, Bay report.
// Today's report comes from the public page's own data file, on the same
// site as the hub; the phone keeps the last copy for no signal. What the
// daily check found (data/system/bay/), the auto-post switch
// (data/settings/bay.md) and Muse's results come from the brain.
// The season calendar lives in the public nvr-bay repository, because the
// report program reads it there. At each update a script there fills in the
// periods Maryland DNR's page gives for all areas of the Bay (owners, 14 Dec
// 2026); owners add anything else from here. Claude agents never write it.
import { h, icon, toast, sheet, chipGroup, today, niceDate } from '../util.js';
import { state, data, save } from '../store.js';
import { GitHub, CONFIG } from '../github.js';
import { MARKETING_APPROVALS } from './approvals.js';

export const BAY_PAGE = '/nvr-bay/';
export const HOT_MAP = '/nvr-bay/map/';
const LATEST = '/nvr-bay/data/latest.json';
const CARD = '/nvr-bay/data/card.png';
const ARCHIVE = 'https://github.com/prompt-design-portfolio/nvr-bay/tree/main/archive';
const ACTIONS = 'https://github.com/prompt-design-portfolio/nvr-bay/actions';
const SEASON = 'season/striped-bass.json';
const STAGE_ONE = 14;
const KEEP = 'nvr-bay-latest';
const STATUS_WORDS = { open: 'Open season', 'catch-and-release': 'Catch and release only', 'no-targeting': 'No targeting' };
const REGIONS = [['upper', 'Upper Bay'], ['middle', 'Middle Bay'], ['lower', 'Lower Bay'], ['potomac', 'Tidal Potomac']];

const bayRepo = () => new GitHub(state().gh?.token, { ...CONFIG, repo: 'nvr-bay' });
const fmt = iso => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'unknown';

async function latest() {
  try {
    const res = await fetch(LATEST, { cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    const r = await res.json();
    try { localStorage.setItem(KEEP, JSON.stringify(r)); } catch {}
    return { r, saved: false };
  } catch {
    try { const r = JSON.parse(localStorage.getItem(KEEP)); if (r) return { r, saved: true }; } catch {}
    return { r: null, saved: false };
  }
}

// Bay posts so far: Muse's results for a Bay approval.
// A reminder on Today while the season calendar is empty, has not been
// checked against DNR for 60 days, or this morning's automatic read of DNR's
// page did not work, from the newest Bay record.
export function seasonReminder() {
  const d = [...(data().bayDays || [])].sort((a, b) => String(b.day).localeCompare(String(a.day)))[0];
  const f = (d?.season_flags || []).find(x => /season calendar is empty|not been checked|automatic read/i.test(x));
  if (!f) return null;
  return h('a.banner.warn', { href: '#/bay', 'data-season-reminder': '' }, `Striped bass calendar: ${f} Tap to check it against Maryland DNR.`);
}

export function bayPosts() {
  return (data().socialResults || []).filter(x => /-bay-report(\.md)?$/.test(String(x.approval || '')))
    .sort((a, b) => String(b.posted_at).localeCompare(String(a.posted_at)));
}

export async function bayView(main, ctx) {
  main.replaceChildren(h('h1', 'Bay report'), h('p.muted', 'Loading today\'s report…'));
  const { r, saved } = await latest();
  const d = data();
  const days = [...(d.bayDays || [])].sort((a, b) => String(b.day).localeCompare(String(a.day)));
  const posts = bayPosts();
  main.replaceChildren(
    h('div.topbar', h('a.btn.ghost.back', { href: '#/more', 'aria-label': 'Back to More' }, icon('back')), h('h1', 'Bay report')),
    h('p.small.muted', 'Three updates a day (4:30 am, 12:30 pm and 7:45 pm) from official sources, made by a program, not by Claude. Not for navigation.'),
    h('a.btn.wide.primary', { href: HOT_MAP, target: '_blank', rel: 'noopener', 'data-hot-map': '' }, 'Open the Hot Map'),
    h('a.btn.wide', { href: BAY_PAGE, target: '_blank', rel: 'noopener' }, 'Open the public page'),
    todayCard(r, saved),
    postCard(r, days[0], posts),
    switchCard(posts, ctx),
    healthCard(r, days),
    await seasonCard(r, ctx),
    archiveCard(days, posts),
  );
}

function todayCard(r, saved) {
  if (!r) return h('section.card', h('h2', 'Today'), h('p', 'No report yet. The report program runs at 4:30 am, 12:30 pm and 7:45 pm Maryland time; the page appears once Pages is switched on for nvr-bay.'));
  let pick = localStorage.getItem('nvr-bay-region') || 'middle';
  const body = h('div');
  const draw = () => {
    const g = r.regions.find(x => x.id === pick) || r.regions[0];
    body.replaceChildren(...[
      ...Object.values(g.lines || {}).filter(Boolean).map(t => h('p', t)),
      g.river?.text ? h('p', g.river.text) : null,
      h('p', h('a', { href: g.season?.link, target: '_blank', rel: 'noopener' }, g.season?.line || 'Striped bass: check Maryland DNR for current rules.')),
    ].filter(Boolean));
  };
  draw();
  return h('section.card', { 'data-bay-today': r.day },
    h('h2', `Today: ${r.title || r.day}`),
    h('p.small.muted', `Made ${fmt(r.generated_at)}${saved ? '. No signal: this is the copy this phone saved last.' : '.'}`),
    ...(r.alerts || []).map(a => h('p.banner.warn', { role: 'alert' }, h('a', { href: a.link, target: '_blank', rel: 'noopener' }, a.headline))),
    r.alerts_error ? h('p.banner.warn', 'The weather service\'s advisories could not be read; check the marine forecast yourself.') : null,
    chipGroup(Object.fromEntries(REGIONS), pick, v => { pick = v; localStorage.setItem('nvr-bay-region', v); draw(); }, { label: 'Region' }).el,
    body,
    h('p.small', r.footer || 'Not for navigation. Check the official marine forecast before you go.'),
  );
}

function postCard(r, day, posts) {
  const tday = today();
  const ap = data().approvals.find(a => a.path === `data/approvals/${tday}-bay-report.md`);
  const posted = posts.find(p => String(p.approval || '').includes(`${tday}-bay-report`));
  const lines = [];
  if (posted) lines.push(h('p', 'Posted ', h('a', { href: posted.link, target: '_blank', rel: 'noopener' }, fmt(posted.posted_at)), ' by Muse.'));
  else if (ap) lines.push(h('p', `Today's card is in Marketing, Approvals: ${ap.status}.`), h('a.btn', { href: MARKETING_APPROVALS }, 'Open Marketing approvals'));
  else if (day?.day === tday && day.post === 'skipped') lines.push(h('p', 'No post today: ', (day.reasons || []).join('; '), '.'));
  else lines.push(h('p.muted', 'No card for today yet. The daily check at 6:50 am puts it in Approvals.'));
  const cap = r?.card?.caption && !r.post?.skip ? r.card.caption : null;
  return h('section.card', { 'data-bay-post': '' },
    h('h2', 'Today\'s Instagram card'),
    ...lines,
    cap ? h('div.row.wrap',
      h('a.btn', { href: CARD, download: `nvr-bay-${r.day}.png` }, 'Save image'),
      h('button', { type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(cap); toast('Caption copied'); } catch { toast('Could not copy; press and hold the caption instead'); } } }, 'Copy caption')) : null,
    cap ? h('details', h('summary', 'Caption'), h('pre.wrap', cap)) : null,
    h('p.small.muted', 'For posting by hand if Muse cannot: save the image, copy the caption, post it exactly as it is.'),
  );
}

// "Post the Bay report automatically": off until an owner turns it on, and
// only after 14 Bay posts went out through Approvals (stage 1).
function switchCard(posts, ctx) {
  const rec = data().baySettings;
  const on = rec?.auto_post === 'on';
  const ready = posts.length >= STAGE_ONE;
  const flip = async () => {
    const to = on ? 'off' : 'on';
    if (to === 'on' && !confirm('Let Muse post the daily Bay card without asking first? Only the card and caption exactly as the report program made them; anything else still waits in Approvals.')) return;
    const me = state().me;
    const base = rec ? (({ path: _p, id: _i, pending: _x, body: _b, ...f }) => f)(rec) : null;
    const fields = to === 'on' ? { auto_post: 'on', auto_post_by: me, auto_post_at: new Date().toISOString() } : { auto_post: 'off', auto_post_by: me, auto_post_at: new Date().toISOString() };
    const errs = await save('data/settings/bay.md', fields, { base, message: `Bay auto-post switch ${to} (${me}, NVR HQ)` });
    if (errs.length) { toast(errs[0]); return; }
    toast(`Post the Bay report automatically: ${to}`);
    ctx.redraw();
  };
  return h('section.card', { 'data-bay-switch': on ? 'on' : 'off' },
    h('h2', 'Post the Bay report automatically'),
    h('p', `Stage 1: ${Math.min(posts.length, STAGE_ONE)} of ${STAGE_ONE} Bay posts approved and posted.`),
    h('button.wide' + (on ? '.primary' : ''), { type: 'button', role: 'switch', 'aria-checked': String(on), disabled: !ready && !on ? true : null, onclick: flip }, on ? 'On: tap to turn off' : 'Off'),
    h('p.small.muted', !ready && !on
      ? `Can be turned on after ${STAGE_ONE} posts, so you have seen two weeks of cards first.`
      : rec?.auto_post_by ? `Turned ${on ? 'on' : 'off'} by ${rec.auto_post_by}, ${niceDate(String(rec.auto_post_at).slice(0, 10))}.` : 'Nobody has changed it yet.'),
  );
}

function healthCard(r, days) {
  const day = days[0];
  return h('section.card', { 'data-bay-health': '' },
    h('h2', 'Sources'),
    ...(r?.health || []).map(s => h('p', `${s.failed && !s.ok ? '✕' : s.failed ? '!' : '✓'} ${s.name}: ${s.ok} reading${s.ok === 1 ? '' : 's'} good${s.failed ? `, ${s.failed} not reporting` : ''}.`,
      s.notes?.length ? h('details', h('summary.small', 'Which'), ...s.notes.map(n => h('p.small', n))) : null)),
    day?.down?.length ? h('p.banner.warn', `Down for more than a day: ${day.down.join(', ')}.`) : null,
    h('p.small.muted', 'Not yet connected: the NOAA Chesapeake buoys (key requested) and Maryland DNR Eyes on the Bay (no data feed; linked on the page).'),
    h('a.small', { href: ACTIONS, target: '_blank', rel: 'noopener' }, 'The report program\'s runs on GitHub'),
  );
}

// The striped bass season calendar: the owners' own entries from Maryland
// DNR's published rules. The report shows only the status and DNR's link.
async function seasonCard(r, ctx) {
  const card = h('section.card', { 'data-bay-season': '' }, h('h2', 'Season calendar'));
  let cal = null, sha = null, why = null;
  try { const f = await bayRepo().file(SEASON); sha = f.sha; cal = JSON.parse(f.text); }
  catch (e) { why = e.status === 404 || e.status === 403 ? 'Your access token does not reach nvr-bay yet. Add nvr-bay to your token (the setup guide, step 3), then sign in again.' : 'No signal: the calendar can only be read and changed online.'; }
  const dnr = r?.links?.dnr_regulations || 'https://dnr.maryland.gov/fisheries/Pages/sb_reg_maps.aspx';
  card.append(
    h('p.small.muted', 'It fills itself in at each update from Maryland DNR\'s regulations page: every period DNR gives for all areas of the Maryland Bay. Spring rules that change by stretch of water, and the tidal Potomac (set by the Potomac River Fisheries Commission), are left out, so those days say "check Maryland DNR". Add a period yourself for anything else. The report shows only the status and DNR\'s link; on a no-targeting day the card and caption never mention rockfish.'),
    h('a.small', { href: dnr, target: '_blank', rel: 'noopener' }, 'Maryland DNR striped bass rules'));
  if (!cal) { card.append(h('p.banner.warn', why)); return card; }
  const write = async (next, message) => {
    try { const res = await bayRepo().put(SEASON, { text: JSON.stringify(next, null, 2) + '\n', sha, message }); sha = res.content.sha; toast('Saved; the next update uses it'); ctx.redraw(); }
    catch (e) { toast(e.status === 409 ? 'Someone else changed the calendar; open it again.' : e.message); }
  };
  const me = state().me;
  if (cal.auto && !cal.auto.ok) card.append(h('p.banner.warn', { 'data-season-auto-failed': '' }, `This morning's read of DNR's page did not work: ${cal.auto.note}`));
  card.append(
    cal.auto?.last_ok_at ? h('p', { 'data-season-auto': '' }, `Last read from DNR's page automatically: ${niceDate(cal.auto.last_ok_at.slice(0, 10))}.`) : null,
    h('p', cal.checked_at ? `Last checked against DNR by ${cal.checked_by}, ${niceDate(cal.checked_at.slice(0, 10))}.` : 'Not checked by an owner yet (not needed while the automatic read works).'),
    ...(cal.periods || []).slice().sort((a, b) => a.from.localeCompare(b.from)).map((p, i) => h('div.row.between', { 'data-period': p.from },
      h('div', h('p', `${niceDate(p.from)} to ${niceDate(p.to)}: ${STATUS_WORDS[p.status] || p.status}`),
        h('p.small.muted', `Area: ${p.regions?.length ? p.regions.map(id => REGIONS.find(x => x[0] === id)?.[1] || id).join(', ') : 'the whole Maryland Bay and tidal Potomac'}. `,
          p.source ? h('a', { href: p.source, target: '_blank', rel: 'noopener' }, 'DNR\'s page') : 'No DNR link.',
          p.auto ? ' Read from DNR\'s page at each update; removing it only lasts until the next read.' : '', ` Checked by ${p.checked_by || p.added_by || '?'}, ${niceDate(String(p.checked_at || p.added_at || '').slice(0, 10)) || '?'}.`)),
      h('button.small', { type: 'button', 'aria-label': 'Remove', onclick: () => confirm('Remove this period?') && write({ ...cal, periods: cal.periods.filter(x => x !== p) }, `Season calendar: period removed (${me}, NVR HQ)`) }, '✕'))),
    h('div.row.wrap',
      h('button.primary', { type: 'button', onclick: () => addPeriod(cal, write, me) }, icon('plus'), 'Add a period'),
      (cal.periods || []).length ? h('button', { type: 'button', onclick: () => { if (!confirm('You have checked every period against Maryland DNR\'s page today?')) return; const at = new Date().toISOString(); write({ ...cal, checked_by: me, checked_at: at, periods: cal.periods.map(p => ({ ...p, checked_by: me, checked_at: at })) }, `Season calendar checked against DNR (${me}, NVR HQ)`); } }, 'Checked against DNR today') : null),
  );
  return card;
}

function addPeriod(cal, write, me) {
  const from = h('input', { type: 'date', required: true }), to = h('input', { type: 'date', required: true });
  const source = h('input', { type: 'url', required: true, placeholder: 'https://dnr.maryland.gov/…' });
  const status = chipGroup(STATUS_WORDS, null, null, { label: 'Status' });
  const regions = REGIONS.map(([id, name]) => h('label.check', h('input', { type: 'checkbox', value: id }), name));
  const msg = h('p.small.banner.warn');
  sheet(close => [h('h2', 'Add a season period'), h('form', { onsubmit: async e => {
    e.preventDefault();
    const st = status.value;
    if (!from.value || !to.value || !st) { msg.textContent = 'Dates and a status, please.'; return; }
    if (!/^https:\/\/([a-z0-9-]+\.)*maryland\.gov\//i.test(source.value)) { msg.textContent = 'Paste the Maryland DNR page these dates came from (an address ending in maryland.gov).'; return; }
    if (to.value < from.value) { msg.textContent = 'The end is before the start.'; return; }
    const picked = regions.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
    const at = new Date().toISOString();
    const p = { from: from.value, to: to.value, status: st, ...(picked.length && picked.length < REGIONS.length ? { regions: picked } : {}), source: source.value, added_by: me, added_at: at, checked_by: me, checked_at: at };
    close();
    await write({ ...cal, periods: [...(cal.periods || []), p] }, `Season calendar: period added (${me}, NVR HQ)`);
  } },
    h('label', 'From', from), h('label', 'To', to), h('p.label', 'Status'), status.el,
    h('p.label', 'Area it covers (leave all empty for the whole Maryland Bay and tidal Potomac)'), ...regions,
    h('label', 'DNR\'s page for this rule', source), msg,
    h('button.primary.big.wide', { type: 'submit' }, 'Save'))]);
}

function archiveCard(days, posts) {
  return h('section.card', { 'data-bay-archive': '' },
    h('h2', 'Archive'),
    h('p.small.muted', 'Every update\'s readings are kept, three a day, never overwritten.'),
    ...days.slice(0, 7).map(d => h('p.small', `${niceDate(d.day)}: ${d.found === 'yes' ? `found; post ${d.post}` : 'no report'}${(d.down || []).length ? `; down: ${d.down.join(', ')}` : ''}`)),
    posts.length ? h('details', h('summary', `Bay posts (${posts.length})`), ...posts.slice(0, 30).map(p => h('p.small', h('a', { href: p.link, target: '_blank', rel: 'noopener' }, fmt(p.posted_at))))) : null,
    h('a.btn.wide', { href: ARCHIVE, target: '_blank', rel: 'noopener' }, 'Open the full archive'),
  );
}
