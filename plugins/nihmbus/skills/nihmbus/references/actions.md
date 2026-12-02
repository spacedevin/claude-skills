# Nihmbus action reference (the ones you'll use)

Generated from Nihmbus's own action registry. The full, always-current reference for every action is at https://nihmbus.ai/help/reference.

Each line reads `action | method + "mut" if it writes | summary | fields`. A `*` marks a required field.
- Call any action with `POST /api/invoke/<action>` and a JSON body, or in a batch of up to 10.
- **Human-only** actions (they return 403 to API keys and agents): `content.drafts.approve`, `decisions.approve`, `decisions.reject`, `apikeys.*`, `extensions.*`, `budgets.upsert`, `missions.set_autonomy`, `workspaces.update`, `workspaces.delete`, `saved_views.*`.
- **Live-posting** actions: `post`, `posts.publish`, `publish_to_channels` with `publishImmediate`. Call these only when the user explicitly asks, in the moment.


## Identity

```
auth.me | GET | Returns the current user's identity, active organization + workspace, role, and resolved actor id. Throws 401 if unauthenticated. | 
auth.list_memberships | GET | Lists every team + workspace the current user belongs to. Powers the workspace switcher dropdown. | 
auth.set_active_workspace | POST mut | Update the active organization + workspace for the current user. Subsequent handler calls scope to the new workspace. | organizationId*:string, workspaceId*:string
auth.create_organization | POST mut | Create a new organization (team). The current user becomes its owner and a default "Main" workspace is provisioned. Requires the AI Gateway. | name*:string, description:string
```

## Content drafts and posts

```
content.drafts.create_for_channel | POST mut | Create a single content-draft ticket for one platform channel. Used as the work-unit inside the draft-for-platform sub-workflow that the platform-fanout foreach | subjectId*:string, topic*:string, channel*:object, recipeName:string, attachments:object[], missionId:string
content.drafts.fanout_from_idea | POST mut | Generate the per-platform drafts from an approved idea seed. Reads the idea ticket's payload (topic, subjectId, attachments, recipeName, plannedChannels) and cr | ideaTicketId*:string, overridePlatforms:string[]
content.drafts.elaborate | POST mut | Run the LLM over a platform-specific draft ticket to turn the structured prompt body (topic + voice directive + attachments) into final post copy. Replaces tick | id*:string, force:boolean
content.drafts.list | GET | List content drafts, optionally filtered by mission or status. | missionId:string, status:string, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
content.drafts.generate | POST mut | Have the agent generate a new content draft for a mission. The draft is queued for review (or auto-published if autonomy permits). | missionId*:string, pillarId:string, platform:"twitter" / "instagram" / "linkedin" / "facebook" / "tiktok" / "youtube" / "threads" / "bluesky" / "kickstarter" / "indiegogo" / "reddit" / "hackernews" / "producthunt" / "patreon" / "itch" / "email", type:"post" / "thread" / "article" / "video" / "image" / "story", topic:string, personaSubjectId:string, count:integer, autoGenerateImage:boolean
content.drafts.approve | POST mut | Approve a draft. It becomes scheduled (or published immediately if no schedule). | id*:string, approvedBy:string
content.drafts.reject | POST mut | Reject a draft with a reason. The agent learns from the rejection. | id*:string, reason*:string, rejectedBy:string
content.drafts.edit | PATCH mut | Edit a draft's body content or scheduled time before publish. | id*:string, content:string, scheduledFor:any, hashtags:string[]
content.search_drafts | GET | Search content drafts by free-text query. Set `semantic=true` to use pgvector kNN; default is FTS. | q*:string, missionId:string, semantic:boolean, limit:integer
posts.publish | POST mut | Publish an approved draft to its platform. For platforms with a posting API (twitter, linkedin via Composio) this hits the real API. For manual-only platforms ( | id*:string
posts.schedule | POST mut | Schedule an approved draft for a future time. | id*:string, scheduledFor*:any
posts.mark_published | POST mut | After a human pastes a `ready-for-human` draft into the actual platform, call this to flip its status to published. Optionally records the external URL of the l | id*:string, externalUrl:string
posts.list_manual_queue | GET | List drafts in the Manual Publish queue — agent prepared them, human needs to paste into the platform UI. Use this to surface the queue to the user. | missionId:string, limit:integer
post | POST mut | One-shot publish: create a content-draft ticket and immediately post it (or schedule it). Routes through posts.publish which automatically picks Stagehand sessi | platform*:string, content*:string, missionId:string, subjectId:string, personaSubjectId:string, scheduleFor:any, hashtags:string[]
publish_to_channels | POST mut | Fan a single topic out across a subject's publishing recipe — one tool call replaces drafting + scheduling for N platforms. The agent supplies a subjectId + fre | subjectId*:string, topic*:string, recipeName:string, overridePlatforms:string[], attachments:object[], missionId:string, publishImmediate:boolean, useWorkflow:boolean, mode:"idea" / "fanout-now"
posts.create_thread | POST mut | Create a thread or self-reply chain. The first part posts normally, or as a reply to `inReplyTo`; each later part replies to the one before once that part is live. Parts go to review together, and approving part 1 approves the whole thread. With scheduledFor, later parts follow gapMinutes after their parent. | parts*:string[] (2–25, each within the platform limit, 280 on X), platform*:string, subjectId:string, missionId:string, personaSubjectId:string, scheduledFor:date, gapMinutes:int 0–1440 (default 1), inReplyTo:object
content.drafts.posting_accounts | GET | The saved sign-ins (@handles) a draft's platform has, and which one it will post as. | id*:string
content.drafts.set_posting_account | POST mut | Pin the account a draft posts as. | id*:string, sessionId*:string
calendar.events.list | GET | Everything on the calendar between from and to: events, scheduled drafts ("draft:<ticketId>"), tickets with due dates ("ticket:<id>"), mission milestones, scheduled workflow runs. | from*:date, to*:date, sources:("event"/"draft"/"ticket"/"mission"/"workflow")[], calendarIds:string[], missionId:string, projectId:string, search:string
```

