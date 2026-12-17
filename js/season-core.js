// The striped bass season calendar by agency (owners' Stage 1 plan for the
// Hot Map, 17 Dec 2026). The calendar is nvr-bay's season/striped-bass.json;
// nvr-bay's src/season.mjs and config/agencies.json are the contract this
// follows. Plain functions, so the hub, System status and the morning digest
// share them and the tests can run them without a browser.
//
// Each part of the Bay follows one agency: Maryland DNR the Maryland Bay,
// PRFC the tidal Potomac main stem, VMRC the Virginia Bay. A period names its
// agency (none means Maryland DNR, as every period did before) and covers
// only that agency's parts: a period with no regions means every part of
// its agency, never everywhere.
//
// nvr-bay's main branch only reads `agency` once the Virginia work is merged
// there; the sign is that config/agencies.json exists. Before that, the old
// report program ignores `agency`, so a VMRC period with no regions would
// cover the whole Maryland Bay. So the hub offers only Maryland DNR periods
// until the file is there.

export const DEFAULT_AGENCY = 'md-dnr';
export const AGENCIES_FILE = 'config/agencies.json';

// Today's form (before the Virginia work is in nvr-bay): Maryland DNR only.
export const LEGACY_REGIONS = [['upper', 'Upper Bay'], ['middle', 'Middle Bay'], ['lower', 'Lower Bay'], ['potomac', 'Tidal Potomac']];

// The parts of the Bay each agency on the calendar covers, as nvr-bay's
// config/groups/md.json and va.json name them. Virginia's are in preview
// until both owners approve its rules.
export const AGENCY_REGIONS = {
  'md-dnr': [['upper', 'Upper Bay'], ['middle', 'Middle Bay'], ['lower', 'Lower Bay']],
  prfc: [['potomac', 'Tidal Potomac']],
  vmrc: [['va-north', 'Virginia Bay North'], ['bay-mouth', 'Bay Mouth'], ['york', 'York River'], ['james', 'James & Hampton Roads']],
};
export const PREVIEW_AGENCIES = ['vmrc'];

// Used only where config/agencies.json leaves a field out.
const FALLBACK = {
  'md-dnr': { name: 'Maryland DNR', link: 'https://dnr.maryland.gov/fisheries/Pages/sb_reg_maps.aspx', hosts: ['maryland.gov'] },
  prfc: { name: 'PRFC', link: 'https://prfc.us/fishing_potomac.html', hosts: ['prfc.us'] },
  vmrc: { name: 'VMRC', link: 'https://mrc.virginia.gov/regulations/swrecfishingrules.shtm', hosts: ['mrc.virginia.gov', 'law.lis.virginia.gov'] },
};

export const STATUS_WORDS = { open: 'Open season', 'catch-and-release': 'Catch and release only', 'no-targeting': 'No targeting' };
// PRFC and VMRC may also close the season outright; Maryland DNR's statuses
// stay the three above (nvr-bay ignores a "closed" period of Maryland DNR's).
export const statusWordsFor = agency => agency === DEFAULT_AGENCY ? STATUS_WORDS : { ...STATUS_WORDS, closed: 'Closed season' };
export const ALL_STATUS_WORDS = statusWordsFor('other');

export const periodAgency = p => p?.agency || DEFAULT_AGENCY;

// The agencies the calendar card offers, from config/agencies.json's text.
// null when the text is missing or not the expected shape (today's main).
export function readAgencies(text) {
  let all;
  try { all = JSON.parse(text)?.agencies; } catch { return null; }
  if (!all || typeof all !== 'object' || !all[DEFAULT_AGENCY]) return null;
  const out = {};
  for (const id of Object.keys(AGENCY_REGIONS)) {
    const a = all[id] || {}, f = FALLBACK[id];
    if (id !== DEFAULT_AGENCY && !all[id]) continue;
    out[id] = { id, name: a.name || f.name, link: a.link || f.link, hosts: Array.isArray(a.hosts) && a.hosts.length ? a.hosts : f.hosts, regions: AGENCY_REGIONS[id], preview: PREVIEW_AGENCIES.includes(id) };
  }
  return out;
}

