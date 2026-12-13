// First-time sign-in on a phone, and the PIN screen after that.
import { h, fill } from '../util.js';
import { GitHub, CONFIG } from '../github.js';
import { createVault, unlock, wipe } from '../vault.js';

const logo = () => h('img.logo', { src: 'icons/icon-192.png', alt: 'NVR' });

export function setupScreen(root, onDone) {
  let step = 'token', token = '', login = '', me = null, pin1 = '';
  const draw = () => {
    fill(root, h('main.gate', step === 'token' ? tokenStep() : step === 'who' ? whoStep() : pinStep()));
  };
  const tokenStep = () => {
    const input = h('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'github_pat_…', 'aria-label': 'GitHub token', autofocus: true });
    const msg = h('p.field-error', { role: 'alert' });
    const btn = h('button.primary.big.wide', { type: 'submit' }, 'Check token');
    const form = h('form', {
      onsubmit: async e => {
        e.preventDefault();
        token = input.value.trim();
        if (!token) { msg.textContent = 'Paste your token first.'; return; }
        btn.disabled = true; btn.textContent = 'Checking…'; msg.textContent = '';
        try {
          const gh = new GitHub(token);
          const u = await gh.user();
          const r = await gh.repoInfo();
          if (r.permissions && !r.permissions.push) throw new Error('This token can read but not save. Give it "Contents: Read and write".');
          login = u.login; step = 'who'; draw();
        } catch (err) {
          msg.textContent = err.message || 'That did not work.';
          btn.disabled = false; btn.textContent = 'Check token';
        }
      },
    }, h('label', { for: 'tok' }, 'Your GitHub token for NVR HQ'), Object.assign(input, { id: 'tok' }), msg,
      h('div', { style: 'height:14px' }), btn);
    return [logo(), h('h1', 'NVR HQ'), h('p.lead', 'Sign in once on this phone. After that it is just your PIN.'), form,
      h('details.small.muted', { style: 'margin-top:22px' }, h('summary', 'How do I get a token?'),
        h('ol', h('li', 'On github.com: your photo → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.'),
          h('li', `Resource owner: ${CONFIG.owner}. Repository access: only ${CONFIG.repo}.`),
          h('li', 'Permissions → Repository → Contents: Read and write. Nothing else.'),
          h('li', 'Expiry: 1 year. Generate, copy, paste it here.')),
        h('p', 'The full guide with pictures is in the brain: docs/guides/hub-setup.md.'))];
  };
  const whoStep = () => [logo(), h('h1', 'Who are you?'), h('p.lead', `Signed in to GitHub as ${login}.`),
    h('div.stack', ...['Corey', 'James'].map(n => h('button.big.wide', { onclick: () => { me = n; step = 'pin'; draw(); } }, n)))];
  const pinStep = () => {
    const confirming = !!pin1;
    return pinPad({
      title: confirming ? 'Type it again' : 'Choose a 6-digit PIN',
      lead: confirming ? 'To be sure.' : 'You will use it to open the hub. It never leaves this phone.',
      onPin: async (pin, reset, fail) => {
        if (!confirming) { pin1 = pin; draw(); return; }
        if (pin !== pin1) { pin1 = ''; fail('The two PINs did not match. Start again.'); setTimeout(draw, 1200); return; }
        const key = await createVault(pin, { token, me, login });
        onDone({ key, token, me, login });
      },
    });
  };
  draw();
}

export function unlockScreen(root, onDone) {
  fill(root, h('main.gate', pinPad({
    title: 'NVR HQ', lead: 'Enter your PIN',
    onPin: async (pin, reset, fail) => {
      try {
        const { key, secrets } = await unlock(pin);
        onDone({ key, ...secrets });
      } catch (e) {
        if (e.left === 0) { fail(e.message); setTimeout(() => location.reload(), 2500); }
        else fail(`${e.message}. ${e.left} tries left.`);
      }
    },
    extra: h('button.ghost.wide', { style: 'margin-top:18px', onclick: async () => {
      if (confirm('Sign this phone out? Anything not yet sent will be lost. You will need your token again.')) { await wipe(); location.reload(); }
    } }, 'Forgot PIN? Sign out this phone'),
  })));
}

export function pinPad({ title, lead, onPin, extra }) {
  let pin = '', busy = false;
  const dots = h('div.pin-dots', { 'aria-hidden': 'true' });
  const msg = h('p.field-error', { role: 'alert', style: 'text-align:center;min-height:22px' });
  const live = h('span.sr', { 'aria-live': 'polite' });
  const drawDots = () => { dots.replaceChildren(...Array.from({ length: 6 }, (_, i) => h('span' + (i < pin.length ? '.on' : '')))); live.textContent = `${pin.length} of 6 digits`; };
  const reset = () => { pin = ''; busy = false; drawDots(); };
  const fail = m => { msg.textContent = m; reset(); };
  const press = async d => {
    if (busy) return;
    if (d === 'del') { pin = pin.slice(0, -1); drawDots(); return; }
    if (pin.length >= 6) return;
    pin += d; drawDots(); msg.textContent = '';
    if (pin.length === 6) { busy = true; msg.textContent = 'Opening…'; await onPin(pin, reset, fail); }
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  const pad = h('div.pad', ...keys.map(k => k === '' ? h('span.blank') :
    h('button', { type: 'button', 'aria-label': k === 'del' ? 'Delete' : k, onclick: () => press(k) }, k === 'del' ? '⌫' : k)));
  // A hardware or on-screen keyboard works too.
  const kb = h('input.sr', { type: 'tel', inputmode: 'numeric', 'aria-label': 'PIN', autocomplete: 'off',
    oninput: e => { const v = e.target.value.replace(/\D/g, ''); e.target.value = ''; for (const c of v) press(c); },
    onkeydown: e => { if (e.key === 'Backspace') press('del'); } });
  drawDots();
  return [logo(), h('h1', title), h('p.lead', lead), dots, live, msg, pad, kb, extra || null];
}