## Tickets

```
tickets.set_fields | POST mut | Set user-defined (custom) field values on a task/record. Pass customFields as a map of project_fields.id → value. Merges with existing values. | id*:string, customFields*:object
tickets.list | GET | List tickets — the unified work primitive (tasks, bugs, docs, content-drafts, decisions, engagements, imported items). Filter by project, mission, subject, kind | projectId:string, projectIds:string[], hasProject:boolean, missionId:string, subjectId:string, kind:"task" / "bug" / "doc" / "idea" / "content-draft" / "decision" / "engagement" / "mission-approval" / "imported" / "capability-request", kinds:string[], status:string, assigneeId:string, openOnly:boolean, q:string, orderBy:"updated" / "created" / "title" / "kind" / "status" / "priority" / "due" / "project", orderDir:"asc" / "desc", limit:integer, offset:integer
tickets.facets | GET | Aggregate facets for the cross-project Tasks surface: per-project status counts, kind counts, and the grand total over project-bearing tickets. Computed with GR | 
tickets.get | GET | Get one ticket by id, plus its comments, child tickets, and history (audit log). | id*:string
tickets.create | POST mut | Create a ticket. Pick the right kind: "task" for generic work, "bug" for defects, "doc" for writing, "content-draft" for social posts (agent populates payload w | kind*:"task" / "bug" / "doc" / "idea" / "content-draft" / "decision" / "engagement" / "mission-approval" / "imported" / "capability-request", projectId:union, missionId:union, subjectId:union, parentId:union, title*:string, description:string, status:string, priority:"low" / "normal" / "high" / "urgent", labels:string[], customFields:object, assigneeIds:string[], createdBy:union, dueDate:union, startDate:union, scheduledFor:union, completedAt:union, reasoning:union, confidence:union, proposedActions:object[], requiresApproval:boolean, externalRef:union, externalProvider:union, externalUrl:union, trigger:union, payload:object
tickets.update | PATCH mut | Update ticket fields (status, priority, assignees, dates, labels, payload). | id*:string, patch*:object
tickets.set_status | POST mut | Shorthand to update a ticket's status — fires the kanban-column move events for any listeners. | id*:string, status*:string
tickets.assign | POST mut | Assign a ticket to one or more actors (humans or agents). | id*:string, assigneeIds*:string[]
tickets.comment | POST mut | Post a comment on a ticket. | id*:string, body*:string, actorId:string, parentId:string
tickets.history | GET | List a ticket's history / audit log — who changed what, when (created, field updates, status moves, assignments, comments). | id*:string, limit:integer
tickets.search | GET | Free-text search over tickets (FTS over title + description). | q*:string, projectId:string, missionId:string, limit:integer
tickets.backfill | POST mut | Idempotently mirror existing post_drafts, decisions, and engagements into the unified tickets table so they show up on the universal board. | 
```

