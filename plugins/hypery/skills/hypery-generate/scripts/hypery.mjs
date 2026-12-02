#!/usr/bin/env node
// Hypery CLI for Claude Code: generate text, images, video, music, speech and embeddings with any
// model in the Hypery catalog (https://hypery.ai). Node 18+, no dependencies.
//
// Auth, in order: HYPERY_API_KEY env var → saved device-login tokens (~/.config/hypery/credentials.json,
// refreshed when expired) → a setup guide. Tokens and keys are never printed.

import { spawn } from 'node:child_process';
import { promises as fs, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HY = (process.env.HYPERY_URL || 'https://hypery.ai').replace(/\/+$/, '');
const CRED_DIR = path.join(os.homedir(), '.config', 'hypery');
const CRED_FILE = path.join(CRED_DIR, 'credentials.json');
const DEVICE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code';
const DEFAULT_SCOPE = 'read ai:chat ai:models ai:images ai:audio ai:embeddings billing:read';
const SPEECH_MODELS = new Set(['tts-1', 'tts-1-hd', 'gpt-4o-mini-tts']);
const CHAT_PROVIDERS = new Set(['openrouter', 'vercel', 'huggingface']);
const DEFAULTS = {
  chat: 'openai/gpt-4o-mini',
  image: 'google/gemini-3.1-flash-image',
  video: 'google/veo-3.1-fast',
  music: 'elevenlabs/music',
  sfx: 'stability-ai/stable-audio-2.5',
  tts: 'tts-1',
  transcribe: 'whisper-1',
  embed: 'openai/text-embedding-3-small',
};

const HELP = `Hypery from the command line (https://hypery.ai)

Usage: node hypery.mjs <command> [args] [options]

Account
  login [--client-id ID] [--scope "…"] [--no-open]   Device sign-in with your own Hypery app
  logout                                             Revoke and delete saved tokens
  whoami                                             Who is signed in, and your teams
  balance                                            Credits / billing state of the team

Catalog
  models [--category chat|image|video|audio|embeddings|<raw>] [--search q] [--limit n] [--json]

Generate (outputs are saved to --out and their paths printed)
  chat "<prompt>" [--model m] [--system "…"] [--no-stream]
  image "<prompt>" [--model m] [--aspect 16:9] [--n 2] [--image file|url] [--input '{json}']
  video "<prompt>" [--model m] [--image file|url] [--input '{json}']
  audio "<prompt or text>" [--kind music|sfx|tts] [--model m] [--voice alloy] [--input '{json}']
  transcribe <audio file> [--model whisper-1]
  embed "<text>" ["<text>" …] [--model m]
  predict <owner/model> '<input json>'                Any Replicate-style model, raw input

Options
  --team ID        Bill this team (or HYPERY_TEAM); ids come from \`whoami\`
  --out DIR        Where to save outputs (default ./hypery-out)
  --timeout SEC    Max wait for async jobs (default 300, video 900)
  --prompt-key K   Input field the prompt goes in for predictions (default "prompt")
  --image-key K    Input field for --image (default "image")
  --json           Print raw JSON results

Environment: HYPERY_API_KEY (ak_…), HYPERY_CLIENT_ID, HYPERY_TEAM.`;

// ---------- args ----------
const BOOL = new Set(['json', 'help', 'stream', 'open']);
function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { pos.push(...argv.slice(i + 1)); break; }
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split(/=(.*)/s);
      if (v !== undefined) opt[k] = v;
      else if (k.startsWith('no-')) opt[k.slice(3)] = false;
      else if (!BOOL.has(k) && i + 1 < argv.length && !argv[i + 1].startsWith('--')) opt[k] = argv[++i];
      else opt[k] = true;
    } else if (a === '-h') opt.help = true;
    else pos.push(a);
  }
  return { pos, opt };
}

class CliError extends Error {}
const die = (msg) => { throw new CliError(msg); };
const log = (...a) => console.error(...a);   // status to stderr; results to stdout

