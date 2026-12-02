# Design scripts

A design script is plain JavaScript that builds a whole design with the template kit, the same code PopCraft's official templates are written in. `write_design` (`design.writeScript`) runs it in a sandbox on your machine, records every kit call, then makes the design in one step and one undo. The script is kept on the design, so editing it and running `write_design --frame <id>` rebuilds it in place.

The full reference is inside the CLI. Read it before writing anything non-trivial:

```bash
popcraft run file.popcraft design.readReference                        # the index
popcraft run file.popcraft design.readReference --topic layout         # start, color-type, layout, components, motion, sizes, web, editing, decisions
popcraft run file.popcraft design.readReference --example landing      # reel, landing, pricing, email, ads, screen: complete scripts that pass every check
popcraft run file.popcraft design.getScript --frame "$FRAME"           # the script a design was built from, and whether it was hand-edited since
```

Online: https://popcraft.app/docs/api/design-reference and https://popcraft.app/docs/api/agents.

## Building

```bash
popcraft run file.popcraft write_design --size ig-story --name "Launch reel" --script @reel.js
popcraft run file.popcraft write_design --frame "$FRAME" --script @reel.js --look '{"at":[0,800,6000,13900],"kits":true}' --out look/
```

| Flag | Meaning |
|---|---|
| `--script` | The JavaScript (required). `@file` reads a file. |
| `--size` | A preset id or `{"width":…,"height":…}`. Required for a new design; a rebuild keeps its size. |
| `--name` | The frame's name. |
| `--frame` | Rebuild this design (its frame or any layer in it) in place. Leave it out to make a new design beside the others. |
| `--discard-edits` | Rebuild even though someone edited the design by hand since (those edits are lost; ask first). |
| `--look` | Also render moments (`at`, ms) and light/dark brand kits (`kits: true`) into `--out` (needs puppeteer). |

