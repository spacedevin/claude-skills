# Claude Code skills: PopCraft, Dune, Hypery, Nihmbus, Tish

Six skills in five plugins that teach Claude Code (and other agents that read `SKILL.md`) to design, build, back-end, generate media for and launch a product, and to write Tish:

| Plugin | What Claude can do with it |
|---|---|
| **[popcraft](plugins/popcraft)** | Make editable designs, social posts, UI mockups, motion graphics, pixel art, shaders and beat-cut video with the [PopCraft](https://popcraft.app) CLI. Falls back to the REST API or the web editor when the CLI isn't installed. |
| **[dune](plugins/dune)** | Drive the [Dune](https://dune.you) IDE from the terminal, spin up Dune Cloud workspaces and cloud agents, use the iOS simulator bridge, and self-host `dune-server`. |
| **[hypery](plugins/hypery)** | Two skills. **hypery-generate** lets Claude use any of [Hypery](https://hypery.ai)'s 1,000+ models: it picks the right model for text, image, video, music or speech, saves the results to disk, and walks you through sign-up the first time. **hypery** gives the apps Claude Code builds sign-in, teams, AI, per-user storage and billing, with your own public client ID and no backend. |
| **[tish](plugins/tish)** | Write, run, test and build [Tish](https://tishlang.com) code. Before writing any, it downloads the official language guide for LLMs, because Tish looks like TypeScript but isn't JavaScript. |
| **[nihmbus](plugins/nihmbus)** | Draft, file and schedule posts for X, LinkedIn, dev.to, Product Hunt, Reddit, TikTok and any other site, and organize projects, tickets, docs and contacts in [Nihmbus](https://nihmbus.ai). You approve everything; Nihmbus posts it. |

## Install

### Claude Code plugin marketplace (recommended)
```
/plugin marketplace add spacedevin/claude-skills
/plugin install popcraft@spacedevin
/plugin install dune@spacedevin
/plugin install hypery@spacedevin
/plugin install nihmbus@spacedevin
/plugin install tish@spacedevin
```
Run `/plugin marketplace update spacedevin` to get updates.

### Any agent that reads SKILL.md (Claude Code, Codex, Cursor, …)
```bash
npx skills add spacedevin/claude-skills
```

### Manually
Copy a skill folder into your personal or project skills directory:
```bash
git clone https://github.com/spacedevin/claude-skills
cp -r claude-skills/plugins/hypery/skills/hypery ~/.claude/skills/
```

## Setup per product
- **PopCraft:** `brew install getpopcraft/popcraft/popcraft` (or `npm i -g @popcraft/cli`), then `popcraft login --hypery`. Without the CLI, the skill uses a personal access token (`POPCRAFT_TOKEN`) or the web editor.
- **Dune:** `brew tap duneyou/dune && brew install --cask dune-ide`. Sign in inside the app.
- **Hypery:** just ask Claude to generate something; on first run it guides you through signing up, choosing the team that pays, and either creating an API key (`HYPERY_API_KEY`) or creating your own app and signing in from the terminal. For apps you build, create your own app at hypery.ai → Your apps and use its public client ID. Never share the client secret.
- **Tish:** `npm install @tishlang/tish` (or `brew tap tishlang/tish https://github.com/tishlang/tish && brew install tish`). The skill fetches the language guide itself.
- **Nihmbus:** create an API key in Nihmbus (account menu → API keys & MCP) and `export NIHMBUS_API_KEY=…`. The plugin also registers Nihmbus's MCP server using the same key.

## Try it
- "Use PopCraft to make an animated launch graphic for my app, 1080×1920, and export an MP4."
- "Generate a 10-second lo-fi loop and a cover image for it with Hypery. Pick the best models."
- "Add Hypery sign-in and a chat box to this Next.js app."
- "Open this repo in a Dune Cloud workspace and run the tests there."
- "Write a Tish CLI that fetches a URL and prints its title, then build it as a native binary."
- "Draft an X thread and a dev.to article announcing this release in Nihmbus, due next Tuesday."

## Contributing
Issues and PRs are welcome. Before opening a PR:
```bash
scripts/check-private.sh                # no keys, IDs, emails or private hosts
claude plugin validate . --strict
for p in plugins/*/; do claude plugin validate "$p" --strict; done
```
Each skill keeps `SKILL.md` short and moves detail into `references/`. These files load only when Claude needs them.

## License
MIT
