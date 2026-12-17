// The phone's copy of the brain, and every save back to it.
//
// Reading: the whole list of files comes from GitHub in one request; only
// files that changed since last time are downloaded. The copy is kept
// (scrambled) on the phone, so the hub works with no signal.
//
// Saving: every save goes into a queue first, shows on screen at once, and is
// sent to GitHub in order. With no signal it waits and is sent the next time
// the hub is open with signal.
//
// Two people saving the same record: GitHub refuses a save made from an old
// version. The hub then fetches the latest, and if the two saves changed
// different fields it combines them. If both changed the same field it asks
// the owner which to keep. Nothing is overwritten without someone choosing.
import { NEEDS_UPDATE, needsUpdate, showUpdateBar } from './update.js';
import { GitHub, Offline, ApiError } from './github.js';
import { putSealed, getSealed } from './vault.js';
import { parseRecord, serializeRecord, parseYaml } from './record.js';
import { validate, typeForPath } from './schema.js';
import { nowStamp } from './util.js';
import { merge } from './merge.js';
export { merge };

const WANT = /^data\/(crm\/[^/]+\/(contact\.md|log\/[^/]+\.md)|tasks\/[^/]+\.md|captures\/[^/]+\.md|approvals\/[^/]+\.md|social\/(drafts|results|dms|weekly|figures|ideas|footage|research)\/[^/]+\.md|products\/[^/]+\.md|waitlist\/[^/]+\.md|drops\/[^/]+\.md|briefings\/[^/]+\.md|settings\/(corey|james|muse|prospecting|routines|bay)\.md|mfg\/(quotes|samples|orders|deliveries|landed)\/[^/]+\.md|money\/[^/]+\.md|money\/settings\/(channels|mileage)\.md|events\/[^/]+\.md|push\/[^/]+\.md|stock\/(pours|packing|out|batches)\/[^/]+\.md|scorecard\/\d{4}-\d{2}-\d{2}\.md|lab\/(dyes|recipes)\/[^/]+\.json|launch\/[^/]+\.yaml|team\.yaml|system\/(schedule\.yaml|runs\/[^/]+\.md|bay\/\d{4}-\d{2}-\d{2}\.md)|digests\/[^/]+\.md|feedback\/[^/]+\.md|system\/errors\/[^/]+\.md|improvements\/(proposals|reviews)\/[^/]+\.md|meetings\/[a-z0-9-]+\/(meeting|notes-corey|notes-james|score-corey|score-james)\.md)$/;
// The Pour Recipe Lab itself, as delivered; the hub opens it unchanged.
export const LAB_HTML = 'imports/pourlab/index.html';
// Files whose version the phone keeps track of: every record and photo, the
// design files (viewers), the lab, and the Library's documents and files.
// Only WANT files are downloaded on sync; the rest are fetched when opened.
const TRACK = p => p.startsWith('data/') || p.startsWith('design/') || p.startsWith('docs/') || p.startsWith('imports/') || p === LAB_HTML;
// Lab records stay JSON, as the lab writes them; everything else is Markdown.
const isJson = p => p.endsWith('.json');
const serialize = (path, type, rec) => isJson(path) ? JSON.stringify(rec, null, 1) + '\n' : serializeRecord(type, rec);
const parseAt = (path, text) => isJson(path) ? JSON.parse(text) : parseRecord(text);
const photosOf = op => op.photos || (op.photo ? [op.photo] : []);

const S = {
  key: null, gh: null, me: null, login: null,
  files: {},        // path -> { sha, text }   (text records we use)
  paths: {},        // path -> sha             (every file under data/, photos too)
  queue: [],        // unsent saves
  syncedAt: null, syncing: false, flushing: false, error: null, authError: null,
  version: 0,
};
const listeners = new Set();
// Saves that clashed with someone else's change, for the improvement loop.
const problemListeners = new Set();
export const onProblem = fn => { problemListeners.add(fn); return () => problemListeners.delete(fn); };
const problem = p => problemListeners.forEach(fn => { try { fn(p); } catch {} });
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
function changed() { S.version++; model = null; listeners.forEach(fn => fn()); }
export const state = () => S;

