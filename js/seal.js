// Locking a phone's push address before it is saved (owners, 13 Dec 2026).
// No app state here, so the tests can run it outside a browser.
import { SEAL_TO, SEAL_INFO } from './push-config.js';

export const fromB64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0));
export const toB64u = b => { let t = ''; for (const x of new Uint8Array(b)) t += String.fromCharCode(x); return btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };

// Lock text so only the holder of the private half of SEAL_TO can read it:
// a one-off key pair, ECDH with SEAL_TO, HKDF-SHA-256, AES-256-GCM.
// Output: one-off public key (65 bytes) | nonce (12) | locked text and tag.
export async function seal(text, sealTo = SEAL_TO) {
  const c = crypto.subtle;
  const eph = await c.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const to = await c.importKey('raw', fromB64u(sealTo), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = await c.deriveBits({ name: 'ECDH', public: to }, eph.privateKey, 256);
  const ephRaw = new Uint8Array(await c.exportKey('raw', eph.publicKey));
  const hk = await c.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const key = await c.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: ephRaw, info: new TextEncoder().encode(SEAL_INFO) }, hk, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = new Uint8Array(await c.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)));
  const all = new Uint8Array(ephRaw.length + iv.length + box.length);
  all.set(ephRaw, 0); all.set(iv, ephRaw.length); all.set(box, ephRaw.length + iv.length);
  return toB64u(all);
}

