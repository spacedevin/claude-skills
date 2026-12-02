# Templates and the marketplace

## Templates, the way PopCraft's own are made

Every template in PopCraft's gallery is a `defineTemplate` source written with the Kit, built, checked and pictured by a pipeline. `@popcraft/kit` ships all of it: every official template's source (about 1,275), the Kit and its helpers, the style systems and theme kits, the music library, the build and every check. Full guide: https://popcraft.app/docs/api/templates.

### Set up

```bash
mkdir my-templates && cd my-templates
npm init -y && npm pkg set type=module
npm i @popcraft/kit
npm i -D @popcraft/cli puppeteer      # or use a global popcraft; puppeteer draws the review and the pictures
```

Every `popcraft template` verb, `list` included, uses the project's own `@popcraft/kit`; without it the CLI stops with `Templates build with the project's @popcraft/kit`. Ready-made project: https://github.com/getpopcraft/examples/tree/main/templates (`npm install`, `npm run check`).

### Start from the best match

```bash
npx popcraft template list black friday countdown --animated       # best matches first
npx popcraft template list --format reel --platform tiktok --use-case launch --limit 10
npx popcraft template new templates/spring-sale.ts --from motion-promo-sale-drop
npx popcraft template new templates/hours.ts                       # a starter that already passes every check
```

The file name is the template's id: 3–64 lowercase letters, digits and dashes. Read the official source you start from first (`node_modules/@popcraft/kit/src/templates/`; the catalog is `node_modules/@popcraft/kit/dist/templates/index.json`). It is the best worked example of its format.

### A source

```ts
import { Kit, defineTemplate, preset, recipes, type Cue } from '@popcraft/kit'

const { postVariants, outro } = recipes.social
const cues: Cue[] = [{ layer: 'Headline', preset: 'rise-in', at: 300 }, outro(['Headline'], 5900)]

export default defineTemplate({
  id: 'spring-sale',                          // stable: publishing again updates the template
  meta: {
    name: 'Spring sale post', description: 'What it is for, in a sentence.',
    category: 'animation', tags: ['sale', 'spring'],
    platforms: ['instagram'], formats: ['post', 'story'], useCases: ['sale'],
    created: '2026-10-04', updated: '2026-10-04',
  },
  motion: { cues, loop: true },               // so every cue is checked at every size
  stableNumbers: true,
  build() {
    const k = new Kit('Spring sale post', preset('ig-post'))
    k.brand({ paper: '#FBF6EE', text: '#2A1E14', primary: '#9A3412', onPrimary: '#FFFFFF' })
    // … styles, components, stacks; your own picture: k.image(parent, media('assets/shot.png'), 600, 400)
    k.cues(k.sheet, cues)
    k.variants(k.sheet, postVariants({ portrait: 96 }))
    return k.finish()
  },
})
```

- `media('assets/file')` (import it from `@popcraft/kit`) puts your own picture or sound in the template; `k.font(family, media('fonts/Brand.ttf'), { weight })` your own font (only fonts whose license allows sharing).
- `meta.platforms`, `formats` and `useCases` come from the gallery's vocabulary (`TEMPLATE_PLATFORMS`, `TEMPLATE_FORMATS`, `TEMPLATE_USE_CASES`, `TEMPLATE_CATEGORIES`).
- Other fields: `breakpoints` (a web page's laptop, tablet and phone), `sequence` (sheets are one ordered document: a deck, a booklet).

### Build, check, look, picture, publish

```bash
npx popcraft template check                              # every source under templates/: build, then every check
npx popcraft template look templates/spring-sale.ts      # every size at rest, four moments, two brand kits
npx popcraft template look templates/spring-sale.ts --at 0,1200,4000
npx popcraft template build --out build                  # build/<id>/template.json, media/, <id>.popcraft
npx popcraft template pictures                           # the gallery's thumbnail, still and hover loop
npx popcraft template publish --no-pictures --dry-run    # what would upload
POPCRAFT_TOKEN=pop_… npx popcraft template publish       # check, pictures, then upload (marketplace:publish)
```

Read every picture under `build/<id>/look/` and `build/<id>/pictures/` before publishing. Templates you publish land **private** in the account's template gallery; the user lists one publicly from the gallery. Publishing is the user's decision: ask before running `template publish`.

The checks: `practice` (brand roles, text styles, components, auto layout), `contrast`, `text-size`, `safe-area`, `trim` (print), `end-screen`, `motion`, `layout`, `hug`, `responsive`, `brand` (light and dark kits, long names), `editability`, `page` (frame size limits). They measure; they cannot judge composition.

From code: `prepareFonts`, `buildFromSource(source)` and `checkTemplate(template, { source })` from `@popcraft/kit` run the same pipeline.

## Publishing marketplace items

`popcraft publish [dir]` sends every item under a folder. It needs a token with `marketplace:publish`.

| Folder holds | Item | Endpoint | Notes |
|---|---|---|---|
| `manifest.json` | Plugin, widget or theme pack | `POST /plugins` | Versioned: an unchanged `version` is skipped (409), so bump it to ship. New versions go to review. |
| `pack.json` | Brush or shader pack | `POST /packs` | Keyed by `meta.localId`, updated in place; starts private. |
| `template.json` | Template (with `media/` and `pictures/`) | `POST /templates` | Keyed by `meta.localId`; starts private. |

```bash
popcraft publish examples --dry-run                      # build and check everything, send nothing
popcraft publish examples --changed-since origin/main    # packs and templates only when their folder changed
POPCRAFT_TOKEN=pop_… popcraft publish examples
```

Plugin and widget examples and the SDK: https://github.com/getpopcraft/plugins (`npm i -D @popcraft/plugins` for the types). Listing, unlisting and reviewing plugins are `blocked` for automation; the user does those in the app.

## Browsing the marketplace

Public, no token:

```bash
curl -s "https://popcraft.app/api/v1/marketplace?kind=template&group=social&limit=20"
curl -s "https://popcraft.app/api/v1/marketplace?q=countdown&kind=shader"
curl -s "https://popcraft.app/api/v1/marketplace/plugin/<id>"
popcraft api marketplace.list --kind theme
```

`kind`: `all`, `plugin`, `theme`, `template`, `library`, `brush`, `shader`. Template `group`: `print`, `comic`, `apparel`, `social`, `slides`, `web`, `app`, `game`, `email`, `motion`, `board`. Plugin `category`: `productivity`, `design-systems`, `ui-kits`, `icons`, `themes`, `ai`, `import-export`, `prototyping`, `motion`, `widgets`, `accessibility`, `data`, `fun`.

Templates the user can use: `popcraft api templates.list` and `popcraft api templates.get <id>` (`files:read`).

## Installing into the desktop app

```bash
popcraft plugins install ./my-plugin             # a folder with manifest.json, a .zip or a .json bundle
popcraft plugins install widget.zip --kind widget
popcraft themes install Night.popcraft-theme.json
popcraft fonts install ./Brand.woff2
popcraft skills install brief.md                 # skills and subagent profiles for the editor's own agent
popcraft agents list
popcraft plugins remove my-plugin
popcraft plugins run ./tidy-layers poster.popcraft --command rename --out tidied.popcraft
```

The app watches these folders, so installs show up without a restart. `plugins run` runs a plugin's main script on a file in a sandbox (Node 25+), asking once to approve the permissions its manifest declares.
