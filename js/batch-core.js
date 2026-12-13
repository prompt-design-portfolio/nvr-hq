// Batch codes (owners, 13 Dec 2026). Every batch of baits, poured by us or
// made by a factory, gets a short code printed on its packs, with a QR code
// that opens a public page for that batch.
//
// Code: NB-<year letter><day of year>-<size><sequence>, for example
// NB-L347-5A: L is 2026 (A is 2015), day 347 is 13 December, 5 inch, the
// first 5 inch batch that day. Short to print, easy to read aloud, and it
// says nothing private.
import qrcode from './vendor/qrcode.mjs';

export const CODE_RE = /^NB-[A-Z]\d{3}-[57][A-Z]$/;
// The QR's address. The public page shows only "NVR Baits" and a link to the
// store until an owner publishes that batch. Decide the final address before
// packs are printed: a printed QR can never be changed.
export const BATCH_PAGE = 'https://prompt-design-portfolio.github.io/nvr-bay/b/';
export const batchUrl = code => `${BATCH_PAGE}#${code}`;
export const MATERIALS = { 'PVC plastisol': 'PVC plastisol', TPE: 'TPE', other: 'Other' };

const yearLetter = y => String.fromCharCode(65 + (y - 2015));
function dayOfYear(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000) + 1;
}

// The next free code for a date and size, given the codes already used.
export function nextCode(date, size, used = []) {
  const y = Number(date.slice(0, 4));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || y < 2015 || y > 2040) return null;
  const s = String(size).startsWith('7') ? '7' : String(size).startsWith('5') ? '5' : null;
  if (!s) return null;
  const stem = `NB-${yearLetter(y)}${String(dayOfYear(date)).padStart(3, '0')}-${s}`;
  const taken = new Set(used);
  for (let i = 0; i < 26; i++) { const c = stem + String.fromCharCode(65 + i); if (!taken.has(c)) return c; }
  return null;
}

// Reads a code back: the date and size it stands for.
export function readCode(code) {
  if (!CODE_RE.test(code)) return null;
  const y = 2015 + code.charCodeAt(3) - 65;
  const doy = Number(code.slice(4, 7));
  const d = new Date(Date.UTC(y, 0, doy));
  if (d.getUTCFullYear() !== y) return null;
  return { date: d.toISOString().slice(0, 10), size: `${code[8]} inch`, seq: code.charCodeAt(9) - 64 };
}

// The QR as an SVG, sized for print: `mm` across including the quiet zone.
// Error correction M survives a scuffed pack.
export function qrSvg(text, { mm = 20 } = {}) {
  const q = qrcode(0, 'M');
  q.addData(text, 'Byte');
  q.make();
  const n = q.getModuleCount(), quiet = 4, size = n + quiet * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  return { modules: n, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${mm}mm" height="${mm}mm" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>` };
}

// The only fields a published batch page shows. Nothing else leaves the brain.
export function publicBatch(b) {
  return {
    code: b.code, size: b.size, colour: b.colour, made: String(b.date || '').slice(0, 7),
    origin: b.source === 'hand' ? 'Hand-poured in Maryland' : `Made in ${b.country}`,
    material: b.material === 'other' ? null : b.material,
  };
}
