# Recipes

Each recipe is a set of runnable commands. The design scripts here build with no check failing (CLI 2.0.0). Treat them as starting points: change the idea, the copy and the colors, then go round the look-and-fix loop at least three times. Rendering steps (`--look`, `vision.lookAt`, `export.*`) need `npm i -g puppeteer` and network access to popcraft.app.

Conventions used below:

```bash
set -euo pipefail
pc() { timeout 600 popcraft "$@"; }                 # never let a stuck render hang the session (gtimeout on some Macs)
jqid() { jq -r "$1"; }                               # --json results are { command, summary, data }
```

Every recipe ends the same way: **look at every picture with the Read tool, fix, rebuild with `--frame`, then push and verify** (SKILL.md section 6).

---

## 1. Instagram post (1:1 with a 4:5 cut)

```bash
cat > post.js <<'EOF'
// A static launch post, 1080×1080 with a 4:5 cut. Idea: the product as a library due-date card.
k.brand({ paper: '#F3EDE2', text: '#1C1B19', primary: '#B4441E', onPrimary: '#FFFFFF', card: '#FFFDF7', onCard: '#1C1B19', muted: '#6B655B' }, { name: 'Duebook', site: 'duebook.example' })
k.textStyle('Hook', { size: 120, fontWeight: 900, lineHeight: 112, letterSpacing: -3 })
k.textStyle('Stamp', { size: 40, fontWeight: 800, lineHeight: 44, letterSpacing: 2, fontFamily: 'JetBrains Mono' })
k.textStyle('Row', { size: 36, fontWeight: 500, lineHeight: 48, fontFamily: 'JetBrains Mono' })
k.textStyle('Foot', { size: 28, fontWeight: 600, lineHeight: 36 })
k.flowSheet(k.sheet, 32, { top: 80, right: 80, bottom: 80, left: 80 }, 'paper', 'SPACE_BETWEEN')
k.text(k.sheet, 'Never pay a late fee again.', { style: 'Hook', color: 'text', width: 'FILL', name: 'Hook' })
const card = k.stack(k.sheet, { gap: 14, padding: 40, width: 'FILL', fill: 'card', radius: 8, stroke: { color: 'text', width: 3 }, name: 'Due card' })
for (const [book, due] of [['The Overstory', 'MAR 04'], ['Piranesi', 'MAR 11'], ['Braiding Sweetgrass', 'MAR 18']]) {
  const row = k.stack(card, { direction: 'HORIZONTAL', justify: 'SPACE_BETWEEN', width: 'FILL', name: 'Loan' })
  k.text(row, book, { style: 'Row', color: 'onCard', autoWidth: true, name: 'Book' })
  k.text(row, due, { style: 'Row', color: 'muted', autoWidth: true, name: 'Due' })
}
const stamp = k.stack(card, { direction: 'HORIZONTAL', width: 'HUG', fill: 'primary', radius: 6, padding: { top: 10, right: 18, bottom: 10, left: 18 }, name: 'Stamp' })
k.text(stamp, 'RENEWED AUTOMATICALLY', { style: 'Stamp', color: 'onPrimary', autoWidth: true, name: 'Stamp text' })
k.text(k.sheet, 'Duebook renews your loans the night before. Free at duebook.example', { style: 'Foot', color: 'text', width: 'FILL', name: 'Footer' })
k.variants(k.sheet, [{ preset: 'ig-portrait', adjust: (kit, id) => { kit.patch(id, { padding: { top: 120, right: 80, bottom: 120, left: 80 }, itemSpacing: 44 }) } }])
EOF

pc new post.popcraft --name "Duebook launch"
OUT=$(pc run post.popcraft write_design --size ig-post --name "Launch post" --script @post.js --json)
echo "$OUT" | jq '.data.checks'                     # fix every check first
FRAMES=$(echo "$OUT" | jq -r '.data.roots | join(",")')
pc run post.popcraft vision.lookAt --ids "$FRAMES" --out look/        # Read look/*.png
pc run post.popcraft export.nodes --ids "$FRAMES" --format PNG --scale 1 --out export/
pc push post.popcraft
```

## 2. Story (9:16, a seamless 6 s loop)

A looping story: nothing enters; every move is emphasis that returns to rest, so the last frame matches the first.

