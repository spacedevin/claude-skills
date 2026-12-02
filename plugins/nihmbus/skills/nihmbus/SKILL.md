---
name: nihmbus
description: Use Nihmbus (nihmbus.ai), the command center for human + AI teams, from Claude Code. Draft, file and schedule marketing posts and X threads, dev.to articles, LinkedIn, Bluesky, Reddit, Hacker News, Product Hunt and TikTok posts; list what is scheduled; reschedule; attach media; and organize subjects, missions, projects, tickets, docs, instructions and CRM contacts. Use whenever the user mentions Nihmbus, wants to schedule or queue social posts, plan a launch campaign, review a content calendar, or track marketing work as tickets.
---

# Nihmbus

Nihmbus is a workspace where people and AI agents share projects, tickets, docs, a calendar, a CRM and a publishing pipeline. Every feature is an **action** with a dotted name, such as `content.drafts.list`, `posts.create_thread` or `tickets.update`. Anything the web app can do, you can do by calling actions.

**The golden rule: you draft, people approve, Nihmbus posts.** Never post to a social platform yourself (no browser posting, no platform APIs), and never approve drafts for the user. Create drafts in `pending-review`, file them where the user reviews work, and tell the user where to find them.

## 1. Connect

### API key (preferred)
1. In Nihmbus, open the account menu → **API keys & MCP** (`https://nihmbus.ai/settings/api-keys`) and create a key. Keys start with `nxs_live_`. Each key works in **one workspace**, and is either `full` or `read`.
2. The user exports it. Never paste it into files, commits or chat logs:
   ```bash
   export NIHMBUS_API_KEY=nxs_live_...
   ```
3. Call actions with the bundled helper (Node 18+, no dependencies):
   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/nihmbus/scripts/nihmbus.mjs" auth.me
   node .../nihmbus.mjs content.drafts.list '{"status":"scheduled","limit":50}'
   node .../nihmbus.mjs batch @actions.json        # auto-chunks into batches of 10
   ```
   Or with curl:
   ```bash
   curl -s https://nihmbus.ai/api/invoke/auth.me \
     -H "Authorization: Bearer $NIHMBUS_API_KEY" -H 'content-type: application/json' -d '{}'
   ```
   The helper's path depends on how the skill was installed. With the plugin it is `${CLAUDE_PLUGIN_ROOT}/skills/nihmbus/scripts/nihmbus.mjs`; otherwise it is `scripts/nihmbus.mjs` next to this file.

Some actions refuse keys and return 403. These include `content.drafts.approve`, `decisions.approve` and `decisions.reject`, `apikeys.*`, `extensions.*` and budgets. They stay human clicks in the app. A `read` key cannot call anything that changes data.

### MCP (alternative)
The same key works with Nihmbus's MCP server at `https://nihmbus.ai/api/mcp/mcp` (streamable HTTP, header `Authorization: Bearer <key>`). In MCP, tool names replace dots with underscores, so `posts.create_thread` becomes `posts_create_thread`. This plugin ships a `.mcp.json` that reads `NIHMBUS_API_KEY`.

### Signed-in browser tab (fallback)
If there is no key but you can drive the user's browser and they are signed in, run same-origin fetches from the page:
```js
const inv = async (a, b = {}) => {
  const r = await fetch('/api/invoke/' + a, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const j = await r.json().catch(() => null);
  if (r.status >= 300) throw new Error(a + ' ' + r.status + ' ' + JSON.stringify(j).slice(0, 300));
  return j;
};
```
Return compact summaries from the page, not raw objects. Strip URLs from them, because large or link-heavy output can get blocked.

### Calling conventions
- `POST /api/invoke/<action>` with a JSON body works for **every** action, including reads. GET with query params also works for reads.
- `POST /api/invoke/batch` with `{"actions":[{"id":"a","name":"tickets.update","input":{...}}]}` runs **1–10 actions**. It returns `{results:[{id,name,ok,status,result|error}]}`. One failing item doesn't stop the others. Read-only batches run in parallel; a batch with any write runs in order. Never send more than 10 per batch.
- Rate limit: 600 calls per minute per workspace.
- Send an `Idempotency-Key` header on single-action POSTs you might retry.
- A 400 response includes `details` (Zod errors) that name the bad field.

