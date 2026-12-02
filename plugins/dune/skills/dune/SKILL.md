---
name: dune
description: Use Dune (dune.you), the AI-first VS Code-style desktop IDE, from Claude Code. Install it with Homebrew; open files, folders and lines with the `dune` CLI (`dune -g file:line:col`, `dune --wait` as $EDITOR or git editor, diff, merge, extensions); create and connect Dune Cloud workspaces from GitHub repos, manage workspace secrets, start cloud agents, run macOS workspaces on cloud Macs or your own Mac; self-host `dune-server` for remote folders and a browser workbench; drive the iOS Simulator with `dune sim`; and write `.dune/skills/<name>/SKILL.md` playbooks for Dune's built-in agent. Use whenever the user mentions Dune, Dune.app, Dune IDE, the `dune` command, Dune Cloud, cloud agents, dune-server, Dune Remote, `dune sim`, or Dune agent skills, rules or `.dune/` config.
---

# Dune

Dune is an AI-first desktop IDE: a native, VS Code-style workbench with a Monaco editor, Open VSX extensions and a built-in coding agent. It runs on macOS, Linux and Windows. The app is free. **Dune Cloud** is the paid add-on: persistent cloud workspaces (Linux, or macOS with Xcode) that open from Dune.app, a browser or an iPad, plus cloud agents.

- Site and docs: `https://dune.you` (`/docs`, `/install`, `/pricing`)
- Releases and issues: `https://github.com/duneyou/dune`
- Homebrew tap: `duneyou/dune`

**The sign-in rule.** Dune's agent and Dune Cloud use the user's **Hypery** account, and the user signs in **inside the app** (the account / agent side of the workbench). Never launch Dune with a fake `HOME`, a temporary profile, or API keys or URLs injected as environment variables to get around sign-in. Never type the user's password for them. If Dune isn't signed in, tell the user and wait. Without sign-in the editor, git and extensions still work; the agent and Dune Cloud don't.

## 1. Install

```bash
brew tap duneyou/dune
brew install --cask dune-ide              # Dune.app into /Applications
brew install duneyou/dune/dune-ide-cli    # the `dune` command
brew install duneyou/dune/dune-server     # optional: headless workspace server
```

- **The cask does not put `dune` on your PATH.** Install `dune-ide-cli` as well if you want the command.
- The formula is named `dune-ide-cli` so it doesn't clash with Homebrew core's OCaml build tool `dune`, but the installed binary is still `dune`. If both are installed, choose which one wins on PATH (for example `brew unlink dune` drops the OCaml one). Check with `dune --version`: Dune's launcher prints its own version and the app's.
- The tap's builds target Apple Silicon Macs (`dune-server` also has a Linux x64 build). On Linux (.deb, AppImage, tarball) and Windows (setup .exe or zip), download from the GitHub releases page.
- Upgrade: `brew update && brew upgrade dune-ide-cli dune-server && brew upgrade --cask dune-ide`. All three share one `vX.Y.Z` version.

If the launcher can't find the app (a non-standard install location), set `DUNE_IDE_BIN` to the app's executable, for example `/Applications/Dune.app/Contents/MacOS/Dune`. This points at the app; it is not a sign-in workaround.

## 2. The `dune` command

A VS Code-style `code` shim: it finds Dune.app and forwards your arguments.

```bash
dune .                        # open the current folder
dune -g src/main.rs:42:5      # open at line 42, column 5
dune -n ~/project             # new window
dune -r src/main.rs           # reuse the last active window
dune -a ~/other               # add a folder to the last window
dune -d a.json b.json         # diff two files
dune -m ours theirs base out  # three-way merge
dune --wait CHANGELOG.md      # block until the file is closed
dune --install-extension ms-python.python   # from Open VSX
dune --list-extensions --show-versions
dune --status
```

Full flag list: `references/cli.md`.

## 3. Claude Code and Dune together

- **Use Dune as your editor.** `export EDITOR="dune --wait"` (and `VISUAL`), or `git config --global core.editor "dune --wait"`. Claude Code's external-editor shortcut (Ctrl+G) and git commit messages then open in Dune and continue when you close the tab.
- **Show the user exact locations.** After a change or a review finding, run `dune -r -g "$PWD/path/to/file.ts:120:3"` so it opens at the line in the current window. Use absolute paths with `-g`, `-d` and `-m`: the launcher passes their values as given, and an already-running app won't resolve them against your directory. Use `dune -r -d "$PWD/old" "$PWD/new"` to show a before/after.
- **Share skills with Dune's agent.** Dune's agent reads only `.dune/skills/` and `~/.dune/skills/`, not `.claude/skills/`. The file format is the same (a `SKILL.md` with `name` and `description` frontmatter), so a skill can be copied or symlinked into `.dune/skills/<name>/`. See section 6.
- **Run Claude Code in the cloud.** In a Dune Cloud workspace (Dev tools image), open the terminal and run `npm install -g @anthropic-ai/claude-code`, then `claude`. Sign in when it asks, or store `ANTHROPIC_API_KEY` with **Manage Dune Cloud Workspace Secrets…** and reopen the workspace so the terminal picks it up. Never paste keys into files in the repo.
- **Drive the iOS Simulator** of a Mac workspace from Claude Code with `dune sim` (section 5).

## 4. Dune Cloud