export async function start({ key, token, me, login }) {
  Object.assign(S, { key, me, login, gh: new GitHub(token) });
  const cache = await getSealed(key, 'cache').catch(() => null);
  if (cache) Object.assign(S, { files: cache.files || {}, paths: cache.paths || {}, syncedAt: cache.syncedAt || null });
  S.queue = (await getSealed(key, 'queue').catch(() => null)) || [];
  changed();
}
// "Since you were last here": the time this phone last opened the app is kept
// in its scrambled store; the saves since then are fetched once per opening
// and kept too, so they still show with no signal.
let sinceOnce = null;
export function sinceLastOpen() {
  if (sinceOnce) return sinceOnce;
  sinceOnce = (async () => {
    const prev = await getSealed(S.key, 'since').catch(() => null);
    const opened = new Date().toISOString();
    if (!prev?.openedAt) { await putSealed(S.key, 'since', { openedAt: opened }); return { first: true, commits: [] }; }
    try {
      const commits = await S.gh.commits(prev.openedAt);
      await putSealed(S.key, 'since', { openedAt: opened, from: prev.openedAt, commits });
      return { from: prev.openedAt, commits };
    } catch {
      // No signal: show what was fetched last time, and try from the same
      // point next time.
      return { from: prev.from || prev.openedAt, commits: prev.commits || [], offline: true };
    }
  })();
  return sinceOnce;
}
const persistCache = () => putSealed(S.key, 'cache', { files: S.files, paths: S.paths, syncedAt: S.syncedAt });
const persistQueue = () => putSealed(S.key, 'queue', S.queue);
const pendingPaths = () => new Set(S.queue.flatMap(op => [op.path, ...photosOf(op).map(p => p.path)].filter(Boolean)));

// ---- reading -----------------------------------------------------------
let again = false;
export async function sync() {
  if (!S.gh) return;
  if (S.syncing) { again = true; return; } // run once more when this one ends
  S.syncing = true; S.error = null; changed();
  const gh = S.gh; // a refusal only counts for the token this sync used
  try {
    await flush();
    const t = await S.gh.tree();
    const pending = pendingPaths();
    const paths = {};
    for (const e of t.tree) if (e.type === 'blob' && TRACK(e.path)) paths[e.path] = e.sha;
    const need = Object.keys(paths).filter(p => WANT.test(p) && !pending.has(p) && S.files[p]?.sha !== paths[p]);
    const got = {};
    for (let i = 0; i < need.length; i += 8) {
      await Promise.all(need.slice(i, i + 8).map(async p => {
        const b = await S.gh.blob(paths[p]);
        got[p] = { sha: paths[p], text: decodeB64(b.content) };
      }));
    }
    for (const p of Object.keys(S.files)) if (!(p in paths) && !pending.has(p)) delete S.files[p];
    Object.assign(S.files, got);
    for (const p of pending) if (S.paths[p] !== undefined && !(p in paths)) paths[p] = S.paths[p];
    S.paths = paths;
    S.syncedAt = nowStamp();
    S.authError = null;
    await persistCache();
  } catch (e) {
    if (e instanceof Offline) S.error = 'offline';
    else if (e instanceof ApiError && e.status === 401) { if (gh === S.gh) await lockOut(e.message); }
    else S.error = e.message;
  } finally {
    S.syncing = false; changed();
    if (again) { again = false; sync(); }
  }
}
const decodeB64 = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));

const photoCache = new Map();
export async function photoUrl(path) {
  if (photoCache.has(path)) return photoCache.get(path);
  const mine = S.queue.flatMap(photosOf).find(p => p.path === path);
  if (mine) return `data:image/jpeg;base64,${mine.b64}`;
  const sha = S.paths[path];
  if (!sha || sha === 'sent') return null;
  const b = await S.gh.blob(sha);
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b.content.replace(/\n/g, '')), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
  photoCache.set(path, url);
  return url;
}