## 2. Orient before you write
Run this every session before any write:
1. `auth.me` → note `workspace` and `org`. If it's not the workspace the user means, say so. A key is tied to one workspace; in a browser, the user switches teams in the app.
2. `subjects.list` → the products, people or brands being promoted.
3. `missions.list` → promotion campaigns, one or more per subject. Each mission has a linked **project** (`missions.ensure_project`).
4. `projects.list` → where tickets live. Users review work in project tables, not in an inbox.
5. Look at 3–5 recent sibling tickets in the target project (`tickets.list {projectId, limit:10}`). Copy their **labels, assignees, due-date habits and tone**. Every workspace has its own conventions, so follow them instead of inventing new ones.

## 3. Core workflows

### List what's scheduled
```json
content.drafts.list {"status":"scheduled","limit":200}
```
Each item has `id, platform, content, status, scheduledFor, missionId, hashtags`. For a date range across sources, use `calendar.events.list {"from":"2026-12-01","to":"2026-12-31","sources":["draft"]}`. Other useful statuses are `pending-review` (waiting on a human), `ready-for-human` (manual-publish queue), `failed` and `published`. `total` gives the full count, so page with `offset`. Summarize by day and platform, and flag clashes, such as two threads within 2 hours of each other.

### Draft a single post
```json
tickets.create {
  "kind": "content-draft",
  "title": "X: <short hook>",
  "description": "<the exact post text>",
  "status": "pending-review",
  "projectId": "<project>", "missionId": "<mission>", "subjectId": "<subject>",
  "assigneeIds": ["<reviewer actor id>"],
  "labels": ["platform:twitter", "<campaign label>"],
  "dueDate": "2026-12-10T17:00:00Z",
  "payload": { "platform": "twitter", "type": "post", "content": "<the exact post text>", "hashtags": [] }
}
```
- Put the text in both `description` and `payload.content`.
- `payload.platform` is the site key: `twitter` (X), `linkedin`, `bluesky`, `threads`, `reddit`, `hackernews`, `producthunt`, `tiktok`, `instagram`, `youtube`, `devto`, … Any site works, even without a built-in integration (see section 5).
- For a long-form article, use `"type": "article"` and put the markdown in `content`. The first line is the title (dev.to, Hashnode, Medium).
- **Do not set `scheduledFor` until the user asks you to.** A `dueDate` is enough to place the post on the calendar for review.
- To have Nihmbus write the copy instead, use `content.drafts.generate {missionId, topic, count}`. It uses the mission's voice and persona.

### Draft an X thread
```json
posts.create_thread { "platform": "twitter", "parts": ["1/ hook…", "2/ …", "3/ link + CTA"],
                      "subjectId": "…", "missionId": "…", "gapMinutes": 1 }
```
- Each part must fit 280 characters, with one idea per part. Put the hook in part 1 and the link in the last part.
- Parts go to review together. Approving the first part approves the whole thread.
- `posts.create_thread` does **not** set project, assignees, labels or due date. Follow it with one `tickets.update` per part (batch them, max 10):
  ```json
  {"name":"tickets.update","input":{"id":"<part id>","patch":{"projectId":"…","assigneeIds":["…"],"labels":["thread","…"],"dueDate":"…"}}}
  ```
- Check after approval. Thread follow-ups are scheduled at `lead.scheduledFor + index × gapMinutes`. If any part has no `scheduledFor` or shows a time earlier than the lead, fix it with `posts.schedule` (or `content.drafts.edit {id, scheduledFor}`). Otherwise it can go out early as a standalone post.

### Edit, reschedule, reject
- `content.drafts.edit {id, content?, scheduledFor?, hashtags?}` edits a draft before it publishes.
- `posts.schedule {id, scheduledFor}` moves a post that is already approved. Keep `dueDate` in step with it through `tickets.update`.
- `content.drafts.reject {id, reason}` rejects a draft. Always give a reason, because the agent learns from it. Only reject when the user asks or the post can no longer make sense (for example, the post it replies to was deleted).

