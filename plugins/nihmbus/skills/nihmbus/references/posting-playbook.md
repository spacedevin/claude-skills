# Posting playbook

These are practical rules for drafting posts that get approved quickly and go out cleanly. If the user's workspace has mission instructions (`instructions.list {missionId}`), those come first.

## Universal
- **Lead with the payoff for the reader.** Say what they get, then how. Example: "Founders: level up your Claude Code skills with free, editable UI and motion graphics." Don't open with "We're excited to announce".
- **One idea per post.** Use a thread or an article for more.
- **Be concrete.** Use numbers, commands and short demos. Show a feature nobody else has, not a theme.
- **Write in the user's voice.** Copy tone, emoji use and casing from their recent published posts (`content.drafts.list {status:"published", limit:20}`).
- **Links.** Use one link, near the end. On X, a link in the first post lowers reach, so put it in the last part of a thread.
- **Media.** Posts with a video or image do much better. Attach the file to the draft (`files.upload_url`), and attach the files you made it from too.
- **Never promise something that isn't true yet.** Don't write "live on Product Hunt today" until it is. Hold those drafts and tell the user.
- **Timing.** Default to the audience's daytime, 8am–9pm in their main timezone. Keep two threads at least 2 hours apart, and don't put two posts for the same product on the same day unless asked. Before proposing times, look at `calendar.events.list` and avoid clashes.
- **Due dates, not schedules.** Give drafts a `dueDate` so they show on the calendar. Set `scheduledFor` only when the user says to schedule.

## X (platform `twitter`)
- 280 characters per post. Threads have 2–25 parts (`posts.create_thread`). Numbering (`1/`, `2/`) is optional, so match the user's style.
- Hook in part 1, one idea per part, link and call to action in the last part.
- To reply to your own published post, use `posts.create_thread` with `inReplyTo`. To reply under a draft that isn't published yet, use `tickets.set_reply_target`.
- Use 0–2 hashtags, at the end.

## LinkedIn (`linkedin`)
- 1,300–2,000 characters works well. Open with a short first line that stands alone, because only about 210 characters show before "see more".
- Write plain paragraphs with a blank line between them. Use few emoji and at most 3 hashtags.
- Professional framing: say what you learned and who it helps.

## dev.to (`devto`, `type: "article"`)
- Put the whole article in markdown in `payload.content` (and `description`). **The first line is the title.**
- Add up to 4 tags in `hashtags`, lowercase and without `#`, for example `["claude", "ai", "webdev", "tutorial"]`.
- Use a tutorial structure: what you'll build, prerequisites, numbered steps with code blocks, the result, and next steps.
- Put images in as markdown image links (`![alt](https://…)`), with public URLs.
- If the user already scheduled the article on dev.to itself, don't also post it from Nihmbus.

## Hashnode, Medium, other blogs
- Same as dev.to: `type: "article"`, markdown, title on the first line.
- Set `payload.post_url` to the site's "new post" page, so the general web agent knows where to start.

## Bluesky (`bluesky`), Threads (`threads`)
- 300 characters on Bluesky and 500 on Threads. Write a conversational tone, with no hashtag stuffing.

## Reddit (`reddit`)
- Name the subreddit in `payload.subreddit` and follow its rules: many ban self-promotion, or require a flair or a weekly thread.
- Lead with the problem and the value you're sharing. Disclose that you built it.
- These usually end up in the manual queue (`ready-for-human`).

## Hacker News (`hackernews`)
- Show HN title format: `Show HN: <Name> – <what it does, plainly>`. No marketing words, no emoji.
- Write a first comment: why you built it, how it works, what's next, and what feedback you want.
- These are manual by design. Draft them and let the user submit.

## Product Hunt (`producthunt`)
- Tagline of 60 characters or fewer, a description, the maker's first comment, and gallery assets.
- Launches are scheduled on Product Hunt itself. Track the launch kit as a task with a due date, and draft the X, LinkedIn and email announcements as separate drafts.

## TikTok, YouTube Shorts, Instagram Reels
- Video posts need the rendered file attached. The caption goes in `content`.
- Note the sound or music choice in the draft (a trending sound, unless the video is cut to its own track).
- Check the first frame: start in motion, never on a black card.

## Launch sequence template
For "announce X" campaigns, draft the set below and file every piece in the product's project with the same campaign label:
1. An X thread (main announcement, demo video attached), due on launch day.
2. A LinkedIn post, the same day or the next.
3. A dev.to tutorial article, launch day +1 or +2.
4. A short X post per highlight feature, spread over the following week.
5. Hacker News and Reddit drafts as manual-queue items, if they fit.
6. A task for each external step that the user must do (for example, submitting to Product Hunt).