```bash
cat > story.js <<'EOF'
// A looping 6 s story, 1080×1920. Idea: a ticket stub for a pop-up night.
k.brand({ paper: '#13212B', text: '#F5EFE3', onPaper: '#C9C1B2', primary: '#F2B33D', onPrimary: '#13212B', card: '#F5EFE3', onCard: '#13212B' }, { name: 'Night Kiln', site: 'nightkiln.example' })
k.textStyle('Hook', { size: 120, fontWeight: 900, lineHeight: 112, letterSpacing: -4 })
k.textStyle('Label', { size: 34, fontWeight: 700, lineHeight: 40, letterSpacing: 3, fontFamily: 'JetBrains Mono' })
k.textStyle('Value', { size: 56, fontWeight: 800, lineHeight: 64 })
k.textStyle('Call', { size: 44, fontWeight: 800, lineHeight: 52 })
// Margins keep words inside the apps' safe area (x 64–940, y 250–1440).
k.flowSheet(k.sheet, 40, { top: 270, right: 140, bottom: 480, left: 100 }, 'paper')
k.timeline(k.sheet, { duration: 6000, fps: 30 })
k.text(k.sheet, 'One night only. Bring clay.', { style: 'Hook', color: 'text', width: 'FILL', name: 'Hook' })
const stub = k.stack(k.sheet, { gap: 18, padding: 44, width: 'FILL', fill: 'card', radius: 18, name: 'Ticket' })
for (const [label, value] of [['WHEN', 'Sat 14 Mar · 19:00 GMT'], ['WHERE', 'Arch 9, Deptford'], ['SEATS LEFT', '18 of 40']]) {
  const f = k.stack(stub, { gap: 4, width: 'FILL', name: 'Field' })
  k.text(f, label, { style: 'Label', color: 'onCard', name: 'Field label' })
  k.text(f, value, { style: 'Value', color: 'onCard', width: 'FILL', name: 'Field value' })
}
const call = k.stack(k.sheet, { direction: 'HORIZONTAL', width: 'HUG', fill: 'primary', radius: 14, padding: { top: 18, right: 30, bottom: 18, left: 30 }, name: 'Call' })
k.text(call, 'Book at nightkiln.example', { style: 'Call', color: 'onPrimary', autoWidth: true, name: 'Call text' })
// The kiln fills the bottom third: drawing only, no words below the safe line.
k.rect(k.sheet, W - 200, 360, 'primary', { radius: 180, name: 'Kiln', absolute: { x: 100, y: H - 420 } })
const glow = texture.glow(k, k.sheet, { x: W / 2, y: H - 240, w: 700, role: 'primary', alpha: 0.5 })
// Whole cycles in 6 s (0.5 Hz and 1 Hz), so the loop closes.
k.behave(glow, 'opacity', [{ kind: 'sine', amp: 0.25, freq: 0.5 }])
k.behave(k.named(k.sheet, 'Call')[0], 'scaleX', [{ kind: 'sine', amp: 0.03, freq: 1 }])
EOF

pc new story.popcraft
FRAME=$(pc run story.popcraft write_design --size ig-story --name "Pop-up story" --script @story.js --json | jqid .data.frame)
pc run story.popcraft vision.lookAt --ids "$FRAME" --at 0,1500,3000,5900 --out look/     # first and last must match
pc run story.popcraft export.mp4 --id "$FRAME" --out story.mp4
pc run story.popcraft export.gif --id "$FRAME" --fps 30 --out story.gif
```

## 3. Motion graphic (16:9, cut to music)