## Projects

```
projects.list | GET | List projects in the workspace. Optionally filter by parent (for tree), kind, status, or owner. By default returns only live projects; pass `deleted: true` to l | parentId:union, kind:"workspace" / "initiative" / "campaign" / "launch" / "sprint" / "experiment", status:"active" / "archived" / "planning" / "completed", ownerId:string, subjectId:string, deleted:boolean, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
projects.get | GET | Get one project by id. | id*:string
projects.create | POST mut | Create a new project. Use kind="campaign" for a date-ranged initiative that should appear on the Gantt timeline; kind="workspace" for a generic notion-style con | name*:string, description:string, icon:union, color:union, status:"active" / "archived" / "planning" / "completed", kind:"workspace" / "initiative" / "campaign" / "launch" / "sprint" / "experiment", goalType:union, startDate:union, endDate:union, subjectId:union, parentId:union, missionId:union, ownerId:union, deletedAt:union
projects.update | PATCH mut | Update a project (name, dates, status, parent, owner, etc.). | id*:string, patch*:object
projects.delete | DELETE mut | Soft-delete a project (moves it to Trash). Sets deleted_at; the project is hidden from default lists and its detail page, but child projects, tickets, and conte | id*:string
projects.restore | POST mut | Restore a soft-deleted (trashed) project by clearing its deleted_at, returning it to active lists. Find trashed project ids via projects.list with { deleted: tr | id*:string
projects.timeline | GET | Get a Gantt-shaped timeline of all date-bounded projects (kind in [campaign, launch, sprint]) intersecting a window. | from:any, to:any, kind:"workspace" / "initiative" / "campaign" / "launch" / "sprint" / "experiment"
```

## Missions and subjects