// ---------- credentials ----------
async function readCreds() {
  try { return JSON.parse(await fs.readFile(CRED_FILE, 'utf8')); } catch { return null; }
}
async function writeCreds(c) {
  await fs.mkdir(CRED_DIR, { recursive: true, mode: 0o700 });
  await fs.writeFile(CRED_FILE, JSON.stringify(c, null, 2), { mode: 0o600 });
  await fs.chmod(CRED_FILE, 0o600).catch(() => {});
}
function tokenRecord(t, clientId) {
  return { client_id: clientId, access_token: t.access_token, refresh_token: t.refresh_token,
           scope: t.scope, expires_at: Date.now() + (Number(t.expires_in) || 3600) * 1000 };
}

async function postForm(p, fields) {
  const r = await fetch(HY + p, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                                  body: new URLSearchParams(fields) });
  const body = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, body };
}

let refreshing = null;
async function refreshCreds(c) {
  refreshing ??= (async () => {
    const r = await postForm('/api/oauth/token', { grant_type: 'refresh_token', refresh_token: c.refresh_token, client_id: c.client_id });
    if (!r.ok) return null;
    const next = tokenRecord(r.body, c.client_id);
    await writeCreds(next);
    return next;
  })().finally(() => { refreshing = null; });
  return refreshing;
}

/** { kind: 'key'|'oauth', token, creds? } or null. */
async function getAuth() {
  if (process.env.HYPERY_API_KEY) return { kind: 'key', token: process.env.HYPERY_API_KEY.trim() };
  let c = await readCreds();
  if (!c?.access_token) return null;
  if (Date.now() > (c.expires_at || 0) - 60_000) {
    c = c.refresh_token ? await refreshCreds(c) : null;
    if (!c) return null;
  }
  return { kind: 'oauth', token: c.access_token, creds: c };
}

function setupGuide(reason) {
  return `${reason ? reason + '\n\n' : ''}Not signed in to Hypery. Set it up once (in your browser and shell, never paste keys into chat):

1. Sign up or sign in: https://hypery.ai/register  (or https://hypery.ai/login)
2. Choose the team that should pay. If it has no credits or card yet, add them on its billing page:
   https://hypery.ai/settings/<team-slug>/billing   (top up: …/billing/topup, card: …/billing/add-payment-method)
3a. Quickest: create an API key at https://hypery.ai/settings/<team-slug>/api-keys (it starts with ak_), then:
      export HYPERY_API_KEY=ak_...        # add this line to ~/.zshrc or ~/.bashrc to keep it
    A key bills your personal team unless you pass --team (or set HYPERY_TEAM) to a team you belong to.
3b. Or sign in through your own Hypery app (no key to manage; tokens are saved to ~/.config/hypery, mode 600):
    Your apps -> Create app: https://hypery.ai/settings/<team-slug>/apps/create
      - name must not contain "Hypery"
      - scopes: ${DEFAULT_SCOPE}
      - Settings -> turn on "Sign in from other devices"
    Copy the Client ID (public; the client secret is never needed), then:
      node hypery.mjs login --client-id <your client id>

(A team slug you can't open redirects to your own team's page.)`;
}

async function requireAuth() {
  const a = await getAuth();
  if (!a) die(setupGuide());
  return a;
}

// ---------- HTTP ----------
let TEAM = process.env.HYPERY_TEAM || '';

async function api(p, init = {}, auth) {
  auth ??= await requireAuth();
  const send = (tok) => fetch(p.startsWith('http') ? p : HY + p, { ...init, headers: {
    ...init.headers, Authorization: `Bearer ${tok}`,
    ...(TEAM && { 'x-hypery-active-organization-id': TEAM }),
  } });
  let r = await send(auth.token);
  if (r.status === 401 && auth.kind === 'oauth' && auth.creds?.refresh_token) {
    const next = await refreshCreds(auth.creds);
    if (next) { auth.token = next.access_token; auth.creds = next; r = await send(next.access_token); }
  }
  return r;
}

