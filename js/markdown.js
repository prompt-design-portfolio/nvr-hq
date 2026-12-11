// Shows a Markdown document (such as docs/guides/user-guide.md) as screen
// elements. It handles what the guides use: headings, paragraphs, lists
// (nested, with tables inside), tables, bold, italic, code, links and rules.
// It builds elements directly and never inserts raw HTML, so a document can
// not run code in the app.
import { h } from './util.js';

const indentOf = s => s.match(/^ */)[0].length;
const LIST = /^( *)([-*]|\d+\.) +(.*)$/;

function inline(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|\*[^*\s][^*]*\*|https?:\/\/[^\s)]+)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('**')) out.push(h('strong', ...inline(t.slice(2, -2))));
    else if (t.startsWith('`')) out.push(h('code', t.slice(1, -1)));
    else if (t.startsWith('[')) {
      const [, label, href] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t);
      out.push(/^https?:/.test(href) ? h('a', { href, target: '_blank', rel: 'noopener' }, label) : label);
    } else if (t.startsWith('*')) out.push(h('em', t.slice(1, -1)));
    else out.push(h('a', { href: t, target: '_blank', rel: 'noopener' }, t));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());

export function renderMarkdown(text) {
  return blocks(text.replace(/\r/g, '').split('\n'));
}

function blocks(lines) {
  const out = [];
  let para = [];
  const flush = () => { if (para.length) { out.push(h('p', ...inline(para.join(' ')))); para = []; } };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    let m;
    if (!trimmed) { flush(); i++; continue; }
    if ((m = /^(#{1,4}) +(.*)$/.exec(trimmed)) && indentOf(line) === 0) {
      flush(); out.push(h(`h${Math.min(Math.max(m[1].length, 2), 4)}`, ...inline(m[2]))); i++; continue;
    }
    if (/^-{3,}$/.test(trimmed)) { flush(); out.push(h('hr')); i++; continue; }
    if (trimmed.startsWith('|')) {
      flush();
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(cells(lines[i])); i++; }
      const body = rows.filter((r, k) => k !== 1 || !r.every(c => /^:?-+:?$/.test(c)));
      const [head, ...rest] = body;
      out.push(h('div.table-wrap', h('table',
        h('thead', h('tr', ...head.map(c => h('th', ...inline(c))))),
        h('tbody', ...rest.map(r => h('tr', ...r.map(c => h('td', ...inline(c)))))))));
      continue;
    }
    if ((m = LIST.exec(line))) {
      flush();
      const base = m[1].length;
      const ordered = /\d/.test(m[2]);
      const items = [];
      while (i < lines.length) {
        const l = lines[i];
        const lm = LIST.exec(l);
        if (lm && lm[1].length === base) {
          items.push({ first: lm[3], rest: [], pad: base + lm[2].length + 1 });
          i++; continue;
        }
        if (!l.trim()) {
          // A blank line continues the list only if more of it follows.
          let k = i + 1;
          while (k < lines.length && !lines[k].trim()) k++;
          const next = lines[k];
          if (next !== undefined && (indentOf(next) > base || (LIST.exec(next) && LIST.exec(next)[1].length === base))) {
            items.at(-1).rest.push(''); i++; continue;
          }
          break;
        }
        if (indentOf(l) > base) {
          const it = items.at(-1);
          it.rest.push(l.slice(Math.min(indentOf(l), it.pad)));
          i++; continue;
        }
        break;
      }
      out.push(h(ordered ? 'ol' : 'ul', ...items.map(it => {
        // Lines straight after the first one, before any blank, belong to the same sentence.
        const glued = [];
        while (it.rest.length && it.rest[0].trim() && !LIST.exec(it.rest[0]) && !it.rest[0].trim().startsWith('|')) glued.push(it.rest.shift().trim());
        return h('li', ...inline([it.first, ...glued].join(' ')), ...blocks(it.rest));
      })));
      continue;
    }
    para.push(trimmed);
    i++;
  }
  flush();
  return out;
}