// A photo as a data: address, for the lab and viewers' sealed frame (which
// cannot read this app's own blob: addresses).
const dataCache = new Map();
export async function photoData(path) {
  if (dataCache.has(path)) return dataCache.get(path);
  const mine = S.queue.flatMap(photosOf).find(p => p.path === path);
  if (mine) return `data:image/jpeg;base64,${mine.b64}`;
  const sha = S.paths[path];
  if (!sha || sha === 'sent') return null;
  const b = await S.gh.blob(sha);
  const type = /\.png$/i.test(path) ? 'image/png' : /\.webp$/i.test(path) ? 'image/webp' : 'image/jpeg';
  const url = `data:${type};base64,${b.content.replace(/\n/g, '')}`;
  dataCache.set(path, url);
  return url;
}

// Any file from the brain (a drawing, a logo, a video), opened from the
// Library. Downloaded only when asked, never kept on the phone.
const TYPES = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', txt: 'text/plain', json: 'text/plain', md: 'text/plain', zip: 'application/zip' };
export async function fileUrl(path) {
  const sha = S.paths[path];
  if (!sha || sha === 'sent') throw new Error('This file is not in the brain any more. Sync and try again.');
  try {
    const b = await S.gh.blob(sha);
    // Decoded a piece at a time, so a big file does not need a second
    // full-size copy in memory while it is turned back into bytes.
    const b64 = b.content.replace(/\n/g, '');
    const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
    const bytes = new Uint8Array(b64.length / 4 * 3 - pad);
    const STEP = 4 * 65536;
    for (let i = 0, o = 0; i < b64.length; i += STEP) {
      const part = atob(b64.slice(i, i + STEP));
      for (let j = 0; j < part.length; j++) bytes[o++] = part.charCodeAt(j);
    }
    const ext = (path.split('.').pop() || '').toLowerCase();
    return URL.createObjectURL(new Blob([bytes], { type: TYPES[ext] || 'application/octet-stream' }));
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) await lockOut(e.message);
    throw e;
  }
}

// ---- documents from the brain (the guide, the lab, the viewers) -----------
// Read fresh when there is signal; otherwise the copy saved on this phone.
// A file whose version is known (from the last sync) is not downloaded again
// while that version is unchanged. Large files (the viewers are up to 2.4 MB)
// come through GitHub's blob API, which has no 1 MB limit.
// Each document is saved scrambled under its own name; 'docs' lists them.
export async function readDoc(path) {
  const index = (await getSealed(S.key, 'docs').catch(() => null)) || {};
  const sha = S.paths[path] || null;
  const savedText = async () => index[path] ? (await getSealed(S.key, 'doc:' + path).catch(() => null))?.text ?? index[path].text ?? null : null;
  if (sha && index[path]?.sha === sha) {
    const text = await savedText();
    // Same version as at the last sync. With no signal, still say it is the
    // saved copy: a newer one may exist that this phone cannot see yet.
    if (text != null) return { text, fresh: navigator.onLine !== false, at: index[path].at };
  }
  try {
    const text = sha ? decodeB64((await S.gh.blob(sha)).content) : (await S.gh.file(path)).text;
    await putSealed(S.key, 'doc:' + path, { text });
    index[path] = { sha, at: nowStamp() };
    await putSealed(S.key, 'docs', index);
    return { text, fresh: true };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { await lockOut(e.message); throw e; }
    const text = await savedText();
    if (text != null) return { text, fresh: false, at: index[path].at };
    throw e;
  }
}

// ---- saving ------------------------------------------------------------
// rec: the full new record. base: the record as it was when the owner opened
// it (null for a new file). Returns problems if the record breaks the rules.
// mustMatch: fields the owner must have seen as they are now (an approval's
// text, subject and recipient). If someone changed one of them since the
// screen was opened, nothing is saved and the owner is asked to look again.
const STALE = 'This changed since you opened it. Close it and open it again to see the latest version before you decide.';
const sameRec = (a, b) => {
  const norm = r => JSON.stringify(Object.entries(r || {}).filter(([k, v]) => !['updated_by', 'updated_at', 'path', 'id', 'pending'].includes(k) && v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)).sort(([x], [y]) => x.localeCompare(y)));
  return norm(a) === norm(b);
};
const sameField = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// The problems a change brings in. A problem the record already had before
// this change does not stop the owner saving (so an owner can always reject a
// draft an agent or Muse saved wrongly, James, 16 Dec 2026), except that an
// approval needs a record with no problems at all.
export function newProblems(type, fields, before) {
  const errs = validate(type, fields);
  if (!errs.length || !before || (type === 'approval' && fields.status === 'approved')) return errs;
  const { body, path, id, pending, ...b } = before;
  const old = new Set(validate(type, b));
  return errs.filter(e => !old.has(e));
}