```bash
cat > reveal.js <<'EOF'
// An 8 s 16:9 stat reveal on the launch track (120 BPM), every entrance on a beat. Idea: a departures board.
const music = beat.bed('launch', 16)
const b = music.beat
k.brand({ paper: '#101418', text: '#F4F1EA', onPaper: '#AEB4BA', primary: '#FFC53D', onPrimary: '#101418', card: '#1C232A', onCard: '#F4F1EA' }, { name: 'Gatewise', site: 'gatewise.example' })
k.textStyle('Hook', { size: 88, fontWeight: 900, lineHeight: 88, letterSpacing: -3 })
k.textStyle('Board', { size: 44, fontWeight: 700, lineHeight: 56, fontFamily: 'JetBrains Mono' })
k.textStyle('Figure', { size: 180, fontWeight: 900, lineHeight: 180, letterSpacing: -6, fontFeatures: { tnum: 1 } })
k.textStyle('Caption', { size: 40, fontWeight: 600, lineHeight: 48 })
k.flowSheet(k.sheet, 36, { top: 96, right: 120, bottom: 96, left: 120 }, 'paper')
k.timeline(k.sheet, { duration: music.duration, fps: 30, audio: music.audio })
k.text(k.sheet, 'Flights that left on time, last week:', { style: 'Hook', color: 'text', width: 'FILL', name: 'Hook' })
const row = k.stack(k.sheet, { direction: 'HORIZONTAL', gap: 48, width: 'FILL', height: 'FILL', align: 'CENTER', name: 'Main' })
const board = k.stack(row, { gap: 10, padding: 36, fill: 'card', radius: 12, width: 900, height: 'FILL', justify: 'CENTER', name: 'Board' })
for (const line of ['LHR  BA117  ON TIME', 'CDG  AF1381 ON TIME', 'AMS  KL1002 ON TIME', 'DUB  EI155  ON TIME', 'MAD  IB3163 ON TIME', 'ZRH  LX317  ON TIME']) k.text(board, line, { style: 'Board', color: 'onCard', name: 'Departure' })
// The figure sits on a plate in its on-color, so it reads under any brand kit.
const stat = k.stack(row, { gap: 8, padding: 40, fill: 'primary', radius: 12, width: 'FILL', height: 'FILL', justify: 'CENTER', name: 'Stat' })
k.text(stat, '98.4%', { style: 'Figure', color: 'onPrimary', width: 560, name: 'Figure' })
k.text(stat, 'of 12,480 departures, Mon–Sun', { style: 'Caption', color: 'onPrimary', width: 'FILL', name: 'Caption' })
k.text(k.sheet, 'Gatewise · live gate data for 40 airports · gatewise.example', { style: 'Caption', color: 'onPaper', width: 'FILL', name: 'Footer' })
k.cues(k.sheet, [
  { layer: 'Hook', preset: 'words-in', at: 0 },
  { layer: 'Board', preset: 'slide-in', at: b(2), params: { direction: 'left' } },
  { layer: 'Departure', preset: 'rise-in', at: b(3), stagger: { delay: b(1) } },
  { layer: 'Figure', preset: 'pop-in', at: b(8) },
  { layer: 'Caption', preset: 'fade-in', at: b(10) },
  { layer: 'Figure', preset: 'pulse', at: b(14) },
])
k.counts(k.sheet, [{ layer: 'Figure', at: b(8), duration: b(4), counter: { from: 0, to: 98.4, decimals: 1, suffix: '%' } }])
EOF

pc new reveal.popcraft
FRAME=$(pc run reveal.popcraft write_design --size video-1080p --name "On-time reveal" --script @reveal.js \
  --look '{"at":[0,1000,4000,7900],"kits":true}' --out look/ --json | jqid .data.frame)
# Read look/*.webp, fix reveal.js, then rebuild in place:
pc run reveal.popcraft write_design --frame "$FRAME" --script @reveal.js --look '{"at":[0,1000,4000,7900],"kits":true}' --out look/
pc run reveal.popcraft export.mp4 --id "$FRAME" --resolution 1080p --quality high --out reveal.mp4
pc run reveal.popcraft export.lottie --id "$FRAME" --container lottie --out reveal.lottie     # optional
```

For other sizes of the same piece, add `k.variants(k.sheet, [{ preset: 'ig-story', adjust: … }])` and recompose each one.

## 4. Beat-cut video

### A. One frame, cut on the beat (simplest, fully local)

A single design whose entrances, swaps and counts all land on beats is already a beat-cut video. Start from the documented reel:

```bash
pc new reel.popcraft
pc run reel.popcraft design.readReference --example reel      # a complete 14 s sale reel on the "tension" track
# Save the script from that output as reel.js, change idea and copy, then:
FRAME=$(pc run reel.popcraft write_design --size ig-story --name "Sale reel" --script @reel.js \
  --look '{"at":[0,800,6000,13900],"kits":true}' --out look/ --json | jqid .data.frame)
pc run reel.popcraft export.mp4 --id "$FRAME" --out reel.mp4
```

Beat maths: `music.beat(n)` from `beat.bed(track, beats)`, or `TRACKS.<track>.beatMs` (at `bpm`, a beat is `60000 / bpm` ms, a bar `240000 / bpm`).

### B. Several scenes in a sequence, cut every 8 beats

Each scene is its own frame, exactly 8 beats long, so cuts land on the beat by construction. One music bed runs under the whole sequence.

