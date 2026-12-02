# Hypery endpoints by modality

Base `https://hypery.ai`. Every call sends `Authorization: Bearer <token or ak_ key>` and, to pick the paying team, `x-hypery-active-organization-id: <team id>`. Optional `x-hypery-payment-source: credits` pays from credits only (never charges a card). Errors use `{ "error": { "code", "type", "message" } }`.

## Model catalog

`GET /api/v1/models` is public (no auth).

| Param | Values |
|---|---|
| `limit` / `offset` | default 20, max 1000 |
| `category` | `chat` for chat models; Replicate models use loose values (`general`, `flux`, `stable-diffusion`, `audio-generation`, `speech-recognition`, `design`, …), so filter them by capability |
| `capabilities` | comma list: `text-to-image`, `image-to-image`, `text-to-video`, `image-to-video`, `text-to-audio`, `embeddings`, `vision`, `upscaling`, `inpainting`, `background-removal`, `image-to-3d`, `text-to-3d`, `text-generation` |
| `outputModality`, `inputModality` | `text`, `image`, `audio`, `video` (comma list) |
| `provider` | `openrouter`, `vercel`, `huggingface` (chat), `replicate` (predictions) |
| `search` | full text over names and descriptions |
| `pricingTier` | `free`, `budget`, `standard`, `premium` |
| `format` | `openai` (default) or `custom` |

`format=custom` rows: `{ id, name, description, type, category, provider, owner, speed, quality, capabilities[], featured, runs, contextLength, pricingTier, pricingTierLabel, pricing? }`, plus `meta { total, offset, limit, hasMore, returned }`. The default OpenAI format has `{ id, name, owned_by, provider, pricing_tier, capabilities: { function_calling, vision, reasoning }, context_length, max_tokens }` and `has_more`.

Caveats: the legacy `type` field is unreliable for Replicate models (some video models say `audio`); trust `capabilities` and the description. Chat models that output images (`google/gemini-*-image`, `openai/gpt-*-image*`) aren't tagged with an image output modality: find them with `category=chat&search=image`.

`GET /api/v1/images/models` (public) lists Replicate text-to-image models with their input parameters (`parameters: [{ name, type, default, min, max, description }]`). For other Replicate models, the input schema is at `https://replicate.com/<owner>/<model>/api`.

## Chat (and image models through chat)

`POST /api/v1/chat/completions` — scope `ai:chat`.

```json
{ "model": "openai/gpt-4o-mini", "stream": true,
  "messages": [{ "role": "system", "content": "…" }, { "role": "user", "content": "…" }],
  "temperature": 0.7, "max_tokens": 1024, "reasoning": { "effort": "low" }, "tools": [], "tool_choice": "auto" }
```

Streaming returns SSE: `data: {"choices":[{"delta":{"content":"…"}}]}` frames, then `data: [DONE]`; a failure after the stream starts is an `event: error` frame with the error envelope. Vision input: `content: [{ "type": "text", "text": "…" }, { "type": "image_url", "image_url": { "url": "https://… or data:…" } }]`.

Images from a chat model:

```json
{ "model": "google/gemini-3.1-flash-image", "stream": false, "modalities": ["image", "text"],
  "messages": [{ "role": "user", "content": "A watercolor fox" }] }
```

→ `choices[0].message.images[].image_url.url` = `data:image/png;base64,…`, plus optional text in `content`. Use `stream: false` (a streamed call returns no image) and leave `max_tokens` unset (setting it drops the image). One image per call; call again for more. Send an input image as an `image_url` part to edit it.

## Replicate-style predictions (images, video, music, sound, voices, 3D, anything)

`POST /api/v1/predictions` — scope `ai:images` (for every prediction, including video and audio).

```json
{ "model": "google/veo-3.1-fast", "input": { "prompt": "a paper boat on a rainy street", "aspect_ratio": "16:9" } }
```

- `model` is `owner/name`; Hypery resolves the latest version (or pass `version` with the matching `model`). `provider` defaults to `replicate`.
- `input` must be an object in the model's own schema.

Create response (Replicate-compatible, no wrapper):

```json
{ "id": "…", "status": "pending", "output": null, "error": null,
  "urls": { "get": "/api/v1/predictions/<id>", "cancel": "/api/v1/predictions/<id>/cancel" } }
```

Create statuses are `pending | completed | failed` (a fast model can return `completed` with `output` right away).

Poll `GET /api/v1/predictions/{id}` (scope `ai:images`; only predictions of teams you belong to, else 404):

```json
{ "id": "…", "status": "processing", "output": null, "error": null, "completed_at": null }
```