export async function save(path, rec, { base = null, message, photo = null, photos = null, mustMatch = [] } = {}) {
  const type = isJson(path) ? null : typeForPath(path);
  let full = { ...rec, updated_by: S.me, updated_at: nowStamp() };
  // The screen was opened on an older version than the phone now holds (a
  // sync brought in someone else's change). Combine with it here, field by
  // field, rather than writing the old copy over their change.
  let early = null;
  const cur = S.files[path];
  if (base && cur?.text && !cur.pending && !S.queue.some(o => o.path === path)) {
    let now = null;
    try { now = parseAt(path, cur.text); } catch {}
    if (now && !sameRec(now, base)) {
      if (mustMatch.some(k => !sameField(now[k], base[k]))) return [STALE];
      const { merged, clashes } = merge(base, full, now);
      full = { ...tidy(type, merged), updated_by: S.me, updated_at: full.updated_at };
      if (clashes.length) early = { fields: clashes, theirs: now, theirsSha: cur.sha };
      base = now;
    }
  }
  const { body, ...fields } = full;
  photos = photos || (photo ? [photo] : []);
  const errs = !isJson(path) && !type ? [NEEDS_UPDATE] : isJson(path) ? labCheck(path, full, photos) : validate(type, fields);
  if (errs[0] === NEEDS_UPDATE || needsUpdate(errs)) { showUpdateBar(NEEDS_UPDATE); return [NEEDS_UPDATE]; }
  if (errs.length && (isJson(path) || newProblems(type, fields, base).length)) return isJson(path) ? errs : newProblems(type, fields, base);
  const inFlight = S.queue.find(o => o.path === path && o.sending);
  const op = {
    id: crypto.randomUUID(), path, type, base, next: full,
    // If an earlier save of this record is being sent right now, take the
    // version it produces as the starting point, once it has landed.
    baseSha: base && !inFlight ? S.files[path]?.sha || null : null,
    lazySha: !!(base && inFlight),
    message: `${message || 'Update ' + path} (${S.me}, NVR HQ)`,
    photos, at: nowStamp(), tries: 0, mustMatch,
  };
  if (early) op.conflict = early;
  // If this record is already waiting to send (and not being sent this
  // moment), fold the new change into it.
  const waiting = S.queue.find(o => o.path === path && !o.conflict && !o.sending);
  if (waiting) {
    if (waiting.kind === 'delete') return ['This was just deleted; wait for it to send.'];
    waiting.next = full; waiting.message = op.message;
    // A decision folded into an unsent edit still only counts for the text
    // on screen: keep every field either save said must not have changed.
    if (mustMatch?.length || waiting.mustMatch?.length) waiting.mustMatch = [...new Set([...(waiting.mustMatch || []), ...(mustMatch || [])])];
    if (photos.length) waiting.photos = [...photosOf(waiting), ...photos], delete waiting.photo;
  }
  else S.queue.push(op);
  S.files[path] = { sha: S.files[path]?.sha || null, text: serialize(path, type, full), pending: true };
  for (const p of photos) S.paths[p.path] = null;
  await persistQueue();
  changed();
  flush();
  return [];
}

// Lab records: the checks the lab and tools/validate.mjs rely on.
function labCheck(path, r, photos) {
  const e = [];
  const id = path.split('/').pop().replace(/\.json$/, '');
  if (!/^data\/lab\/(dyes|recipes)\/[a-z0-9][a-z0-9-]*\.json$/.test(path)) e.push('the lab can only save dyes and recipes');
  if (r.id !== id) e.push('the record id must match its file name');
  if (!String(r.name || '').trim()) e.push('give it a name');
  if (path.includes('/dyes/') && !/^#[0-9a-f]{6}$/i.test(r.hex || '')) e.push('a dye needs a colour like #2a2a2c');
  if (path.includes('/recipes/')) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) e.push('a recipe needs a date');
    const mine = new Set(photos.map(p => p.path));
    for (const p of r.photos || []) {
      const full = 'data/lab/' + (p.src || '');
      if (!p.src || !/^photos\/[A-Za-z0-9._-]+\.(jpe?g|png|webp)$/i.test(p.src) || !(full in S.paths || mine.has(full))) e.push(`photo ${p.src || '(no file)'} is missing`);
    }
  }
  return e;
}

