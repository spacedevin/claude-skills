---
name: hypery-generate
description: Generate with any model on Hypery (hypery.ai) straight from Claude Code, billed to the user's own Hypery team. Text and chat, images, video, music, sound effects, voiceovers and text-to-speech, transcription and embeddings, through a zero-dependency Node script that signs in, picks or honors a model, waits on async jobs and saves the files. Use when the user asks to generate an image, picture, logo, sprite, video, clip, song, music, jingle, sound effect, voiceover or narration, to transcribe audio, to embed text, to "use model X", to compare models or ask which model is best for a task, or to add image generation to Claude. For building apps that use Hypery as their backend, use the hypery skill.
---

# Generate with Hypery

Hypery is an AI gateway with 2,000+ models (chat, image, video, audio, 3D, embeddings) behind one account. Usage is billed to a Hypery **team** the user chooses. This skill runs `scripts/hypery.mjs` (Node 18+, no dependencies):

```bash
H="${CLAUDE_PLUGIN_ROOT}/skills/hypery-generate/scripts/hypery.mjs"   # or scripts/hypery.mjs next to this file
node "$H" --help
```

Outputs go to `./hypery-out/` (change with `--out`); the script prints each saved file's absolute path on stdout and status on stderr. To build an app that calls Hypery itself, switch to the **hypery** skill.

## First run

Always start with:

```bash
node "$H" whoami
```

If it prints the teams, skip to "Pick a model". If it prints the setup guide, walk the user through it **one step at a time, waiting for them after each step**. Never ask them to paste a key, token or secret into the chat: they put it in their shell or approve in the browser.

1. **Account.** "Sign up or sign in at https://hypery.ai/register (or https://hypery.ai/login). Tell me when you're in."
2. **The team that pays.** Every request bills a team. Ask which team should pay (their personal team is fine). If that team has no credits or card yet, they add them on the team's billing page: `https://hypery.ai/settings/<team-slug>/billing` (top-up at `…/billing/topup`, card at `…/billing/add-payment-method`). A slug they can't open redirects to their own team's page, so `<team-slug>` can be anything at first.
3. **Credentials**, one of:
   - **a) API key (quickest).** At `https://hypery.ai/settings/<team-slug>/api-keys` they create a key (it starts with `ak_` and is shown once). They run `export HYPERY_API_KEY=ak_...` in their own terminal, and add that line to `~/.zshrc` or `~/.bashrc` to keep it. Claude Code only sees it if it was set before Claude Code started, so they may need to restart Claude Code (or prefix commands with the variable themselves). A key acts for the user and bills their personal team unless `--team` is passed.
   - **b) Their own Hypery app (device login, no key to manage).** Under **Your apps** → **Create app** (`https://hypery.ai/settings/<team-slug>/apps/create`): any name without the word "Hypery"; scopes `read ai:chat ai:models ai:images ai:audio ai:embeddings billing:read`; then in the app's **Settings** turn on **Sign in from other devices** and copy the **Client ID** (public; the client secret is never needed). Then run `node "$H" login --client-id <their client id>` yourself: it opens the browser, they approve the code shown, and tokens are saved to `~/.config/hypery/credentials.json` (mode 600) with the client ID, so later runs need nothing. Each user creates their own app; there is no shared client ID.
4. Run `whoami` again. Note the team ids. Pass `--team <id>` (or `HYPERY_TEAM`) to bill a team other than the default.

Scopes by feature (OAuth): chat and image models through chat → `ai:chat`; predictions (Replicate models: most image, all video, music, sound and Replicate voice models) and `/images/*` → `ai:images`; `tts-1` speech and transcription → `ai:audio`; embeddings → `ai:embeddings`; `balance` → `billing:read`. If the app wasn't registered for a scope, `login` says so; pass a smaller `--scope` or add the scope to the app.

## Pick a model

The live catalog is the source of truth (it changes weekly). List candidates, then choose:

```bash
node "$H" models --category image          # also: chat, video, audio, music, speech, embeddings, or a raw category
node "$H" models --category video --search kling
node "$H" models --search "sound effects" --limit 20
node "$H" models --category chat --json    # full records
```

Columns: `id`, `provider` (`openrouter`/`vercel`/`huggingface` = chat models; `replicate` = predictions), `tier` (`free` < `budget` < `standard` < `premium`, the price band), `speed`, `quality`, and type/capabilities.

Choose by: does it do the task (input and output modality, e.g. image-to-video needs an input image) → quality the user needs → speed → tier (price). Prefer the cheaper of two that fit. **Tell the user in one line which model you picked and why** ("Using black-forest-labs/flux-schnell: fast and standard-priced, good for quick drafts"). If the user names a model, use it exactly; if it isn't in the catalog, say so and offer the closest match.

