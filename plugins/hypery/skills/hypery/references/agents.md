# Agents: `@hyperyai/sdk/agents`

One dependency-free agent core for browsers, Node, Deno and Claude artifacts: a tool-calling loop, subagents the main agent can spawn / message / stop, and orchestration skills that pick a model per role.

```js
// bundler / Node
import { createHyperyModel, runAgentLoop } from '@hyperyai/sdk/agents';
// no build step (static page, artifact)
import { createHyperyModel, runAgentLoop } from 'https://cdn.jsdelivr.net/npm/@hyperyai/sdk@3.4.0/dist/agents/index.js/+esm';
```

In a Claude artifact, pin a version published at least two weeks before today.

## createHyperyModel

```ts
const callModel = createHyperyModel({
  gatewayUrl: 'https://hypery.ai',
  token: () => getAccessToken(),        // value or (async) function
  model: () => selectedModelId,         // value or function
  team: () => teamId,                   // sends x-hypery-active-organization-id
  paymentSource: 'credits',             // optional: x-hypery-payment-source (never charge a card)
  fetch: myFetch,                       // optional: e.g. curlFetch in an installed desktop app
  maxTokens, temperature, effort,       // optional; effort: none|minimal|low|medium|high|xhigh
  idleTimeoutMs,                        // default 180000 (stream stall)
  maxRequestBytes,                      // default 4400000
});
// CallModel = (messages, toolSpecs, hooks, signal?, request?) => Promise<{ text, reasoning?, toolCalls: [{ id, name, arguments }] }>
```

It always streams and calls hooks `onTextDelta`, `onReasoningDelta`, `onToolProgress`. Failures reject with an `AgentModelError` `{ name: 'AgentModelError', message, code, status }`; test with `isAgentModelError(err)` and branch on `err.status`: **401** refresh the token and retry, **402** the team can't pay (offer the team picker or billing page), **429** back off. The `code` carries Hypery's codes (`UNAUTHENTICATED`, `INSUFFICIENT_CREDITS`, `SPENDING_LIMIT_EXCEEDED`, …).

## runAgentLoop

```ts
const outcome = await runAgentLoop({
  messages,                             // ChatMessage[]: { role, content, tool_calls?, tool_call_id? }
  tools,                                // LoopTool[]: { spec: { type:'function', function:{ name, description, parameters } }, readOnly?, acts? }
  callModel,
  execTool: async (call) => ToolRun,    // call: { id, name, argsText }
  hooks: { onTextDelta, onReasoningDelta, onToolStart, onToolEnd, onRoundEnd, onAssistantStart, onNudge },
  signal,                               // { aborted } (an AbortSignal works)
  maxRounds, maxParallel, maxResultChars,
  requireAction,                        // nudge the model to act instead of only talking
  context: { keepImageTurns, maxRequestChars, compact },
  checkpoint: (cp) => save(cp),         // resumable runs
  drainNotifications,                   // messages from subagents to inject
  advise, route,                        // from an orchestration
});
// → { messages, text, rounds, exhausted, stopped, acted }
```

A `ToolRun` is `{ id, name, argsText, ok, summary, content, images?, acted? }`. Read-only tools run in parallel; tools that change things run in order.

### An image tool any chat model can use

```js
const imageTool = { readOnly: true, spec: { type: 'function', function: {
  name: 'generate_image',
  description: 'Create one image and show it to the user. Call several times in one turn for several images.',
  parameters: { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] } } } };

async function runImageTool(call) {
  const { prompt } = JSON.parse(call.argsText || '{}');
  const r = await fetch('https://hypery.ai/api/v1/chat/completions', { method: 'POST',
    headers: { Authorization: `Bearer ${await getAccessToken()}`, 'Content-Type': 'application/json',
               'x-hypery-active-organization-id': teamId },
    body: JSON.stringify({ model: 'google/gemini-3.1-flash-image', stream: false, modalities: ['image', 'text'],
                           messages: [{ role: 'user', content: prompt }] }) });
  if (!r.ok) return { id: call.id, name: call.name, argsText: call.argsText, ok: false, summary: `HTTP ${r.status}`, content: await r.text() };
  const urls = ((await r.json()).choices?.[0]?.message?.images ?? []).map((i) => i.image_url.url);
  showImages(urls);
  return { id: call.id, name: call.name, argsText: call.argsText, ok: urls.length > 0,
           summary: `${urls.length} image(s)`, content: urls.length ? 'Shown to the user.' : 'No image returned.', images: urls };
}
```

## Subagents

