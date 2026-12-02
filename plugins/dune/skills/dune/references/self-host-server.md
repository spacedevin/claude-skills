# Self-hosting `dune-server`

`dune-server` runs a Dune workspace headless: files, git, `.dune` config and interactive terminals, over HTTP and WebSocket on one port. Dune.app stays on your machine and the folder lives on the server, a VM or a container. The binary also serves the Dune web workbench, so a browser (or an iPad) can open the workspace with nothing else installed. It is free.

## Install

```bash
brew tap duneyou/dune
brew install duneyou/dune/dune-server    # Apple Silicon macOS, Linux x64
```

It follows the same `vX.Y.Z` version as the app.

## Run

```bash
TISH_HTTP_BACKEND=hyper dune-server --workspace ~/code/my-repo --port 8787
```

| Flag / env | Meaning |
|---|---|
| `--workspace <dir>`, `-w`, `DUNE_WORKSPACE` | Folder to serve. Default: the current directory |
| `--port <n>`, `-p` | HTTP + WebSocket port. Default **8787** |
| `--token <t>`, `DUNE_SERVER_TOKEN` | Access token for `/rpc` and the terminal socket |
| `--web-root <dist>` | Serve a different build of the web workbench instead of the built-in one |
| `TISH_HTTP_BACKEND=hyper` | **Required** for the interactive terminal (`/pty` WebSocket). Homebrew prints this as a caveat |

- **The server never runs open.** Without a token it generates a random one on first run, saves it to `~/.dune/server-token` (mode 0600) and prints it at startup. Read it later with `cat ~/.dune/server-token`.
- Set an explicit `DUNE_SERVER_TOKEN` anywhere that isn't loopback-only, and keep it out of the repo and out of chat logs.
- `GET /health` returns `{"ok":true}`.
- Paths can't contain `..` or escape the workspace. The RPC's process runner is git-only; shells go through the terminal.

## Connect

- **Dune.app**: palette → **Connect to Remote Dune Server…**, then the host (`host:8787`; without a scheme it tries `https://` then `http://`) and the token. A remote indicator in the status bar shows the host; click it to disconnect. The **Dune Remote** output channel logs the connection.
- **Over SSH**: palette → **Connect to Remote Dune Server over SSH…**, then `user@host` (or a `~/.ssh/config` alias), the remote port (default 8787) and the token. Dune runs `ssh -N -L` for you, so the server can stay bound to loopback. It uses key or agent auth only: if `ssh user@host` works in your terminal without a password prompt, this works.
- **Browser**: open `http://<host>:8787/?token=<token>` once. The page stores the token and removes it from the address bar. Sign in to Hypery inside the workbench to use the agent; the server never uses a key from the host machine for browser clients.
- **Dune Remote** (iOS and Mac App Store): choose **Use a server on my network** (iOS) or **Connect to Remote Dune Server** (Mac), then enter the address (`192.168.1.20:8787`) and the token.

## Docker

The public install page says dune-server also ships as a Docker image. Mount the repository at `/workspace` and pass a token:

```bash
docker run --rm -p 8787:8787 \
  -v "$PWD":/workspace \
  -e DUNE_SERVER_TOKEN="$DUNE_SERVER_TOKEN" \
  <dune-server image>
```

The image sets `TISH_HTTP_BACKEND=hyper` and includes git. Prefer a container when the workspace should be isolated from the host. Don't invent an image name: use the one the user has, or point them to `https://dune.you/install`.

## `.dune/stack.json`

Declare the tooling and setup a workspace needs instead of hand-editing a Dockerfile:

```jsonc
{
  "workspace": { "path": "/workspace" },
  "setup": {
    "features":  ["node", "pnpm", "ripgrep"],
    "env":       { "NODE_ENV": "development" },
    "install":   ["git config --global pull.rebase true"],
    "postStart": ["pnpm install"]
  }
}
```

| Key | When it runs |
|---|---|
| `setup.features`, `setup.env` | Baked into a container image when one is built from this file |
| `setup.install` | Once, the first time dune-server starts on the workspace (it writes a `.dune/.provisioned` marker) |
| `setup.postStart` | Every time dune-server starts, before it serves (for example `pnpm install`) |

dune-server runs `install` and `postStart` itself, from the workspace root, wherever it runs: a Homebrew install, a container, or a Dune Cloud workspace. Delete `.dune/.provisioned` to run `install` again. Never put API keys in `stack.json`; use the environment (or Dune Cloud secrets).

Features:

| Feature | Provides |
|---|---|
| `node` | node, npm, npx |
| `python` | python3, pip3 |
| `go` | go |
| `rust` | cargo, rustc |
| `pnpm` | pnpm (needs `node`) |
| `yarn` | yarn (needs `node`) |
| `ripgrep` | rg |
| `make` | make, gcc |
| `jq` | jq |

## Scripting a server

You can call a server you run yourself (not Dune Cloud) with its token:

```bash
curl -s "http://$HOST:8787/rpc" \
  -H "Authorization: Bearer $DUNE_SERVER_TOKEN" -H 'content-type: application/json' \
  -d '{"method":"workspace_snapshot","params":null}'
```

Responses are `{"ok":true,"result":…}` or `{"ok":false,"error":…}`. File paths are logical: `<folder index>/<path>`, where folder `0` is the served workspace, so `{"relative":"0/README.md"}`. Useful methods: `ping`, `workspace_snapshot`, `broker_list_dir {relative}`, `broker_read_file {relative}`, `broker_write_file {relative, content}`, `git_text {args}`, and the `sim_*` methods in `simulator.md`. For anything interactive, prefer the app, the browser workbench or `dune sim`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Files load but the terminal never connects | Start with `TISH_HTTP_BACKEND=hyper`. |
| 401 or "unauthorized" | Wrong or missing token. Check `~/.dune/server-token` on the server, or the `DUNE_SERVER_TOKEN` it was started with. |
| The browser shows no workbench | A `--web-root` pointing at an empty or wrong folder. Drop the flag to use the built-in one. |
| SSH connect fails | Make `ssh user@host` work non-interactively first (keys or agent). |
| `postStart` didn't run | It runs only when the server starts. Restart dune-server and read its log for `[setup]` lines. |
