// Alerts with the app closed (owners, 13 Dec 2026). The phone signs up with
// its own push service (Google's on Android, Apple's on iPhone), locks the
// address it is given with the alert job's public key, and saves only the
// locked text in data/push/. The alert job in the private repository opens
// it and sends a count and a type, nothing else. See the user guide.
import { save, remove, data } from './store.js';
import { APP_SERVER } from './push-config.js';
import { seal, fromB64u } from './seal.js';

const KEY = 'nvr.push';

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification !== 'undefined';
// iPhone offers push only to an app added to the home screen.
export const isIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const device = () => isIphone() ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android phone' : 'Computer';

// This phone's sign-up: the file it saved, if that file is still in the brain.
export function pushFile() {
  const p = localStorage.getItem(KEY);
  return p && data().pushSubs.some(r => r.path === p) ? p : null;
}

export async function pushOn() {
  if (!pushSupported() || Notification.permission !== 'granted' || !pushFile()) return false;
  const reg = await navigator.serviceWorker.ready;
  return !!(await reg.pushManager.getSubscription());
}

// Returns '' on success, or a plain sentence saying what stopped it.
export async function turnOnPush(me) {
  if (!pushSupported()) return isIphone() ? 'On iPhone, add NVR HQ to the Home Screen first (Share, Add to Home Screen), then open it from there.' : 'This browser cannot get alerts with the app closed.';
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') return 'Alerts are blocked for NVR HQ in this phone\'s settings. Allow notifications for it there, then try again.';
  const reg = await navigator.serviceWorker.ready;
  let sub;
  try { sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(APP_SERVER) }); }
  catch { return 'The phone\'s push service did not answer. Check the signal and try again.'; }
  const sealed = await seal(JSON.stringify(sub.toJSON()));
  const old = localStorage.getItem(KEY);
  const path = old && data().pushSubs.some(r => r.path === old) ? old : `data/push/${String(me).toLowerCase()}-${Math.random().toString(36).slice(2, 8)}.md`;
  const base = data().pushSubs.find(r => r.path === path);
  const rec = { owner: me, device: device(), sealed };
  const errs = await save(path, rec, { base: base ? { owner: base.owner, device: base.device, sealed: base.sealed, updated_by: base.updated_by, updated_at: base.updated_at } : null, message: 'Alerts: a phone signed up' });
  if (errs.length) return errs.join('; ');
  localStorage.setItem(KEY, path);
  return '';
}

export async function turnOffPush() {
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch {}
  const p = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  if (p && data().pushSubs.some(r => r.path === p)) await remove(p, { message: 'Alerts: a phone signed off' });
}