// Deletes one file. Only the lab deletes (a dye or a recipe the owner removes
// there); it waits in the queue like a save. If someone changed the file since
// this phone last saw it, it is not deleted.
export async function remove(path, { message } = {}) {
  const queued = S.queue.find(o => o.path === path && !o.sending);
  if (queued && !queued.base && !S.files[path]?.sha) {
    // Never sent: just forget it.
    S.queue = S.queue.filter(o => o !== queued);
    delete S.files[path];
    await persistQueue(); changed(); return [];
  }
  if (queued) S.queue = S.queue.filter(o => o !== queued);
  const f = S.files[path];
  if (!f?.sha) return ['That file is not in the brain.'];
  S.queue.push({ id: crypto.randomUUID(), kind: 'delete', path, baseSha: f.sha, baseText: f.text,
    next: { title: path.split('/').pop() }, message: `${message || 'Delete ' + path} (${S.me}, NVR HQ)`, at: nowStamp(), tries: 0 });
  delete S.files[path];
  await persistQueue(); changed(); flush();
  return [];
}

let flushAgain = false;
// A file name for a new entry that no other record or waiting save uses:
// two entries saved in the same second by one person get -2, -3.
export function freePath(dir, stamp, ext = '.md') {
  const used = p => p in S.paths || p in S.files || S.queue.some(o => o.path === p);
  let p = `${dir}/${stamp}${ext}`, n = 2;
  while (used(p)) p = `${dir}/${stamp}-${n++}${ext}`;
  return p;
}

export async function flush() {
  if (!S.gh || !S.queue.length) return;
  if (S.flushing) { flushAgain = true; return; }
  S.flushing = true; changed();
  let stopped = false;
  const gh = S.gh;
  try {
    for (const op of [...S.queue]) {
      if (op.conflict || op.stuck || !S.queue.includes(op)) continue;
      op.sending = true;
      try {
        await send(op);
        if (!op.stuck) delete op.error;
      } catch (e) {
        if (e instanceof Offline) { S.error = 'offline'; stopped = true; break; }
        if (e instanceof ApiError && e.status === 401) { if (gh === S.gh) await lockOut(e.message); stopped = true; break; }
        op.tries++; op.error = e.message;
      } finally { op.sending = false; }
    }
  } finally {
    await persistQueue(); await persistCache();
    S.flushing = false; changed();
    // Saves made while this round was sending go out now.
    if (flushAgain && !stopped) { flushAgain = false; flush(); }
    else flushAgain = false;
  }
}

// GitHub no longer accepts this phone's token (it expired or was deleted, for
// example because the phone was lost). Drop the phone's copy of the brain at
// once. Unsent saves stay scrambled on the phone, so an owner who simply let
// the token expire can paste a new one and lose nothing.
async function lockOut(message) {
  S.authError = message;
  S.files = {}; S.paths = {}; S.syncedAt = null;
  await persistCache();
  const index = (await getSealed(S.key, 'docs').catch(() => null)) || {};
  for (const p of Object.keys(index)) await putSealed(S.key, 'doc:' + p, null);
  await putSealed(S.key, 'docs', {});
  dataCache.clear();
  changed();
}
export async function replaceToken(token) {
  const { GitHub: GH } = await import('./github.js');
  const gh = new GH(token);
  const u = await gh.user();
  await gh.repoInfo();
  const { updateSecrets } = await import('./vault.js');
  await updateSecrets(S.key, { token, me: S.me, login: u.login });
  S.gh = gh; S.login = u.login; S.authError = null; changed();
  await sync();
}

// Keeps a record self-consistent after a combine: a task that is not blocked
// has no blocked reason; one that is not done has no done time.
function tidy(type, rec) {
  if (type !== 'task') return rec;
  const r = { ...rec };
  if (r.status !== 'blocked') delete r.blocked_reason;
  if (r.status !== 'done') delete r.done_at;
  return r;
}