async function apiJson(p, init, auth) {
  const r = await api(p, init, auth);
  const text = await r.text();
  let body; try { body = JSON.parse(text); } catch { body = { raw: text }; }
  if (!r.ok) die(await explain(r.status, body, p));
  return body;
}

async function explain(status, body, p = '') {
  const e = body?.error;
  const code = (typeof e === 'object' ? e?.code : e) || body?.code || '';
  const msg = (typeof e === 'object' ? e?.message : body?.error_description || body?.message || (typeof e === 'string' ? e : '')) || '';
  const billing = async (sub) => {
    try {
      const w = await (await api('/api/wallet/state')).json();
      if (w?.settingsUrls?.[sub] || w?.settingsUrls?.billing) return HY + (w.settingsUrls[sub] || w.settingsUrls.billing);
    } catch {}
    return `${HY}/settings/<team-slug>/billing`;
  };
  switch (status) {
    case 401:
      return `Hypery says you're not signed in (${code || 'UNAUTHENTICATED'}).\n` +
        (process.env.HYPERY_API_KEY ? 'HYPERY_API_KEY was rejected: it may be revoked or mistyped. Create a new one at https://hypery.ai/settings/<team-slug>/api-keys.'
                                    : 'Run: node hypery.mjs login   (or set HYPERY_API_KEY)');
    case 402:
      if (code === 'PAYMENT_METHOD_REQUIRED') return `The paying team has no payment method. Add one: ${await billing('addPaymentMethod')}\nOr pick another team with --team (see whoami).`;
      if (code === 'PAYMENT_DECLINED') return `The team's card was declined${e?.reason ? ` (${e.reason})` : ''}. Update it: ${await billing('billing')}`;
      return `The paying team is out of credits${e?.available != null ? ` (has ${e.available}, needs ${e.required}; 100 credits = $1)` : ''}.\nAdd credits: ${await billing('topup')}\nOr pick another team with --team (see whoami).`;
    case 403:
      return `Not allowed (${code || 403}): ${msg}\nThis sign-in lacks the permission for ${p}. Predictions, video, music and /images need ai:images; speech and transcription need ai:audio; embeddings need ai:embeddings; balance needs billing:read.\n` +
        'Device login: add the scope to your app (Your apps -> your app), then run login again. API key: use a full-access key or one with that permission.';
    case 429:
      if (code === 'SPENDING_LIMIT_EXCEEDED') return `The team hit its ${e?.limitType || ''} spending limit${e?.resetsAt ? `; it resets ${e.resetsAt}` : ''}. Raise it at ${(await billing('billing')).replace(/\/billing$/, '/billing/limits')}.`;
      return `Rate limited (${code || 429}). Wait a minute and try again.`;
    default:
      return `Hypery error ${status}${code ? ` ${code}` : ''}: ${msg || JSON.stringify(body).slice(0, 400)}`;
  }
}

// ---------- outputs ----------
let OUT = 'hypery-out';
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4',
  'video/webm': 'webm', 'video/quicktime': 'mov', 'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav',
  'audio/x-wav': 'wav', 'audio/flac': 'flac', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/opus': 'opus',
  'application/json': 'json', 'text/plain': 'txt', 'model/gltf-binary': 'glb' };
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'output';

async function saveBytes(buf, base, ext) {
  await fs.mkdir(OUT, { recursive: true });
  let file = path.join(OUT, `${base}.${ext}`);
  for (let i = 2; existsSync(file); i++) file = path.join(OUT, `${base}-${i}.${ext}`);
  await fs.writeFile(file, buf);
  return path.resolve(file);
}

/** Save a data: URL or download an http(s) URL. Returns the file path. */
async function saveUrl(u, base) {
  if (u.startsWith('data:')) {
    const m = u.match(/^data:([^;,]+)?(;base64)?,(.*)$/s);
    if (!m) die('Unreadable data URL in the response.');
    const buf = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]));
    return saveBytes(buf, base, EXT[m[1]] || (m[1] || 'bin').split('/').pop());
  }
  const sameHost = new URL(u).host === new URL(HY).host;
  const r = sameHost ? await api(u) : await fetch(u);
  if (!r.ok) die(`Download failed (${r.status}) for ${u}`);
  const type = (r.headers.get('content-type') || '').split(';')[0];
  const fromPath = path.extname(new URL(u).pathname).slice(1);
  return saveBytes(Buffer.from(await r.arrayBuffer()), base, EXT[type] || fromPath || 'bin');
}

