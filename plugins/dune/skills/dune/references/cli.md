# The `dune` command

`dune` is a VS Code-style `code` shim. It finds Dune.app and forwards your arguments; the app parses the flags. The launcher makes bare paths (`dune .`, `dune notes.md`) absolute before forwarding them, but passes the values of `-g`, `-d` and `-m` as given. When Dune is already running, give those flags absolute paths (`dune -g "$PWD/src/main.rs:42"`) so they don't resolve against the app's own directory.

## Install

```bash
brew tap duneyou/dune
brew install duneyou/dune/dune-ide-cli   # installs the `dune` binary
brew install --cask dune-ide             # the app; this does NOT link a `dune` command
```

The formula is called `dune-ide-cli` so it never shadows Homebrew core's OCaml `dune`. Both install a binary named `dune`; if you use both, decide which wins on PATH (`brew unlink dune` drops the OCaml one).

The tap's builds target Apple Silicon Macs. On Linux, install a .deb, AppImage or tarball from the GitHub releases page (`https://github.com/duneyou/dune/releases`); the public install guide runs `dune .` right after installing the .deb.

## Finding the app

The launcher looks for Dune in this order:

1. `DUNE_IDE_BIN`: absolute path to the app's executable.
2. A `Dune` binary next to the launcher inside `Dune.app`.
3. `/Applications/Dune.app/Contents/MacOS/Dune`, then `~/Applications/...`.

```bash
export DUNE_IDE_BIN="/Applications/Dune.app/Contents/MacOS/Dune"
```

`DUNE_IDE_BIN` only says where the app is. Don't combine it with a fake `HOME` or injected credentials; the user signs in inside the app.

## Usage

```bash
dune .                        # open the current folder
dune src/main.rs              # open a file
dune -g src/main.rs:42:5      # open at line 42, column 5
dune -n ~/project             # open in a new window
dune -r src/main.rs           # reuse the last active window
dune -a ~/other               # add a folder to the last active window
dune -d a.txt b.txt           # diff two files
dune -m mine theirs base out  # three-way merge into `out`
dune --wait CHANGELOG.md      # block until the file is closed
dune --install-extension ms-python.python
dune --install-extension ms-python.python@2024.0.1 --force
dune --uninstall-extension ms-python.python
dune --list-extensions --show-versions
dune --status
dune --version
dune --help
```

| Flag | Meaning |
|---|---|
| `-n`, `--new-window` | Open a new window |
| `-r`, `--reuse-window` | Open paths in the last active window |
| `-g`, `--goto <file:line[:col]>` | Open a file at a line and optional column |
| `-d`, `--diff <file> <file>` | Compare two files side by side |
| `-m`, `--merge <path1> <path2> <base> <result>` | Three-way merge |
| `-a`, `--add <dir>` | Add a folder to the last active window |
| `-w`, `--wait` | Wait until the opened files are closed before returning |
| `--install-extension <id[@version]>` | Install from Open VSX (repeatable) |
| `--uninstall-extension <id>` | Uninstall (repeatable) |
| `--list-extensions` | List installed extensions |
| `--show-versions` | Include versions when listing |
| `--force` | Reinstall even if already present |
| `--status` | Print runtime status and exit |
| `-v`, `--version` | Print the launcher's and the installed app's versions |
| `-h`, `--help` | Help |
| `sim <command>` | Drive an iOS Simulator through dune-server (see `simulator.md`) |

### What blocks and what returns

- `--help` and `--version` are answered by the launcher itself, so they work whether or not the app is running.
- `--list-extensions`, `--install-extension`, `--uninstall-extension` and `--status` run the app attached, so their output reaches your terminal.
- `--wait` blocks until you close the file.
- Everything else launches or signals the app and returns at once.

## As `$EDITOR`

```bash
export EDITOR="dune --wait"
export VISUAL="dune --wait"
git config --global core.editor "dune --wait"
```

Tools that open an editor and wait for it (git commit messages, interactive rebase, Claude Code's Ctrl+G prompt editor, `crontab -e`) then open a Dune tab and continue when you close it. Without `--wait` they would see the command return immediately and continue with an unchanged file.

## Useful patterns from Claude Code

```bash
dune -r -g "$PWD/src/server/routes.ts:88"                 # show the user a specific line
dune -r -d "$PWD/before/config.json" "$PWD/config.json"   # show a before/after
dune -n "$(git rev-parse --show-toplevel)"  # open the repo in a new window
```

Prefer `-r` when the user already has the project open, so you don't open a pile of windows.

## Extensions

Dune installs extensions from Open VSX. It loads them from `~/.dune/extensions/<id>/`, `<workspace>/.dune/extensions/<id>/` and `<workspace>/.vscode/extensions/<id>/`, and also picks up packs in `~/.vscode/extensions` and `~/.cursor/extensions`. Declarative contributions (languages, grammars, themes, commands, keybindings, settings) work fully. Extensions with a `main` entry run in a Node or Bun extension host. Extensions that depend on the full Electron host aren't guaranteed to work yet.