```bash
cat > scene.js <<'EOF'
// One scene: 8 beats of the launch track (120 BPM = 500 ms a beat), no audio of its own. NAME is the scene's words.
const beatMs = TRACKS.launch.beatMs
k.brand({ paper: '#F4F1EA', ink: '#141414', hot: '#E8361E', onHot: '#FFFFFF' }, { name: 'Tillwise', site: 'tillwise.example' })
k.textStyle('Hook', { size: 132, fontWeight: 900, lineHeight: 124, letterSpacing: -4 })
k.flowSheet(k.sheet, 40, { top: 300, right: 140, bottom: 480, left: 100 }, 'paper')
k.timeline(k.sheet, { duration: 8 * beatMs, fps: 30 })
k.text(k.sheet, NAME, { style: 'Hook', color: 'ink', width: 'FILL', name: 'Hook' })
k.rect(k.sheet, W - 200, H - 700, 'hot', { radius: 40, name: 'Block', absolute: { x: 100, y: 620 } })
k.cues(k.sheet, [
  { layer: 'Hook', preset: 'words-in', at: 0 },
  { layer: 'Block', preset: 'rise-in', at: 2 * beatMs },
  { layer: 'Block', preset: 'pulse', at: 5 * beatMs },
  { layer: 'Hook', preset: 'words-out', at: 7 * beatMs },
  { layer: 'Block', preset: 'fade-out', at: 7 * beatMs },
])
EOF
cat > score.js <<'EOF'
// A frame that only carries the music, to read its media hash from.
k.timeline(k.sheet, { duration: 12000, fps: 30, audio: beat.bed('launch', 24).audio })
EOF

pc new promo.popcraft
scene() { pc run promo.popcraft write_design --size ig-story --name "$1" --script @scene.js --json | jqid .data.frame; }
HOOK=$(scene "Your till, on time.")
OFFER=$(scene "60% off every plan.")
CTA=$(scene "Ends Sunday 23:59 GMT.")
SEQ=$(pc run promo.popcraft create_composition --frames "$HOOK,$OFFER,$CTA" --name "Promo" --json | jqid .data.id)

# Music: take the kit track's hash from a scratch frame, put it on A1, remove the scratch frame.
SCORE=$(pc run promo.popcraft write_design --size ig-story --name "Score" --script @score.js --json | jqid .data.frame)
MUSIC=$(pc run promo.popcraft run_script --code "return doc.nodes['$SCORE'].timeline.audio[0].mediaHash" --json | jqid .data.returned)
pc run promo.popcraft edit_sequence --id "$SEQ" --op '{"kind":"addAudio","mediaHash":"'"$MUSIC"'","name":"Music","duration":12000,"start":0}'
pc run promo.popcraft delete_nodes --ids "$SCORE"

pc run promo.popcraft get_sequence --id "$SEQ" --json | jq '.data.sequences[0].editPoints'   # [0,4000,8000,12000]
pc run promo.popcraft vision.lookAt --ids "$HOOK,$OFFER,$CTA" --at 0,1000,3900 --out look/
pc run promo.popcraft export.mp4 --composition "$SEQ" --out promo.mp4
```

More cutting: `edit_sequence --op '{"kind":"razor","at":6000}'`, `{"kind":"trim","clip":"…","edge":"out","to":2000,"ripple":true}`, a title on V2 with `{"kind":"place","track":1,"frame":"…","start":9000,"length":3000}`, transitions with `edit_composition`. Every op is in https://popcraft.app/docs/editing/automation.

**Your own music** (an MP3/WAV the user gives you): `add_audio --id "$SEQ" --param-url https://…/track.mp3` (an https URL that allows cross-origin downloads, or a `data:audio/…` URL via `--params @audio.json`). Then `detect_audio_onsets --id "$SEQ" --clip <audio clip id from get_compositions>` and `cut_to_beat --id "$SEQ" --every 2`. These decode audio, which needs a browser: if a local run fails with `OfflineAudioContext is not defined`, open the file in the desktop app (`popcraft open promo.popcraft`) and run those three steps with `popcraft run --ui …`, then `popcraft pull` the cloud file it became.

## 5. Pixel art sprite sheet