/** Every URL-looking string inside a prediction output. */
function collectUrls(x, acc = []) {
  if (typeof x === 'string') { if (/^(https?:|data:)/.test(x)) acc.push(x); }
  else if (Array.isArray(x)) x.forEach((v) => collectUrls(v, acc));
  else if (x && typeof x === 'object') Object.values(x).forEach((v) => collectUrls(v, acc));
  return acc;
}

async function saveOutputs(output, base, opt) {
  const urls = collectUrls(output);
  const files = [];
  for (const u of urls) files.push(await saveUrl(u, base));
  if (!urls.length && output != null) {
    const text = typeof output === 'string' ? output : Array.isArray(output) && output.every((s) => typeof s === 'string') ? output.join('') : JSON.stringify(output, null, 2);
    files.push(await saveBytes(Buffer.from(text), base, typeof output === 'object' && !Array.isArray(output) ? 'json' : 'txt'));
    if (!opt.json) console.log(text.length > 2000 ? text.slice(0, 2000) + '…' : text);
  }
  for (const f of files) console.log(f);
  return files;
}

// ---------- catalog ----------
async function findModel(id) {
  const r = await fetch(`${HY}/api/v1/models?format=custom&limit=50&search=${encodeURIComponent(id.split('/').pop())}`);
  const j = await r.json().catch(() => ({}));
  return (j.data || []).find((m) => m.id === id) || null;
}

const CATEGORY_QUERIES = {
  chat: ['category=chat'],
  image: ['capabilities=text-to-image', 'category=chat&search=image'],
  video: ['capabilities=text-to-video,image-to-video'],
  audio: ['capabilities=text-to-audio'],
  music: ['search=music'],
  speech: ['search=speech'],
  embeddings: ['capabilities=embeddings'],
};

async function cmdModels(opt) {
  const limit = Math.min(Number(opt.limit) || 1000, 1000);
  const extra = opt.search ? `&search=${encodeURIComponent(opt.search)}` : '';
  const queries = opt.category ? (CATEGORY_QUERIES[opt.category] || [`category=${encodeURIComponent(opt.category)}`]) : [''];
  const seen = new Map();
  for (const q of queries) {
    for (let offset = 0; ; offset += 1000) {
      const r = await fetch(`${HY}/api/v1/models?format=custom&limit=${limit}&offset=${offset}&${q}${extra}`);
      if (!r.ok) die(await explain(r.status, await r.json().catch(() => ({})), '/api/v1/models'));
      const j = await r.json();
      for (const m of j.data || []) if (!seen.has(m.id)) seen.set(m.id, m);
      if (!j.meta?.hasMore || seen.size >= limit) break;
    }
  }
  const rows = [...seen.values()].slice(0, limit);
  if (opt.json) { console.log(JSON.stringify(rows, null, 2)); return; }
  console.log(['id', 'provider', 'tier', 'speed', 'quality', 'type/capabilities'].join('\t'));
  for (const m of rows) {
    console.log([m.id, m.provider, m.pricingTier || '', m.speed || '', m.quality || '',
                 [...new Set([m.type, ...(m.capabilities || [])].filter(Boolean))].join(',')].join('\t'));
  }
  log(`${rows.length} model(s). Chat models answer at /api/v1/chat/completions; replicate models run as predictions.`);
}

// ---------- account ----------
function openBrowser(url) {
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch {}
}

