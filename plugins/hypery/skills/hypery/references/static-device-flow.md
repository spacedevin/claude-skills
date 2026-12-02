# Static page with the device flow (complete single file)

Use this for a plain HTML page, a Claude artifact, a desktop wrapper or anything without a redirect URL. The person approves a short code at `https://hypery.ai/device` in any browser; the page polls and gets the same tokens as the redirect flow. Every `/api/*` route allows any origin, so `fetch` works from any page (inside a Claude artifact, see `install-as-app.md`: artifacts can't reach other sites unless installed with full access).

Before it works, the app owner must:
1. Create their own app at hypery.ai → Your apps, with scopes `read ai:chat ai:models billing:read` (add `ai:images` only if you use `/api/v1/images` or predictions; image models through chat need only `ai:chat`).
2. Turn on **Sign in from other devices** in the app's Settings.
3. Replace `YOUR_CLIENT_ID` below with their public client ID. No secret.

## Protocol in brief

| Step | Request | Response |
|---|---|---|
| Start | `POST /api/oauth/device_authorization` form or JSON: `client_id`, `scope` (required, every scope must be registered on the app) | `{ device_code, user_code: "BCDF-GHJK", verification_uri, verification_uri_complete, expires_in: 600, interval: 5 }` |
| Poll | `POST /api/oauth/token` `grant_type=urn:ietf:params:oauth:grant-type:device_code&device_code=…&client_id=…` every `interval` s | 400 `{error}`: `authorization_pending` (keep going), `slow_down` (add 5 s), `access_denied`, `expired_token`, `invalid_grant`, `unauthorized_client` (stop). 200 `{ access_token, token_type: "Bearer", expires_in, refresh_token, scope }` once. |
| Refresh | `POST /api/oauth/token` `grant_type=refresh_token&refresh_token=…&client_id=…` | new token pair (the refresh token rotates: store the new one) |
| Sign out | `POST /api/oauth/revoke` JSON `{ token: refresh_token, token_type_hint: "refresh_token", client_id }` | revokes the whole token family |

Errors: `unauthorized_client` at start means the device toggle is off; `invalid_scope` means you asked for a scope the app didn't register; 429 `rate_limited` is 10 starts per minute per IP.

## The file

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hypery Chat</title>
<style>
  :root { --bg:#fff; --fg:#111; --muted:#666; --line:#ddd; --accent:#4f46e5; }
  @media (prefers-color-scheme: dark) { :root { --bg:#111; --fg:#eee; --muted:#999; --line:#333; } }
  body { margin:0; font:15px/1.5 system-ui, sans-serif; background:var(--bg); color:var(--fg); }
  main { max-width:760px; margin:0 auto; padding:16px; }
  header { display:flex; gap:8px; align-items:center; flex-wrap:wrap; border-bottom:1px solid var(--line); padding-bottom:8px; }
  header .grow { flex:1; }
  select, input, button { font:inherit; padding:6px 10px; border:1px solid var(--line); border-radius:8px; background:var(--bg); color:var(--fg); }
  button.primary { background:var(--accent); color:#fff; border-color:var(--accent); }
  #log { min-height:50vh; padding:12px 0; }
  .msg { margin:10px 0; white-space:pre-wrap; } .msg.user { color:var(--muted); }
  .msg img { max-width:100%; border-radius:8px; display:block; margin-top:6px; }
  form { display:flex; gap:8px; } form input { flex:1; }
  .code { font:600 28px ui-monospace, monospace; letter-spacing:2px; }
  [hidden] { display:none !important; }
</style>
</head>
<body>
<main>
  <section id="signin">
    <h1>Hypery Chat</h1>
    <p>Sign in with your Hypery account. The team you pick pays for usage.</p>
    <button class="primary" id="start">Sign in</button>
    <div id="pending" hidden>
      <p>Open <a id="verify" target="_blank" rel="noopener">hypery.ai/device</a> and confirm this code:</p>
      <p class="code" id="code"></p>
      <p id="status">Waiting for approval…</p>
    </div>
  </section>

  <section id="app" hidden>
    <header>
      <strong id="who"></strong><span class="grow"></span>
      <select id="team" title="Team that pays"></select>
      <input id="model" list="models" value="openai/gpt-4o-mini" size="28" title="Model">
      <datalist id="models"></datalist>
      <span id="balance"></span>
      <button id="signout">Sign out</button>
    </header>
    <div id="log"></div>
    <form id="ask">
      <input id="prompt" placeholder="Ask anything. Start with /image to draw." autocomplete="off">
      <button class="primary">Send</button>
    </form>
  </section>
</main>

<script type="module">
const HY = 'https://hypery.ai';
const CLIENT_ID = 'YOUR_CLIENT_ID';                     // public; never put the client secret here
const SCOPE = 'read ai:chat ai:models billing:read';     // must all be registered on the app
const IMAGE_MODEL = 'google/gemini-3.1-flash-image';
const $ = (s) => document.querySelector(s);

// ---------- tokens ----------
const store = {
  get: () => { try { return JSON.parse(localStorage.getItem('hypery.tokens')); } catch { return null; } },
  set: (t) => { try { localStorage.setItem('hypery.tokens', JSON.stringify(t)); } catch {} },
  clear: () => { try { localStorage.removeItem('hypery.tokens'); } catch {} },
};
const save = (t) => store.set({ access: t.access_token, refresh: t.refresh_token, exp: Date.now() + (t.expires_in - 60) * 1000 });

async function form(path, fields) {
  const r = await fetch(HY + path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields) });
  return { ok: r.ok, status: r.status, ...(await r.json().catch(() => ({}))) };
}

let refreshing = null;                                  // single-flight refresh
async function refresh() {
  refreshing ??= (async () => {
    const t = store.get();
    const r = t?.refresh && await form('/api/oauth/token', { grant_type: 'refresh_token', refresh_token: t.refresh, client_id: CLIENT_ID });
    if (!r?.ok) { store.clear(); throw new Error('signed out'); }
    save(r);
  })().finally(() => { refreshing = null; });
  return refreshing;
}
async function token() {
  const t = store.get();
  if (!t) throw new Error('signed out');
  if (Date.now() > t.exp) await refresh();
  return store.get().access;
}

// fetch with the token and the selected team; one silent refresh on 401
let teamId = localStorage.getItem('hypery.team') || '';
async function api(path, init = {}) {
  const send = async () => fetch(HY + path, { ...init, headers: {
    ...init.headers, Authorization: `Bearer ${await token()}`,
    ...(teamId && { 'x-hypery-active-organization-id': teamId }),
  } });
  let r = await send();
  if (r.status === 401) { await refresh(); r = await send(); }
  return r;
}
async function explain(r) {
  const body = await r.json().catch(() => ({}));
  const code = body.error?.code || body.error || '';
  if (r.status === 401) { signOut(); return 'Your session ended. Sign in again.'; }
  if (r.status === 402) return `This team can't pay right now (${code}). Pick another team or add credits at hypery.ai.`;
  if (r.status === 429) return `Limit reached (${code}). Wait a moment or raise the team's spending limit.`;
  return body.error?.message || body.message || `Error ${r.status}`;
}

// ---------- device sign-in ----------
$('#start').onclick = async () => {
  const start = await form('/api/oauth/device_authorization', { client_id: CLIENT_ID, scope: SCOPE });
  if (!start.ok) { alert(start.error_description || start.error); return; }
  $('#start').hidden = true; $('#pending').hidden = false;
  $('#code').textContent = start.user_code;
  $('#verify').href = start.verification_uri_complete;
  window.open(start.verification_uri_complete, '_blank', 'noopener');
  let wait = start.interval;
  const deadline = Date.now() + start.expires_in * 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, wait * 1000));
    const t = await form('/api/oauth/token', { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: start.device_code, client_id: CLIENT_ID });
    if (t.ok) { save(t); return boot(); }
    if (t.error === 'authorization_pending') continue;
    if (t.error === 'slow_down') { wait += 5; continue; }
    $('#status').textContent = t.error === 'access_denied' ? 'Sign-in was denied.' : `Sign-in failed: ${t.error}`;
    break;
  }
  $('#start').hidden = false;
};

