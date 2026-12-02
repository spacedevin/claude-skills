# Organizing work in Nihmbus

## The model
```
Workspace
├─ Subjects      what you promote: a product, a person, a brand
│   └─ Missions  campaigns for a subject (goal, platforms, dates, voice)
│       └─ Project (1:1, created by missions.ensure_project)
├─ Projects      containers for tickets (also standalone: kind "campaign" shows on the timeline)
│   └─ Tickets   tasks, bugs, docs, ideas, content-drafts, decisions
├─ Documents     markdown pages, optionally attached to a project
├─ Instructions  standing guidance the Nihmbus agent reads (global / project / mission / actor)
├─ Contacts      the CRM: people you engage with (press, partners, influencers)
└─ Calendar      events + scheduled drafts + due tickets + mission milestones
```

## Set up a campaign
1. Find or create the subject: `subjects.list {q}`, then `subjects.create {name, headline, description, links:[{label,url}]}`.
2. Find or create the mission: `missions.list {subjectId}`, then `missions.create {name, subjectId, platforms:["twitter","linkedin","devto"], startDate, endDate}`.
3. `missions.ensure_project {missionId}` returns the mission's project, creating it if needed.
4. Add standing guidance with `instructions.upsert {title:"Voice", content:"…", scope:"mission", missionId}`. Write one instruction per topic: voice, banned phrases, posting windows, link policy.
5. Write the brief as a doc: `documents.create {title:"<Campaign> plan", content:"# …", projectId}`.
6. Create tickets: drafts (see SKILL.md) and tasks for steps a human must do.

## Ticket hygiene
Every ticket you create needs:
- **projectId**: without it, the ticket doesn't show where people review.
- **assigneeIds**: the person who reviews or does it. Copy it from sibling tickets, or ask.
- **labels**: use a campaign label (e.g. `launch-dec`) plus a channel label (`platform:twitter`, `platform:devto`, `article`, `thread`). Reuse existing labels before inventing new ones.
- **dueDate**: an ISO time. For drafts it's the intended post time; for tasks, the deadline.
- **A clear title**: `<Channel>: <hook>` for drafts, an imperative verb for tasks.

Batch the follow-up updates. For example, after `posts.create_thread`, send one `tickets.update` per part in a single `/api/invoke/batch` call (at most 10 per batch).

Verify afterwards: `tickets.list {projectId, limit:50}` should show every new ticket with its labels and due date.

## Statuses
- **Tasks:** `open` → `in-progress` → `done` (or `blocked`). Use `tickets.set_status {id, status}`.
- **Content drafts:** `idea` → `draft` → `pending-review` → (human approves) `approved` or `scheduled` → `publishing` → `published`. Other states are `rejected`, `failed`, `paused`, and `ready-for-human` (the manual queue).

## Status reports
For questions like "what's going on with the launch?", answer from data:
- `calendar.events.list {from, to, projectId}` for the timeline.
- `tickets.list {projectId, openOnly:true}` for open work. Group it by status and assignee, and flag overdue items (`dueDate` in the past).
- `content.drafts.list {status:"failed"}` and `posts.list_manual_queue` for anything stuck.

## Contacts and outreach
- `contacts.create {name, handle, company, title, tags:["press"], stage:"prospect"}`. Move a contact along with `contacts.update {id, patch:{stage}}`.
- Draft outreach as tickets or docs linked to the contact. **Never send messages on the user's behalf.**