async function cmdLogin(opt) {
  if (process.env.HYPERY_API_KEY) { log('HYPERY_API_KEY is set, so the CLI uses it. Unset it to use device login instead.'); return cmdWhoami(opt); }
  const saved = await readCreds();
  const clientId = (typeof opt['client-id'] === 'string' && opt['client-id']) || process.env.HYPERY_CLIENT_ID || saved?.client_id;
  if (!clientId) die(setupGuide('Device login needs the client ID of your own Hypery app: login --client-id <id>.'));
  const scope = typeof opt.scope === 'string' ? opt.scope : DEFAULT_SCOPE;

  const start = await postForm('/api/oauth/device_authorization', { client_id: clientId, scope });
  if (!start.ok) {
    const err = start.body.error;
    if (err === 'unauthorized_client') die('Device sign-in is off for this app. In Your apps -> your app -> Settings, turn on "Sign in from other devices", save, and run login again.');
    if (err === 'invalid_client') die('Hypery doesn\'t know this client ID (or the app is suspended). Copy the Client ID from Your apps -> your app.');
    if (err === 'invalid_scope') die(`Your app isn't registered for all of: ${scope}\nAdd those scopes to the app (Your apps -> your app), or pass a smaller set: login --scope "read ai:chat ai:models"`);
    if (start.status === 429) die('Too many sign-in attempts from this network. Wait a minute and try again.');
    die(`Could not start sign-in: ${err || start.status} ${start.body.error_description || ''}`);
  }
  const s = start.body;
  log(`\nTo sign in, open ${s.verification_uri} and confirm the code:\n\n    ${s.user_code}\n`);
  if (opt.open !== false) { openBrowser(s.verification_uri_complete); log('(Opened your browser. Approve there; this window waits.)'); }

  let wait = Number(s.interval) || 5;
  const deadline = Date.now() + (Number(s.expires_in) || 600) * 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, wait * 1000));
    const t = await postForm('/api/oauth/token', { grant_type: DEVICE_GRANT, device_code: s.device_code, client_id: clientId });
    if (t.ok) {
      await writeCreds(tokenRecord(t.body, clientId));
      log(`Signed in. Tokens saved to ${CRED_FILE} (mode 600).`);
      return cmdWhoami(opt);
    }
    const e = t.body.error;
    if (e === 'authorization_pending') continue;
    if (e === 'slow_down') { wait += 5; continue; }
    if (e === 'access_denied') die('Sign-in was denied in the browser.');
    if (e === 'expired_token') die('The code expired (10 minutes). Run login again.');
    die(`Sign-in failed: ${e || t.status}`);
  }
  die('The code expired. Run login again.');
}

async function cmdLogout() {
  const c = await readCreds();
  if (c?.refresh_token || c?.access_token) {
    await fetch(HY + '/api/oauth/revoke', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: c.refresh_token || c.access_token, token_type_hint: c.refresh_token ? 'refresh_token' : 'access_token', client_id: c.client_id }) }).catch(() => {});
  }
  await fs.rm(CRED_FILE, { force: true });
  log('Signed out; saved tokens deleted.' + (process.env.HYPERY_API_KEY ? ' HYPERY_API_KEY is still set in your environment.' : ''));
}

async function cmdWhoami(opt) {
  const auth = await requireAuth();
  const out = { auth: auth.kind === 'key' ? 'API key (HYPERY_API_KEY)' : `device login (client ${auth.creds.client_id})` };
  if (auth.kind === 'oauth') {
    const me = await apiJson('/api/user/me', {}, auth);
    Object.assign(out, { name: me.name, email: me.email, settings: me.slug ? `${HY}/settings/${me.slug}` : undefined,
                         scopes: auth.creds.scope, expires: new Date(auth.creds.expires_at).toISOString() });
  }
  const m = await apiJson('/api/auth/list_memberships', {}, auth);
  out.teams = (m.memberships || []).map(({ team: t }) => ({ id: t.id, name: t.isPersonal ? `${t.name} (personal)` : t.name, slug: t.slug, role: t.role,
    using: TEAM ? t.id === TEAM : (m.activeOrganizationId ? t.id === m.activeOrganizationId : t.isPersonal) }));
  if (opt.json) { console.log(JSON.stringify(out, null, 2)); return; }
  console.log(`Signed in with ${out.auth}${out.name ? ` as ${out.name}` : ''}`);
  if (out.scopes) console.log(`Scopes: ${out.scopes}`);
  console.log('Teams (pass --team <id> or set HYPERY_TEAM to choose who pays):');
  for (const t of out.teams) console.log(`  ${t.using ? '*' : ' '} ${t.id}  ${t.name}  [${t.role}]`);
}