```js
import { createAgentRuntime, orchestrationTools, execOrchestrationTool, BUILTIN_PROFILES,
         ORCHESTRATOR_GUIDANCE, indexedDbStore, sessionStore } from '@hyperyai/sdk/agents';

const helpers = BUILTIN_PROFILES.filter((p) => p.readOnly);   // built-ins: planner, explorer, builder, reviewer
const runtime = createAgentRuntime({
  callModel,
  profiles: () => helpers,                                    // AgentProfile: { id, description, instructions, tools, readOnly?, model?, maxRounds?, background? }
  childModel: (ctx) => orch?.childModel(ctx.profile.model) ?? null,
  childTools: () => [imageTool],
  execChildTool: (call) => runImageTool(call),
  childSystemPrompt: (ctx) => ctx.profile.instructions,
  store: sessionStore(indexedDbStore('my-app')),               // optional: sessions survive reloads
});

await runAgentLoop({
  messages: [{ role: 'system', content: `${SYSTEM}\n\n${ORCHESTRATOR_GUIDANCE}` }, ...history],
  tools: [imageTool, ...orchestrationTools(runtime, helpers)],
  callModel,
  execTool: (c) => (c.name === 'generate_image' ? runImageTool(c) : execOrchestrationTool(runtime, c)),
  drainNotifications: () => runtime.drainParentNotifications(),
  hooks: { onTextDelta: render },
});
```

`AgentRuntime` also has `list()`, `get(id)`, `spawn(req)`, `message(id, text)`, `wait(id)`, `stop(id)`, `stopAll()`, `subscribe(fn)`.

## Orchestration skills

An orchestration skill is a SKILL.md-style text with `kind: orchestration` frontmatter. It names a model per **role** and gives the lead agent guidance. Parse with `parseOrchestrationSkill(text)` (returns `null` if `kind` isn't `orchestration`), pick one per request with `chooseOrchestrationSkill(callModel, skills, task, mode)`, and wrap the model with `createOrchestration(callModel, { mode, skill })`.

```markdown
---
name: auto-light
kind: orchestration
description: Everyday requests. The picked chat model leads; read-only helpers run on a fast model.
modes: auto
swarm: anthropic/claude-haiku-5.5
swarm_effort: low
max_concurrent: 3
---
Do small requests yourself. For several images, call generate_image once per image in the same turn.
```

```markdown
---
name: ultra-deep-work
kind: orchestration
description: Hard, multi-step work. A strong model leads and a stronger one reviews the plan and the result.
modes: ultra
lead: anthropic/claude-sonnet-5.5
advisor: anthropic/claude-opus-5.5
advisor_effort: high
advisor_triggers: plan, done
advisor_max_calls: 2
swarm: anthropic/claude-haiku-5.5
swarm_fallback: openai/gpt-5-mini
max_concurrent: 4
---
Plan first, split independent research to helpers, and check the result before answering.
```

Frontmatter keys (one `key: value` per line, lists comma-separated):

| Key | Meaning |
|---|---|
| `name`, `description` | identity; the description is what `chooseOrchestrationSkill` reads |
| `kind` | must be `orchestration` |
| `modes` | which modes it serves: `auto`, `ultra` |
| `lead`, `swarm`, `advisor`, `router` | model per role (lead = main agent, swarm = helpers, advisor = reviewer at triggers, router = cheap pre-classifier) |
| `<role>_effort` | `none … xhigh` |
| `<role>_fallback` | comma list of models to try if the first isn't in the catalog |
| `advisor_triggers`, `advisor_max_calls` | when (`plan`, `done`, `error` = same error repeated, `ask`) and how often the advisor is consulted |
| `router_threshold` | router confidence cut-off |
| `max_concurrent` | parallel helpers |
| body | guidance appended to the lead's system prompt (`orch.guidance`) |

```js
const SKILLS = [AUTO_MD, ULTRA_MD].map(parseOrchestrationSkill).filter(Boolean);
const skill = mode === 'off' ? null : await chooseOrchestrationSkill(callModel, SKILLS, task, mode);
const orch = createOrchestration(callModel, { mode, skill });    // mode: off | auto | ultra
await runAgentLoop({ …, callModel: orch.callModel, advise: orch.advise, route: orch.route,
  messages: [{ role: 'system', content: `${SYSTEM}\n\n${ORCHESTRATOR_GUIDANCE}\n\n${orch.guidance}` }, ...history] });
```

Helpers get their role's model through `orch.childModel(profile.model)` in `childModel`. Check model ids against the live catalog (`/api/v1/models?category=chat&limit=1000`) before shipping a skill.
