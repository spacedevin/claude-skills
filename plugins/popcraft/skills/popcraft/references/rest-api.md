# PopCraft REST API

Base URL `https://popcraft.app/api/v1`, described by an OpenAPI 3.1 document at `https://popcraft.app/api/v1/openapi.json` (version 1.4.0 at the time of writing). Every operation is also a CLI subcommand: `popcraft api` lists them, and `popcraft api <operation> --help` shows parameters and scope.

## Authentication

The user creates a **personal access token** in PopCraft: account menu → Personal access tokens, choosing scopes. It starts with `pop_` and is shown once. Keep it in an environment variable; never paste it into files, commits or chat.

```bash
export POPCRAFT_TOKEN=pop_...        # the user does this
curl -s -H "Authorization: Bearer $POPCRAFT_TOKEN" https://popcraft.app/api/v1/me
```

A token acts as its user: it reaches only files they can open, and never more than its scopes. Revoking takes effect within a minute.

| Scope | Allows |
|---|---|
| `files:read` | List files; read a document, nodes, thumbnail, media; templates you can use |
| `files:write` | Create files, replace a document, run editing commands, upload media |
| `comments:read` | Read comment threads |
| `comments:write` | Post, edit, resolve, react to and delete comments |
| `versions:read` | List versions and read their snapshots |
| `marketplace:publish` | Publish plugins, theme packs, brush and shader packs, templates |
| `sites:publish` | Publish a file as a website, roll it back, take it offline, destinations and databases |
| `integrations:read` | See a workspace's connected accounts (never their credentials) |

`GET /me` works with any token. Marketplace reads need no token.

A token cannot generate images, video or audio, or act on the user's account. Those need the app (`popcraft run --ui`) or `popcraft login --hypery`.

## Endpoints

| Endpoint | What it does | Scope |
|---|---|---|
| `GET /me` | The token's user and workspaces | any |
| `GET /files` | Files you can open (`workspace`, `project`, `folder`, `trash=1`, `shared=1`, `q`, `sort=updated|name`, `limit` default 60, `cursor`) | `files:read` |
| `POST /files` | Create a file, optionally with its document (`{ name, document, workspaceId?, projectId?, folderId? }`) | `files:write` |
| `GET /files/{key}` | Metadata, your role, `revision` and the document (`?depth=metadata` leaves the document out) | `files:read` |
| `PUT /files/{key}` | Replace the document (a `Document`, `{ document }` or a `.popcraft` export; may be gzipped). `If-Match` header guards it | `files:write` |
| `POST /files/{key}/commands` | Run up to 100 editing commands in order, saved as one edit | `files:write` |
| `GET /files/{key}/nodes?ids=a,b` | Nodes with their subtrees (≤ 200 ids; `depth=1` for just the nodes) | `files:read` |
| `GET /files/{key}/images` | Thumbnail and media the file references | `files:read` |
| `GET /files/{key}/thumbnail` | Preview image bytes (PNG or WebP) | `files:read` |
| `POST /files/{key}/media` | Upload a picture, video, audio or font; header `x-media-hash` = first 32 hex chars of its SHA-256 | `files:write` |
| `POST /files/{key}/media/direct` | Large media (over ~4.5 MB) in two JSON steps: `prepare`, then `register` | `files:write` |
| `GET /files/{key}/media/{hash}` | One media file's bytes | `files:read` |
| `GET /projects/{id}/files` | Files in a project | `files:read` |
| `GET/POST /files/{key}/comments`, `PATCH/DELETE /files/{key}/comments/{id}` | Comment threads | `comments:*` |
| `GET /files/{key}/versions`, `GET /files/{key}/versions/{id}` | Versions (newest first, up to 200) and a snapshot | `versions:read` |
| `GET /files/{key}/site`, `PATCH /files/{key}/site` | The published website; roll back (`currentVersion`), take offline (`null`), rename (`slug`) | `files:read` / `sites:publish` |
| `POST /files/{key}/site/publish`, `PUT /files/{key}/site/blobs/{hash}` | Publish a site version from a manifest, uploading missing files | `sites:publish` |
| `…/site/destinations`, `…/site/database`, `…/site/database/submissions` | Where the site also deploys, its database, its form submissions | `files:read` / `sites:publish` |
| `GET /workspaces/{id}/integrations` (+ `/candidates`), `GET /integrations/connections/{id}/resources` | Connected accounts and what they hold | `integrations:read` |
| `GET /templates`, `GET /templates/{id}` | Templates you can use | `files:read` |
| `POST /templates`, `POST /plugins`, `POST /packs`, `PUT /templates/{id}/media/{hash}`, `PUT /templates/{id}/preview/{file}` | Publish to the marketplace | `marketplace:publish` |
| `GET /marketplace`, `GET /marketplace/{kind}/{id}` | Browse the public marketplace (`q`, `kind`, `category`, `group`, `limit`, `cursor`) | none |