async function cmdBalance(opt) {
  const w = await apiJson('/api/wallet/state');
  if (opt.json) { console.log(JSON.stringify(w, null, 2)); return; }
  console.log(`Team: ${w.team?.name} (${w.team?.id})`);
  console.log(`Billing mode: ${w.mode}`);
  if (w.mode === 'vag_passthrough') console.log(`Pays per use on the team's card${w.paymentMethod?.exists ? ` (${w.paymentMethod.brand} ending ${w.paymentMethod.last4})` : ': NO CARD ON FILE'}.`);
  else console.log(`Credits: ${w.balance?.current} ($${((w.balance?.current || 0) / 100).toFixed(2)})${w.lowBalance?.isLow ? '  LOW' : ''}; spent this month: $${((w.balance?.monthlySpent || 0) / 100).toFixed(2)}`);
  if (w.readiness && !w.readiness.canSpend) {
    const fix = w.readiness.setupUrl ? (w.readiness.setupUrl.startsWith('http') ? w.readiness.setupUrl : HY + w.readiness.setupUrl) : '';
    console.log(`Can't spend yet: ${(w.readiness.reasons || []).join('; ')} ${fix}`.trim());
  }
  if (w.settingsUrls?.billing) console.log(`Billing page: ${HY}${w.settingsUrls.billing}`);
}

// ---------- generation ----------
async function readInputJson(opt) {
  if (!opt.input) return {};
  try { return JSON.parse(opt.input); } catch { die('--input must be JSON, e.g. --input \'{"duration":5}\''); }
}

async function fileOrUrl(v) {
  if (/^(https?:|data:)/.test(v)) return v;
  const buf = await fs.readFile(v).catch(() => die(`Can't read ${v}`));
  const ext = path.extname(v).slice(1).toLowerCase();
  const type = Object.entries(EXT).find(([, e]) => e === ext)?.[0] || (ext === 'jpeg' ? 'image/jpeg' : 'application/octet-stream');
  return `data:${type};base64,${buf.toString('base64')}`;
}

async function chatCompletion(body) {
  return apiJson('/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

async function cmdChat(prompt, opt) {
  if (!prompt) die('Usage: chat "<prompt>" [--model m]');
  const model = opt.model || DEFAULTS.chat;
  const messages = [...(opt.system ? [{ role: 'system', content: opt.system }] : []), { role: 'user', content: prompt }];
  if (opt.stream === false || opt.json) {
    const j = await chatCompletion({ model, messages, stream: false });
    if (opt.json) return console.log(JSON.stringify(j, null, 2));
    console.log(j.choices?.[0]?.message?.content ?? '');
    const imgs = (j.choices?.[0]?.message?.images || []).map((i) => i.image_url?.url).filter(Boolean);
    if (imgs.length) await saveOutputs(imgs, `chat-${slug(prompt)}`, { json: true });
    return;
  }
  const r = await api('/api/v1/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: true }) });
  if (!r.ok) die(await explain(r.status, await r.json().catch(() => ({})), '/api/v1/chat/completions'));
  const dec = new TextDecoder();
  let buf = '';
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const frame = buf.slice(0, i); buf = buf.slice(i + 2);
      const data = frame.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      if (!data || data === '[DONE]') continue;
      let j; try { j = JSON.parse(data); } catch { continue; }
      if (j.error || /^event:\s*error/m.test(frame)) { process.stdout.write('\n'); die(await explain(j.error?.code === 'INSUFFICIENT_CREDITS' ? 402 : 500, j, 'chat stream')); }
      process.stdout.write(j.choices?.[0]?.delta?.content ?? '');
    }
  }
  process.stdout.write('\n');
}

/** Run a prediction and wait for it. Returns the final output. */
async function runPrediction(model, input, opt, defaultTimeout = 300) {
  const start = await apiJson('/api/v1/predictions', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input }) });
  let p = start;
  const done = (s) => s === 'completed' || s === 'succeeded';
  const deadline = Date.now() + (Number(opt.timeout) || defaultTimeout) * 1000;
  let wait = 2;
  if (!done(p.status) && p.status !== 'failed') log(`Running ${model} (prediction ${p.id}); waiting up to ${Math.round((deadline - Date.now()) / 1000)}s…`);
  while (!done(p.status) && p.status !== 'failed') {
    if (Date.now() > deadline) die(`Timed out after ${opt.timeout || defaultTimeout}s. It may still finish: node hypery.mjs predict --poll ${p.id}`);
    await new Promise((r) => setTimeout(r, wait * 1000));
    wait = Math.min(wait + 1, 10);
    p = await apiJson(`/api/v1/predictions/${encodeURIComponent(p.id)}`);
  }
  if (p.status === 'failed') {
    die(`${model} failed: ${typeof p.error === 'string' ? p.error : JSON.stringify(p.error)}\n` +
        `If an input field is wrong, check the model's input schema at https://replicate.com/${model}/api and pass fields with --input (or --prompt-key / --image-key).`);
  }
  return p;
}