async function send(op) {
  if (op.kind === 'delete') return sendDelete(op);
  for (const p of photosOf(op)) {
    if (p.sent || (op.photo === p && op.photoSent)) continue;
    try { await S.gh.put(p.path, { b64: p.b64, message: `Photo for ${op.path} (${S.me}, NVR HQ)` }); }
    catch (e) { if (!(e instanceof ApiError && e.status === 422 && /sha/i.test(e.message))) throw e; } // already there from an earlier try
    p.sent = true; await persistQueue();
  }
  if (op.lazySha) { op.baseSha = S.files[op.path]?.sha || null; op.lazySha = false; }
  const text = serialize(op.path, op.type, op.next);
  try {
    const r = await S.gh.put(op.path, { text, sha: op.baseSha || undefined, message: op.message });
    done(op, r.content.sha, text);
  } catch (e) {
    if (!(e instanceof ApiError) || ![409, 422].includes(e.status)) throw e;
    const remote = await S.gh.file(op.path);
    // The save already landed: GitHub kept it but the reply was lost (for
    // example the signal dropped). Nothing more to send.
    if (remote.text === text) return done(op, remote.sha, text);
    // Someone saved this record since we read it, or (for a new file) a file
    // of the same name already exists. Never rename; combine or ask.
    if (!op.base) op.base = {};
    const theirs = parseAt(op.path, remote.text);
    // A decision on text that changed meanwhile is never combined in.
    if ((op.mustMatch || []).some(k => !sameField(theirs[k], op.base[k]))) {
      op.stuck = true; op.error = 'Not saved. ' + STALE;
      S.files[op.path] = { sha: remote.sha, text: remote.text };
      problem({ what: 'clash', record: op.path });
      return;
    }
    const { merged, clashes } = merge(op.base, op.next, theirs);
    if (clashes.length) {
      op.conflict = { fields: clashes, theirs, theirsSha: remote.sha };
      problem({ what: 'clash', record: op.path });
      return;
    }
    // The combined record must still be valid (for example, a decision may
    // not land on an item that has since become one for the owners to
    // discuss). If not, stop and ask, as for a change that moved on.
    if (op.type && !isJson(op.path)) {
      const { body, ...fields } = merged;
      if (newProblems(op.type, fields, theirs).length) {
        op.stuck = true; op.error = 'Not saved. ' + STALE;
        S.files[op.path] = { sha: remote.sha, text: remote.text };
        problem({ what: 'clash', record: op.path });
        return;
      }
    }
    op.next = tidy(op.type, merged); op.base = theirs; op.baseSha = remote.sha;
    const t2 = serialize(op.path, op.type, merged);
    const r = await S.gh.put(op.path, { text: t2, sha: remote.sha, message: op.message + ' [combined with a change made at the same time]' });
    done(op, r.content.sha, t2);
  }
}
async function sendDelete(op) {
  try {
    await S.gh.del(op.path, { sha: op.baseSha, message: op.message });
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (e.status === 404) { /* already gone */ }
    else if ([409, 422].includes(e.status)) {
      const remote = await S.gh.file(op.path).catch(x => { if (x instanceof ApiError && x.status === 404) return null; throw x; });
      if (remote && remote.text !== op.baseText) {
        // Someone changed it since: keep their version, do not delete.
        S.files[op.path] = { sha: remote.sha, text: remote.text };
        S.paths[op.path] = remote.sha;
        S.queue = S.queue.filter(o => o !== op);
        return;
      }
      if (remote) await S.gh.del(op.path, { sha: remote.sha, message: op.message });
    } else throw e;
  }
  delete S.files[op.path]; delete S.paths[op.path];
  S.queue = S.queue.filter(o => o !== op);
}
function done(op, sha, text) {
  S.files[op.path] = { sha, text };
  // A photo just sent is known by name only until the next sync; keep the
  // phone's own copy to show it meanwhile.
  for (const p of photosOf(op)) {
    S.paths[p.path] = 'sent';
    const url = `data:image/jpeg;base64,${p.b64}`;
    dataCache.set(p.path, url); photoCache.set(p.path, url);
  }
  S.paths[op.path] = sha;
  S.queue = S.queue.filter(o => o !== op);
}

