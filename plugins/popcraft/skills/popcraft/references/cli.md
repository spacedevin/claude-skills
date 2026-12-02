# popcraft CLI reference

Every subcommand, flag and environment variable of `popcraft` (`@popcraft/cli` 2.x). `popcraft --help` prints the same summary, and `popcraft commands <id>` prints any command's own flags. If your build differs, trust `--help` on the machine.

## Global flags

| Flag | Meaning |
|---|---|
| `--json` | Machine-readable output on stdout. Progress and notices (`Saved …`, `warning: …`) go to stderr. |
| `--url <server>` | Another PopCraft server (default `https://popcraft.app`). |
| `--token <pat>` | A personal access token for this call. |
| `--help`, `-h` | Help (`popcraft run <file> <command> --help` shows that command's flags). |
| `--version`, `-v` | The CLI's version. |
| `--yes`, `-y` | Approve confirm-tier commands without a prompt. |
| `-o` | Short for `--out`. |

Flag syntax: `--name value`, `--name=value`, `--no-name` for a boolean, a repeated flag collects values, and `--` ends flags. `--parent-id` and `--parentId` are the same flag.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success |
| 1 | Failure (a command failed, a network error, an API error) |
| 2 | Usage mistake (unknown command or flag, missing argument or file) |
| 3 | Declined: a confirm-tier command was not approved (no terminal and no `--yes`, or the person said no) |

## Files

### `popcraft new <file> [--name <name>] [--force]`
Makes a blank document. `--force` replaces an existing file. The name defaults to the file name.

### `popcraft run <file> <command> [flags]`
Runs one command on a `.popcraft` file and saves the file when the command changed the document. A read (an outline, a render) never rewrites the file.

- The command can be named by its id (`node.create`), its agent tool name (`create_node`) or its plugin method (`createNode`).
- The command's parameters are flags: `parentId` → `--parent-id`. A list takes `--ids a,b,c`, a repeated flag, or a JSON list. A nested value takes JSON inline, from `@file`, or from `-` (stdin). A long string flag also reads `@path` when that file exists (`--script @reel.js`, `--code @fix.js`).
- A parameter whose name the CLI uses itself is spelled `--param-<name>`: `--param-url`, `--param-json`, `--param-params`.

| Run flag | Meaning |
|---|---|
| `--page <id|name>` | Run on that page instead of the first. |
| `--select <id,…>` | Select these layers first (for commands that act on the selection). |
| `--out <file|dir/>` | Save the edited document elsewhere, or where an export or render goes. A path ending in `/` (or an existing folder) is a folder. |
| `--dry-run` | Run and report; write nothing. |
| `--yes` | Approve confirm-tier commands. |
| `--keep-going` | In a batch, carry on past a failed step and save what the others did. |
| `--batch <json|@file|->` | A JSON list of `{ "command": …, "params": { … } }`, run in order and saved once. `"$0.id"` is step 0's returned id. Give a command or `--batch`, not both. |
| `--params <json|@file|->` | Every parameter at once; flags are laid over it. |
| `--app-url <url>` | The PopCraft app that renders exports and looks (default: the server; also `POPCRAFT_APP_URL`). |
| `--headful` | Show the rendering browser. |
| `--json` | `{ command, summary, data, files?, warnings? }`. |

Each `popcraft run` is its own session: `history.undo` only undoes steps of the same batch.

### `popcraft run cloud:<key> <command> [flags]`
Runs on a cloud file through `POST /files/{key}/commands` (a `files:write` token). People editing it see the change merge in. Only commands whose `WHERE` is `local` run here; exports, `vision.lookAt` and design scripts don't (pull it, run locally, push it back). Takes `--page`, `--select`, `--keep-going`, `--dry-run`, `--batch` and `--if-match <revision>` (run only if the file is still at that revision).

### `popcraft run --ui <command> [flags]` and `popcraft run --ui --batch <json|@file|->`
Runs in the desktop app's active tab, as the signed-in user. Every command works there except `plugin only` and `blocked` ones. Give only the command, no file.

| Flag | Meaning |
|---|---|
| `--tab <id>` | Another tab (ids from `popcraft tabs`). |
| `--timeout <seconds>` | Wait longer than the default two minutes. |
| `--out <file>` | Where a returned file goes. |
| `--dry-run` | Print what would run. |

Confirm-tier commands ask in the terminal before they're sent. Needs the downloaded desktop app; the Mac App Store build has no command-line bridge.

### `popcraft commands [<command>] [--all] [--json]`
Without an argument, lists the commands that run from the CLI (`local` and `browser`). `--all` lists every command with where it runs. With a command, prints its title, description, usage, where it runs, what it changes, its aliases, whether it asks for approval, and its flags. `--json` with a command gives its JSON Schema.

## Cloud files

| Command | Meaning |
|---|---|
| `popcraft push <file> [--name <name>] [--workspace <id>] [--project <id>] [--folder <id>]` | A new cloud file. Prints `Created <key>: https://popcraft.app/pop/<key>`. |
| `popcraft push <file> --key <key> [--if-match <rev>] [--name <name>]` | Replace that file's document (only if still at `<rev>`). Media is uploaded separately and the body gzipped, so large files fit. |
| `popcraft pull <key> [file] [--force]` | Download as a `.popcraft` file (default name: the file's name). `--force` overwrites. |

Both need a token (`popcraft login`) with `files:write` (push) or `files:read` (pull).

## The desktop app

| Command | Meaning |
|---|---|
| `popcraft open <file|key|url>` | Open in its own tab. A file on disk becomes a new cloud file. A key can be bare, `cloud:<key>` or its `/pop/` link. On a Mac it starts the app if needed. |
| `popcraft tabs` | The app's tabs (`*` marks the active one). |

## Signing in and the REST API

| Command | Meaning |
|---|---|
| `popcraft login [--token pop_…] [--url <server>]` | Store a personal access token in the system keychain (macOS Keychain, Linux `secret-tool`, else a 0600 file). Without `--token` it uses `POPCRAFT_TOKEN` or asks. `--url` also makes that server the default. |
| `popcraft login --hypery [--no-browser]` | Sign in as the user in the browser (OAuth). Unlocks AI generation, cloud files, versions, sharing, team fonts, libraries and stock photos in local runs. `--no-browser` prints the link. |
| `popcraft login --provider <id> [--no-browser]` | The same with another registered sign-in provider. |
| `popcraft logout` | Forget the token and any sign-in for the server. |
| `popcraft whoami` | Who the token or sign-in belongs to. |
| `popcraft api` | Every `/api/v1` operation. |
| `popcraft api <operation> [path args] [--query-flag value] [--body <json|@file|->] [--out <file>] [--all]` | Call one. Path parameters in order; query parameters as flags; `--all` follows `nextCursor`; `--out` writes bytes or JSON to a file. `popcraft api <operation> --help` shows its parameters and scope. |
| `popcraft api get|post|put|patch|delete /path [--flag value] [--body …]` | Any path. |

Operations: `me.get`, `files.list`, `files.create`, `files.get`, `files.replace`, `files.commands.create`, `files.nodes.get`, `files.images.get`, `files.thumbnail.get`, `files.media.create`, `files.media.direct.create`, `files.media.get`, `projects.files.list`, `files.comments.list|create|update|delete`, `files.versions.list|get`, `files.site.get|update`, `files.site.publish.create`, `files.site.blobs.replace`, `files.site.blobs.direct.create`, `files.site.destinations.get|create`, `files.site.destinations.deploy.create`, `files.site.database.get|replace|delete`, `files.site.database.submissions.get`, `workspaces.integrations.list`, `workspaces.integrations.candidates.get`, `integrations.connections.resources.get`, `templates.list|get|create`, `templates.media.get|replace`, `templates.preview.replace`, `plugins.create`, `packs.create`, `marketplace.list|get`.

## Templates

Build with the project's own `@popcraft/kit`, so run `npm i @popcraft/kit` beside the sources first. Even `list` needs it.

| Command | Meaning |
|---|---|
| `popcraft template list [words] [--kind k] [--format f] [--platform p] [--use-case u] [--category c] [--animated] [--limit n]` | Official templates to start from, best matches first (default 30). |
| `popcraft template new <file.ts> [--from <official id>]` | A source: a starter that passes every check, or a copy of an official template. The file name is the template id (3–64 lowercase letters, digits, dashes). |
| `popcraft template look [files|dirs] [--at <ms,…>]` | Build, then render every size at rest, at moments and under two brand kits into `build/<id>/look/`. |
| `popcraft template build [files|dirs] [--out build]` | Each source → `build/<id>/` (`template.json`, `media/`, `<id>.popcraft`). |
| `popcraft template check [files|dirs]` | Build, then every check the official templates pass. |
| `popcraft template pictures [files|dirs]` | Check, then draw the gallery's thumbnail, still and hover loop (puppeteer). |
| `popcraft template publish [files|dirs] [--no-pictures] [--dry-run]` | All of that, then upload (a `marketplace:publish` token). |

## Marketplace and pictures

| Command | Meaning |
|---|---|
| `popcraft pictures [dir] [--app-url <url>]` | Draw each `template.json`'s thumbnail, `pictures/still.webp` and, if it plays, `pictures/anim.mp4` (puppeteer). |
| `popcraft publish [dir] [--dry-run] [--changed-since <git ref>]` | Send every item under `dir`: `manifest.json` = plugin, widget or theme pack; `pack.json` = brush or shader pack; `template.json` = template. Needs `marketplace:publish`. |

## Storefronts

`popcraft storefront <file> [--target next-commerce|next-commerce-store|shopify-theme] [--out <dir>] [--page <id|name>] [--styling inline|tailwind] [--dir components/popcraft] [--app-url <url>]`

Writes a storefront design as a store's project, headlessly: `next-commerce` (components for a Next.js Commerce store; `--out .` from its root), `next-commerce-store` (a whole store), `shopify-theme` (an Online Store 2.0 theme's folders, to zip and upload). Pictures only the canvas can draw (a shader, a blur) are left as a comment; export those from the app.

## The desktop app's folders

`popcraft plugins|themes|fonts|skills|agents [list | install <path|https-url> | remove <name|path> | path]`

| Flag | Meaning |
|---|---|
| `--as <name>` | Install under another name. |
| `--force` | Replace an item that is already there. |
| `--kind plugin|widget|extension` | Plugins only. |
| `--data-dir <dir>` | Another data folder (also `POPCRAFT_DATA_DIR`). |

A plugin is a folder with `manifest.json`, a `.zip` or a `.json` bundle; a theme is a `.popcraft-theme.json`; a font is `.ttf`, `.otf`, `.woff` or `.woff2`; skills and agents are `.md` or `.mdx`. The app watches these folders, so changes show without a restart.

`popcraft plugins run <plugin> <file> [--command <id>] [--out <file>] [--dry-run] [--timeout <seconds>] [--yes]` runs a plugin's main script on a file in a sandboxed Node process (Node 25+). The first run asks to approve the manifest's permissions. Plugins that open a panel, export with the canvas or create files only work in the app. It stops after a minute unless `--timeout`.

## Environment variables

| Variable | Meaning |
|---|---|
| `POPCRAFT_TOKEN` | Personal access token (`pop_…`); wins over the stored one. |
| `POPCRAFT_URL` | Server (default `https://popcraft.app`). |
| `POPCRAFT_APP_URL` | App used to render exports and looks (default: the server). |
| `POPCRAFT_CONFIG_DIR` | Config folder (default `$XDG_CONFIG_HOME/popcraft` or `~/.config/popcraft`; `%APPDATA%\popcraft` on Windows). |
| `POPCRAFT_DATA_DIR` | The desktop app's data folder (plugins, themes, fonts, skills, agents). |
| `POPCRAFT_TOKEN_STORE=file` | Keep the token in a 0600 file instead of the keychain. |
| `POPCRAFT_DEBUG` | Print stack traces for unexpected errors. |
| `XDG_CONFIG_HOME`, `XDG_DATA_HOME`, `APPDATA` | Base folders for the above. |