Poll statuses are `starting | processing | succeeded | failed`. Treat `completed` and `succeeded` as done. Poll every 2–10 s; video often takes 1–5 minutes, music 30 s–3 min.

`output` is whatever the model returns: usually a URL string or an array of URLs (temporary `replicate.delivery` links: download them promptly), sometimes text or an object. There is no cancel route in the current API even though `urls.cancel` is returned.

Typical inputs (check each model's schema):

| Kind | Common fields |
|---|---|
| text-to-image | `prompt`, `aspect_ratio`, `num_outputs`, `seed`, `output_format` |
| image editing | `prompt`, `input_image` or `image` |
| video | `prompt`, `duration`, `aspect_ratio`, `resolution`, `start_image` / `image` / `first_frame_image` |
| music | `prompt` (+ `lyrics` for song models, `duration` for loops) |
| speech (Replicate voices) | `text`, `voice_id` / `voice` |

## Image shortcuts

`POST /api/v1/images/generate` — scope `ai:images`. `{ prompt, model = 'black-forest-labs/flux-schnell', provider = 'replicate', negative_prompt?, width?, height?, num_outputs? (1–4), num_inference_steps?, guidance_scale?, seed?, size?, quality?, style?, aspect_ratio? }` → the prediction shape with status `succeeded | processing | failed`; poll `/api/v1/predictions/{id}`. Rate limited per user.

`POST /api/v1/images/generations` — scope `ai:images`. OpenAI images API: `{ prompt, model?, n? (1–4), size?: 256x256|512x512|1024x1024|1792x1024|1024x1792, quality?, style? }`. Waits for the result and returns `{ created, data: [{ url }] }`; 504 on timeout. `response_format: b64_json` is accepted but not implemented (URLs only).

## Speech, transcription

`POST /api/v1/audio/speech` — scope `ai:audio`. `{ model: 'tts-1' | 'tts-1-hd' | 'gpt-4o-mini-tts', input: ≤ 4096 chars, voice: alloy | echo | fable | onyx | nova | shimmer | ash | ballad | coral | sage | verse, response_format?: mp3 | opus | aac | flac | wav | pcm, speed?: 0.25–4 }` → raw audio bytes with the matching `Content-Type`. Other model names are rejected (`invalid_model`); for other voices use a Replicate speech model through predictions.

`POST /api/v1/audio/transcriptions` — scope `ai:audio`. `multipart/form-data`: `file` (≤ 25 MB), `model` = `whisper-1` | `gpt-4o-transcribe` | `gpt-4o-mini-transcribe`, optional `language`, `prompt`, `response_format` (`json`, `text`, `srt`, `verbose_json`, `vtt`) → `{ text }` (or plain text for text/srt/vtt). Billed per audio minute.

## Embeddings

`POST /api/v1/embeddings` — scope `ai:embeddings`. `{ model = 'openai/text-embedding-3-small', input: string | string[] (≤ 2048 items, ≤ 32,000 chars each, ≤ 300,000 total), encoding_format?, dimensions? }` → OpenAI shape `{ data: [{ embedding, index }], model, usage }`.

## Account

| Request | Notes |
|---|---|
| `GET /api/auth/list_memberships` | teams: `memberships[].team { id, name, slug, isPersonal, role }`; works with keys and OAuth tokens |
| `GET /api/user/me` | OAuth tokens only (keys get 401): `{ id, name, image, slug, email? }` |
| `GET /api/wallet/state` | `billing:read`; `{ mode, team, balance { current (credits, 100 = $1) }, lowBalance, paymentMethod, readiness, settingsUrls }`. In `vag_passthrough` mode the team pays per use on its card and the balance reads 0. |

## Device login (what `login` does)

1. `POST /api/oauth/device_authorization` form: `client_id`, `scope` → `{ device_code, user_code, verification_uri, verification_uri_complete, expires_in: 600, interval: 5 }`. Errors: `unauthorized_client` (device sign-in is off for the app), `invalid_client`, `invalid_scope` (a scope isn't registered on the app), 429.
2. Open `verification_uri_complete`; the user approves at `https://hypery.ai/device`.
3. Poll `POST /api/oauth/token` form: `grant_type=urn:ietf:params:oauth:grant-type:device_code`, `device_code`, `client_id` every `interval` s. `authorization_pending` → keep going; `slow_down` → add 5 s; `access_denied`, `expired_token`, `invalid_grant` → stop. Success: `{ access_token, refresh_token, expires_in, scope }`.
4. Refresh: `grant_type=refresh_token`, `refresh_token`, `client_id` (no secret for public clients). Revoke: `POST /api/oauth/revoke` `{ token, token_type_hint, client_id }`.
