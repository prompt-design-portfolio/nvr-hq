// Talks to GitHub's API with the owner's own token. This is the only place the
// hub reaches the network for data. It can read and write files in the one
// private repository the token allows, and nothing else.

export const CONFIG = {
  api: 'https://api.github.com',
  owner: 'prompt-design-portfolio',
  repo: 'NVRBaits',
  branch: 'main',
};
// For automated tests only: a developer can point the hub at a fake GitHub on
// their own machine. It is read from local storage, never from a link, so
// nobody can redirect someone else's token.
// It only works when the hub itself is running on this computer (localhost).
if (['localhost', '127.0.0.1'].includes(location.hostname)) {
  try { Object.assign(CONFIG, JSON.parse(localStorage.getItem('nvr.dev') || '{}')); } catch {}
}

export class Offline extends Error {}
export class ApiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

const enc = new TextEncoder();
const dec = new TextDecoder();
export const toB64 = text => { const u = enc.encode(text); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const fromB64 = b => dec.decode(Uint8Array.from(atob(b.replace(/\n/g, '')), c => c.charCodeAt(0)));

export class GitHub {
  constructor(token, cfg = CONFIG) { this.token = token; this.cfg = cfg; }
  get base() { return `${this.cfg.api}/repos/${this.cfg.owner}/${this.cfg.repo}`; }

  async req(method, url, body) {
    let res;
    try {
      res = await fetch(url.startsWith('http') ? url : this.cfg.api + url, {
        method, cache: 'no-store',
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) { throw new Offline('No connection'); }
    if (res.ok) return res.status === 204 ? null : res.json();
    let msg = res.statusText;
    try { msg = (await res.json()).message || msg; } catch {}
    if (res.status === 401) msg = 'GitHub did not accept the token. It may have expired or been deleted.';
    if (res.status === 404) msg = 'The repository was not found with this token. Check the token gives access to ' + this.cfg.repo + '.';
    throw new ApiError(res.status, msg);
  }

  user() { return this.req('GET', '/user'); }
  repoInfo() { return this.req('GET', this.base); }
  tree() { return this.req('GET', `${this.base}/git/trees/${encodeURIComponent(this.cfg.branch)}?recursive=1`); }
  blob(sha) { return this.req('GET', `${this.base}/git/blobs/${sha}`); }
  // The save history since a time (the newest 100 commits at most).
  commits(since) { return this.req('GET', `${this.base}/commits?sha=${encodeURIComponent(this.cfg.branch)}&since=${encodeURIComponent(since)}&per_page=100`); }
  async file(path) {
    const r = await this.req('GET', `${this.base}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(this.cfg.branch)}`);
    return { sha: r.sha, text: fromB64(r.content) };
  }
  // Removes one file as one commit, only if it is still the version we saw.
  del(path, { sha, message }) {
    return this.req('DELETE', `${this.base}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, { message, sha, branch: this.cfg.branch });
  }
  // Writes one file as one commit. sha is the version we started from; GitHub
  // refuses the write (409) if the file has changed since, so nothing is
  // silently overwritten. A new file is written with no sha.
  put(path, { text, b64, sha, message }) {
    return this.req('PUT', `${this.base}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, {
      message, branch: this.cfg.branch, content: b64 ?? toB64(text), ...(sha ? { sha } : {}),
    });
  }
}
