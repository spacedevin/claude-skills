---
name: hypery
description: Use Hypery (hypery.ai) as the whole backend for an app you are building, with one public OAuth client ID and no server, API keys or billing code. Covers creating a Hypery app and client ID, sign-in (OAuth PKCE redirect, device flow for static pages, Claude artifacts, CLIs and desktop apps), teams and who pays, OpenAI-compatible chat completions with streaming, image generation, the model catalog, per-user config storage, credits, BuyButton / SubscribeButton checkout, error handling (401/402/429), and agents with subagents via @hyperyai/sdk (createHyperyModel, runAgentLoop, orchestration skills). Use when the user wants to add sign-in, login, AI, chat, images, agents, credits, payments or billing to an app, mentions Hypery or @hyperyai/sdk, or asks for a backend without running a server. For generating media from Claude Code itself, use the hypery-generate skill.
---

# Hypery as your app's backend

Hypery is an OpenAI-compatible AI gateway with sign-in, teams, credits and billing built in. An app gets all of it from **one public OAuth client ID**. Users sign in with their own Hypery account, and the **team they pick pays** for their AI usage. The app needs no server, no provider API keys and no billing code.

- Base URL: `https://hypery.ai` (OpenAI base URL `https://hypery.ai/api/v1`; `https://hypery.ai/v1` is rewritten to it)
- Auth header: `Authorization: Bearer <access_token>`
- CORS: every `/api/*` route answers `Access-Control-Allow-Origin: *` (bearer auth, never cookies), so a browser page on any origin can call it.
- SDK: `@hyperyai/sdk@3.4.0` (latest on npm). React components and hooks at the root; agents at `@hyperyai/sdk/agents` (no dependencies, runs anywhere).
- Docs: https://hypery.ai/docs

To generate images, video, music or speech for the user from Claude Code itself (not inside an app), use the **hypery-generate** skill.

## 1. Pick the path

| The app is… | Sign-in | AI calls | Read |
|---|---|---|---|
| **Next.js / React** web app | `HyperyProvider` (OAuth + PKCE redirect or popup) and a `/callback` route | `authenticatedFetch` to `/api/v1/chat/completions` | `references/nextjs-quickstart.md`, `references/sdk-reference.md` |
| **Static page, Claude artifact, CLI, desktop app, "Install as app"** | **Device flow** (show a code, the user approves at hypery.ai/device) | plain `fetch`, or `@hyperyai/sdk/agents` as ESM from jsDelivr | `references/static-device-flow.md` (complete single file), `references/install-as-app.md` |
| **Server / backend job** acting for signed-in users | OAuth authorization code + PKCE (or with the client secret, server-side only) | same REST API with the user's token | `references/api.md` |
| **Your own script or server** billing your own team | Personal API key (`ak_…`) in an env var | same REST API with the key | `references/api.md` |
| An app with **agents / subagents** | either of the above | `createHyperyModel` + `runAgentLoop` | `references/agents.md` |
| An app that **sells** something (one-off purchase, plan, credits) | `HyperyProvider` with `billing:charge` | `BuyButton`, `SubscribeButton`, `useCheckout` | `references/billing-and-errors.md` |

## 2. Create the app (the user does this once, in the browser)

Every developer creates **their own** Hypery app, under the team that owns it. Never reuse someone else's client ID, and never invent one. Guide the user:

1. Sign up or sign in at https://hypery.ai (sign-up page: `https://hypery.ai/register`).
2. Open **Your apps** → **Create app** (`https://hypery.ai/settings/<team-slug>/apps/create`; a slug you can't open redirects to your own team's page).
3. **Name**: anything except a name containing "Hypery" (the server rejects it).
4. **Scopes**: register only what the app uses. The full list:

   | Scope | Lets the app |
   |---|---|
   | `read` | read the profile (`email` is only returned with this scope) |
   | `ai:chat` | chat completions (also image models through chat completions) |
   | `ai:models` | view models (the catalog itself is public) |
   | `ai:images` | `/api/v1/images/*` and `/api/v1/predictions` (Replicate models: images, video, music) |
   | `ai:audio` | text-to-speech and transcription |
   | `ai:embeddings` | embeddings |
   | `billing:read` | wallet / credits (`/api/wallet/state`) |
   | `billing:charge` | BuyButton, SubscribeButton, checkout |
   | `config:store` | per-user config storage (`/api/config/*`) |
   | `write`, `ai:completions`, `billing:manage` | account changes, legacy completions, linking teams; avoid unless needed |

   A typical AI app: `read ai:chat ai:models billing:read`. The device flow refuses any requested scope that isn't registered (`invalid_scope`).
5. **Redirect URIs** (redirect flow only):
   - `https://…` must match exactly (origin, port, path and query).
   - `http://127.0.0.1/callback` or `http://[::1]/callback`: loopback IP literals match **any port** (RFC 8252), good for CLIs and desktop apps that bind a random port.
   - `http://localhost:3000/callback`: allowed, but matched **exactly, including the port**. Register every port you use.
   - Custom schemes (`com.example.app://callback`) match exactly.
