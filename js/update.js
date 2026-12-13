// The update prompt (Corey, 13 Dec 2026). When a newer version of the app is
// on the live site, a bar says "Update ready, tap to reload"; tapping it
// fetches the new version and reloads. A record made by a newer version that
// this copy cannot check gets a plain message with the same update, instead
// of a rule message meant for developers.
import { h } from './util.js';
import { VERSION } from './version.js';

export const NEEDS_UPDATE = 'This needs the newest version. Tap to update.';
// Rule messages that only a newer version's record can cause: a field, a type
// or a choice this copy does not know. An owner cannot type these.
export const needsUpdate = errs => (errs || []).some(e => /^unknown field |must be one of: |must be from: /.test(String(e)));

let newest = null;
export async function newestVersion() {
  try {
    const r = await fetch(`js/version.js?check=${Date.now()}`, { cache: 'no-store' });
    const m = r.ok ? (await r.text()).match(/VERSION = '([^']+)'/) : null;
    if (m) newest = m[1];
  } catch {}
  return newest;
}
export const knownNewer = () => newest && newest !== VERSION ? newest : null;

export async function checkForUpdate() {
  if (navigator.onLine === false) return null;
  const v = await newestVersion();
  if (v && v !== VERSION) showUpdateBar();
  return v;
}

export function showUpdateBar(text = 'Update ready, tap to reload') {
  let bar = document.getElementById('update-bar');
  if (!bar) {
    bar = h('button#update-bar', { type: 'button', 'data-update-bar': '', onclick: applyUpdate });
    document.body.append(bar);
  }
  bar.textContent = text;
  return bar;
}

// Fetch the new version into the phone, then reload onto it. With no
// service worker (or if it takes too long) it simply reloads.
export async function applyUpdate() {
  showUpdateBar('Updating…');
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.update();
      const w = reg.installing || reg.waiting;
      if (w && w.state !== 'activated') await new Promise(res => {
        const done = () => ['activated', 'redundant'].includes(w.state) && res();
        w.addEventListener('statechange', done);
        setTimeout(res, 10000);
      });
    }
  } catch {}
  location.reload();
}

// A new service worker finishing its install while this page runs means a
// new version is on the phone: offer it.
export function watchForUpdates(reg) {
  if (!reg) return;
  const had = !!navigator.serviceWorker.controller;
  reg.addEventListener('updatefound', () => {
    const w = reg.installing;
    w?.addEventListener('statechange', () => { if (w.state === 'activated' && had) showUpdateBar(); });
  });
}