```
missions.list | GET | List missions, optionally filtered by status or subject. By default returns only live missions. Pass `deleted: true` to list soft-deleted (trashed) missions ins | status:"planning" / "needs-approval" / "active" / "paused" / "completed" / "archived", subjectId:string, deleted:boolean, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
missions.get | GET | Get one mission by id. | id*:string
missions.create | POST mut | Create a promotion mission for a subject. The mission is the agent's unit of work — it has goals, a strategy, content pillars, and an autonomy level. | name*:string, slug:union, description:string, goalType*:"promote" / "grow" / "launch" / "monitor" / "support" / "crowdfunding" (One of promote / grow / launch / monitor / support / crowdfu), subjectId*:string, autonomy:"supervised" / "semi-autonomous" / "fully-autonomous" (One of supervised / semi-autonomous / fully-autonomous. Defa), agentId:string (Owning agent actor id. Omit to use the workspace default age), agentName:string, platforms:string[], startDate:any, endDate:any, strategy:object, successMetrics:object[], goalTarget:object, rewardTiers:object[], limits:object, deletedAt:union, status:"planning" / "needs-approval" / "active" / "paused" / "completed" / "archived"
missions.update | PATCH mut | Update a mission's fields (name, description, strategy, limits, etc.) | id*:string, patch*:object
missions.ensure_project | POST mut | Idempotently ensure a mission has a linked project (1:1). Creates a campaign project if none exists, and adopts the mission's tickets that have no project yet i | missionId*:string
missions.delete | DELETE mut | Soft-delete a mission. Sets deleted_at on the row; preserves all drafts, decisions, and engagements that reference it. Reversible via missions.restore. | id*:string
missions.restore | POST mut | Restore a soft-deleted (trashed) mission by clearing its deleted_at, returning it to active lists. Find trashed mission ids via missions.list with { deleted: tr | id*:string
missions.set_autonomy | POST mut | Change a mission's autonomy band (supervised / semi-autonomous / fully-autonomous). | id*:string, autonomy*:"supervised" / "semi-autonomous" / "fully-autonomous"
missions.pause | POST mut | Pause an active mission. The agent stops new actions but state is preserved. | id*:string
missions.resume | POST mut | Resume a paused mission. | id*:string
missions.propose_strategy | POST mut | Have the agent draft a content strategy (pillars, tone, target audience, cadence) for a mission. Returns the proposal; humans can edit before saving. | id*:string, brief:string
subjects.list | GET | List subjects (people, products, brands, etc.) being promoted. | limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
subjects.search | GET | Find subjects matching a query (name, handle, tags, or URL). | q*:string
subjects.get | GET | Get one subject by id. | id*:string
subjects.create | POST mut | Create a new subject (person/product/brand) to promote. Returns the new subject. | type*:"person" / "product" / "brand" / "project" / "event" / "company", name*:string, handle:string, headline:string, description:string, bio:string, tags:string[], expertise:string[], links:object[]
subjects.update | PATCH mut | Update fields on a subject. | id*:string, patch*:object
subjects.delete | DELETE mut | Soft-delete a subject. Sets deleted_at on the subject and cascade soft-deletes every mission tied to it. Reversible via subjects.restore. The row stays in the d | id*:string
subjects.restore | POST mut | Restore a soft-deleted subject by clearing its deleted_at. Does NOT auto-restore cascaded missions — caller must restore those individually if desired. | id*:string
subjects.derive_voice | POST mut | Run the voice-profile derivation pass on a subject. When `platform` is set, derives a per-platform voice (different audience → different tone) under voice.byPla | id*:string, platform:string
subjects.upsert_recipe | POST mut | Add or replace a publishing recipe on a subject. Recipes describe the default cadence for a category of content (dev-log, game-update, milestone, etc.) — each l | id*:string, recipe*:object
subjects.delete_recipe | DELETE mut | Remove a publishing recipe by name from a subject. | id*:string, name*:string
subjects.list_recipes | GET | List publishing recipes attached to a subject. | id*:string
subjects.resolve_recipe | POST | Pick one publishing recipe for a topic. When recipeName is provided, looks it up directly; otherwise runs the keyword classifier over the subject's recipes. Ret | subjectId*:string, topic*:string, recipeName:string, useLlm:boolean
subjects.find_similar | GET | Find subjects most semantically similar to a free-text query (pgvector kNN). | text*:string, limit:integer
```

## Instructions

```
instructions.list | GET | List custom instructions the agent reads as part of its system prompt. Filter by scope (global / project / mission / actor). | scope:"global" / "project" / "mission" / "actor", projectId:string, missionId:string, actorId:string, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
instructions.upsert | POST mut | Create or update a custom instruction. | id:string, title*:string, content:string, scope:"global" / "project" / "mission" / "actor", projectId:string, missionId:string, actorId:string, priority:integer, active:boolean
instructions.delete | DELETE mut | Delete a custom instruction. | id*:string
instructions.toggle | POST mut | Flip the `active` flag on a custom instruction. | id*:string, active:boolean
```

## Docs