async function predictionCommand(kind, prompt, opt, defaults) {
  const model = opt.model || defaults;
  const input = { ...(prompt ? { [opt['prompt-key'] || 'prompt']: prompt } : {}), ...(await readInputJson(opt)) };
  if (opt.image) input[opt['image-key'] || 'image'] = await fileOrUrl(opt.image);
  if (opt.aspect) input.aspect_ratio = opt.aspect;
  if (opt.n) input.num_outputs = Number(opt.n);
  const p = await runPrediction(model, input, opt, kind === 'video' ? 900 : 300);
  if (opt.json) console.log(JSON.stringify(p, null, 2));
  return saveOutputs(p.output, `${kind}-${slug(prompt || model)}`, opt);
}

async function cmdImage(prompt, opt) {
  if (!prompt) die('Usage: image "<prompt>" [--model m]');
  const model = opt.model || DEFAULTS.image;
  const info = await findModel(model);
  if (info && !CHAT_PROVIDERS.has(info.provider)) return predictionCommand('image', prompt, { ...opt, model }, model);
  // Chat image model: one image per call; no streaming and no max_tokens for image output.
  const content = opt.image ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: await fileOrUrl(opt.image) } }] : prompt;
  const files = [];
  for (let k = 0; k < (Number(opt.n) || 1); k++) {
    const j = await chatCompletion({ model, stream: false, modalities: ['image', 'text'], messages: [{ role: 'user', content }] });
    const msg = j.choices?.[0]?.message || {};
    const urls = (msg.images || []).map((i) => i.image_url?.url).filter(Boolean);
    if (!urls.length) die(`${model} returned no image${msg.content ? `: ${msg.content.slice(0, 300)}` : ''}. Try a more explicit prompt ("Generate an image of …") or another model.`);
    for (const u of urls) { const f = await saveUrl(u, `image-${slug(prompt)}`); files.push(f); console.log(f); }
    if (msg.content && !opt.json) log(msg.content);
  }
  return files;
}

