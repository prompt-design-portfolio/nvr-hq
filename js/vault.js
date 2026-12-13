// The phone's locked box. Holds the owner's GitHub token and the phone's copy
// of the brain, scrambled with a key made from the owner's PIN.
//
// - The PIN is stretched with PBKDF2 (600,000 rounds of SHA-256) into an
//   AES-256-GCM key. The PIN itself is never stored.
// - The token, the cached records and the unsent saves are all scrambled with
//   that key. Without the PIN, what is stored on the phone is unreadable.
// - After 10 wrong PINs the box is wiped and the owner signs in again.
// - The unlocked key lives only in memory and is dropped on lock.

const ROUNDS = 600000;
const MAX_FAILS = 10;
const VAULT = 'nvr.vault.v1';
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = buf => { let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function keyFrom(pin, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}
export async function open(key, box) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(dec.decode(pt));
}

export const hasVault = () => !!localStorage.getItem(VAULT);
// How many wrong PINs in a row so far, and the limit (show mode stops short of it).
export const vaultFails = () => { try { return { fails: JSON.parse(localStorage.getItem(VAULT)).fails || 0, max: MAX_FAILS }; } catch { return { fails: 0, max: MAX_FAILS }; } };
const readVault = () => JSON.parse(localStorage.getItem(VAULT));

export async function createVault(pin, secrets) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await keyFrom(pin, salt);
  const box = await seal(key, secrets);
  localStorage.setItem(VAULT, JSON.stringify({ salt: b64(salt), fails: 0, ...box }));
  return key;
}

// Returns { key, secrets } or throws Error with .left = tries remaining.
export async function unlock(pin) {
  const v = readVault();
  if (!v) throw Object.assign(new Error('No sign-in on this phone'), { left: 0 });
  const key = await keyFrom(pin, unb64(v.salt));
  try {
    const secrets = await open(key, v);
    if (v.fails) { v.fails = 0; localStorage.setItem(VAULT, JSON.stringify(v)); }
    return { key, secrets };
  } catch {
    v.fails = (v.fails || 0) + 1;
    if (v.fails >= MAX_FAILS) { await wipe(); throw Object.assign(new Error('Too many wrong PINs. This phone has been signed out.'), { left: 0 }); }
    localStorage.setItem(VAULT, JSON.stringify(v));
    throw Object.assign(new Error('Wrong PIN'), { left: MAX_FAILS - v.fails });
  }
}

export async function updateSecrets(key, secrets) {
  const v = readVault();
  Object.assign(v, await seal(key, secrets));
  localStorage.setItem(VAULT, JSON.stringify(v));
}

// ---- encrypted key-value store in IndexedDB for the cache and the outbox ----
function db() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('nvr-hq', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => { d.close(); resolve(req && req.result); };
    tx.onerror = () => { d.close(); reject(tx.error); };
  });
}
export async function putSealed(key, name, obj) { const box = await seal(key, obj); await idb('readwrite', s => s.put(box, name)); }
export async function getSealed(key, name) { const box = await idb('readonly', s => s.get(name)); return box ? open(key, box) : null; }

export async function wipe() {
  localStorage.removeItem(VAULT);
  await new Promise(r => { const q = indexedDB.deleteDatabase('nvr-hq'); q.onsuccess = q.onerror = q.onblocked = () => r(); });
}