async function signOut() {
  const t = store.get();
  if (t?.refresh) fetch(HY + '/api/oauth/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: t.refresh, token_type_hint: 'refresh_token', client_id: CLIENT_ID }) }).catch(() => {});
  store.clear(); location.reload();
}
$('#signout').onclick = signOut;

// ---------- app ----------
async function boot() {
  $('#signin').hidden = true; $('#app').hidden = false;
  const me = await (await api('/api/user/me')).json();         // { id, name, email?, image, slug, client_id }
  $('#who').textContent = me.name || 'Signed in';

  const { memberships = [] } = await (await api('/api/auth/list_memberships')).json();
  const teams = memberships.map((m) => m.team);
  if (!teams.some((t) => t.id === teamId)) teamId = teams.find((t) => t.isPersonal)?.id || teams[0]?.id || '';
  $('#team').innerHTML = teams.map((t) => `<option value="${t.id}">${t.isPersonal ? 'Personal' : t.name.replace(/</g, '&lt;')}</option>`).join('');
  $('#team').value = teamId;
  $('#team').onchange = () => { teamId = $('#team').value; localStorage.setItem('hypery.team', teamId); showBalance(); };
  showBalance();

  const models = await (await fetch(`${HY}/api/v1/models?category=chat&limit=1000`)).json();  // public
  $('#models').innerHTML = models.data.map((m) => `<option value="${m.id}">${m.name}</option>`).join('');
}

async function showBalance() {
  const r = await api('/api/wallet/state');
  if (!r.ok) { $('#balance').textContent = ''; return; }
  const w = await r.json();
  // vag_passthrough: billed per use on the team's card, balance always 0, so show nothing
  $('#balance').textContent = w.mode === 'vag_passthrough' ? '' : `$${(w.balance.current / 100).toFixed(2)}`;
}

const history = [];
function bubble(cls, text) {
  const d = Object.assign(document.createElement('div'), { className: `msg ${cls}`, textContent: text });
  $('#log').append(d); return d;
}

$('#ask').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('#prompt').value.trim(); if (!text) return;
  $('#prompt').value = '';
  bubble('user', text);
  const out = bubble('assistant', '…');
  try {
    if (text.startsWith('/image ')) return await image(text.slice(7), out);
    history.push({ role: 'user', content: text });
    const r = await api('/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: $('#model').value, stream: true, messages: history }) });
    if (!r.ok) { out.textContent = await explain(r); history.pop(); return; }
    out.textContent = '';
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '', reply = '';
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += value;
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {           // one SSE frame per blank line
        const frame = buf.slice(0, i); buf = buf.slice(i + 2);
        const data = frame.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
        if (!data || data === '[DONE]') continue;
        const j = JSON.parse(data);
        if (j.error || frame.startsWith('event: error')) { out.textContent += `\n[${j.error?.code || 'error'}] ${j.error?.message || ''}`; continue; }
        reply += j.choices?.[0]?.delta?.content ?? '';
        out.textContent = reply;
      }
    }
    history.push({ role: 'assistant', content: reply });
  } catch (err) { out.textContent = String(err.message || err); }
};