The result (`--json` gives `data`): `frame`, `roots` (every size's frame id), `sizes`, `calls`, and `checks` (a list of `{ size, kind, layer, message }`, or a sentence saying none were found). Fix every check, then look at the pictures anyway: checks can't judge composition.

**Sizes** (preset ids): `ig-story` 1080×1920, `ig-post` 1080×1080, `ig-portrait` 1080×1350, `video-1080p` 1920×1080, `web-desktop` 1440 wide (laptop 1280, tablet 768, mobile 375), `og-image` 1200×630, `github-social` 1280×640, `x-post` 1600×900, `email-header` 600×300, `ad-landscape` 1200×628, `ad-square` 1200×1200, `linkedin-post` 1200×627, `iphone-17` 402×874, `android-large` 412×915.

## What a script can use

| Name | What it is |
|---|---|
| `k` | The kit, building into `k.sheet` (the frame the design starts as) |
| `W`, `H`, `NAME` | The frame's size and the design's name |
| `TRACKS` | Music data you can do arithmetic on: `TRACKS.tension.beatMs`, `.bpm`, `.durationMs` |
| `ease` | `ease.in('cubic')`, `ease.out('cubic')`, `ease.inOut('quint')`, `ease.back(1.7)`, `ease.spring(170, 26)`, `ease.linear`, `ease.hold` |
| `hex`, `preset` | A color from hex; a size by its preset id |
| `beat` | Music: `beat.bed(track, beats)` → `{ beat(n), duration, audio }`; `beat.score(track)` plays a track whole |
| `draw`, `marks` | Vector paths: `draw.box/line/poly/circle/smooth`; `marks.gridPaths`, `dotPaths`, `confettiPaths`, `burstPath`, `arrowPath`, `sparkPath`, `chart(values, w, h, max)`, `barPaths` |
| `texture` | `shadow`, `hardShadow`, `halo`, `bloom`, `blackShadow`, `blurred`, `grain`; `texture.glow(k, parent, { x, y, w, role, alpha })` makes a light layer |
| `captions`, `pointer`, `windows`, `devices`, `motion`, `overlays`, `fit`, `type` | Captions strips and swaps, a demo cursor, app and browser windows, device frames, motion helpers, overlays, fitting, font spreads (`type.SERIF`, `type.MONO`) |
| `social`, `video`, `site`, `web`, `effects` | Post variants and outros; reel sheets, cuts, camera moves; page type scales and footers; responsive pages; shader backdrops |

Music tracks: `launch` (120 BPM), `tension` (120, drop at 2.0 s), `trailer` (100), `festive` (108), `spooky` (104), `acoustic` (96), `calm` (72), `noirJazz` (90), `bigBand` (140), `chiptune` (150), `organ` (66), `psychRock` (110), `edm`, `synthwave`, `lofi`, `hiphop`, `house`, `indie`.

## The kit by topic

**Color and type (call first).**
- `k.brand({ paper, text, primary, onPrimary, card, onCard, … }, { name, site })`: brand roles a user's brand kit re-skins (`primary`, `secondary`, `accent`, `background`/`paper`, `text`/`ink`, any `on<Role>`). Every color after this is a role name. Brand fields are usable in text as `{{brand.name}}`, `{{brand.site}}`.
- `k.palette({ sea: '#1B4B5A' })`: scenery colors a brand kit should not swap.
- `k.textStyle('Hook', { size, fontWeight, lineHeight, letterSpacing, fontFamily, fontFeatures: { tnum: 1 }, textAlign })`. Fix line heights in px.
- `k.font('Brand', 'media://<hash>', { weight: 700 })`, then `fontFamily: 'Brand'`.
- Fills: `k.paint(role)`, `k.tint(role, opacity)`, `k.gradient({ from, to, kind, angle })`, `k.shader(presetName, params)` (live shader ground), `k.color(role, alpha)`.

**Layout.**
- `k.flowSheet(k.sheet, gap, { top, right, bottom, left }, groundRole, justify?, align?)`: the frame becomes a vertical stack. Pass `'CENTER'` as `align` to center across.
- `k.stack(parent, { direction, gap, padding, width: n|'FILL'|'HUG', height, align, justify, fill, radius, stroke, clip, wrap, absolute, name })`: auto layout for anything with words.
- `k.frame(parent, { x, y, width, height }, { name, fill, clip })`: a free frame for placed art. Every child needs `absolute: { x, y }`.

**Layers.** Every call returns an id; name every layer a cue, swap or person will look for.
- `k.text(parent, words, { style, color, width: 'FILL'|n, align, autoWidth, name, absolute })`
- `k.rect(parent, w|'FILL', h, fill, o)`, `k.ellipse(parent, size, fill, o)`, `k.star(parent, size, fill, o)`
- `k.vector(parent, w, h, [{ closed, points: [{x, y}] }], fill, { strokeWidth, stroke })`: keep the box tight.
- `k.pixels(parent, frames, key, { cell, ms, name, absolute, palette })`: real pixel art (see below).
- `k.photo(parent, w, h)` (a slot a person fills), `k.logo(parent, w, h)`, `k.picture(parent, url, w, h, { fit })`, `k.image(...)`, `k.contentImage(parent, url, width, { ratio })` (web pictures that keep their proportions).
- `k.group`, `k.scene3d(id, scene)`, `k.patch(id, { …any property })`, `k.restyle(id, style)`, `k.named(rootId, name)` (a list).

**Components and interaction.**
- `k.component(name, { props, …box }, id => { k.propText(id, 'Label', {...}) })`, then `k.instance(parent, name, props, { name, width })`.
- `k.variantSet(name, prop, ['Off','On'], box, (state, id) => {...})` and `k.changeTo('Switch/Off', 'ON_CLICK', 'Switch/On', 240, 'EASE_IN_OUT')`.
- `k.variable(collection, name, 'BOOLEAN', false)`, `k.setVariable(layer, v, { toggle: true })`, `k.bindVariable(layer, 'visible', v)`.
- `k.addScreen(name)`, `k.link(from, toFrame, 'PUSH_FROM_RIGHT')`, `k.flowStart(frame, name)` for clickable prototypes.

**Motion and music.** Times are ms on the frame's timeline.
- `k.timeline(k.sheet, { duration, fps: 30, audio })`, with `const music = beat.bed('launch', 16)`: `music.beat(n)`, `music.duration`, `music.audio`.
- `k.cues(k.sheet, [{ layer: 'Name', preset, at, params: { direction }, stagger: { delay } }])`. Presets: entrances `fade-in rise-in drop-in pop-in scale-in slide-in wipe-in blur-in` (and `-out` exits); emphasis `pulse shake bounce wobble flash impact-frame`; camera `push-in pull-out dolly drift zoom-through truck crane pan orbit camera-shake whip-pan`; text `typewriter letters-in words-in lines-in letters-out words-out lines-out`.
- `k.counts(...)` (numbers that count), `k.swaps(...)` (one text that changes words: captions), `k.animate(id, path, [{ t, v, ease }])` (opacity, translateX/Y, scaleX/Y, rotation, `trim.end`), `k.behave(id, path, [{ kind: 'sine'|'noise'|'spin'|'mod'|'loop', … }])` (idle motion).

**Sizes.** `k.variants(k.sheet, [{ preset: 'ig-post', adjust: (kit, id) => { kit.patch(id, {...}); kit.restyle(kit.named(id, 'Hook')[0], 'Hook small') } }])`. Recompose each size; absolute art keeps its first size, so place it again from that size's height.

**Web pages.** `web.buttons(k, { style })`, `web.page(k, k.sheet, { gap, top })`, `web.nav(k, k.sheet, { links, cta, style, brandStyle })`, then section stacks, then `web.webResponsive(k, k.sheet, { stack, stackMobile, restyle, hide, gap, tweaks })` for laptop, tablet and phone. Body text 14 px or more on the phone; every size under 8,192 px tall.

## Pixel art

```js
// 16×16, two frames, limited to the PICO-8 palette; '.' is transparent.
k.patch(k.sheet, { fills: [] })               // a transparent background
const key = { K: '#000000', G: '#00e436', D: '#008751', W: '#fff1e8' }
const idle = ['................', /* …16 rows of 16 characters… */]
const squash = ['................', /* … */]
k.pixels(k.sheet, [idle, squash], key, { cell: 8, ms: 200, name: 'Slime', palette: 'PICO-8', absolute: { x: 0, y: 0 } })
```

Every row the same width; any size. Palettes: `'PICO-8'`, `'DB32'`, `'Endesga 32'`, `'Game Boy'` or a list of hexes. A key color outside the palette throws with the nearest allowed one. Never draw pixel art with rects or vectors.

## Editing existing designs: `run_script`

```bash
popcraft run file.popcraft run_script --code @fix.js
```

```js
// doc: nodes by id, pageId, selection, styles, variables. tools.<name>(params) calls any tool. print() reports.
const small = Object.values(doc.nodes).filter(n => n.type === 'TEXT' && n.fontSize < 16)
tools.update_nodes({ updates: small.map(t => ({ id: t.id, props: { fontSize: 16 } })) })
print('raised', small.length, 'texts')
return small.map(t => t.name)
```

- One undo step; if any call fails, nothing changes.
- Every top-level frame: `return doc.nodes[doc.pageId].childIds.map(id => [id, doc.nodes[id].name])`.
- End with `tools.look_at({ ids: [...] })` to render the result in the same call (needs the renderer).
- For a design built from a script, change the script and rebuild rather than editing its layers.

## Traps that cost rounds

- Kit results are **references**: index them, never add to them, print them or test them. A callback's arguments are references too, so `size === 'mobile'` inside one is always false; use per-size options (`tweaks: { mobile: … }`).
- A stack's `stroke` draws a whole box. A rule between rows is a 1 px `k.rect` patched to `layoutSizingHorizontal: 'FILL'`.
- `wrap: true` wraps only children with their own width; `FILL` children never wrap.
- Art inside an auto-layout row needs a fixed-size `k.stack` around it, with the art placed `absolute` inside.
- A wipe keeps its first size: on anything that moves or resizes per size, use a slide, fade or draw-on.
- Big scenery behind words counts as their background for contrast; keep scenery boxes tight and give words a plate.
- Text hidden at rest reads as no contrast. A changing status is one text whose words change (`k.swaps`).
- The rest frame is the finished picture; entrances end on the composed design.
- Don't scale or rotate an animated layer differently per size; move it instead.
- A counting figure changes width: give it a fixed-width box.
- Words in the brand color on the brand ground break under a kit. Words use text roles.
- A centered text style overrides left alignment; make a left copy of the style.
- Vector paths don't follow a resize: redraw or re-place per size.
- Text takes one solid color; gradients on words draw as the first color.
- Full-frame grain bloats every picture of the design.
- Only Inter, Source Serif 4 and JetBrains Mono are measured exactly; draw box-drawing and arrow glyphs as shapes.
- Pages taller than 8,192 px render blank.

## Types and the kit as a library

```bash
npm i @popcraft/kit
```

Start a script with `/// <reference types="@popcraft/kit/design-script" />` for completion and checking. In your own Node code: `runDesign(script, { size, name })` resolves to `{ document, error, issues, calls }`, `toPopcraft(document)` gives the text of a `.popcraft` file, and `fromPopcraft(text)` reads one. Rendering a picture still needs `popcraft run … export.nodes`.
