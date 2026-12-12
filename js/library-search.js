// Library search: plain functions, no screen, so the tests can run them too.
export const words = q => q.toLowerCase().split(/\s+/).filter(Boolean);

// Every word must appear somewhere; title, heading and file-word hits rank
// first (file words: sizes written out, the section, what kind of file).
export function search(items, q) {
  const ws = words(q);
  if (!ws.length) return items;
  const out = [];
  for (const it of items) {
    const title = it.title.toLowerCase(), where = it.path.toLowerCase();
    const heads = ((it.headings || []).join(' ') + ' ' + (it.words || '')).toLowerCase(), text = (it.text || '').toLowerCase();
    if (!ws.every(w => title.includes(w) || where.includes(w) || heads.includes(w) || text.includes(w))) continue;
    let score = 0;
    for (const w of ws) score += (title.includes(w) ? 20 : 0) + (heads.includes(w) ? 5 : 0) + (where.includes(w) ? 3 : 0) + Math.min(10, text.split(w).length - 1);
    out.push({ it, score });
  }
  return out.sort((a, b) => b.score - a.score || a.it.title.localeCompare(b.it.title)).map(x => x.it);
}

// A few words either side of the first match in a document's text.
export function snippet(it, q) {
  const text = it.text || '';
  const low = text.toLowerCase();
  // The whole phrase if it is there, else the longest word searched for.
  const phrase = q.toLowerCase().trim().replace(/\s+/g, ' ');
  const longest = words(q).sort((a, b) => b.length - a.length)[0] || '';
  let at = low.indexOf(phrase);
  if (at < 0) at = low.indexOf(longest);
  if (at < 0) at = Infinity;
  if (!isFinite(at)) return '';
  const from = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 50)));
  return (from > 0 ? '… ' : '') + text.slice(from, at + 90).replace(/\s+/g, ' ').trim() + ' …';
}