```
documents.list | GET | List documents (Notion-style wiki pages). Optionally filter by project or parent page. Returns metadata + markdown content. | projectId:string, parentId:string, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
documents.get | GET | Fetch one document/page by id, including its full markdown content. | id*:string
documents.create | POST mut | Create a document/page (or a 'folder' to organize the sidebar tree — set kind:'folder'). Content is markdown. Optionally nest under a parent (parentId) or attac | title:string, icon:union, content:string, parentId:union, projectId:union, kind:"doc" / "folder"
documents.update | PATCH mut | Update a document — title, icon, markdown content, parent, project, or order. | id*:string, patch*:object
documents.delete | DELETE mut | Soft-delete a document. Its child pages are re-parented to root so they are not lost. | id*:string
documents.search | GET | Search documents by title/content. Use this to find a page before reading or editing it. | q*:string, limit:integer
documents.versions.list | GET | List a document's published version history (newest first). Each entry is an immutable snapshot. | documentId*:string
documents.versions.get | GET | Fetch one document version (with full markdown content) — e.g. to diff or preview before restoring. | id*:string
documents.versions.publish | POST mut | Publish the document's current state as a new recoverable version. Optionally label it. | documentId*:string, label:union
documents.versions.restore | POST mut | Restore a document to a past version. The current state is auto-snapshotted first, so restoring is reversible. | documentId*:string, versionId*:string
```

## Contacts (CRM)

```
contacts.list | GET | List CRM contacts. Filter by type, stage, or owner. | type:"influencer" / "partner" / "affiliate" / "press" / "candidate" / "vendor" / "fan" / "other", stage:string, ownerActorId:string, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
contacts.search | GET | Find contacts by name, handle, company, or tags. | q*:string
contacts.get | GET | Get one contact by id. | id*:string
contacts.create | POST mut | Create a CRM contact — someone you engage WITH (influencer, partner, journalist, candidate, vendor, fan), as opposed to a subject you post AS or promote. | type*:"influencer" / "partner" / "affiliate" / "press" / "candidate" / "vendor" / "fan" / "other", name*:string, handle:string, avatarUrl:string, company:string, title:string, headline:string, bio:string, location:string, timezone:string, tags:string[], stage:string, ownerActorId:union, source:string, linkedSubjectId:union, audience:object, links:object[], customFields:object
contacts.update | PATCH mut | Update fields on a contact (set `stage` to move it through the pipeline). | id*:string, patch*:object
contacts.delete | DELETE mut | Soft-delete a contact. Reversible via contacts.restore. | id*:string
contacts.restore | POST mut | Restore a soft-deleted contact. | id*:string
contacts.timeline | GET | Get a contact's activity timeline — inbound engagements, DM threads, calls, outreach tickets, and notes merged in time order. Keyset-paginate with `before`. | contactId*:string, limit:integer, before:any
contacts.send_outreach | POST mut | Send an outreach DM to a contact via the cross-platform DM router. Resolves the recipient from the contact's channels, mirrors the thread, links it to the conta | contactId*:string, platform*:"twitter" / "linkedin" / "instagram" / "slack" / "discord" / "sms", body*:string, fromSubjectId:string, actorId:string, fromPhoneNumberId:string, composioUserId:string, advanceStage:boolean
contacts.list_send_accounts | GET | List the subject/persona accounts that can SEND — subjects with an active Stagehand browser session or a usable Composio connection. Each account is tied to a p | platform:string
contacts.convert_to_actor | POST mut | Convert a candidate-type contact into an Actor (a hire / new persona-driver). Creates the actor, links contact.convertedActorId, and advances the contact to "on | contactId*:string, kind:"human" / "agent", sendWelcomeDm:boolean, welcomeBody:string, welcomePlatform:"twitter" / "linkedin" / "instagram" / "slack" / "discord" / "sms"
contacts.link_subject | POST mut | Link (or unlink, with subjectId=null) a contact to a Subject — for someone you both court (contact) and promote/post-as (subject). | id*:string, subjectId*:union
contacts.create_from_subject | POST mut | Create a CRM contact prefilled from an existing subject and link them. Use to move a relationship-style person (an influencer, partner, recruit) OUT of the subj | subjectId*:string, type:"influencer" / "partner" / "affiliate" / "press" / "candidate" / "vendor" / "fan" / "other"
```

## Files

