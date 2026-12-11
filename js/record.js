// Reads and writes record files: a YAML header between --- lines, then notes.
import yaml from '../vendor/js-yaml.mjs';
import { TYPES } from './schema.js';

const OPTS = { schema: yaml.CORE_SCHEMA };

export function parseRecord(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { body: text.trim() };
  const head = yaml.load(m[1], OPTS) || {};
  for (const k of Object.keys(head)) {
    const v = head[k];
    if (typeof v === 'number' && /date|due|week|_at$/.test(k)) head[k] = String(v);
  }
  return { ...head, body: (m[2] || '').replace(/^\n+/, '').replace(/\s+$/, '') };
}

export function serializeRecord(typeName, rec) {
  const order = Object.keys(TYPES[typeName]?.fields || {});
  const out = {};
  for (const k of order) {
    const v = rec[k];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) continue;
    out[k] = v;
  }
  for (const k of Object.keys(rec)) if (k !== 'body' && !(k in out) && !order.includes(k)) out[k] = rec[k];
  const head = yaml.dump(out, { ...OPTS, lineWidth: -1, quotingType: '"' });
  const body = (rec.body || '').trim();
  return `---\n${head}---\n${body ? '\n' + body + '\n' : ''}`;
}

export function parseYaml(text) { return yaml.load(text, OPTS); }