## Limits

- **Rate limit:** 120 requests per minute per token. Responses carry `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset`; a 429 adds `Retry-After`.
- **Request size:** about **4.5 MB** per request. Upload pictures, video and fonts first with `POST /files/{key}/media`, send a document that names them as `media://<hash>`, and gzip the JSON (`Content-Encoding: gzip`). `popcraft push` does all of this.
- **Paging:** lists return `nextCursor`; pass it back as `?cursor=`. It is `null` on the last page. `popcraft api … --all` follows it.

## Revisions and `If-Match`

Every file response carries a `revision` (also its `ETag`), which moves with every edit, live ones included. Send it back as `If-Match` on `PUT /files/{key}` or `POST /files/{key}/commands`. If anyone changed the file in between, you get **409 `conflict`** with the current revision in `error.details.revision`: read again, rebuild, retry. Before the first write in 30 minutes, the file's current state is kept as an automatic version.

```bash
REV=$(curl -s -H "Authorization: Bearer $POPCRAFT_TOKEN" "https://popcraft.app/api/v1/files/$KEY?depth=metadata" | jq -r .file.revision)
curl -s -X PUT -H "Authorization: Bearer $POPCRAFT_TOKEN" -H "content-type: application/json" -H "If-Match: $REV" \
  --data-binary @poster.popcraft "https://popcraft.app/api/v1/files/$KEY"
```

(The CLI reads the same revision with `popcraft api files.get "$KEY" --depth metadata` and pushes with `popcraft push poster.popcraft --key "$KEY" --if-match "$REV"`.)

## Running commands

```bash
curl -s -X POST -H "Authorization: Bearer $POPCRAFT_TOKEN" -H "content-type: application/json" \
  "https://popcraft.app/api/v1/files/$KEY/commands" -d '{
  "commands": [
    { "command": "node.create", "params": { "type": "FRAME", "name": "Card", "width": 320, "height": 200 } },
    { "command": "node.create", "params": { "type": "TEXT", "text": "Hello", "parentId": "$0.id" } },
    { "command": "paint.setFills", "params": { "ids": ["$0.id"], "color": "#ff0055" } }
  ]
}'
```

- Name a step by id (`node.create`) or tool name (`create_node`). `"$0.id"` is what step 0 returned.
- A failed step saves nothing (422, with what each step did) unless `"keepGoing": true`. `"dryRun": true` saves nothing.
- Optional body fields: `page`, `selection`, `keepGoing`, `dryRun`.
- People editing the file see the change merge in. Private (PopCorn) layers are never read or written.

**What can't run over the API:** design scripts (`design.writeScript` / `write_design`, `script.run` / `run_script`), anything that needs the canvas (every `export.*`, `vision.lookAt`, `publish.store`), AI generation (`generate_image`, `generate_video`, `generate_audio`), commands that drive the editor's screen, and anything that asks for confirmation. For those:

- Build design scripts on your machine with the CLI, or with `@popcraft/kit` in Node: `const { document, error, issues } = await runDesign(script, { size: 'ig-post', name: 'Post' })`, then `toPopcraft(document)` gives the `.popcraft` text to send with `POST /files` or `PUT /files/{key}`.
- Render and export with `popcraft run <local file> export.*` (headless Chrome), or in the app.
- Generate in the desktop app with `popcraft run --ui`.

## Errors

Every error is JSON: `{ "error": { "code": "insufficient_scope", "message": "…" } }`.

| Status | Code | Meaning / fix |
|---|---|---|
| 401 | `unauthenticated`, `invalid_token` | No token, or revoked, expired or malformed. |
| 403 | `insufficient_scope`, `forbidden` | Token lacks the scope, or the user lacks access. The user makes a new token. |
| 404 | `not_found` | Missing, or not visible to you (deliberately the same). |
| 409 | `conflict` | Changed since your `If-Match` revision. Read again and retry. |
| 422 | | A command batch step failed; nothing was saved. |
| 429 | `rate_limited` | Wait `Retry-After` seconds. |

## Reading a design

```bash
curl -s -H "Authorization: Bearer $POPCRAFT_TOKEN" "https://popcraft.app/api/v1/files/$KEY?depth=metadata"
curl -s -H "Authorization: Bearer $POPCRAFT_TOKEN" "https://popcraft.app/api/v1/files/$KEY/nodes?ids=$ID1,$ID2"
curl -s -H "Authorization: Bearer $POPCRAFT_TOKEN" "https://popcraft.app/api/v1/files/$KEY/thumbnail" -o thumb.png
```

The document format is in https://popcraft.app/llms.txt (the `.popcraft` document types) and https://popcraft.app/docs/agent/file-format.