async function image(prompt, out) {
  // Image models answer through chat completions. No streaming and no max_tokens for image output.
  const r = await api('/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: IMAGE_MODEL, stream: false, modalities: ['image', 'text'],
                           messages: [{ role: 'user', content: prompt }] }) });
  if (!r.ok) { out.textContent = await explain(r); return; }
  const msg = (await r.json()).choices?.[0]?.message ?? {};
  out.textContent = msg.content || '';
  for (const im of msg.images ?? []) out.append(Object.assign(document.createElement('img'), { src: im.image_url.url, alt: prompt }));
}

if (store.get()) boot().catch(() => { store.clear(); location.reload(); });
</script>
</body>
</html>
```

## Using the agents SDK instead of raw fetch

For tool calls, subagents and orchestration, load the dependency-free agents entry as ESM:

```js
import { createHyperyModel, runAgentLoop } from 'https://cdn.jsdelivr.net/npm/@hyperyai/sdk@3.4.0/dist/agents/index.js/+esm';

const callModel = createHyperyModel({ gatewayUrl: HY, token: () => token(), team: () => teamId, model: () => $('#model').value });
const outcome = await runAgentLoop({ messages: history, tools: [], callModel,
  execTool: async () => ({ ok: false }), hooks: { onTextDelta: (d) => (out.textContent += d) } });
```

`createHyperyModel` sends the team header for you and streams. In a Claude artifact, pin a version published at least two weeks earlier than today (3.2.2 was published 2026-11-14, 3.4.0 on 2026-11-25). See `agents.md`.

## Variations

- **CLI (Node 18+)**: the same two requests. Print `user_code` and `verification_uri_complete`, open the URL with `open` / `xdg-open` / `start`, poll, and save the tokens to a file with mode `0600`. The hypery-generate skill's `scripts/hypery.mjs` is a working example.
- **QR code**: render `verification_uri_complete` as a QR code on a TV or kiosk.
- **Confidential device**: only send `client_secret` if the secret is safe where the code runs (a server). If you send it at start, the token request must send it too.