```bash
cat > slime.js <<'EOF'
// A 16×16 slime, two frames at 200 ms, limited to PICO-8, on a transparent sheet.
k.patch(k.sheet, { fills: [] })
const key = { K: '#000000', G: '#00e436', D: '#008751', W: '#fff1e8' }
const idle = [
  '................', '................', '................', '................',
  '.....KKKKKK.....', '....KGGGGGGK....', '...KGGWGGWGGK...', '...KGGKGGKGGK...',
  '..KGGGGGGGGGGK..', '..KGGGGGGGGGGK..', '..KDGGGGGGGGDK..', '..KDDGGGGGGDDK..',
  '...KDDDDDDDDK...', '....KKKKKKKK....', '................', '................',
]
const squash = ['................', '................', '................', '................', '................', ...idle.slice(4, 15)]
k.pixels(k.sheet, [idle, squash], key, { cell: 8, ms: 200, name: 'Slime', palette: 'PICO-8', absolute: { x: 0, y: 0 } })
EOF
cat > sheet.js <<'EOF'
// Export settings on every pixel canvas: a sprite sheet (PNG + Aseprite JSON) and a GIF, at 4×.
const grids = Object.values(doc.nodes).filter(n => n.type === 'PIXEL_GRID')
tools.update_nodes({ updates: grids.map(g => ({ id: g.id, props: { exportSettings: [
  { suffix: '', format: 'SHEET', scale: 4, sheetLayout: 'ROWS' },
  { suffix: '', format: 'GIF', scale: 4 },
] } })) })
return grids.map(g => [g.id, g.name, g.pixelWidth, g.pixelHeight, g.frames.length])
EOF

pc new sprites.popcraft
pc run sprites.popcraft write_design --size '{"width":128,"height":128}' --name "Slime" --script @slime.js
GRID=$(pc run sprites.popcraft run_script --code @sheet.js --json | jq -r '.data.returned[0][0]')
pc run sprites.popcraft export.nodes --ids "$GRID" --out sprites/      # no --format: uses the layer's SHEET and GIF settings
```

`sheetLayout` is `ROWS`, `COLUMNS` or `PACKED`; a GIF can take `gifTag` or `gifRange` to play part of the animation. For more characters, call `k.pixels` once per sprite with its own `name` and `absolute` position.

## 6. Shader background

```bash
cat > rings.wgsl <<'EOF'
struct Params {
  speed: f32,   // @range 0 4 @default 1
  rings: f32,   // @range 2 40 @default 12
  ink: vec4f,   // @default #141414
  glow: vec4f,  // @default #E8361E
}

fn shade(uv: vec2<f32>, res: vec2<f32>, time: f32) -> vec4<f32> {
  let d = distance(uv, vec2<f32>(0.5, 0.5));
  let w = 0.5 + 0.5 * sin(d * p.rings * 6.2832 - time * p.speed);
  return vec4<f32>(mix(p.ink.rgb, p.glow.rgb, w * (1.0 - d)), 1.0);
}
EOF

pc new backdrop.popcraft
BG=$(pc run backdrop.popcraft create_node --type FRAME --name "Backdrop" --width 1920 --height 1080 --json | jqid .data.id)
# A built-in preset (Mesh gradient, Plasma, Waves, Starfield, Grid glow, Light rays, Synth tunnel, Liquid ink, …):
pc run backdrop.popcraft set_shader_fill --id "$BG" --preset "Mesh gradient" --replace --param-params '{"speed":0.2,"colorA":"#1B4B5A"}'
# …or your own WGSL (refused with line-numbered errors if it doesn't compile):
pc run backdrop.popcraft set_shader_fill --id "$BG" --code @rings.wgsl --name "Rings" --replace
pc run backdrop.popcraft set_timeline --id "$BG" --duration 8000 --fps 30      # a length for the motion export
pc run backdrop.popcraft vision.lookAt --ids "$BG" --at 0,2000 --out look/
pc run backdrop.popcraft export.nodes --ids "$BG" --format PNG --out backdrop.png
pc run backdrop.popcraft export.mp4 --id "$BG" --out backdrop.mp4
```

The result lists each param's keyable path (`fills[@f2].shaderParams.speed`); animate it with `set_keyframes`, or follow the music with a `// @audio bass` field. Reuse a shader with `save_shader_asset` / `apply_shader_asset`. Inside a design script, `k.shader('Mesh gradient', { … })` is a fill.

## 7. Editable UI mockup: a founder's landing page

A real, editable page: auto layout, components (buttons), text styles and brand roles, with laptop, tablet and phone versions. The founder can open it on popcraft.app and change any word or color.

