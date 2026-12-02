# iOS Simulator: `dune sim`

Dune can show and drive the iOS Simulator of a Mac that runs dune-server: a Dune Cloud macOS workspace (on Dune's shared Macs or your own Mac) or a Mac running a self-hosted dune-server. In the app, the view and the agent also work on a local folder on your own Mac. Three front ends share one API:

- **UI**: the **Simulator** view (a right side bar tab next to Agents) shows the booted simulator live. Click to tap, drag to swipe; on a touchscreen every finger is sent. With a mouse, Option-drag pinches or rotates around the center and Shift-Option-drag moves two fingers together. Click the screen and type to send keys. Home and Lock are in the toolbar, with a picker when several simulators are booted.
- **CLI**: `dune sim …`, below. It never opens the IDE, so it suits Claude Code.
- **Dune's agent**: the `sim_*` tools and the bundled `ios-simulator` skill.

## On the Mac

Xcode with an iOS Simulator runtime, and a booted simulator (`xcrun simctl boot "<device>"`, or run the app from Xcode or `xcodebuild`). Nothing else to install: on first use dune-server fetches and builds its simulator helpers for that Xcode version in the background. That takes a few minutes once, and starting input on a newly booted simulator can take up to a minute. `dune sim status` reports progress.

## Pick the server

| Option | Default |
|---|---|
| `--server URL` or `DUNE_SERVER_URL` | the local dune-server on port 8787 |
| `--token TOKEN` or `DUNE_SERVER_TOKEN` | `~/.dune/server-token` |
| `--udid UDID` | the first booted simulator |
| `--json` | print the raw result instead of a summary |

## Commands

```bash
dune sim devices                              # booted simulators: udid, name, runtime
dune sim status                               # state of the input tools, screen size in points
dune sim screenshot -o screen.jpg             # saves a JPEG; prints the file and the screen size in points
dune sim tap 340 434                          # one tap at (x, y)
dune sim swipe 360 500 60 500 --ms 300        # one finger from (x1, y1) to (x2, y2)
dune sim pinch 200 400 100 300                # two fingers around (200, 400), 100 → 300 pt apart (zoom in)
dune sim gesture '[{"x1":150,"y1":400,"x2":60,"y2":400},{"x1":250,"y1":400,"x2":340,"y2":400}]' --ms 300
dune sim type 'hello\n'                       # types into the focused field; \n is Return
dune sim button home                          # home | lock
dune sim --help
```

- Coordinates are **device points** with the origin at the top left, not screenshot pixels. Read the size that `screenshot` prints and scale from the image.
- `gesture` takes 1 to 5 fingers moving together; `--ms` is the duration (0 to 5000). A point outside the screen drops the whole gesture.
- `type` sends at most 200 characters per call.
- Swipe up to scroll down. Swipe from x ≈ 5 rightwards to go back.

## The loop for Claude Code

1. `dune sim devices`. If none is booted: `xcrun simctl list devices available`, then `xcrun simctl boot "<name>"` (on the Mac, or in the macOS workspace's terminal).
2. Build and install: `xcodebuild -scheme <Scheme> -destination "id=<udid>" -derivedDataPath build build`, then `xcrun simctl install <udid> build/Build/Products/Debug-iphonesimulator/<App>.app` and `xcrun simctl launch <udid> <bundle id>`. Fix build errors first.
3. `dune sim screenshot -o /tmp/s.jpg` and look at it (Read the image) before every action.
4. Act (`tap`, `swipe`, `type`, `button`), then screenshot again and check that the screen changed as expected. If it didn't, find out why (wrong spot, keyboard in the way, an alert) instead of repeating the same action.
5. Report what you saw, step by step.

## Skills for Dune's agent

Dune's agent gets `sim_devices`, `sim_screenshot`, `sim_tap`, `sim_swipe`, `sim_gesture`, `sim_type` and `sim_button` whenever its workspace runs on a Mac, including cloud agents on a Mac. The model must support images to see screenshots. The bundled `ios-simulator` skill teaches the build → screenshot → act → screenshot loop above. To change it for a project, add `.dune/skills/ios-simulator/SKILL.md`; a project or user skill with that name replaces the bundled one.

## Security

- Every path (view, CLI, agent) needs the dune-server access token. Collaborators need run-commands access for anything beyond listing devices.
- The simulator helpers listen on the Mac's loopback interface only. Anything else running on that Mac can still drive the simulator, as it could with `xcrun simctl`.
- The CLI passes its token to the server without putting it on the command line of another process.
