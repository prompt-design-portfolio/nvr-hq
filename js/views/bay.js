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
import { AGENCIES_FILE, AGENCY_REGIONS, LEGACY_REGIONS, DEFAULT_AGENCY, STATUS_WORDS, ALL_STATUS_WORDS, statusWordsFor, readAgencies, onHosts, makePeriod, stampChecked, lastCheck, mdStamp, periodAgency, flagAgencies } from '../season-core.js';

export const BAY_PAGE = '/nvr-bay/';
export const HOT_MAP = '/nvr-bay/map/';
const LATEST = '/nvr-bay/data/latest.json';
const CARD = '/nvr-bay/data/card.png';
const ARCHIVE = 'https://github.com/prompt-design-portfolio/nvr-bay/tree/main/archive';
const ACTIONS = 'https://github.com/prompt-design-portfolio/nvr-bay/actions';
const SEASON = 'season/striped-bass.json';
const STAGE_ONE = 14;
const KEEP = 'nvr-bay-latest';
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
// page did not work, from the newest Bay record. A flag that names its
// agency ("PRFC: …") says which agency to check against.
export function seasonReminder() {
  const d = [...(data().bayDays || [])].sort((a, b) => String(b.day).localeCompare(String(a.day)))[0];
  const f = (d?.season_flags || []).find(x => /season calendar is empty|not been checked|automatic read/i.test(x));
  if (!f) return null;
  const who = flagAgencies([f])[0] || 'Maryland DNR';
  return h('a.banner.warn', { href: '#/bay', 'data-season-reminder': '' }, `Striped bass calendar: ${f} Tap to check it against ${who}.`);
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

// The striped bass season calendar: the owners' own entries from each
// agency's published rules. The report shows only the status and the
// agency's link. Once nvr-bay has config/agencies.json (the Virginia work
// merged there), periods are entered by agency; before that, as before,
// Maryland DNR only, because the old report program would read a VMRC or
// PRFC period as Maryland's.
async function seasonCard(r, ctx) {
  const card = h('section.card', { 'data-bay-season': '' }, h('h2', 'Season calendar'));
  let cal = null, sha = null, why = null, agencies = null, unsure = false;
  try { const f = await bayRepo().file(SEASON); sha = f.sha; cal = JSON.parse(f.text); }
  catch (e) { why = e.status === 404 || e.status === 403 ? 'Your access token does not reach nvr-bay yet. Add nvr-bay to your token (the setup guide, step 3), then sign in again.' : 'No signal: the calendar can only be read and changed online.'; }
  if (cal) {
    try { agencies = readAgencies((await bayRepo().file(AGENCIES_FILE)).text); if (!agencies) unsure = true; }
    catch (e) { if (e.status !== 404) unsure = true; }
  }
  const dnr = r?.links?.dnr_regulations || 'https://dnr.maryland.gov/fisheries/Pages/sb_reg_maps.aspx';
  card.dataset.bayAgencies = agencies ? 'on' : unsure ? 'unknown' : 'off';
  if (agencies) card.append(
    h('p.small.muted', 'Each part of the Bay follows one agency: Maryland DNR the Maryland Bay, PRFC (the Potomac River Fisheries Commission) the tidal Potomac main stem, VMRC (the Virginia Marine Resources Commission) the Virginia Bay. Maryland DNR\'s periods fill themselves in at each update from DNR\'s regulations page, for all areas of the Maryland Bay; spring rules that change by stretch of water are left out. PRFC and VMRC periods are entered only by you: no program or agent writes them. A day with no period says "check" that agency\'s rules. The report shows only the status and the agency\'s link; on a no-targeting or closed day the card and caption never mention rockfish.'),
    h('p.small.muted', { 'data-season-preview': '' }, 'Virginia\'s regions are in preview until both of you approve Virginia\'s rules: VMRC periods are kept and used once Virginia goes live, and also cover the Maryland map\'s places in Virginia water.'));
  else card.append(
    h('p.small.muted', 'It fills itself in at each update from Maryland DNR\'s regulations page: every period DNR gives for all areas of the Maryland Bay. Spring rules that change by stretch of water, and the tidal Potomac (set by the Potomac River Fisheries Commission), are left out, so those days say "check Maryland DNR". Add a period yourself for anything else. The report shows only the status and DNR\'s link; on a no-targeting day the card and caption never mention rockfish.'),
    h('a.small', { href: dnr, target: '_blank', rel: 'noopener' }, 'Maryland DNR striped bass rules'));
  if (!cal) { card.append(h('p.banner.warn', why)); return card; }
  if (!agencies) card.append(h('p.banner.warn', { 'data-season-no-agencies': '' }, unsure
    ? 'Could not tell whether nvr-bay has the Virginia update yet (no signal?). Open this screen again before adding a period.'
    : 'PRFC and VMRC periods: not yet. They take effect only once the Virginia update is merged into nvr-bay. Until then the report program ignores the agency, so a VMRC period with no areas ticked would cover the whole Maryland Bay. This form takes Maryland DNR periods only.'));
  const write = async (next, message) => {
    try { const res = await bayRepo().put(SEASON, { text: JSON.stringify(next, null, 2) + '\n', sha, message }); sha = res.content.sha; toast('Saved; the next update uses it'); ctx.redraw(); }
    catch (e) { toast(e.status === 409 ? 'Someone else changed the calendar; open it again.' : e.message); }
  };
  const me = state().me;
  if (cal.auto && !cal.auto.ok) card.append(h('p.banner.warn', { 'data-season-auto-failed': '' }, `This morning's read of DNR's page did not work: ${cal.auto.note}`));
  const remove = p => confirm('Remove this period?') && write({ ...cal, periods: cal.periods.filter(x => x !== p) }, `Season calendar: period removed (${me}, NVR HQ)`);
  const sorted = (cal.periods || []).slice().sort((a, b) => a.from.localeCompare(b.from));
  if (!agencies) {
    card.append(...[
      cal.auto?.last_ok_at ? h('p', { 'data-season-auto': '' }, `Last read from DNR's page automatically: ${niceDate(cal.auto.last_ok_at.slice(0, 10))}.`) : null,
      h('p', cal.checked_at ? `Last checked against DNR by ${cal.checked_by}, ${niceDate(cal.checked_at.slice(0, 10))}.` : 'Not checked by an owner yet (not needed while the automatic read works).'),
      ...sorted.map(p => periodRow(p, null, remove)),
      unsure ? null : h('div.row.wrap',
        h('button.primary', { type: 'button', onclick: () => addPeriod(cal, write, me, null) }, icon('plus'), 'Add a period'),
        (cal.periods || []).length ? h('button', { type: 'button', onclick: () => { if (!confirm('You have checked every period against Maryland DNR\'s page today?')) return; const at = new Date().toISOString(); write({ ...cal, checked_by: me, checked_at: at, periods: cal.periods.map(p => ({ ...p, checked_by: me, checked_at: at })) }, `Season calendar checked against DNR (${me}, NVR HQ)`); } }, 'Checked against DNR today') : null),
    ].filter(Boolean));
    return card;
  }
  // By agency: each agency's last check, its page, its periods and its own
  // "Checked today" (Maryland DNR's stamp stays where it always was).
  const known = new Set(Object.keys(agencies));
  for (const a of Object.values(agencies)) {
    const mine = sorted.filter(p => periodAgency(p) === a.id);
    const last = lastCheck(cal, a.id);
    card.append(h('div', { 'data-season-agency': a.id },
      h('h3', a.name),
      h('p.small', h('a', { href: a.link, target: '_blank', rel: 'noopener' }, `${a.name}'s striped bass rules`)),
      a.id === DEFAULT_AGENCY && cal.auto?.last_ok_at ? h('p', { 'data-season-auto': '' }, `Last read from DNR's page automatically: ${niceDate(cal.auto.last_ok_at.slice(0, 10))}.`) : null,
      h('p', { 'data-season-checked': a.id }, last ? `Last checked against ${a.name} by ${last.by || '?'}, ${niceDate(String(last.at).slice(0, 10))}.` : a.id === DEFAULT_AGENCY ? 'Not checked by an owner yet (not needed while the automatic read works).' : `Not checked against ${a.name} yet.`),
      ...(mine.length ? mine.map(p => periodRow(p, a, remove)) : [h('p.small.muted', `No ${a.name} periods: its waters say "check ${a.name}'s current rules".`)]),
      mine.length ? h('button', { type: 'button', 'data-season-check': a.id, onclick: () => {
        if (!confirm(`You have checked every ${a.name} period against ${a.name}'s page today?`)) return;
        const at = a.id === DEFAULT_AGENCY ? new Date().toISOString() : mdStamp();
        write(stampChecked(cal, a.id, me, at), `Season calendar checked against ${a.name} (${me}, NVR HQ)`);
      } }, `Checked against ${a.name} today`) : null,
    ));
  }
  const other = sorted.filter(p => !known.has(periodAgency(p)));
  if (other.length) card.append(h('div', h('h3', 'Other agencies'), ...other.map(p => periodRow(p, null, remove))));
  card.append(h('div.row.wrap', h('button.primary', { type: 'button', onclick: () => addPeriod(cal, write, me, agencies) }, icon('plus'), 'Add a period')));
  return card;
}

function periodRow(p, a, remove) {
  const regionName = id => [...LEGACY_REGIONS, ...Object.values(AGENCY_REGIONS).flat()].find(x => x[0] === id)?.[1] || id;
  const area = p.regions?.length ? p.regions.map(regionName).join(', ')
    : a ? `every part of the Bay ${a.name} covers (${a.regions.map(x => x[1]).join(', ')})`
    : periodAgency(p) === DEFAULT_AGENCY ? 'the whole Maryland Bay and tidal Potomac' : `every part of the Bay ${periodAgency(p)} covers`;
  const page = a ? `${a.name}'s page` : periodAgency(p) === DEFAULT_AGENCY ? 'DNR\'s page' : 'the agency\'s page';
  return h('div.row.between', { 'data-period': p.from, 'data-period-agency': periodAgency(p) },
    h('div', h('p', `${niceDate(p.from)} to ${niceDate(p.to)}: ${ALL_STATUS_WORDS[p.status] || p.status}`),
      h('p.small.muted', `Area: ${area}. `,
        p.source ? h('a', { href: p.source, target: '_blank', rel: 'noopener' }, page) : `No link to ${page}.`,
        p.auto ? ' Read from DNR\'s page at each update; removing it only lasts until the next read.' : '', ` Checked by ${p.checked_by || p.added_by || '?'}, ${niceDate(String(p.checked_at || p.added_at || '').slice(0, 10)) || '?'}.`)),
    h('button.small', { type: 'button', 'aria-label': 'Remove', onclick: () => remove(p) }, '✕'));
}

// Add a period. `agencies` null: today's Maryland-only form (nvr-bay's main
// has no config/agencies.json yet).
function addPeriod(cal, write, me, agencies) {
  const from = h('input', { type: 'date', required: true }), to = h('input', { type: 'date', required: true });
  const source = h('input', { type: 'url', required: true, placeholder: 'https://dnr.maryland.gov/…' });
  const msg = h('p.small.banner.warn');
  if (!agencies) {
    const status = chipGroup(STATUS_WORDS, null, null, { label: 'Status' });
    const regions = LEGACY_REGIONS.map(([id, name]) => h('label.check', h('input', { type: 'checkbox', value: id }), name));
    sheet(close => [h('h2', 'Add a season period'), h('form', { onsubmit: async e => {
      e.preventDefault();
      const st = status.value;
      if (!from.value || !to.value || !st) { msg.textContent = 'Dates and a status, please.'; return; }
      if (!/^https:\/\/([a-z0-9-]+\.)*maryland\.gov\//i.test(source.value)) { msg.textContent = 'Paste the Maryland DNR page these dates came from (an address ending in maryland.gov).'; return; }
      if (to.value < from.value) { msg.textContent = 'The end is before the start.'; return; }
      const picked = regions.map(l => l.querySelector('input')).filter(i => i.checked).map(i => i.value);
      const at = new Date().toISOString();
      const p = makePeriod({ from: from.value, to: to.value, status: st, regions: picked, all: LEGACY_REGIONS, source: source.value, me, at });
      close();
      await write({ ...cal, periods: [...(cal.periods || []), p] }, `Season calendar: period added (${me}, NVR HQ)`);
    } },
      h('label', 'From', from), h('label', 'To', to), h('p.label', 'Status'), status.el,
      h('p.label', 'Area it covers (leave all empty for the whole Maryland Bay and tidal Potomac)'), ...regions,
      h('label', 'DNR\'s page for this rule', source),
      h('p.small.muted', { 'data-season-no-agencies': '' }, 'Maryland DNR periods only: PRFC and VMRC periods can be added once the Virginia update is merged into nvr-bay.'), msg,
      h('button.primary.big.wide', { type: 'submit' }, 'Save'))]);
    return;
  }
  let agency = DEFAULT_AGENCY, status = null;
  const statusBox = h('div'), regionBox = h('div', { 'data-season-regions': '' }), sourceLabel = h('span'), note = h('p.small.muted');
  const draw = () => {
    const a = agencies[agency];
    status = chipGroup(statusWordsFor(agency), status && statusWordsFor(agency)[status.value] ? status.value : null, null, { label: 'Status' });
    statusBox.replaceChildren(status.el);
    regionBox.replaceChildren(...a.regions.map(([id, name]) => h('label.check', h('input', { type: 'checkbox', value: id }), name)));
    sourceLabel.textContent = `${a.name}'s page for this rule (an address on ${a.hosts.join(' or ')})`;
    source.placeholder = `https://${a.hosts[0]}/…`;
    note.textContent = a.preview ? 'Virginia\'s regions are in preview until both of you approve Virginia\'s rules. Leaving all empty also covers the Maryland map\'s places in Virginia water.' : '';
  };
  const pick = chipGroup(Object.fromEntries(Object.values(agencies).map(a => [a.id, a.name])), agency, v => { if (!v) return; agency = v; msg.textContent = ''; draw(); }, { label: 'Agency' });
  draw();
  sheet(close => [h('h2', 'Add a season period'), h('form', { 'data-season-form': 'agency', onsubmit: async e => {
    e.preventDefault();
    const a = agencies[agency], st = status.value;
    if (!a) { msg.textContent = 'Pick the agency, please.'; return; }
    if (!from.value || !to.value || !st || !statusWordsFor(agency)[st]) { msg.textContent = 'Dates and a status, please.'; return; }
    if (!onHosts(source.value, a.hosts)) { msg.textContent = `Paste the ${a.name} page these dates came from (an https address on ${a.hosts.join(' or ')}).`; return; }
    if (to.value < from.value) { msg.textContent = 'The end is before the start.'; return; }
    // Once more before saving, for PRFC and VMRC: the old report program
    // would read this period as Maryland's.
    if (agency !== DEFAULT_AGENCY) {
      let ok = false;
      try { ok = !!readAgencies((await bayRepo().file(AGENCIES_FILE)).text); } catch {}
      if (!ok) { msg.textContent = `Not saved: nvr-bay does not have the Virginia update (or there is no signal), so a ${a.name} period would be read as Maryland's. Maryland DNR periods only for now.`; return; }
    }
    const picked = [...regionBox.querySelectorAll('input')].filter(i => i.checked).map(i => i.value);
    const at = agency === DEFAULT_AGENCY ? new Date().toISOString() : mdStamp();
    const p = makePeriod({ agency, from: from.value, to: to.value, status: st, regions: picked, all: a.regions, source: source.value, me, at });
    close();
    await write({ ...cal, periods: [...(cal.periods || []), p] }, `Season calendar: ${a.name} period added (${me}, NVR HQ)`);
  } },
    h('p.label', 'Agency'), pick.el,
    h('label', 'From', from), h('label', 'To', to), h('p.label', 'Status'), statusBox,
    h('p.label', 'Area it covers (leave all empty for every region this agency covers)'), regionBox, note,
    h('label', sourceLabel, source), msg,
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
