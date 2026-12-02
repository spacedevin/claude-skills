---
name: popcraft
description: Make real, editable designs in PopCraft (popcraft.app) from Claude Code with the popcraft CLI, the REST API or the web editor. Use for Instagram/TikTok/LinkedIn posts and stories, reels, ads, email headers, link previews, motion graphics and animated posts, beat-cut video and multi-scene sequences with music, editable UI mockups and landing pages (for example a founder's landing page or app screens), pricing pages, pixel art and sprite sheets, live shader backgrounds (WGSL or presets), Shopify/Next.js storefronts, and exports (PNG, JPG, WebP, SVG, PDF, MP4, WebM, GIF, Lottie, PowerPoint, web code). Also for PopCraft templates and the marketplace (`popcraft template`, `popcraft publish`), design scripts (`write_design`, `run_script`, `@popcraft/kit`), `.popcraft` files, cloud files, `popcraft push`/`pull`, and anything that mentions PopCraft, the popcraft CLI or the PopCraft API.
---

# PopCraft

PopCraft is a design and motion app (design, pixel art, motion, video editing, shaders, prototypes, web pages) with one file format, `.popcraft`. Everything the editor does is a **command** with a dotted id (`node.create`, `design.writeScript`, `export.mp4`), also callable by its agent tool name (`create_node`, `write_design`, `export_mp4`). The `popcraft` CLI, the REST API, plugins and the editor's own agent all run the same commands, so a design made here opens and edits normally in the app.

**The golden rule: build in code, save the `.popcraft` file, `popcraft push`, verify on popcraft.app.** The design lives in a script and a file on disk that you can rebuild at any time. Never make the deliverable by hand in a browser tab: unsaved or tab-only edits are lost and nobody can reproduce them.

## 1. The agent loop

Every piece goes round this loop at least three times. An agent that skips the looking step makes flat, half-empty designs.

1. **Discover.** Don't guess command names or flags:
   ```bash
   popcraft commands                    # what runs from the CLI here
   popcraft commands --all              # every command, and where the rest run
   popcraft commands write_design       # one command's flags (ids and tool names both work)
   popcraft new launch.popcraft --name "Launch"                          # `run` needs an existing file
   popcraft run launch.popcraft design.readReference --topic motion     # the kit reference, by topic
   popcraft run launch.popcraft design.readReference --example reel     # a complete worked script
   ```
   Topics: `start`, `color-type`, `layout`, `components`, `motion`, `sizes`, `web`, `editing`, `decisions`. Examples: `reel`, `landing`, `pricing`, `email`, `ads`, `screen`.
2. **Build** the whole design as one script with the template kit (see `references/design-scripts.md`):
   ```bash
   popcraft run launch.popcraft write_design --size ig-story --name "Launch reel" --script @reel.js \
     --look '{"at":[0,800,6000,13900],"kits":true}' --out look/
   ```
   The result lists the frames it made (`frame`, `roots`) and **checks**: contrast, text too small, text off the frame, text where the apps draw their buttons, text on text, empty bands, loop seams. A script error comes back with its line number and nothing is written.
3. **Check by looking.** `--look` renders every size at rest, the first size at the moments in `at` (ms), and under a light and a dark brand kit into `look/`. For other moments or sizes:
   ```bash
   popcraft run launch.popcraft vision.lookAt --ids "$FRAME" --at 0,2000,8000,13900 --out look/
   popcraft run launch.popcraft vision.lookAt --ids "$PAGE_FRAME" --parts --out look/   # a tall page, in bands
   popcraft run launch.popcraft vision.lookAt --ids "$FRAME" --kit dark --out look/
   ```
   **Open every image with the Read tool and actually look at it.** Judge it as an art director: is there one clear idea, is the frame full (no empty bottom third), is the type big and well broken, is each size composed for its shape, does the motion land on the beats? Name each problem specifically ("the stamp covers the price", "the bottom 500 px are empty").
4. **Fix** the script, then rebuild in place, keeping the frame:
   ```bash
   popcraft run launch.popcraft write_design --frame "$FRAME" --script @reel.js --look '{"at":[0,800,6000,13900],"kits":true}' --out look/
   ```
   For small changes to existing layers, use `run_script` (one undo step; can call `tools.look_at` at the end).
5. **Export and hand over:**
   ```bash
   popcraft run launch.popcraft export.mp4 --id "$FRAME" --out launch.mp4
   popcraft push launch.popcraft          # prints: Created <key>: https://popcraft.app/pop/<key>
   ```
   Then verify (section 6) and report what you did **not** look at. A size or a stretch of time you didn't render is not checked.

Rendering (`--look`, `vision.lookAt`, every `export.*`) runs in a headless Chrome on the PopCraft app, so it needs puppeteer and network access. If it is unavailable, say so: the checks still run, but they cannot judge composition.

## 2. Install

| Way | Command | Notes |
|---|---|---|
| Homebrew | `brew install getpopcraft/popcraft/popcraft` | One executable; no Node needed to run it. |
| npm | `npm i -g @popcraft/cli` | Needs **Node 25 or newer** (`engines: node >=25`). Check with `node --version`. |
| Renderer | `npm i -g puppeteer` | Needed for exports, `vision.lookAt` and `--look`. The CLI finds it beside itself, in the current project, or in the global npm root. |
| Kit types | `npm i @popcraft/kit` | In your project, for completion and checking in design scripts (`/// <reference types="@popcraft/kit/design-script" />`). Required for `popcraft template …`. |

Check: `popcraft --version` and `popcraft --help`. An old build may lack commands from these docs; upgrade (`brew upgrade popcraft` or `npm i -g @popcraft/cli`) before working around it. Working starter projects: https://github.com/getpopcraft/examples.

## 3. Sign in

Local files need no sign-in. You need one for cloud files, the REST API and AI generation.

```bash
popcraft login                     # asks for a personal access token (pop_…) and keeps it in the keychain
popcraft login --token "$POPCRAFT_TOKEN"
popcraft login --hypery            # sign in as the user in the browser (--no-browser prints the link)
popcraft whoami
popcraft logout                    # forgets the token and the Hypery sign-in
```

- **Token** (`pop_…`, from account menu → Personal access tokens, with the scopes needed): REST API, `push`/`pull`, `run cloud:<key>`, `publish`. In CI set `POPCRAFT_TOKEN` or pass `--token` instead of logging in. Never write a token into files, commits or chat.
- **Hypery sign-in** (`--hypery`): what a token can't do, such as generating video, cloud files and versions, sharing, team fonts, libraries and stock photos in local runs. Many commands show as `sign-in` or `unavailable` in `popcraft commands --all` until the user signs in this way.
- Never sign in for the user with their password. Ask them to run `popcraft login` themselves if it needs a browser or a secret.

## 4. Where a command runs

| Target | Form | What runs there |
|---|---|---|
| A file on disk | `popcraft run poster.popcraft <command>` | `local` commands run in the CLI; `browser` ones (exports, `vision.lookAt`) render in headless Chrome. The file is saved only when the command changed the document. |
| A cloud file | `popcraft run cloud:<key> <command>` | Runs on the server through the REST API (a `files:write` token). People editing it see the change merge in. Only document commands: no exports, no `vision.lookAt`, no design scripts. |
| The desktop app | `popcraft run --ui <command>` | Runs in the app's active tab as the signed-in user, so `sign-in`, `app only` and `unavailable` commands work (AI images, publishing a site). `popcraft open <file|key>` opens a file first; `popcraft tabs` and `--tab <id>` pick a tab. Needs the downloaded app, not the Mac App Store build. |

The `WHERE` column of `popcraft commands --all`: `local`, `browser`, `sign-in` and `app only` (use `--ui`), `unavailable` (needs a generative model or the agent loop: `--ui`), `plugin only`, `blocked` (never available to automation: billing, minting tokens).

Useful run flags: `--page <id|name>`, `--select <id,…>`, `--out <file|dir/>`, `--dry-run`, `--batch @steps.json`, `--keep-going`, `--json`, `--params @params.json`. A batch step can use an earlier result: `"$0.id"`. Full list in `references/cli.md`.

## 5. Approvals and exit codes

| Exit | Meaning | What to do |
|---|---|---|
| 0 | Done | |
| 1 | A command failed | Read the `✖` line. In a batch, `--keep-going` saves what the other steps did. |
| 2 | Usage mistake (unknown command or flag, missing file) | `popcraft commands <id>` for the flags. |
| 3 | Declined: a confirm-tier command (replacing a document, publishing a site) needed approval and nobody gave it | Ask the user. Pass `--yes` only when they approved this exact action. |

With no terminal to ask in and no `--yes`, the answer is always no. Commands such as `publish.site`, `publish.store` and anything that publishes or spends credits are the user's decision: ask first.

**Long runs:** wrap renders and exports in a timeout so a stuck headless Chrome can't hang the session, for example `timeout 300 popcraft run … export.mp4 …` (GNU coreutils; on macOS with Homebrew coreutils it may be `gtimeout`). In the app, `--ui` waits up to two minutes by default; `--timeout <seconds>` waits longer.

## 6. Save, push, verify

```bash
popcraft push launch.popcraft                          # new cloud file; prints its key and https://popcraft.app/pop/<key>
popcraft push launch.popcraft --key "$KEY" --if-match "$REV"   # replace that file's document, only if unchanged
popcraft api files.get "$KEY" --depth metadata         # name, revision, updated time
popcraft api files.thumbnail.get "$KEY" --out thumb.png   # then Read thumb.png and look at it
popcraft pull "$KEY" check.popcraft && popcraft run check.popcraft doc.outline
```

- Keep the script (`reel.js`) and the `.popcraft` file in the user's project. Rebuild from the script, never by hand.
- Give the user the `https://popcraft.app/pop/<key>` link and say what you checked.
- If someone edited the cloud file in the browser, `popcraft pull` it before changing anything, or your push overwrites their work (`--if-match` refuses with a 409 instead).
- Never claim it is live until `files.get` or the thumbnail confirms it.

## 7. When the CLI isn't installed

Try these in order.

1. **REST API** at `https://popcraft.app/api/v1`, with a `pop_` token in `POPCRAFT_TOKEN`:
   ```bash
   curl -s -H "Authorization: Bearer $POPCRAFT_TOKEN" https://popcraft.app/api/v1/me
   curl -s -X POST -H "Authorization: Bearer $POPCRAFT_TOKEN" -H 'content-type: application/json' \
     "https://popcraft.app/api/v1/files/$KEY/commands" -d '{"commands":[
       {"command":"node.create","params":{"type":"FRAME","name":"Card","width":320,"height":200}},
       {"command":"node.create","params":{"type":"TEXT","text":"Hello","parentId":"$0.id"}},
       {"command":"paint.setFills","params":{"ids":["$0.id"],"color":"#ff0055"}}]}'
   ```
   Up to 100 commands per call, saved as one edit. The REST API does **not** run design scripts, exports, rendering, AI generation or anything that asks for confirmation. To build a design script without the CLI, use `@popcraft/kit` in Node (`runDesign(script, { size })` returns `{ document, error, issues }`; `toPopcraft(document)` gives the file text) and send the document with `POST /files`. See `references/rest-api.md`.
2. **The web editor** at https://popcraft.app. Edit a cloud file (`/pop/<key>`), not a scratch tab, and pull it back with the CLI or API afterwards. If a browser is your only tool, tell the user what was done by hand and that it can't be rebuilt from code.
3. **Docs:** https://popcraft.app/llms.txt (docs index plus the full file-format reference), https://popcraft.app/docs/api/agents (the method), https://popcraft.app/docs/api/cli.

## 8. Rules that save rounds

- **One script per design.** Use `write_design` for anything bigger than a tweak, not dozens of `create_node` calls. Rebuild with `--frame`.
- **Colors and type first:** `k.brand(...)` roles and `k.textStyle(...)` styles, so a user's brand kit can re-skin the design. Words use text roles (`ink`, `text`, `on…`), never the brand color on its own ground.
- **Stacks for anything with words** (`k.flowSheet`, `k.stack`); free frames only for placed art, and every child of one needs `absolute: { x, y }`.
- **Safe areas:** 9:16 words inside x 64–940, y 250–1440; 16:9 inside x 96–1824, y 54–1026.
- **Each size is a new composition** (`k.variants` with an `adjust`), never a scaled copy.
- **The rest frame is the finished picture:** entrances end on the composed design; loops end where they began.
- **Real copy:** an invented product with a believable name on a `.example` domain, real prices, dates with time zones. Honest urgency only.
- **Pixel art is `k.pixels`**, never rects. **Shaders** are `set_shader_fill` or `k.shader`. **Product UI** is re-laid out per size, never shrunk.
- The kit hands back references: index them (`k.named(id, 'Hook')[0]`), don't do arithmetic on them. Do math on `W`, `H` and your own constants.
- Fonts measured exactly: Inter, Source Serif 4, JetBrains Mono. Add a user's font with `add_font --file Brand.ttf --family Brand` or `k.font(...)`.
- Keep every page under 8,192 px tall.

## 9. Troubleshooting

| Symptom | Meaning / fix |
|---|---|
| `Exports render in a headless Chrome, which comes from puppeteer` | `npm i -g puppeteer`, then retry. |
| `<command>: Works on PopCraft's servers as the signed-in user…` | A `sign-in` command: `popcraft login --hypery`, or run it with `--ui`. |
| `…Needs something the CLI cannot supply yet…` | `unavailable` here (AI image, audio and video generation): run with `--ui` in the desktop app. |
| `PopCraft is not running` | Start the downloaded desktop app (the App Store build has no CLI bridge), or `popcraft open <file>`. |
| `PopCraft … is newer/older than this CLI` | Update the CLI or the app so their bridge protocols match. |
| `<id> cannot run on a cloud file` | Pull it, run locally, push it back. |
| Exit 3, `needs approval` | Confirm-tier command: ask the user, then `--yes`. |
| `Not saved: a step failed` | A batch step failed; fix it, or add `--keep-going`. |
| 401 / `Not signed in` | `popcraft login`, or pass `--token` / set `POPCRAFT_TOKEN`. |
| 403 `insufficient_scope` | The token lacks a scope (`files:write`, `marketplace:publish`…): the user makes a new token. |
| 409 `conflict` | The cloud file changed since `--if-match`: pull, rebuild, push again. |
| 429 `rate_limited` | 120 requests/min per token. Wait `Retry-After` seconds; batch commands. |
| `warning: … font` on export | A text uses a font nothing can draw: `add_font` the file, or change the family. |
| `add_audio` / `detect_audio_onsets` fail locally (e.g. `OfflineAudioContext is not defined`, `file … is not on this device`) | Audio decoding needs a browser: run those steps with `--ui`, or cut on beat multiples yourself (see `references/recipes.md`). |
| `Templates build with the project's @popcraft/kit` | `npm i @popcraft/kit` in the project, then retry `popcraft template …`. |
| Check: text in the safe area / empty band | Recompose (move words, add art to the bottom third); never shrink type to fit. |

## References

- `references/cli.md`: every subcommand, flag and environment variable.
- `references/commands.md`: the commands grouped by area, with tool names and where each runs.
- `references/design-scripts.md`: the kit, `write_design`, `run_script` and the traps.
- `references/recipes.md`: runnable recipes (IG post, story, motion graphic, beat-cut video, sprite sheet, shader background, editable UI mockup, storefront).
- `references/rest-api.md`: scopes, endpoints, limits, revisions, what can't run over the API.
- `references/templates-marketplace.md`: making and publishing templates, plugins and packs.