```bash
pc new landing.popcraft --name "Shiftly site"
pc run landing.popcraft design.readReference --example landing     # the reference version of this pattern
cat > landing.js <<'EOF'
// An editable landing page: desktop master + laptop, tablet and phone; the hero loops in 6 s.
k.brand({ paper: '#F7F5F0', text: '#17181C', onPaper: '#4D5059', primary: '#2F5D50', onPrimary: '#FFFFFF', card: '#FFFFFF', onCard: '#17181C', cardMuted: '#5A5E68', line: '#E2DFD8' }, { name: 'Shiftly', site: 'shiftly.example' })
const t = (name, size, weight, lh, more = {}) => k.textStyle(name, { size, fontWeight: weight, lineHeight: lh, ...more })
t('Nav 16', 16, 500, 24); t('Brand 20', 20, 800, 28); t('Button 16', 16, 600, 24)
t('Display 64', 64, 800, 70, { letterSpacing: -2 }); t('Display 44', 44, 800, 50, { letterSpacing: -1.2 }); t('Display 34', 34, 800, 40, { letterSpacing: -0.8 })
t('Lead 20', 20, 400, 32); t('Lead 17', 17, 400, 27); t('Section 32', 32, 800, 40, { letterSpacing: -0.6 }); t('Section 26', 26, 800, 32)
t('Card 20', 20, 700, 28); t('Body 16', 16, 400, 25); t('Small 14', 14, 400, 21)
web.buttons(k, { style: 'Button 16' })
const sheet = k.sheet
web.page(k, sheet, { gap: 72, top: 32 })
web.nav(k, sheet, { links: ['Product', 'Pricing', 'Customers', 'Sign in'], cta: 'Start free', style: 'Nav 16', brandStyle: 'Brand 20' })
const hero = k.stack(sheet, { direction: 'HORIZONTAL', gap: 56, align: 'CENTER', name: 'Hero' })
const copy = k.stack(hero, { gap: 22, name: 'Hero copy' })
k.text(copy, 'Rotas your café staff can swap themselves.', { style: 'Display 64', color: 'text', width: 'FILL', name: 'Headline' })
k.text(copy, 'Shiftly lets baristas trade shifts from their phones while you keep the final say. 1,100 cafés plan their week with it.', { style: 'Lead 20', color: 'onPaper', width: 'FILL', name: 'Lead' })
const ctas = k.stack(copy, { direction: 'HORIZONTAL', gap: 14, width: 'HUG', name: 'Calls' })
k.instance(ctas, 'Button', { Label: 'Start free' }, { name: 'Primary call' })
k.instance(ctas, 'Button quiet', { Label: 'Book a demo' }, { name: 'Quiet call' })
// The hero shows the product working: a rota panel, not a stock photo.
const panel = k.stack(hero, { width: 520, gap: 14, fill: 'card', radius: 18, padding: 28, stroke: { color: 'line', width: 1 }, name: 'Product' })
k.text(panel, 'THIS WEEK · KINGS CROSS', { style: 'Small 14', color: 'cardMuted', name: 'Panel kicker' })
for (const [day, who] of [['Mon 07:00', 'Ana → Josh (swapped)'], ['Wed 12:00', 'Priya · open shift'], ['Sat 08:00', 'Tom → Ana (approved)']]) {
  const row = k.stack(panel, { direction: 'HORIZONTAL', justify: 'SPACE_BETWEEN', width: 'FILL', padding: { top: 10, right: 0, bottom: 10, left: 0 }, name: 'Shift row' })
  k.text(row, day, { style: 'Card 20', color: 'onCard', autoWidth: true, name: 'Shift time' })
  k.text(row, who, { style: 'Body 16', color: 'cardMuted', autoWidth: true, name: 'Shift who' })
}
k.timeline(sheet, { duration: 6000, fps: 30 })
k.cues(sheet, [
  { layer: 'Shift row', preset: 'rise-in', at: 300, stagger: { delay: 160 } },
  { layer: 'Shift row', preset: 'fade-out', at: 5300, stagger: { delay: 0 } },
])
const feats = k.stack(sheet, { gap: 24, name: 'Features' })
k.text(feats, 'Built for the floor, not the office', { style: 'Section 32', color: 'text', name: 'Section title' })
const grid = k.stack(feats, { direction: 'HORIZONTAL', gap: 24, name: 'Feature row' })
for (const [title, body] of [['Swaps in two taps', 'Staff offer a shift; a colleague takes it; you approve or it waits.'], ['Labor cost live', 'See the week’s wage bill against sales as the rota changes.'], ['Works offline', 'The rota is on every phone, even in a basement kitchen.']]) {
  const c = k.stack(grid, { gap: 10, fill: 'card', radius: 14, padding: 24, name: 'Feature' })
  k.text(c, title, { style: 'Card 20', color: 'onCard', name: 'Feature title' })
  k.text(c, body, { style: 'Body 16', color: 'cardMuted', name: 'Feature body' })
}
const close = k.stack(sheet, { gap: 18, fill: 'primary', radius: 20, padding: 48, name: 'Close' })
k.text(close, 'Free for your first café.', { style: 'Section 32', color: 'onPrimary', name: 'Close title' })
k.text(close, 'Set up in ten minutes. No card.', { style: 'Body 16', color: 'onPrimary', name: 'Close line' })
k.text(sheet, '© 2026 Shiftly · shiftly.example · Privacy · Terms', { style: 'Small 14', color: 'onPaper', width: 'FILL', name: 'Footer' })
web.webResponsive(k, sheet, {
  stack: ['Hero', 'Feature row'],
  stackMobile: ['Calls'],
  restyle: { 'Display 64': { laptop: 'Display 44', tablet: 'Display 44', mobile: 'Display 34' }, 'Lead 20': { mobile: 'Lead 17' }, 'Section 32': { mobile: 'Section 26' } },
  gap: { tablet: 56, mobile: 40 },
  tweaks: {
    tablet: (kit, id) => kit.patch(kit.named(id, 'Product')[0], { layoutSizingHorizontal: 'FILL' }),
    mobile: (kit, id) => kit.patch(kit.named(id, 'Product')[0], { layoutSizingHorizontal: 'FILL' }),
  },
})
EOF

OUT=$(pc run landing.popcraft write_design --size web-desktop --name "Shiftly landing" --script @landing.js --json)
FRAME=$(echo "$OUT" | jqid .data.frame); SIZES=$(echo "$OUT" | jq -r '.data.roots | join(",")')
pc run landing.popcraft vision.lookAt --ids "$FRAME" --parts --out look/desktop/     # a tall page, section by section
pc run landing.popcraft vision.lookAt --ids "$SIZES" --out look/sizes/               # desktop, laptop, tablet, phone
pc run landing.popcraft export.web --id "$FRAME" --format next-tailwind --out site.zip   # optional: code
pc push landing.popcraft                                                              # send the founder the /pop/ link
```