export async function resolve(opId, keep) {
  const op = S.queue.find(o => o.id === opId);
  if (!op?.conflict) return;
  const { theirs, theirsSha } = op.conflict;
  if (keep === 'theirs') {
    // Their value wins on the clashing fields; my other changes are kept.
    const { merged, clashes } = merge(op.base, op.next, theirs);
    for (const c of clashes) { if (theirs[c.field] === undefined) delete merged[c.field]; else merged[c.field] = theirs[c.field]; }
    const strip = r => { const { updated_by, updated_at, ...x } = r; return JSON.stringify(Object.entries(x).filter(([, v]) => v !== undefined && v !== '').sort()); };
    if (strip(merged) === strip(theirs)) {
      S.queue = S.queue.filter(o => o !== op);
      S.files[op.path] = { sha: theirsSha, text: serialize(op.path, op.type, theirs) };
    } else {
      op.next = tidy(op.type, { ...merged, updated_by: S.me, updated_at: nowStamp() });
      op.base = theirs; op.baseSha = theirsSha; op.conflict = null;
      S.files[op.path] = { sha: theirsSha, text: serialize(op.path, op.type, op.next), pending: true };
    }
  } else {
    const { merged } = merge(op.base, op.next, theirs); // clashing fields keep mine
    op.next = tidy(op.type, { ...merged, updated_by: S.me, updated_at: nowStamp() });
    op.base = theirs; op.baseSha = theirsSha; op.conflict = null;
    S.files[op.path] = { sha: theirsSha, text: serialize(op.path, op.type, op.next), pending: true };
  }
  // A combined record must still be valid; if not, stop and ask.
  if (S.queue.includes(op) && op.type && !isJson(op.path)) {
    const { body, ...fields } = op.next;
    if (newProblems(op.type, fields, theirs).length) {
      op.stuck = true; op.error = 'Not saved. ' + STALE;
      S.files[op.path] = { sha: theirsSha, text: serialize(op.path, op.type, theirs) };
    }
  }
  await persistQueue(); await persistCache(); changed();
  flush();
}
export async function discard(opId) {
  const op = S.queue.find(o => o.id === opId);
  S.queue = S.queue.filter(o => o.id !== opId);
  if (op && !op.base) delete S.files[op.path];
  await persistQueue(); changed(); sync();
}