```
files.list | GET | List uploaded files, optionally scoped to an owner (subject, mission, etc.). | ownerType:string, ownerId:string, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
files.get | GET | Get one file row by id. | id*:string
files.update | PATCH mut | Rename a file or reassign its owner. | id*:string, patch*:object
files.upload_url | POST mut | LLM-callable upload. Either pass bodyBase64 with the bytes inline, OR pass a `url` to fetch server-side. The agent uses this when generating an image, exporting | name*:string, contentType:string, bodyBase64:string, url:string, ownerType:string, ownerId:string
files.delete | DELETE mut | Delete a file from blob storage and remove its database row. | id*:string
files.ingest_into_knowledge | POST mut | Convert an uploaded file into a knowledge source. Creates a knowledge_sources row pointing at the file's URL and queues the ingest pipeline. | id*:string, subjectId*:string, missionId:string, type:"github" / "url" / "rss" / "social-profile" / "pdf" / "document" / "transcript" / "video" / "audio", name:string
files.attach_link | POST mut | Attach a URL to an owner without uploading the bytes. | url*:string, name:string, contentType:string, ownerType*:string, ownerId*:string
tickets.attachments.list | GET | Files attached to a ticket. | ticketId*:string
```

## Skills (site playbooks)

```
skills.list | GET | List installed skills (Anthropic-compatible). Filter by scope, status, project, or mission. | scope:"workspace" / "project" / "mission" / "actor", status:"draft" / "published" / "archived", projectId:string, missionId:string, actorId:string, limit:integer, offset:integer, orderBy:string, orderDir:"asc" / "desc", q:string
skills.get | GET | Get a skill by slug or id — returns the full body + files. | slug*:string
skills.create | POST mut | Author a new skill (markdown body + frontmatter + optional files). | slug*:string, name*:string, description*:string, body:string, frontmatter:object, allowedTools:string[], dependsOn:string[], triggers:string[], scope:"workspace" / "project" / "mission" / "actor", projectId:union, missionId:union, actorId:union, status:"draft" / "published" / "archived", license:union, source:"manual" / "imported" / "anthropic-official" / "community" / "agent-authored" / "extension", providingExtensionId:union, createdBy:union, files:object[]
skills.import | POST mut | Import a skill from pasted SKILL.md (ClawHub Phase 0 — manual paste, no registry). | skillMd*:string (Full SKILL.md contents (YAML frontmatter + markdown body).), slug:string (Override slug; defaults to frontmatter `name` or a slugified), files:object[]
skills.catalog.search | GET | Search the live + curated external skills registry. | q:string, limit:integer
skills.clawhub.search | GET | Search or browse the ClawHub public registry (proxied). | q:string, limit:integer, sort:string
skills.clawhub.preview | GET | Preview a ClawHub skill before install (metadata + file list). | slug*:string
skills.clawhub.import | POST mut | Import a skill from ClawHub into this workspace. | slug*:string, publish:boolean
skills.export | GET | Export a skill as SKILL.md + bundled files (ClawHub publish-back). | id*:string
skills.clawhub.check_updates | GET | Check whether an imported ClawHub skill has a newer registry version. | id*:string
skills.run | POST mut | Run an imported skill in the cloud sandbox (instruction-only MVP). | skillId*:string, input:object
skills.run_get | GET | Get a cloud skill run record. | id*:string
skills.runs.list | GET | List recent cloud runs for a skill. | skillId*:string, limit:integer
skills.attach | POST mut | Attach a skill to a mission, project, actor, or workflow. | id*:string, missionId:union, workflowId:union, actorId:union, projectId:union
skills.update | PATCH mut | Update a skill (creates a new version row if body or frontmatter changes). | id*:string, patch*:object, notes:string
skills.publish | POST mut | Move a skill from draft → published so it's eligible for runtime retrieval. | id*:string
skills.delete | DELETE mut | Delete a skill (and cascade its versions / files / invocations). | id*:string
```

## Work (generic creator)

```
work.create | POST mut | Universal "create a work item" — routes to tickets.create, content.drafts.generate, or other creators based on `kind`. Prefer this over the atomic creators when | kind*:string, title:string, description:string, missionId:string, subjectId:string, projectId:string, personaSubjectId:string, priority:"low" / "normal" / "high" / "urgent", platform:string, payload:object, pillarId:string, topic:string
```