6. For the device flow, open the app's **Settings** and turn on **Sign in from other devices**. Until then both device endpoints answer `unauthorized_client`.
7. Copy the **Client ID**. It is public: put it in client code or a `NEXT_PUBLIC_*` variable. **Never ship the client secret** in a browser, artifact, CLI or desktop app; public clients (PKCE and device flow) don't need it.

## 3. Rules that save hours

- **Who pays.** Send `x-hypery-active-organization-id: <teamId>` on every call to bill a team the user picked. Get teams from `GET /api/auth/list_memberships` → `memberships[].team { id, name, slug, isPersonal, role }`. Without the header the token's team or the user's personal team pays. A team the user isn't an active member of is silently skipped, not an error. The SDK's `authenticatedFetch` does **not** add this header; add it yourself. `createHyperyModel({ team })` does.
- **Models.** `GET /api/v1/models` returns **20 models by default**. Use `?category=chat&limit=1000` (max 1000, page with `offset`; the response has `has_more` and `meta.total`). Public, no auth.
- **Images** are chat completions with an image model and `modalities: ['image','text']`; images come back in `choices[0].message.images[].image_url.url` (data URLs). Use `stream: false` and **don't set `max_tokens`** for image output. Give the agent a `generate_image` tool so any chat model can make pictures.
- **Storage.** The only data store is per-user, per-app config: `/api/config/{key}`, 256 KB per key, 100 keys per user per app, optimistic concurrency with `baseVersion`. OAuth tokens only (scope `config:store`). Anything bigger stays on the device (IndexedDB) or in your own backend.
- **Credits.** 100 credits = $1. `GET /api/wallet/state` (scope `billing:read`, with the team header) → `mode`, `balance.current`, `lowBalance`, `settingsUrls`. In `vag_passthrough` mode the team pays per use on its card and the balance always reads 0: don't show a balance then.
- **Errors**: 401 → refresh the token once, then sign in again; 402 → the selected team can't pay (no credits or no card): offer the team picker or the billing page; 429 → spending limit or rate limit, back off. Details in `references/billing-and-errors.md`.
- **Secrets.** The app ships the client ID only. No client secret, no API key, no `.env` values in client code, artifacts or commits.

## 4. Smallest working examples

Chat, streaming (any runtime):

```js
const r = await fetch('https://hypery.ai/api/v1/chat/completions', {
  method: 'POST',
  headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json',
             'x-hypery-active-organization-id': teamId },
  body: JSON.stringify({ model: 'openai/gpt-4o-mini', stream: true,
                         messages: [{ role: 'user', content: 'Hello' }] }),
});
// SSE: "data: {choices:[{delta:{content}}]}" lines, then "data: [DONE]".
// A failure after the stream starts arrives as an "event: error" frame
// (the SDK's consumeSSEStream / parseSSEError classify it).
```

Per-user settings:

```js
const put = await fetch(`https://hypery.ai/api/config/settings.json`, {
  method: 'PUT', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ value: JSON.stringify(settings), baseVersion: lastVersion }),
}); // 409 VERSION_CONFLICT → re-fetch, merge, retry
```

## 5. Using Hypery from Claude Code itself

- The app you build must never embed secrets. Use a placeholder (`YOUR_CLIENT_ID`) until the user pastes their own public client ID into the code or `.env.local` themselves. Don't open or print `.env` files.
- Test the device flow from a terminal before wiring the UI (the user approves in their browser):

  ```bash
  curl -sS https://hypery.ai/api/oauth/device_authorization \
    -d client_id="$HYPERY_CLIENT_ID" -d scope="read ai:chat"
  # open verification_uri_complete, approve, then every `interval` seconds:
  curl -sS https://hypery.ai/api/oauth/token \
    -d grant_type=urn:ietf:params:oauth:grant-type:device_code \
    -d device_code="$DEVICE_CODE" -d client_id="$HYPERY_CLIENT_ID"
  ```
  `{"error":"authorization_pending"}` until approved, then the tokens. Keep them out of the transcript: pipe to a file or `jq 'del(.access_token, .refresh_token)'`.
- Check the catalog without auth: `curl -s 'https://hypery.ai/api/v1/models?category=chat&limit=5'`.
- To make images, video or audio for the user right now, switch to the **hypery-generate** skill and its script.

## References

- `references/nextjs-quickstart.md`: Next.js App Router setup, callback page, team picker, chat route.
- `references/static-device-flow.md`: a complete single-file HTML app (sign-in, teams, streaming chat, images).
- `references/sdk-reference.md`: every SDK export that matters, with signatures from the published types.
- `references/api.md`: REST endpoints, request and response shapes, OAuth PKCE for servers, API keys.
- `references/agents.md`: `createHyperyModel`, `runAgentLoop`, subagents, orchestration SKILL.md format.
- `references/billing-and-errors.md`: wallet modes, team billing, checkout components, error codes.
- `references/install-as-app.md`: Claude "Install as app" desktop apps (curl transport, window, permissions).