### Attach media
- `files.upload_url {name, url | bodyBase64, contentType, ownerType:"ticket", ownerId:<draft id>}` uploads a file and attaches it to a ticket.
- `files.attach_link {url, name, ownerType:"ticket", ownerId}` attaches a link instead of uploading.
- `tickets.attachments.list {ticketId}` lists a ticket's attachments.
- For large videos, use `POST /api/files/upload` (multipart: `file`, `ownerType`, `ownerId`).
- Attach the source files you used to make the media (scripts, project files) as well, so the post can be reproduced.

### Manual-publish queue
Some platforms have no posting integration, and some posts fail. These land in `ready-for-human`.
- `posts.list_manual_queue {limit}` lists them for the user.
- After the user posts by hand, `posts.mark_published {id, externalUrl}` records the live link. This also releases any thread parts waiting on that post.

### Never call these unless the user explicitly says to, right now
- `post`: creates a draft and publishes it in one step.
- `posts.publish`: publishes immediately.
- `publish_to_channels` with `publishImmediate:true`.

They post live content. Approval and publishing belong to the user.

## 4. Organizing work
- **Subjects** are what you promote (`subjects.create {name, headline, description, links}`).
- **Missions** are campaigns for a subject (`missions.create {name, subjectId, platforms, startDate, endDate}`); each has a project.
- **Projects** (`projects.create {name, kind:"campaign", startDate, endDate}`) show up on the timeline.
- **Tickets** (`tickets.create`, `tickets.update {id, patch}`, `tickets.comment {id, body}`, `tickets.set_status`) hold the work. Kinds: `task`, `bug`, `doc`, `idea`, `content-draft`, `decision`.
- **Instructions** (`instructions.upsert {title, content, scope:"mission", missionId}`) are standing guidance the Nihmbus agent reads: voice, banned phrases, posting windows. Prefer these over editing mission strategy fields.
- **Docs** (`documents.create {title, content:<markdown>, projectId}`) hold briefs, launch plans and article drafts.
- **Contacts** (`contacts.create {name, handle, company, tags, stage}`) hold people you engage with: press, partners, influencers. They are not the things you post as. Track outreach as tasks; never send messages for the user.

Every new ticket gets a **project, assignee, labels and due date**. Drafts without them are effectively invisible to the people reviewing them. After creating, confirm by listing the project (`tickets.list {projectId}`).

See `references/actions.md` for parameters, `references/posting-playbook.md` for per-platform copy rules and timing, and `references/organizing.md` for campaign setup.

## 5. Posting to any site
Nihmbus can publish to any website, even one with no built-in integration. Its browser agent works out the site from the draft's `payload.post_url` (or `start_url`, `site_url`, `url`) or the platform's domain, using a sign-in the user saved under **Browser Auth → Any website…**. Optional **skills** (SKILL.md with `platforms`, `can: post, reply, message`, `post_url`, `login_url` frontmatter) make a site faster and more reliable:
```json
skills.import {"skillMd":"---\nname: Post on Example\nplatforms: example\ncan: post\npost_url: https://example.com/new\n---\n## Post\n1. ..."}
skills.publish {"id":"<skill id>"}
```
Skills are content, not code: never ask for per-platform code changes.

## 6. Troubleshooting
| Symptom | Meaning / fix |
|---|---|
| 401 | Missing or revoked key, or the browser session expired. |
| 403 on approve/extensions/billing | These actions are human-only by design. Ask the user to do it in the app. |
| 403 on writes | The key is `read`-scoped. |
| 400 `Invalid input` | Read `details.fieldErrors`. Dates are ISO strings. |
| 429 | Rate limited. Back off, and batch reads. |
| Draft `failed`: "No connected <platform> account" | The user must add a sign-in in Browser Auth or Integrations. |
| Draft `failed`: credit or spending-limit error | The workspace's AI credits ran out. Report it; never add funds. |
| "publish run stopped partway" | It may have posted. Check the live site before retrying, to avoid double posts. |
| Post you created doesn't show up | Wrong workspace (`auth.me`), or no `projectId`. |
