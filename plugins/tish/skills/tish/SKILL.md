---
name: tish
description: Write, run, test and build Tish (tishlang.com), the TypeScript/JavaScript-like language implemented in Rust that runs interpreted (`tish run`, REPL, bytecode VM) or compiles to standalone native binaries, WASM/WASI or JavaScript (`tish build`). Use whenever the user mentions Tish, tishlang, `.tish` files, `tish run`/`tish build`/`tish test`, create-tish-app, Orbit or Lattish (frameworks written in Tish), or wants a JS-like script compiled to a native binary. Always pull the canonical language guide first, because Tish is not JavaScript.
---

# Tish

Tish looks like TypeScript, but it is **not JavaScript**. Code that is valid JS often isn't valid Tish: there is no `undefined`, no `class` or `this`, no `==` and no `var`. JavaScript habits produce broken Tish, so **load the guide before writing or reviewing Tish code.**

## 1. Pull the guide first (every session)

```bash
GUIDE=$(bash "${CLAUDE_PLUGIN_ROOT}/skills/tish/scripts/fetch-guide.sh")   # or scripts/fetch-guide.sh next to this file
echo "$GUIDE"
```

The script downloads the official guide for LLMs and caches it for 24 hours (`--force` refreshes it). It tries, in order: `https://tishlang.com/llms-full.txt`, then `https://tishlang.com/llms.txt`, then `docs/LANGUAGE.md` from github.com/tishlang/tish (described there as the "canonical spec for tools and LLMs"). The first line of the file names its source.

Then **Read the guide** (about 37 KB). At minimum, read these sections: Syntax (compact), Semantics, Builtins, Feature flags, CLI, Testing and "Omitted vs typical JS". Read the HTTP, native UI or platform-resolution sections when the task touches them. Never write Tish from memory of JavaScript.

If the download fails (offline), use the cached copy if there is one, or read https://tishlang.com/docs. Tell the user you're working without the guide.

## 2. Ground rules that trip people up
These are a summary; the guide has the details.
- `null` only, no `undefined`. `typeof null` is `"null"`, and `?.` returns `null`.
- Use `===` and `!==` only.
- Use `let` and `const` only; there is no `var`, no hoisting and no temporal dead zone.
- There is no `this`, `class`, `super` or prototypes. Use plain objects, plain arrays and functions.
- Functions: `fn name(a, b) { … }`, `fn f(x) = x * 2` (single expression), arrows, `async fn` with `await`.
- **Always use braces** for blocks, and parentheses around conditions: `if (c) { … }`. Up to 4.2.x, indentation-based blocks don't work (a braceless `fn` body swallows the rest of the file), keywords can't follow `.` (write `Symbol["for"](k)`), and `for…of` heads can't destructure (use `for (const e of xs) { let k = e[0] }`). The release after 4.2.x is set to fix all three, along with computed keys, `switch` fall-through and `catch {}` ([tishlang/tish#798](https://github.com/tishlang/tish/pull/798)). Check `tish --version` before relying on them.
- If the top level declares `fn main()` and never calls it, Tish calls it automatically.
- **I/O is feature-gated.** `http` (fetch, serve, Promise, timers), `fs`, `process` and `regex` are opt-in. A binary only has the capabilities it was built with (`--feature`).
- Types are optional TypeScript-style annotations, checked gradually (`tish build --check warn|error`). On the native Rust backend they also make code faster: typed `number[]` becomes `Vec<f64>`, for example.
- `import { x } from 'tish:fs'` for native modules. `cargo:<crate>` imports work on the Rust native backend only.

**When the guide and the installed `tish` disagree, the binary wins.** Guides can lag behind releases (older copies say `Map`, `Set`, `delete` and `for..in` are missing; they all work in 4.x). Check with a two-line `tish run` before relying on, or avoiding, a feature.

## 3. Install

