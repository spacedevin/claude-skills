# Hypery REST API

Base `https://hypery.ai`. All `/api/*` routes allow any origin (CORS `*`, bearer auth, no cookies). Allowed custom headers: `x-hypery-active-organization-id`, `x-hypery-payment-source`.

## Credentials

| Credential | Looks like | Who pays | Use for |
|---|---|---|---|
| OAuth access token | opaque | the **signed-in user's** selected team | apps used by other people |
| Personal API key | `ak_<timestamp>_<64 hex>` | the **key owner's** team (or a team in the header the owner belongs to) | your own scripts, servers, Claude Code |

Doc note: the quickstart page says API keys start with `sk-`. The code generates `ak_…` keys (`/api/user/api-keys`), and every other docs page agrees. Use `ak_`.

API keys are created in the browser at `https://hypery.ai/settings/<team-slug>/api-keys` (shown once; a browser session is required to create one). A key with no permissions or `*`/`full` acts as the user; a restricted key with `ai:chat` / `ai:images` / `ai:audio` / `ai:embeddings` can call `/api/v1/*` inference. `billing:charge` and `config:store` need a full-access key or an OAuth token (the config store is OAuth-only).

## OAuth 2.0

| Endpoint | Notes |
|---|---|
| `GET /api/oauth/authorize?client_id&response_type=code&redirect_uri&scope&code_challenge&code_challenge_method=S256&state[&prompt=login\|select_account\|consent][&provider=google\|github][&hide_providers=apple,google]` | hosted login + consent |
| `POST /api/oauth/token` | form or JSON. Grants: `authorization_code` (`code, redirect_uri, client_id, code_verifier` [+ `client_secret` for confidential clients]), `refresh_token` (`refresh_token, client_id` [+ secret unless the family came from a public client]), `urn:ietf:params:oauth:grant-type:device_code` (`device_code, client_id`). HTTP Basic client auth accepted. Responses `no-store`: `{ access_token, token_type, expires_in, refresh_token, scope }` |
| `POST /api/oauth/device_authorization` | `client_id`, `scope` (required). See `static-device-flow.md` |
| `POST /api/oauth/revoke` | `{ token, token_type_hint, client_id }`; a refresh token revokes its whole family |
| `GET /api/user/me` | **OAuth tokens only** (an API key gets 401). `{ id, name, image, slug, client_id, email? }`; `email` only with the `read` scope; `slug` is the personal team slug for `https://hypery.ai/settings/<slug>/…` links |

Token errors: `invalid_grant` (bad, expired or reused code / refresh token), `invalid_client` (401), `invalid_request` (400 with `details`), `rate_limited` (429).

### Server-side PKCE (for a backend acting for users)

1. Generate `verifier` (43–128 chars) and `challenge = base64url(sha256(verifier))`, plus a random `state`; keep both in the server session.
2. Redirect to `/api/oauth/authorize?…&code_challenge=<challenge>&code_challenge_method=S256&state=<state>`.
3. On the callback, check `state`, then `POST /api/oauth/token` with `grant_type=authorization_code`, `code`, `redirect_uri`, `client_id`, `code_verifier`. A server may add `client_secret` from its secret store; never in client code.
4. Store the refresh token encrypted; refresh before `expires_in` runs out; store the rotated refresh token each time.

## Teams

`GET /api/auth/list_memberships` (OAuth token or API key):

```json
{ "activeOrganizationId": "…", "activeWorkspaceId": "…",
  "memberships": [ { "team": { "id": "…", "name": "Acme", "slug": "acme", "isPersonal": false, "role": "admin" },
                     "workspaces": [ { "id": "…", "name": "Default", "slug": "default", "isDefault": true, "role": "admin", "isActive": true } ] } ] }
```

The personal team is always included. Billing order for a request: `x-hypery-active-organization-id` header (if the caller is an active member) → the OAuth token's active team → the session's team → personal. A header naming a team you're not in is skipped, not rejected. A team linked to a billing parent is paid by the parent.

## Models

`GET /api/v1/models` — public. Query params:

| Param | Effect |
|---|---|
| `limit` | default **20**, max 1000 |
| `offset` | paging |
| `category` | e.g. `chat` (Replicate models use loose categories like `general`, `flux`, `audio-generation`; filter those by capability instead) |
| `capabilities` | comma list: `text-to-image`, `text-to-video`, `image-to-video`, `text-to-audio`, `embeddings`, `vision`, `upscaling`, `inpainting`, … |
| `outputModality` / `inputModality` | `text`, `image`, `audio`, `video`, … |
| `provider` | `openrouter`, `vercel`, `huggingface`, `replicate` |
| `search` | full-text |
| `pricingTier` | `free`, `budget`, `standard`, `premium` |
| `minContextLength` | number |
| `format` | `openai` (default) or `custom` |

Default response: `{ object: "list", data: [{ id, object: "model", owned_by, name, description, provider, pricing_tier, pricing_tier_label, pricing?, capabilities: { function_calling, vision, reasoning }, context_length, max_tokens }], has_more, meta: { total, offset, limit, hasMore, returned } }`. `format=custom` adds `type`, `category`, `speed`, `quality`, `capabilities[]`, `featured`, `runs`.

## Chat completions

`POST /api/v1/chat/completions` (scope `ai:chat` or `ai:completions`). OpenAI shape:

```json
{ "model": "openai/gpt-4o-mini", "messages": [{ "role": "user", "content": "Hi" }],
  "stream": true, "temperature": 0.7, "max_tokens": 1024,
  "tools": [ … ], "tool_choice": "auto",
  "reasoning": { "effort": "low" },
  "modalities": ["image", "text"] }
```

