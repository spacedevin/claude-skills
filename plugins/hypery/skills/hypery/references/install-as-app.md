# Claude "Install as app" desktop apps

A single HTML artifact, published from Claude Code and installed from Claude Desktop, becomes a real desktop window. With Hypery as the backend it needs no server, no packaging and no store. Updates ship by republishing.

## What to know first

| Finding | What to do |
|---|---|
| Needs a current Claude Desktop; older builds have no install option. | Update Claude Desktop first. |
| The Code tab's artifact pane and the browser can't install (`desktop.install.state()` reads `unavailable`). | Open the artifact in Claude Desktop's own artifact window and choose **Install as app** from its menu. |
| **Artifacts can't `fetch()` other sites** (CSP), installed or not. | With the `full-access` permission, run requests through `curl` with a drop-in `fetch` (below). |
| Outside the installed window nothing can reach the network, so a Sign in button there is a dead end. | Detect `desktop` without `childProcess` and show "Install to sign in" with `desktop.install.request()`. |
| Every published version asks for full access again; the installed app shows a "new version, Reload" bar. | Expected. Tell users. |
| The native drag strip (`dragHeight`) eats every click inside it; CSS `app-region: no-drag` doesn't punch through. | Keep `dragHeight` around 10 and mark only empty spacers `app-region: drag`. |
| Native `<datalist>` popups don't render in the installed window. | Draw your own suggestion lists. |
| `target="_blank"` links open the system browser. | Good for device-flow approval and account pages. Use the device flow, not redirects. |
| IndexedDB and `localStorage` persist. | Chats in the SDK's `indexedDbStore()`, prefs in `localStorage`. |
| `vibrancy: 'sidebar'` gives the real macOS sidebar material. | Transparent sidebar over it, solid content pane. |
| Computer use sees the installed app at read-only tier (screenshots only). | Test logic in a browser and in Node; ask a person to click through the real app. |

## Publish settings

Publish the HTML as an artifact with `capabilities: { desktop: {} }` and include the manifest in the page:

```html
<script type="application/json" id="claude-artifacts-manifest">{"permissions": ["full-access"]}</script>
```

## Detect the environment

```js
let desktop = null;
try { desktop = await claude?.use?.('desktop'); } catch {}
const installed = !!desktop?.childProcess;
if (installed) {
  try { await desktop.window?.setOptions({ titleBarStyle: 'hiddenInset', vibrancy: 'sidebar',
        trafficLightPosition: { x: 18, y: 19 }, dragHeight: 10, width: 1040, height: 720 }); } catch {}
} else if (desktop) {
  // In an artifact view but not installed: offer to install instead of signing in.
  if (await desktop.install.state() === 'available') installButton.onclick = () => desktop.install.request();
}
```

## curlFetch: a streamed `fetch` over curl

Returns a real `Response` whose body streams, so SSE chat and the SDK work unchanged. Pass it to `createHyperyModel({ fetch: curlFetch, … })` and use it for your own calls.

```js
function curlFetch(url, { method = 'GET', headers = {}, body, signal } = {}) {
  const h = headers instanceof Headers ? Object.fromEntries(headers) : headers;
  const args = ['-sSNi', '-X', method, String(url)];
  for (const [k, v] of Object.entries(h)) args.push('-H', `${k}: ${v}`);
  if (body != null) args.push('--data-binary', '@-');
  const p = desktop.childProcess.spawn('curl', args);
  const enc = new TextEncoder();
  return new Promise((resolve, reject) => {
    let head = '', ctrl, started = false, aborted = false;
    const stream = new ReadableStream({ start: (c) => { ctrl = c; } });
    const fail = (err) => { if (started) { try { ctrl.error(err); } catch {} } else reject(err); };
    signal?.addEventListener?.('abort', () => { aborted = true; p.kill(); fail(new DOMException('Aborted', 'AbortError')); });
    p.stdout.on('data', (chunk) => {
      if (aborted) return;
      if (started) return ctrl.enqueue(enc.encode(chunk));
      head += chunk;
      try {
        while (!started) {
          const m = head.match(/\r?\n\r?\n/);
          if (!m) break;
          const block = head.slice(0, m.index), line = block.split(/\r?\n/)[0];
          head = head.slice(m.index + m[0].length);
          const status = Number(line.match(/^HTTP\/[\d.]+ (\d{3})/)?.[1]);
          if (!status) throw new TypeError(`Bad response from curl: ${line.slice(0, 80)}`);
          if (status < 200 || / connection established/i.test(line)) continue;  // 1xx, proxy CONNECT
          started = true;
          const hs = new Headers();
          for (const l of block.split(/\r?\n/).slice(1)) { const i = l.indexOf(':'); if (i > 0) try { hs.append(l.slice(0, i).trim(), l.slice(i + 1).trim()); } catch {} }
          resolve(new Response([204, 304].includes(status) ? null : stream, { status, headers: hs }));
          if (head) ctrl.enqueue(enc.encode(head));
        }
      } catch (err) { aborted = true; p.kill(); reject(err); }
    });
    p.on('error', fail);
    p.on('close', () => { if (aborted) return; if (started) { try { ctrl.close(); } catch {} } else reject(new TypeError('Network request failed')); });
    if (body != null) p.stdin.write(String(body)).then(() => p.stdin.end()).catch(() => {});
  });
}
const hf = (url, init) => (installed ? curlFetch : fetch)(url, init);
```

Headers are passed as curl arguments, so the bearer token never touches disk; keep it out of logs.

## Putting it together

Start from `static-device-flow.md`, route every request through `hf` instead of `fetch`, open `verification_uri_complete` with a `target="_blank"` link, and keep the client ID as the only identifier in the page. Load `@hyperyai/sdk/agents` from jsDelivr (pinned at least two weeks old) and pass `fetch: hf` to `createHyperyModel`.