Good defaults (verify they still exist with `models` before relying on them):

| Task | Default | Alternatives |
|---|---|---|
| Chat / writing | `openai/gpt-4o-mini` | `anthropic/claude-sonnet-5.5`, `google/gemini-2.5-flash`, `openai/gpt-5-mini` |
| Image, general (chat model) | `google/gemini-3.1-flash-image` | `google/gemini-3-pro-image` (best), `openai/gpt-5-image-mini` |
| Image, fast drafts | `black-forest-labs/flux-schnell` | `prunaai/flux-fast` |
| Image, top quality / text in image | `black-forest-labs/flux-1.1-pro` | `ideogram-ai/ideogram-v3-turbo`, `recraft-ai/recraft-v3` (design, vector look) |
| Image editing | `black-forest-labs/flux-kontext-pro` (`--image`) | `google/gemini-3.1-flash-image` with `--image` |
| Video | `google/veo-3.1-fast` | `kwaivgi/kling-v2.5-turbo-pro`, `bytedance/seedance-1-lite`, `openai/sora-2`, `google/veo-3.1` |
| Music | `elevenlabs/music` | `minimax/music-1.5`, `stability-ai/stable-audio-2.5` |
| Sound effects | `stability-ai/stable-audio-2.5` | `mirelo/video-to-sfx-v1.5` (from a video) |
| Voiceover / TTS | `tts-1` (voices `alloy echo fable onyx nova shimmer ash ballad coral sage verse`) | `tts-1-hd`, `gpt-4o-mini-tts`, `minimax/speech-02-turbo`, `elevenlabs/v3` |
| Transcription | `whisper-1` | `gpt-4o-transcribe`, `gpt-4o-mini-transcribe` |
| Embeddings | `openai/text-embedding-3-small` (route default) | `lucataco/qwen3-embedding-8b` (via predictions) |

## Generate

```bash
node "$H" chat "Write a tagline for a coffee cart" --model anthropic/claude-sonnet-5.5
node "$H" image "isometric pixel-art lighthouse at dusk" --model black-forest-labs/flux-schnell --aspect 16:9
node "$H" image "make the sky stormy" --model black-forest-labs/flux-kontext-pro --image ./lighthouse.png --image-key input_image
node "$H" video "a paper boat drifting down a rainy street, 35mm" --model google/veo-3.1-fast --timeout 900
node "$H" video "the camera slowly pushes in" --model kwaivgi/kling-v2.5-turbo-pro --image ./still.png --image-key start_image
node "$H" audio "upbeat 8-bit chiptune loop, 30 seconds" --kind music
node "$H" audio "door creaks open, wind outside" --kind sfx
node "$H" audio "Welcome to the show." --kind tts --voice nova
node "$H" transcribe ./interview.m4a
node "$H" embed "first text" "second text"
node "$H" predict minimax/music-1.5 '{"prompt":"lo-fi, rainy night","lyrics":"[verse]\nquiet streets"}'
node "$H" balance
```

- **Inputs differ per Replicate model.** The script puts the prompt in `prompt` (change with `--prompt-key`, e.g. `text` for many speech models), `--image` in `image` (change with `--image-key`; local files are sent as data URLs), `--aspect` in `aspect_ratio`, `--n` in `num_outputs`, and merges `--input '{json}'`. When a run fails on inputs, read the model's schema at `https://replicate.com/<owner>/<model>/api` and retry with the right fields.
- **Async jobs** (predictions) are polled until done; default timeout 300 s, 900 s for `video`. On timeout the job keeps running: `node "$H" predict --poll <id>` fetches and saves it later.
- **Show results.** After an image, Read the saved file to look at it before describing it. For video and audio, give the user the path; don't claim what's in it unless you checked (e.g. a frame grabbed with `ffmpeg`, if installed).
- **Cost.** Premium video and music cost real money per run. Confirm before running anything long or premium more than once, and before batch jobs.

## Errors

The script turns these into plain next steps; relay them:

| Status | Meaning | Next step |
|---|---|---|
| 401 | not signed in, expired, or bad key | `login` again, or fix `HYPERY_API_KEY` |
| 402 | the team is out of credits or has no card | add credits / a card on the billing page it prints, or use `--team` |
| 403 | missing scope or key permission | add the scope to the app and `login` again, or use a full-access key |
| 429 | spending limit or rate limit | wait, or raise the limit at `…/billing/limits` |

Never print, echo or log tokens or keys, and don't open `~/.config/hypery/credentials.json`. `logout` revokes and deletes the saved tokens.

See `references/modalities.md` for each endpoint's exact request and response.