- `messages[].content` may be a string or content parts (`{type:'text'}`, `{type:'image_url', image_url:{url}}`) for vision.
- `reasoning.effort`: `none | minimal | low | medium | high | xhigh`.
- Streaming: `text/event-stream`, `data: {…chunk…}` frames, `data: [DONE]`. A billing or upstream failure after the first byte arrives as `event: error` with `data: {"error":{code,type,message}}`.
- Optional headers: `x-chat-id` (groups context management), `x-hypery-payment-source: credits` (pay from credits only, never charge a card: use in App Store / Play builds).
- Long conversations are trimmed server-side by context management.

### Images through chat

```json
{ "model": "google/gemini-3.1-flash-image", "stream": false, "modalities": ["image", "text"],
  "messages": [{ "role": "user", "content": "A watercolor fox" }] }
```

Response: `choices[0].message.content` (text, may be empty) and `choices[0].message.images[].image_url.url` (`data:image/png;base64,…`). Don't set `max_tokens` (it suppresses the image) and don't stream (streamed image calls return no image). Image-capable chat models include `google/gemini-3.1-flash-image`, `google/gemini-3-pro-image`, `openai/gpt-5-image-mini`; list them with `?search=image&category=chat`.

## Other modalities

| Endpoint | Scope | Notes |
|---|---|---|
| `POST /api/v1/images/generate` | `ai:images` | `{ prompt, model?: 'black-forest-labs/flux-schnell', provider?: 'replicate', width?, height?, num_outputs?, aspect_ratio?, seed? }` → `{ id, status: succeeded\|processing\|failed, output }`; poll `GET /api/v1/predictions/{id}` |
| `POST /api/v1/images/generations` | `ai:images` | OpenAI images API (`prompt, model?, n?, size?`), waits and returns `{ data: [{ url }] }` (`b64_json` not implemented) |
| `POST /api/v1/predictions` | `ai:images` | any Replicate model (images, video, music, voice): `{ model: 'owner/name', input: {…} }` → `{ id, status: pending\|completed\|failed, output, urls.get }` |
| `GET /api/v1/predictions/{id}` | `ai:images` | `{ status: starting\|processing\|succeeded\|failed, output, error }`; only your teams' predictions |
| `POST /api/v1/audio/speech` | `ai:audio` | `{ model: tts-1\|tts-1-hd\|gpt-4o-mini-tts, input (≤4096 chars), voice: alloy…, response_format: mp3… }` → audio bytes |
| `POST /api/v1/audio/transcriptions` | `ai:audio` | multipart `file` (≤25 MB), `model: whisper-1\|gpt-4o-transcribe\|gpt-4o-mini-transcribe`, `response_format` |
| `POST /api/v1/embeddings` | `ai:embeddings` | `{ model?: 'openai/text-embedding-3-small', input: string \| string[] }` |
| `/v1/ai/*` | any `ai:` scope | Vercel AI SDK gateway protocol (`createGateway({ baseURL: 'https://hypery.ai/v1/ai' })`), a reverse proxy built for card-billed (`vag_passthrough`) teams; prefer `/api/v1` otherwise |

The hypery-generate skill documents these in depth and has a script for them.

## Wallet

`GET /api/wallet/state` (scope `billing:read`; honors the team header):

```json
{ "mode": "prepaid", "team": { "id": "…", "name": "Acme", "slug": "acme", "source": "header_org" },
  "readiness": { "ready": true, "canSpend": true, "setupUrl": "…", "reasons": [] },
  "balance": { "current": 1250, "reserved": 0, "monthlySpent": 300, "monthlyLimit": 1000 },
  "paymentMethod": { "exists": true, "last4": "4242", "brand": "visa" },
  "lowBalance": { "isLow": false, "threshold": 50, "current": 1250 },
  "settingsUrls": { "billing": "/settings/acme/billing", "setup": "…/billing/setup", "topup": "…/billing/topup", "addPaymentMethod": "…" } }
```

Credits: 100 = $1. Prefix `settingsUrls` with `https://hypery.ai`.

## Per-user config storage

The only server-side data store. Per user, per app, OAuth tokens only, scope `config:store`.

| Request | Result |
|---|---|
| `GET /api/config` | `{ items: [{ key, size, version, updatedAt }] }` |
| `GET /api/config?values=true` | the same with `value` (413 `BULK_TOO_LARGE` above 4 MB total) |
| `GET /api/config/{key}` | `{ key, value, version, updatedAt }` or 404 `NOT_FOUND` |
| `PUT /api/config/{key}` `{ value: string, baseVersion?: number }` | `{ key, version, updatedAt }`; 409 `VERSION_CONFLICT` with `current` (re-fetch, merge, retry); 413 `PAYLOAD_TOO_LARGE` (> 256 KB); 409 `LIMIT_EXCEEDED` (100 keys) |
| `DELETE /api/config/{key}` | `{ deleted }` |

Keys are relative paths: `settings.json`, `snippets/react.json` (letters, digits, `.`, `_`, `-`, `/`; ≤ 160 chars; no `..`). `value` is a string: `JSON.stringify` your object. An API key or session gets 400 `OAUTH_APP_REQUIRED`.

## Marketplace (selling)

`GET /api/marketplace/plans` (scope `read`; an OAuth token lists its own app's active plans), `POST /api/marketplace/checkout` (`billing:charge`; one-off purchase), `POST /api/marketplace/subscribe-sessions` (`billing:charge`; hosted subscribe page). Use the SDK components rather than calling these directly (`billing-and-errors.md`).