Everything is done in Dune.app's command palette (Cmd+Shift+P), signed in with Hypery. There is no public, stable HTTP API to script; don't call Dune Cloud's backend directly. Send the user to the app or `https://dune.you/account`.

| Palette command | Does |
|---|---|
| **New Dune Cloud Workspace from GitHub Repo…** | Pick a GitHub account and repository (installs the Dune Cloud GitHub App the first time), a branch, then where it runs |
| **Connect to Dune Cloud Workspace…** | Lists your workspaces, ones shared with you, **New cloud workspace…** and **New workspace from GitHub repo…** |
| **Manage Dune Cloud Workspace Secrets…** | Add, replace or delete environment-variable secrets (write-only) |
| **Delete Dune Cloud Workspace…** | Deletes a workspace and all its files after confirmation. Can't be undone |
| **Agent: New Cloud Agent** | Starts an agent run on Dune Cloud instead of in this window |
| **Switch Workspace…** / **Disconnect from Remote Dune Server** | Move between local and cloud workspaces |

A new workspace runs on **Dev tools** (Node 22, pnpm/yarn, Python + uv, Go, Rust, gh), **Bare** (git, ripgrep, curl), **macOS (Xcode)** (a macOS VM on Dune's shared Macs), or **your own Mac** (Settings › Macs). Plans: Free has no cloud workspaces; Pro, Pro+ and Ultra are per seat. Details, secrets rules and prices: `references/cloud-workspaces.md`.

Deleting a workspace, changing a plan or seats, and installing the GitHub App are the user's decisions. Ask first, and let the user click.

## 5. Self-hosting and the simulator

- `dune-server --workspace <dir> [--port 8787] [--token <t>]` serves a folder's files, git and terminals over HTTP + WebSocket, with the web workbench built in (open `http://<host>:8787/?token=<token>` in a browser). Connect from Dune with **Connect to Remote Dune Server…** or **…over SSH…**, or from the **Dune Remote** app. See `references/self-host-server.md`.
- `dune sim devices | screenshot | tap | swipe | pinch | gesture | type | button` drives the booted iOS Simulator of a Mac that runs dune-server. See `references/simulator.md`.

## 6. Skills and config for Dune's built-in agent

Dune's agent reads project config under `.dune/` and user config under `~/.dune/`. The project wins on a name conflict.

| Path | Role |
|---|---|
| `.dune/skills/<name>/SKILL.md` | Playbooks the agent recalls when relevant |
| `.dune/rules/` | Always-on or glob-scoped instructions |
| `.dune/constitution.md` | Project-wide constitution |
| `.dune/commands/*.md` | Custom slash commands |
| `.dune/modes/*.md` | Custom agent modes |
| `.dune/agents/` | Named subagents |
| `.dune/hooks.json` | Lifecycle hooks |
| `.dune/mcp.json` | MCP servers (stdio) |
| `.dune/settings.json`, `.dune/keybindings.json` | Workspace settings and keybindings (`.vscode/settings.json` is read too) |
| `.dune/stack.json` | dune-server setup steps (see the self-host reference) |

A skill is one directory with a `SKILL.md`:

```markdown
---
name: release-notes
description: Write release notes from merged PRs since the last tag, e.g. "draft the changelog", "what shipped this week".
---
1. Find the last tag: `git describe --tags --abbrev=0`.
2. List merged PRs since then with `gh pr list --state merged --search "merged:>=<date>"`.
3. Group them by feature, fix and chore, one line each, and link each PR.
4. Write the result to CHANGELOG.md under a new heading. Don't commit.
```

- The frontmatter must start on the first line, between `---` lines. `name` is required (no name, no skill). `description` must stay on **one line**: the agent recalls skills by matching the task against it, so pack it with the phrases a user would say.
- The directory name is the skill's id. Use lowercase words joined by hyphens, matching `name`.
- The body is plain Markdown steps. Point to the agent's tools by name where it helps (`run_shell`, `sim_screenshot`, and so on).
- A project or user skill replaces a skill Dune ships with the same name. Dune ships `ios-simulator`, which a project skill named `ios-simulator` overrides.
- The agent can also save skills it learns. Those are ordinary files in `.dune/skills/` that the user can edit or delete.

## 7. Troubleshooting

| Symptom | Meaning / fix |
|---|---|
| `dune` runs the OCaml build tool | Both are on PATH. `brew unlink dune` or reorder PATH; `dune --version` should mention Dune and the app version. |
| `dune: command not found` after installing the cask | The cask doesn't link a command. `brew install duneyou/dune/dune-ide-cli`. |
| The launcher can't find the app | Set `DUNE_IDE_BIN` to `…/Dune.app/Contents/MacOS/Dune`. |
| The agent or Dune Cloud says to sign in | The user signs in to Hypery in the app. Never work around it. |
| "your team's plan doesn't include another workspace" | Free has no cloud workspaces, or the team is at its limit. The user upgrades or adds seats at `https://dune.you/pricing`, or stops a running workspace. |
| A new secret doesn't show up in the terminal | Secrets are fixed when the workspace starts. Reopen it with **Connect to Dune Cloud Workspace…**. |
| The dune-server terminal won't connect | Start the server with `TISH_HTTP_BACKEND=hyper` (the Docker image sets it). |
| `dune sim` fails with an auth error | Pass `--token`, set `DUNE_SERVER_TOKEN`, or read the token from `~/.dune/server-token` on the server. |
