# Dune Cloud workspaces and cloud agents

Dune Cloud adds persistent workspaces that run in the cloud and open from Dune.app, a browser or an iPad. Files stay when a workspace is stopped. Each workspace runs Dune's workspace server, so files, git, terminals and the agent all run there while the window stays on your machine.

Everything goes through the app, signed in with the user's Hypery account. Dune Cloud has no public, stable HTTP API to script: don't call its backend, scrape tokens out of the app, or guess endpoints. When something has to happen, tell the user which palette command to run, or open `https://dune.you/account` for plans and seats.

## Palette commands

Open the command palette with Cmd+Shift+P (Ctrl+Shift+P elsewhere) and search "Dune Cloud" or "Remote".

### New Dune Cloud Workspace from GitHub Repo…
1. If the Dune Cloud GitHub App isn't installed on any of the user's GitHub accounts yet, Dune offers **Install GitHub App** and opens GitHub, where the user picks the repositories Dune Cloud may clone. Run the command again afterwards.
2. Pick the GitHub account, then the repository (private repositories are marked). **Install on another account or change repository access…** goes back to GitHub.
3. Enter the branch to check out (defaults to the repository's default branch).
4. Choose where it runs (below). The workspace opens with the repository cloned.

### Connect to Dune Cloud Workspace…
Lists the user's workspaces (running or sleeping), workspaces teammates shared with them, **New cloud workspace…** and **New workspace from GitHub repo…**. A sleeping workspace takes a little while to wake. Opening a workspace also moves it onto the latest workspace build, keeping its files.

### Where a new workspace runs
| Choice | What you get |
|---|---|
| **Dev tools** (default) | Linux with Node 22 and pnpm/yarn, Python with uv, Go, Rust, `gh` and build tools |
| **Bare** (smallest) | Linux with git, ripgrep and curl; add what you need |
| **macOS (Xcode)** | A macOS VM with Xcode and iOS simulators on Dune's shared Macs (up to 2 at once per user) |
| **On my Mac: <name>** | Runs natively on the user's own Mac, with its Xcode, Swift and simulators |
| **macOS VM on <name>** | A fresh macOS VM on the user's own Mac (up to 2 at once) |

The Mac options appear only when a Mac is available; an offline Mac can't be picked.

### Settings › Macs (your own Mac)
1. Open Settings › Macs, name the Mac (for example `studio`) and click **Connect a Mac**.
2. Dune shows a one-time command. **The user** copies it and runs it in Terminal on that Mac within 24 hours; it asks for the Mac's password once. Don't run it for them.
3. The Mac appears in the list (Online, Offline or "Waiting for its first connection") and in the new-workspace picker. Only its owner can use it.
4. **Remove** revokes it. A Mac that still has workspaces can't be removed until they are deleted.

The Mac should be an Apple Silicon Mac with Xcode installed. It connects out over HTTPS, so there are no ports to open.

### Manage Dune Cloud Workspace Secrets…
Pick a workspace, then add a secret, replace a value, or delete one.

- Secrets are environment variables of the workspace, so the server, terminals, tasks and agent runs all see them. Use them for API keys and tokens instead of `.env` files in the repo.
- **Write-only.** The app shows names and a mask, never a value again after it is saved.
- Up to 50 secrets per workspace. Names use letters, digits and `_`, don't start with a digit, and are at most 64 characters. Values are up to 8 KiB. Names such as `PATH`, `HOME`, other shell variables and `DUNE_*` are reserved.
- **Reopen the workspace after a change.** Environment is fixed when a workspace starts; opening it through **Connect to Dune Cloud Workspace…** restarts it on the same files with the new secrets. A stopped workspace picks them up when it next starts.
- Only the workspace owner can manage its secrets.

Never ask the user to paste a secret into chat so you can store it. They type it into the app's input box.

### Delete Dune Cloud Workspace…
Pick a workspace and confirm **Delete "<name>" and all its files**. This is immediate and can't be undone. Only do this when the user asks, and confirm the name with them first. When the user only needs a free active slot, stopping a workspace keeps its files (the app offers this when the team is at its active limit).

### Agent: New Cloud Agent
Starts a chat session whose turns run on Dune Cloud rather than in the current window. It uses the same agent and chat UI as a local agent, but runs in the user's Dune Cloud cloud-agents workspace and is billed to their Hypery account. That workspace starts empty, so the agent clones the repository the user is working in when a task needs the code. Use it for tasks that shouldn't tie up the current window or machine.

The **Default Agent** setting (`dune.agent.defaultKind`: `local` or `cloud`) decides what **Agent: New Agent** starts; the other kind is always available from its own command. The Agents panel also has a **New Cloud Agent** button.

### Other related commands
- **Switch Workspace…** moves between recent local folders and cloud workspaces.
- **Disconnect from Remote Dune Server** leaves the current remote or cloud workspace. The status bar's remote indicator does the same.

## Running Claude Code in a workspace

In a Dev tools workspace:

```bash
npm install -g @anthropic-ai/claude-code
claude
```

Sign in when Claude Code asks, or store `ANTHROPIC_API_KEY` as a workspace secret first (then reopen the workspace). Claude Code then runs on the workspace, not on the user's machine. On a macOS workspace, Claude Code can also drive the simulator with `dune sim` (see `simulator.md`).

## Plans and limits

From `https://dune.you/pricing`. Plans belong to a Hypery team and are billed by Hypery. The Dune app and your own dune-server are free.

| Plan | Monthly | Yearly (save 15%) | Cloud workspaces per seat | AI credits per seat per month |
|---|---|---|---|---|
| Free | $0 | $0 | 0 | none |
| Pro | $20 per seat | $204 per seat ($17/mo) | 4 stored, 2 active at a time | 2,400 |
| Pro+ | $50 per seat | $510 per seat ($42.50/mo) | 10 stored, 5 active at a time | 6,000 |
| Ultra | $100 per seat | $1,020 per seat ($85/mo) | 20 stored, 10 active at a time | 12,000 |

- 1 to 200 seats. Workspaces and AI credits are pooled across the team's seats; one member can use other seats' active slots, up to twice a seat's share.
- AI use beyond the included credits is billed to the Hypery account (metered).
- Owners and admins assign seats; optional auto-assign gives members an open seat the first time they use Dune Cloud.
- Creating past the limit fails with a message that the team's plan doesn't allow another workspace, and the app offers an upgrade. Limits never remove existing workspaces.
- The iOS app doesn't sell plans; a plan bought on the web applies after sign-in.

Prices can change: check the pricing page before quoting them. Buying a plan, adding seats and cancelling are the user's actions on `https://dune.you/pricing` and `https://dune.you/account`, never yours.