// ---- the model the screens use -----------------------------------------
let model = null;
export function data() {
  if (model) return model;
  const recs = (re) => Object.entries(S.files).filter(([p]) => re.test(p)).map(([p, f]) => {
    try { return { path: p, id: p.split('/').slice(-1)[0].replace(/\.md$/, ''), ...parseRecord(f.text), pending: !!f.pending }; }
    catch { return null; }
  }).filter(Boolean);
  const labRecs = kind => Object.entries(S.files).filter(([p]) => p.startsWith(`data/lab/${kind}/`) && p.endsWith('.json')).map(([p, f]) => {
    try { return { ...JSON.parse(f.text), id: p.split('/').pop().replace(/\.json$/, ''), path: p, pending: !!f.pending }; } catch { return null; }
  }).filter(Boolean);
  const yamlFile = p => { try { return S.files[p] ? parseYaml(S.files[p].text) : null; } catch { return null; } };

  const tasks = recs(/^data\/tasks\/[^/]+\.md$/);
  const logs = recs(/^data\/crm\/[^/]+\/log\/[^/]+\.md$/);
  const byContact = {};
  for (const l of logs) (byContact[l.path.split('/')[2]] ||= []).push(l);
  const contacts = recs(/^data\/crm\/[^/]+\/contact\.md$/).map(c => {
    const cid = c.path.split('/')[2];
    const history = (byContact[cid] || []).sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
    const withStage = history.find(l => l.stage);
    const withNext = history.find(l => l.next_step !== undefined || l.next_date !== undefined);
    const real = history.filter(l => l.kind !== 'added' && l.kind !== 'note');
    const next = withNext && withNext.next_step !== 'None' ? withNext : null;
    return {
      ...c, id: cid, history,
      currentStage: withStage ? withStage.stage : c.stage,
      nextStep: next?.next_step || null, nextDate: next?.next_date || null, nextOwner: next?.next_owner || c.owner,
      lastContact: real[0]?.date || null,
    };
  });
  model = {
    tasks, contacts,
    captures: recs(/^data\/captures\/[^/]+\.md$/),
    approvals: recs(/^data\/(approvals|social\/drafts)\/[^/]+\.md$/),
    socialResults: recs(/^data\/social\/results\/[^/]+\.md$/),
    socialDms: recs(/^data\/social\/dms\/[^/]+\.md$/),
    socialWeeks: recs(/^data\/social\/weekly\/[^/]+\.md$/),
    socialFigures: recs(/^data\/social\/figures\/[^/]+\.md$/),
    ideas: recs(/^data\/social\/ideas\/[^/]+\.md$/),
    footageMarks: recs(/^data\/social\/footage\/[^/]+\.md$/),
    socialResearch: recs(/^data\/social\/research\/[^/]+\.md$/),
    waitlist: recs(/^data\/waitlist\/[^/]+\.md$/),
    drops: recs(/^data\/drops\/[^/]+\.md$/).sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.name.localeCompare(b.name)),
    briefings: recs(/^data\/briefings\/[^/]+\.md$/),
    settings: recs(/^data\/settings\/(corey|james)\.md$/),
    muse: recs(/^data\/settings\/muse\.md$/)[0] || null,
    prospecting: recs(/^data\/settings\/prospecting\.md$/)[0] || null,
    duty: recs(/^data\/settings\/routines\.md$/)[0] || null,
    baySettings: recs(/^data\/settings\/bay\.md$/)[0] || null,
    bayDays: recs(/^data\/system\/bay\/\d{4}-\d{2}-\d{2}\.md$/).sort((a, b) => b.day.localeCompare(a.day)),
    meetings: recs(/^data\/meetings\/[a-z0-9-]+\/meeting\.md$/),
    meetingNotes: recs(/^data\/meetings\/[a-z0-9-]+\/(notes|score)-(corey|james)\.md$/),
    quotes: recs(/^data\/mfg\/quotes\/[^/]+\.md$/),
    samples: recs(/^data\/mfg\/samples\/[^/]+\.md$/),
    orders: recs(/^data\/mfg\/orders\/[^/]+\.md$/),
    deliveries: recs(/^data\/mfg\/deliveries\/[^/]+\.md$/),
    landed: recs(/^data\/mfg\/landed\/[^/]+\.md$/),
    channels: recs(/^data\/money\/settings\/channels\.md$/)[0] || null,
    mileageRates: recs(/^data\/money\/settings\/mileage\.md$/)[0] || null,
    pushSubs: recs(/^data\/push\/[^/]+\.md$/),
    events: recs(/^data\/events\/[^/]+\.md$/).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(a.name).localeCompare(String(b.name))),
    money: recs(/^data\/money\/[^/]+\.md$/),
    pours: recs(/^data\/stock\/pours\/[^/]+\.md$/),
    packing: recs(/^data\/stock\/packing\/[^/]+\.md$/),
    batches: recs(/^data\/stock\/batches\/[^/]+\.md$/),
    stockout: recs(/^data\/stock\/out\/[^/]+\.md$/),
    numbers: recs(/^data\/scorecard\/\d{4}-\d{2}-\d{2}\.md$/),
    products: recs(/^data\/products\/[^/]+\.md$/).sort((a, b) => a.id.localeCompare(b.id)),
    lab: { dyes: labRecs('dyes'), recipes: labRecs('recipes') },
    schedule: yamlFile('data/launch/schedule.yaml') || {},
    team: yamlFile('data/team.yaml') || {},
    system: yamlFile('data/system/schedule.yaml'),
    runs: recs(/^data\/system\/runs\/[^/]+\.md$/),
    digests: recs(/^data\/digests\/[^/]+\.md$/),
    feedback: recs(/^data\/feedback\/[^/]+\.md$/),
    appErrors: recs(/^data\/system\/errors\/[^/]+\.md$/),
    proposals: recs(/^data\/improvements\/proposals\/[^/]+\.md$/),
    reviews: recs(/^data\/improvements\/reviews\/[^/]+\.md$/),
    me: S.me,
  };
  return model;
}
