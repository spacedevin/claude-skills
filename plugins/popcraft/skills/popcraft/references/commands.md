# PopCraft commands by area

From `popcraft commands --all` (CLI 2.0.0). Each row gives the command id, its agent tool name (both work in `popcraft run`, in `--batch` steps and in REST `commands`), where it runs, and its title. Get any command's flags with `popcraft commands <id>`; never guess them.

**Where** is as listed without a Hypery sign-in. After `popcraft login --hypery`, some `sign-in` and `unavailable` commands run locally too.

| Where | Meaning |
|---|---|
| local | Runs in the CLI on the file; most also run over REST and on `cloud:<key>`. |
| browser | Renders in headless Chrome on the PopCraft app (needs puppeteer). Local files only. |
| sign-in | Works on PopCraft's servers as the signed-in user: `--ui`, or local after `login --hypery`. |
| app only | Needs the app's screen or the user's sign-in there: `--ui`. |
| unavailable | Needs a generative model or the agent loop: `--ui`. |

Most-used flags, verified against the CLI:

- `write_design --script @f.js [--size <preset|{w,h}>] [--name N] [--frame ID] [--look '{"at":[ms,…],"kits":true}'] [--discard-edits]`
- `run_script --code @f.js` (reads `doc`, calls `tools.<name>(params)`, `print()`, `return`)
- `read_design_reference [--topic start|color-type|layout|components|motion|sizes|web|editing|decisions] [--example reel|landing|pricing|email|ads|screen]`
- `look_at [--ids a,b] [--at 0,2000] [--kit light|dark] [--parts] [--max-edge 1024]`
- `export_nodes [--ids …] [--format PNG|JPG|WEBP|SVG|PDF] [--scale 2] [--suffix @2x] [--time ms]` (no `--format`: each layer's own export settings)
- `export_mp4` / `export_webm`: `[--id FRAME | --composition SEQ] [--fps 24|25|30|50|60|120] [--resolution 720p|1080p|4k|source] [--scale n] [--range work|all] [--quality low|medium|high|very-high] [--bitrate n] [--audio] [--watermark] [--filename f]`
- `export_gif`: as above plus `[--palette global|per-frame] [--dither none|ordered] [--loop]` (no quality or audio)
- `export_lottie [--id | --composition] [--container json|lottie] [--state-machine]`
- `export_pdf [--ids] [--dpi] [--bleed] [--marks] [--color-mode RGB|CMYK] [--text-as FONT|OUTLINE] [--layout pages|spreads|booklet|nup2|nup4]`
- `export_web [--id] [--format html|html-inline|email|react|react-tailwind|site|next|next-tailwind] [--images data|files] [--site-url URL]`
- `create_node --type FRAME|RECTANGLE|ELLIPSE|POLYGON|STAR|LINE|TEXT|PIXEL_GRID [--name] [--parent-id] [--x --y --width --height] [--fill #hex] [--corner-radius] [--text] [--font-size]`
- `set_shader_fill --id L [--preset NAME | --code @f.wgsl] [--name] [--fill fID] [--replace] [--param-params '{…}']`
- `create_composition [--frames a,b,c] [--name N]`; `edit_sequence --id SEQ --op '{"kind":…}' [--linked]`; `get_sequence [--id SEQ]`
- `add_audio [--id SEQ | --frame F] [--param-url https://…|data:audio/…] [--media-hash H] [--name] [--start ms] [--lane n] [--fade-in] [--fade-out] [--gain]`
- `detect_audio_onsets --id SEQ --clip CLIP [--sensitivity 0..1]`; `cut_to_beat --id SEQ [--every n] [--min-scene ms]`; `detect_beats --id FRAME [--source beats|onsets] [--gap ms]`
- `generate_image --prompt … [--aspect 1:1|3:2|2:3|16:9|9:16|4:3|3:4] [--style] [--reference-ids]` (`--ui`)
- `generate_video --prompt … [--model] [--duration s] [--aspect] [--resolution 480p|720p|1080p] [--audio] [--start-frame-ids] [--composition SEQ]` (costs credits; `--ui`)
- `generate_audio --kind music|sfx|voice --prompt … [--id SEQ | --frame F] [--seconds] [--voice] [--loop] [--gain]` (costs credits; `--ui`)

## Design scripts and editing in code

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `code.editModule` | `edit_code` | local | Edit code module |
| `code.getModules` | `get_code` | local | Get code modules |
| `design.getScript` | `get_design_script` | local | Get design script |
| `design.readReference` | `read_design_reference` | local | Read design reference |
| `design.writeScript` | `write_design` | local | Build design from script |
| `script.run` | `run_script` | local | Run script |

## Document, pages and layers

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `doc.importFile` | `import_file` | local | Import a file |
| `doc.importJson` | `import_document_json` | local | Replace the document from JSON |
| `doc.outline` | `get_document_outline` | local | Document outline |
| `doc.pageSetup` | `page_setup` | local | Page setup |
| `document.action` |  | app only | File |
| `document.delete` | `delete_local_document` | local | Delete a local document |
| `history.redo` | `redo` | local | Redo |
| `history.undo` | `undo` | local | Undo |
| `meta.notify` | `notify` | local | Notify |
| `node.align` | `align` | local | Align layers |
| `node.applyAutoLayout` | `apply_auto_layout` | local | Apply auto layout |
| `node.bindField` | `bind_field` | local | Bind to a field |
| `node.create` | `create_node` | local | Create layer |
| `node.delete` | `delete_nodes` | local | Delete layers |
| `node.distribute` | `distribute` | local | Distribute layers |
| `node.duplicate` | `duplicate_nodes` | local | Duplicate layers |
| `node.find` | `find_nodes` | local | Find layers |
| `node.flip` | `flip` | local | Flip layers |
| `node.get` | `get_node` | local | Read layer properties |
| `node.group` | `group` | local | Group layers |
| `node.importSvg` | `import_svg` | local | Import SVG |
| `node.makePrintPage` | `make_print_page` | local | Make print page |
| `node.measure` | `measure` | local | Measure layers |
| `node.move` | `move_nodes` | local | Move layers |
| `node.op` |  | local | Layer operation |
| `node.order` | `order` | local | Reorder layers |
| `node.rasterize` |  | local | Rasterize |
| `node.rename` | `rename_nodes` | local | Rename layers |
| `node.reparent` | `reparent` | local | Reparent layers |
| `node.resize` | `resize_nodes` | local | Resize layers |
| `node.rotate` | `rotate` | local | Rotate layers |
| `node.setControl` | `set_control` | local | Set form control |
| `node.setLock` | `set_lock` | local | Lock layers |
| `node.setRecord` | `set_record` | local | Show a record |
| `node.setRepeat` | `set_repeat` | local | Repeat for each record |
| `node.setResponsive` | `set_responsive` | local | Set breakpoint overrides |
| `node.setSemantics` | `set_semantics` | local | Set web semantics |
| `node.setVisibility` | `set_visibility` | local | Show or hide layers |
| `node.ungroup` | `ungroup` | local | Ungroup layers |
| `node.update` | `update_nodes` | local | Update layers |
| `page.create` | `create_page` | local | Create page |
| `page.go` |  | local | Go to page |
| `page.list` | `list_pages` | local | List pages |
| `page.rename` | `rename_page` | local | Rename page |
| `page.setCurrent` | `set_current_page` | local | Switch page |
| `view.getSelection` | `get_selection` | local | Get selection |
| `view.select` | `select` | local | Select layers |
| `view.setBreakpoint` |  | local | Show breakpoint |

## Paint, text, styles and vectors

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `font.add` | `add_font` | local | Add font to file |
| `font.list` | `list_fonts` | local | List fonts |
| `font.remove` | `remove_font` | local | Remove font from file |
| `paint.replaceColor` | `replace_color` | local | Replace color |
| `paint.setEffects` | `set_effects` | local | Set effects |
| `paint.setFills` | `set_fills` | local | Set fills |
| `paint.setStrokes` | `set_strokes` | local | Set strokes |
| `style.apply` | `set_node_style` | local | Apply style |
| `style.create` | `create_style` | local | Create style |
| `style.list` | `get_styles` | local | List styles |
| `style.setVariable` | `set_variable` | local | Set variable |
| `text.detach` | `detach_text` | local | Detach text |
| `text.flowIntoShape` | `flow_text_into_shape` | local | Flow text into shape |
| `text.searchFonts` | `search_fonts` | local | Search fonts |
| `text.set` | `set_text` | local | Set text |
| `text.setEffect` | `set_text_effect` | local | Set text effect |
| `text.setFit` | `set_text_fit` | local | Auto-size text |
| `text.setPath` | `set_text_path` | local | Set text path |
| `text.setTypography` | `set_typography` | local | Set typography |
| `vector.boolean` | `boolean_op` | local | Boolean operation |
| `vector.flatten` | `flatten` | local | Flatten |
| `vector.outlineStroke` | `outline_stroke` | local | Outline stroke |
| `vector.setMask` | `set_mask` | local | Set mask |
| `vector.setMaskType` | `set_mask_type` | local | Mask type |
| `vector.shapeBuilder` | `shape_builder` | local | Shape builder |

## Components and prototypes

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `component.create` | `create_component` | local | Create component |
| `component.createInstance` | `create_instance` | local | Place instance |
| `component.setCode` | `set_component_code` | local | Draw component with code |
| `motion.editComponentProperty` | `edit_component_property` | local | Edit a component property |
| `motion.editStateMachine` | `edit_state_machine` | local | Edit a state machine |
| `motion.getStateMachine` | `get_state_machine` | local | Read a state machine |
| `prototype.edit` | `edit_prototype` | local | Edit prototype |
| `show.setAdvance` | `set_show_advance` | local | Set how the show advances |

## Shaders

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `motion.setShaderFill` | `set_shader_fill` | local | Set a shader fill |
| `shader.applyAsset` | `apply_shader_asset` | local | Apply a shader asset |
| `shader.editGraph` | `edit_shader_graph` | local | Edit a shader graph |
| `shader.importAsset` | `import_shader_asset` | local | Upload a shader file |
| `shader.listAssets` | `get_shader_assets` | local | List shader assets |
| `shader.removeAsset` | `remove_shader_asset` | local | Remove a shader asset |
| `shader.saveAsset` | `save_shader_asset` | local | Save a shader to assets |

## Motion and compositions

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `motion.applyPreset` | `apply_motion_preset` | local | Apply a motion preset |
| `motion.createComponent` | `create_motion_component` | local | Create motion component |
| `motion.edit3D` | `edit_3d_scene` | local | Edit a 3D scene |
| `motion.editBehaviour` | `edit_behaviours` | local | Edit a behaviour |
| `motion.editComposition` | `edit_composition` | local | Edit a composition |
| `motion.editTextAnimation` | `edit_text_animation` | local | Edit text animation |
| `motion.editVideo` | `edit_video_clip` | local | Edit a video clip |
| `motion.getAnimation` | `get_animation` | local | Read a layer's animation |
| `motion.getCompositions` | `get_compositions` | local | Read compositions |
| `motion.newComposition` | `create_composition` | local | New composition from frames |
| `motion.setKeys` | `set_keyframes` | local | Set keyframes |
| `motion.setLayerTiming` | `set_layer_timing` | local | Set layer timing |
| `motion.setPlayback` | `set_instance_playback` | local | Set instance playback |
| `motion.setTimeline` | `set_timeline` | local | Set a timeline |
| `motion.stagger` | `stagger_motion` | local | Stagger animations |

## Sequences (video editing)

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `sequence.addTitle` | `add_title` | local | Add a title |
| `sequence.clearMarks` |  | local | Clear in and out |
| `sequence.closeGap` |  | local | Close gap |
| `sequence.duckMusic` |  | local | Duck music under voice |
| `sequence.duplicate` |  | local | Duplicate clips |
| `sequence.edit` | `edit_sequence` | local | Edit a sequence |
| `sequence.extendEdit` |  | local | Extend edit to playhead |
| `sequence.extract` |  | local | Extract in to out |
| `sequence.get` | `get_sequence` | local | Read a sequence |
| `sequence.lift` |  | local | Lift in to out |
| `sequence.liftClips` |  | local | Delete clips (leave gap) |
| `sequence.markIn` |  | local | Mark in |
| `sequence.markOut` |  | local | Mark out |
| `sequence.matchFrame` |  | local | Match frame |
| `sequence.nest` | `nest_clips` | local | Nest clips |
| `sequence.nextEdit` |  | local | Go to next edit |
| `sequence.normalize` | `normalize_audio` | local | Normalize audio |
| `sequence.open` |  | local | Open in Edit |
| `sequence.prevEdit` |  | local | Go to previous edit |
| `sequence.razorAllTracks` |  | local | Add edit to all tracks |
| `sequence.razorAtPlayhead` |  | local | Add edit at playhead |
| `sequence.renderPreview` |  | local | Render preview |
| `sequence.rippleDelete` |  | local | Ripple delete |
| `sequence.syncAngles` | `sync_angles` | local | Sync angles by sound |
| `sequence.toggleClips` |  | local | Enable / disable clips |
| `sequence.toggleLink` |  | local | Link / unlink clips |
| `sequence.transcribe` | `transcribe_sequence` | local | Transcribe captions |
| `sequence.trimEnd` |  | local | Ripple trim end to playhead |
| `sequence.trimStart` |  | local | Ripple trim start to playhead |

## Audio, beats and presentations

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `game.detectBeats` | `detect_beats` | local | Detect the music's beats |
| `game.makeRhythm` | `make_rhythm_game` | local | Make a rhythm game from the music |
| `motion.addAudio` | `add_audio` | local | Add audio to a composition or a frame |
| `motion.cutToBeat` | `cut_to_beat` | local | Cut scenes to the beat |
| `motion.detectOnsets` | `detect_audio_onsets` | local | Detect onsets in an audio clip |
| `motion.editFrameAudio` | `edit_frame_audio` | local | Edit a frame's audio |
| `motion.generateAudio` | `generate_audio` | unavailable | Generate audio |
| `presentation.configureAudio` | `set_presentation_audio` | local | Set presentation audio |
| `presentation.fallbackAudio` | `use_fallback_presentation_audio` | local | Use offline fallback audio |
| `presentation.generateAudio` | `generate_presentation_audio` | unavailable | Generate presentation audio |
| `presentation.getAudio` | `get_presentation_audio` | local | Read presentation audio |
| `presentation.getMix` | `measure_presentation_mix` | local | Measure the presentation mix |
| `presentation.openAudioPanel` |  | app only | Presentation audio |
| `presentation.removeAudioClip` | `remove_presentation_audio_clip` | local | Take a presentation sound out |
| `presentation.retime` | `retime_presentation` | local | Re-time the presentation |
| `presentation.setAudioClip` | `set_presentation_audio_clip` | local | Put a presentation sound in |

## Pixel art

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `pixel.newCanvas` |  | local | New pixel canvas (`--size <cells>`) |

Also `create_node --type PIXEL_GRID --width 32 --height 32` (width and height are cells). Draw sprites in a design script with `k.pixels(...)` (see `design-scripts.md`), and export a sprite sheet or GIF by giving the canvas `exportSettings` with format `SHEET` (PNG + Aseprite JSON, `sheetLayout` `ROWS`, `COLUMNS` or `PACKED`) or `GIF`, then `export_nodes` with no `--format` (recipe in `recipes.md`).

## AI generation and media

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `generate.video` | `generate_video` | unavailable | Generate video |
| `media.delete` | `delete_media` | sign-in | Delete team media |
| `media.download` |  | local | Download team media |
| `media.insert` | `insert_media` | sign-in | Insert team media |
| `media.list` | `list_media` | sign-in | List team media |
| `photo.insert` | `insert_photo` | sign-in | Insert stock photo |
| `photo.search` | `search_photos` | sign-in | Search stock photos |
| `vision.generateImage` | `generate_image` | unavailable | Generate image |
| `vision.regenerateImage` |  | local | Regenerate image |

## Rendering and exports

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `export.board` | `export_board` | browser | Export board |
| `export.copy` |  | browser | Copy as image |
| `export.gif` | `export_gif` | browser | Export animation as GIF |
| `export.lottie` | `export_lottie` | browser | Export animation as Lottie |
| `export.mp4` | `export_mp4` | browser | Export animation as MP4 |
| `export.nodes` | `export_nodes` | browser | Export layers |
| `export.pages` | `export_pages` | browser | Export pages as images |
| `export.pdf` |  | browser | Export as PDF |
| `export.pngSequence` | `export_png_sequence` | browser | Export animation as PNG sequence |
| `export.pptx` | `export_pptx` | browser | Export as PowerPoint |
| `export.storefront` | `export_storefront` | browser | Export storefront |
| `export.svg` | `export_svg` | browser | Export SVG |
| `export.web` | `export_web` | browser | Export as web code |
| `export.webm` | `export_webm` | browser | Export animation as WebM |
| `vision.lookAt` | `look_at` | browser | Look at layers |

## Publishing: websites, data and stores

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `data.editCollection` | `edit_collection` | local | Edit collection |
| `data.editRecords` | `edit_records` | local | Edit records |
| `data.getRecords` | `get_records` | local | Get records |
| `integration.addDestination` | `add_site_destination` | sign-in | Add a destination for the site |
| `integration.attachDatabase` | `attach_database` | sign-in | Attach a database to the site |
| `integration.deploy` | `deploy_site` | sign-in | Send the site to a destination |
| `integration.list` | `list_integrations` | sign-in | Integrations |
| `integration.listResources` | `list_integration_resources` | sign-in | What a connection holds |
| `integration.open` | `open_integrations` | app only | Open Integrations |
| `integration.setSignIn` | `set_site_sign_in` | sign-in | Let the site's visitors sign in |
| `integration.submissions` | `get_form_submissions` | sign-in | Form submissions |
| `publish.deleteSite` | `delete_published_site` | app only | Delete a published website |
| `publish.listSites` | `list_published_sites` | app only | List published websites |
| `publish.setVersion` | `set_site_version` | app only | Change the version online |
| `publish.site` | `publish_site` | app only | Publish as a website |
| `publish.status` | `get_site_status` | app only | Website status |
| `publish.store` | `publish_store` | browser | Publish as a store |
| `site.getBreakpoints` | `get_breakpoints` | local | Get breakpoints |
| `site.getEnvironment` | `get_site_environment` | local | Get site environment |
| `site.setBreakpoints` | `set_breakpoints` | local | Set breakpoints |
| `site.setEnvironment` | `set_site_environment` | local | Set site environment |
| `site.setGpuTransitions` | `set_gpu_transitions` | local | Draw 3D transitions with WebGPU |
| `site.setPageScaling` | `set_page_scaling` | local | Set page scaling |
| `site.setRoute` | `set_route` | local | Set page address |
| `site.setShareImage` | `set_share_image` | local | Set share image |

`publish.site` (`--address <name>`) and `publish.store` (`--destination-id`) put things online and ask for approval: run them only when the user asks, and only with `--yes` after they confirm. Templates, plugins and packs go to the marketplace with `popcraft template publish` / `popcraft publish` (see `templates-marketplace.md`).

## Cloud files, sharing, libraries

| Command | Tool name | Where | What it does |
|---|---|---|---|
| `collab.revealPrivate` | `reveal_private_items` | sign-in | Reveal private items |
| `collab.setSpotlight` | `set_spotlight` | sign-in | Spotlight this view |
| `file.delete` | `delete_cloud_file` | sign-in | Delete the cloud file |
| `file.duplicate` | `duplicate_file` | sign-in | Duplicate file |
| `file.invite` | `invite_to_file` | sign-in | Invite someone to the file |
| `file.revokeAccess` | `revoke_file_access` | sign-in | Remove someone’s access |
| `file.setLinkAccess` | `set_link_access` | sign-in | Change link access |
| `file.trash` | `trash_file` | sign-in | Delete this file |
| `font.teamAdd` | `add_team_font` | sign-in | Add team font |
| `font.teamList` | `list_team_fonts` | sign-in | List team fonts |
| `font.teamRemove` | `remove_team_font` | sign-in | Remove team font |
| `library.publish` | `publish_library` | sign-in | Publish as a library |
| `library.unpublish` | `unpublish_library` | sign-in | Unpublish a library |
| `plan.getLimits` | `get_plan_limits` | sign-in | Plan limits |
| `version.delete` | `delete_version` | sign-in | Delete a version |
| `version.restore` | `restore_version` | sign-in | Restore a version |

## Editor screen, plugin-only and blocked

- **App only** (`--ui`): `agent.continue`, `ai.open`, `canvas.toggle`, `dialog.open`, `document.action`, `jam.open`, `mode.edit`, `mode.set`, `panel.open`, `panel.toggle`, `tool.place`, `tool.set`, `view.copyLink`, `view.present`, `view.screenLayout`, `view.stage`, `view.zoom`, `view.zoomTo`.
- **Unavailable** outside the app: `meta.askUser`, `meta.manageTodos`, `plugin.run`.
- **Plugin only:** the `plugin.*` methods (`createImage`, `exportNode`, `showUI`, `storageGet`, `widgetInsert` and the rest) and `presentation.requestAudio`. Use them from a plugin (`@popcraft/plugins`), not the CLI.
- **Blocked** for every automation: `billing.*`, `marketplace.publishPlugin`, `marketplace.reviewVersion`, `marketplace.setListed`, `security.createApiToken`, `security.connectIntegration`, `security.disconnectIntegration`, `support.sendContactEmail`. Publish to the marketplace with `popcraft publish` instead.

## Running over REST

`POST /files/{key}/commands` and `popcraft run cloud:<key>` accept the `local` commands that need only the document. They refuse design scripts (`design.writeScript`, `script.run`), anything `browser` (exports, `vision.lookAt`), generation, screen commands and anything that asks for approval. The REST reference lists exactly which ones it takes.