async function cmdAudio(prompt, opt) {
  if (!prompt) die('Usage: audio "<prompt or text>" [--kind music|sfx|tts] [--model m]');
  const kind = opt.kind || (opt.voice ? 'tts' : 'music');
  const model = opt.model || DEFAULTS[kind] || DEFAULTS.music;
  if (SPEECH_MODELS.has(model.replace(/^openai\//, ''))) {
    const format = opt.format || 'mp3';
    const r = await api('/api/v1/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input: prompt, voice: opt.voice || 'alloy', response_format: format, ...(opt.speed && { speed: Number(opt.speed) }) }) });
    if (!r.ok) die(await explain(r.status, await r.json().catch(() => ({})), '/api/v1/audio/speech'));
    console.log(await saveBytes(Buffer.from(await r.arrayBuffer()), `speech-${slug(prompt)}`, format));
    return;
  }
  return predictionCommand(kind === 'tts' ? 'speech' : kind, prompt, { ...opt, model }, model);
}

async function cmdTranscribe(file, opt) {
  if (!file) die('Usage: transcribe <audio file> [--model whisper-1]');
  const buf = await fs.readFile(file).catch(() => die(`Can't read ${file}`));
  const form = new FormData();
  form.append('file', new Blob([buf]), path.basename(file));
  form.append('model', opt.model || DEFAULTS.transcribe);
  if (opt.language) form.append('language', opt.language);
  const j = await apiJson('/api/v1/audio/transcriptions', { method: 'POST', body: form });
  const text = j.text ?? j.raw ?? JSON.stringify(j);
  console.log(opt.json ? JSON.stringify(j, null, 2) : text);
  console.log(await saveBytes(Buffer.from(text), `transcript-${slug(path.basename(file))}`, 'txt'));
}

async function cmdEmbed(texts, opt) {
  if (!texts.length) die('Usage: embed "<text>" ["<text>" …]');
  const j = await apiJson('/api/v1/embeddings', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: opt.model || DEFAULTS.embed, input: texts.length === 1 ? texts[0] : texts }) });
  const f = await saveBytes(Buffer.from(JSON.stringify(j)), `embeddings-${slug(texts[0])}`, 'json');
  log(`${j.data?.length ?? 0} vector(s) of ${j.data?.[0]?.embedding?.length ?? '?'} dimensions from ${j.model || opt.model || DEFAULTS.embed}`);
  console.log(f);
}

async function cmdPredict(pos, opt) {
  if (opt.poll) {
    const p = await apiJson(`/api/v1/predictions/${encodeURIComponent(opt.poll)}`);
    if (p.status !== 'succeeded' && p.status !== 'completed') { console.log(`${p.id}: ${p.status}${p.error ? ` ${JSON.stringify(p.error)}` : ''}`); return; }
    return saveOutputs(p.output, `prediction-${slug(p.id)}`, opt);
  }
  const [model, json] = pos;
  if (!model) die("Usage: predict <owner/model> '<input json>'   (or predict --poll <prediction id>)");
  let input = {};
  if (json) { try { input = JSON.parse(json); } catch { die('The input must be a JSON object.'); } }
  Object.assign(input, await readInputJson(opt));
  const p = await runPrediction(model, input, opt, Number(opt.timeout) || 600);
  if (opt.json) console.log(JSON.stringify(p, null, 2));
  return saveOutputs(p.output, `prediction-${slug(model)}`, opt);
}

// ---------- main ----------
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { pos, opt } = parseArgs(rest);
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h' || opt.help) { console.log(HELP); return; }
  if (typeof opt.team === 'string') TEAM = opt.team;
  if (typeof opt.out === 'string') OUT = opt.out;
  const prompt = pos.join(' ').trim();
  switch (cmd) {
    case 'login': return cmdLogin(opt);
    case 'logout': return cmdLogout(opt);
    case 'whoami': return cmdWhoami(opt);
    case 'balance': return cmdBalance(opt);
    case 'models': return cmdModels(opt);
    case 'chat': return cmdChat(prompt, opt);
    case 'image': return cmdImage(prompt, opt);
    case 'video': return predictionCommand('video', prompt, opt, DEFAULTS.video);
    case 'audio': return cmdAudio(prompt, opt);
    case 'transcribe': return cmdTranscribe(pos[0], opt);
    case 'embed': return cmdEmbed(pos, opt);
    case 'predict': return cmdPredict(pos, opt);
    default: die(`Unknown command "${cmd}". Run with --help.`);
  }
}

main().catch((err) => {
  if (err instanceof CliError) { log(err.message); process.exit(2); }
  log(`Unexpected error: ${err?.message || err}`);
  process.exit(1);
});