// An https address on one of the agency's own sites (the host itself or a
// part of it: dnr.maryland.gov for maryland.gov).
export function onHosts(url, hosts) {
  let u;
  try { u = new URL(String(url)); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password) return false;
  const host = u.hostname.toLowerCase();
  return (hosts || []).some(h => host === h.toLowerCase() || host.endsWith('.' + h.toLowerCase()));
}

// A new period as it is saved. Maryland DNR's carries no `agency`, so
// Maryland's file stays as it is today; ticking every region of the agency
// is the same as ticking none.
export function makePeriod({ agency = DEFAULT_AGENCY, from, to, status, regions = [], all = [], source, me, at }) {
  return {
    from, to, status,
    ...(agency !== DEFAULT_AGENCY ? { agency } : {}),
    ...(regions.length && regions.length < all.length ? { regions } : {}),
    source, added_by: me, added_at: at, checked_by: me, checked_at: at,
  };
}

// The calendar after an owner says "Checked against <agency> today".
// Maryland DNR's stamp stays where it always was (checked_at, checked_by);
// another agency's goes in checked_by_agency, with its own periods.
export function stampChecked(cal, agency, me, at) {
  const periods = (cal.periods || []).map(p => periodAgency(p) === agency ? { ...p, checked_by: me, checked_at: at } : p);
  if (agency === DEFAULT_AGENCY) return { ...cal, checked_by: me, checked_at: at, periods };
  return { ...cal, checked_by_agency: { ...(cal.checked_by_agency || {}), [agency]: { at, by: me } }, periods };
}

// An agency's last check: Maryland DNR's from checked_at and the automatic
// read, as nvr-bay's calendarAge; another's from checked_by_agency.
export function lastCheck(cal, agency) {
  if (agency !== DEFAULT_AGENCY) { const c = cal?.checked_by_agency?.[agency]; return c?.at ? { at: c.at, by: c.by || null } : null; }
  return cal?.checked_at ? { at: cal.checked_at, by: cal.checked_by || null } : null;
}

// The time now in Maryland, with Maryland's offset (2026-12-17T09:05:00-05:00).
export function mdStamp(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map(x => [x.type, x.value]));
  const wall = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  const off = Math.round((wall - Math.floor(d.getTime() / 1000) * 1000) / 60000);
  const pad = n => String(n).padStart(2, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
}

// The agency names a season flag may start with ("PRFC: The season calendar
// has no entry covering 2026-12-17."), as tools/bay-draft.mjs writes them.
export const AGENCY_NAMES = Object.fromEntries(Object.entries(FALLBACK).map(([id, a]) => [id, a.name]));

// Season flags grouped by agency, for System status and the morning digest:
// one line per agency, its flags together; flags that name no agency (the
// whole calendar, or before the Virginia work) first, as they are.
export function groupSeasonFlags(flags, names = Object.values(AGENCY_NAMES)) {
  const plain = [], by = new Map();
  for (const f of flags || []) {
    const s = String(f);
    const name = names.find(n => s.startsWith(`${n}: `));
    if (!name) { plain.push(s); continue; }
    if (!by.has(name)) by.set(name, []);
    const rest = s.slice(name.length + 2);
    if (!by.get(name).includes(rest)) by.get(name).push(rest);
  }
  return [...plain, ...[...by].map(([n, list]) => `${n}: ${list.join(' ')}`)];
}

// The agencies the flags name, for "check it against …".
export function flagAgencies(flags, names = Object.values(AGENCY_NAMES)) {
  return [...new Set((flags || []).map(f => names.find(n => String(f).startsWith(`${n}: `))).filter(Boolean))];
}