A finished landing page has at least: navigation, a hero that shows the product working, the offer or pricing, proof, questions, a closing call to action and a legal footer. Add the missing sections (`design.readReference --example pricing` has a working monthly/yearly switch) before calling it done. For app screens, start from `--example screen` at `--size iphone-17`. Publishing it as a live website (`publish.site`) is the user's call: ask first.

## 8. Storefront (a Shopify store's pages)

Not verified end-to-end here (it needs `@popcraft/kit` installed and a store); follow the steps and check each output.

```bash
mkdir shop && cd shop && npm init -y && npm pkg set type=module
npm i @popcraft/kit
pc template list shop store                                  # official whole-store templates, e.g. web-shop-fieldwork, web-shop-kiln
pc template new templates/my-shop.ts --from web-shop-fieldwork
# Edit templates/my-shop.ts (brand, copy, products), then:
pc template check templates/my-shop.ts
pc template look templates/my-shop.ts                       # Read build/my-shop/look/**
pc template build templates/my-shop.ts                      # build/my-shop/my-shop.popcraft
pc storefront build/my-shop/my-shop.popcraft --target next-commerce --out ../my-store   # components for a Next.js Commerce store
pc storefront build/my-shop/my-shop.popcraft --target next-commerce-store --out ../store-app   # or a whole store
pc storefront build/my-shop/my-shop.popcraft --target shopify-theme --out theme                # or a Shopify theme's folders
```

Bind data, don't fake it: products, cart lines, the cart and the menu are collections with a `schema` (`edit_collection --schema commerce.product`), cards are components whose properties follow fields (`bind_field --property Title --field title`), one featured product is `set_record --collection Products --record <handle>`. A whole store deploys with the Shopify store's domain and public Storefront token in the site environment (`set_site_environment`); `publish.store` deploys it and needs the user's approval.