```bash
npm install @tishlang/tish          # in the project; run with npx tish …
# or globally
brew tap tishlang/tish https://github.com/tishlang/tish && brew install tish
```

Prefer the project's own `node_modules/.bin/tish` when there is one, so versions match. Check with `npx tish --version`. Don't build Tish from source unless the user asks.

Start a new project with `npx @tishlang/create-tish-app my-app`, then `cd my-app && npx tish run src/main.tish`.

## 4. CLI

```bash
tish run main.tish                       # interpret (fast iteration)
echo 'console.log(1)' | tish run -       # stdin
tish repl
tish test                                # *.test.tish / *.spec.tish; import { describe, it, expect } from 'tish:test'
tish test ./pkg -t "adds" --bail
tish build main.tish -o app              # standalone native binary (default: --target native --native-backend rust)
tish build main.tish -o app --feature http --feature fs   # link only the capabilities you need
tish build main.tish -o app --native-backend cranelift    # or llvm
tish build main.tish -o out --target wasm|wasi|js|bytecode
tish build main.tish -o out --target js --format esm --types   # ES modules + .d.ts for Vite/TypeScript projects
tish build main.tish --check error       # fail the build on type errors
tish dump-ast main.tish
```

Run `tish <command> --help` for every flag. The long help explains targets and capabilities.

Other tools: `tish-fmt` (formatter; it drops comments, so ask before reformatting a user's file), `tish-lint` (`--format sarif`), `tish-lsp`, and the VS Code extension tish-vscode.

## 5. Workflow
1. Fetch and read the guide (section 1).
2. Look at the project: `package.json` (its `tish` field holds `module` and `rustDependencies`), existing `.tish` files and tests. Copy their style.
3. Write small pieces and run them right away with `tish run`. Add tests in `*.test.tish` and run `tish test`.
4. For shipping, use `tish build` with the smallest set of `--feature` capabilities the program needs. Then run the binary to confirm it behaves the same as `tish run`.
5. If behavior differs between `run` and `build` (interpreter/VM vs native), say so and narrow it down with `--no-optimize` / `TISH_NO_OPTIMIZE=1` and `tish dump-ast`.

## 6. Ecosystem (all under github.com/tishlang)
- **Orbit:** a markdown-first web framework written in Tish (SSG/SSR/ISR, file-based routing in `pages/*.tish`). Start one with `npx @tishlang/orbit new my-site`.
- **Lattish:** a JSX and React-like micro framework. It is the default JSX runtime for `--target js`.
- **tish-desktop**, **tish-apple** (macOS/iOS) and **tish-ms** (Windows) are native hosts for Tish UI.
- **tish-tailwind** is Tailwind-style CSS for web and native Tish apps.
- **@tishlang/vite-plugin-tish** provides Vite dev and HMR. It uses `tish compile-module`.
- The browser playground is the **tish-playground** repo.

Read each repo's README before using its API; the language guide doesn't cover it.

## 7. Troubleshooting
| Symptom | Likely cause |
|---|---|
| `undefined` is not defined, or `this` errors | JS habits. Use `null`, and plain objects instead of classes. |
| `fetch`/`serve`/`readFile` missing in the built binary | It was built without `--feature http` / `fs`. |
| Wrong nesting or odd block behavior | Indentation-based blocks. Use braces everywhere, and check with `tish dump-ast`. |
| `tish run` works but `tish build` fails or behaves differently | Backend difference: for example, up to 4.2.x, regex literals can break the native build and `argv` indexes differ between `run` and a built binary (later versions add `process.args`). Narrow it down with a tiny repro, and work around it, e.g. scan characters instead of using a regex. |
| `cargo:` import fails | It only works with `--target native --native-backend rust`, and needs `package.json` → `tish.rustDependencies`. |
| Tests pass with `node` but fail with `tish test` | `tish test` runs the Tish VM, not JavaScript. |
| The guide says a feature doesn't exist | Check with `tish run`; the guide may be stale. |
