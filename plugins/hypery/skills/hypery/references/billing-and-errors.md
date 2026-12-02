# Billing and errors

## Who pays

Every request bills **a team**, never a person.

| Credential | Team billed |
|---|---|
| OAuth token (a user in your app) | the user's selected team: `x-hypery-active-organization-id` header → the token's active team → personal team. The app developer pays nothing. |
| API key (`ak_…`) | the key owner's team, or a team in the header the owner belongs to |

- The header wins only if the user is an active member of that team; otherwise it's skipped silently. Validate against `GET /api/auth/list_memberships` and show the picker.
- A team linked to a billing parent is paid by the parent (`wallet.billedViaParent`).
- Silent claims never bill the app owner's own team; an explicit header naming it does (if the user is a member).
- `x-hypery-payment-source: credits` pays from credits and app grants only and never charges a card. Use it in App Store / Google Play builds, where digital goods must go through the store.

## Wallet modes

`GET /api/wallet/state` → `mode`:

| Mode | How usage is paid | What to show |
|---|---|---|
| `vag_passthrough` (default) | per use on the team's card through Stripe metering; no credit balance | **no balance** (it always reads 0); show "Add a payment method" when `paymentMethod.exists` is false |
| `metered` | credit wallet with a small buffer, refilled from the card | balance; card status |
| `prepaid` | credit wallet funded in advance; requests fail with `INSUFFICIENT_CREDITS` when empty | balance; top-up |

The mode is a platform setting, not something an app chooses. 100 credits = $1. `readiness.canSpend` and `readiness.setupUrl` say whether the team can pay right now and where to fix it. Billing pages: `https://hypery.ai/settings/<team-slug>/billing` (also `/billing/topup`, `/billing/setup`, `/billing/add-payment-method`, `/billing/limits`); the wallet response's `settingsUrls` has the exact paths.

App grants: plans can issue app-scoped credit grants to subscribers; usage of your app draws on them first.

## Errors

Envelope: `{ "error": { "code", "type", "message", …details } }`. OAuth endpoints use `{ "error": "<code>", "error_description" }`.

| HTTP | Code | Meaning | Do |
|---|---|---|---|
| 400 | `invalid_request` | bad body; `param` names the field | fix the request |
| 401 | `UNAUTHENTICATED` | token missing, expired or revoked | refresh once and retry; if still 401, sign in again |
| 402 | `INSUFFICIENT_CREDITS` (`available`, `required`) | prepaid team is out of credits | offer another team, or top up |
| 402 | `PAYMENT_METHOD_REQUIRED` | metered / passthrough team has no card | link to add a payment method |
| 402 | `PAYMENT_DECLINED` (`reason?`) | card declined | link to update the card |
| 403 | `PERMISSION_DENIED`, `INSUFFICIENT_SCOPE`, `insufficient_scope` | missing scope or role | don't re-auth; request the scope on the app and sign in again |
| 403 | `PINNED_TEAM_UNAVAILABLE` | delegated token bound to a team the user left | sign in again |
| 409 | `VERSION_CONFLICT` | config store write lost a race | re-fetch, merge, retry |
| 413 | `PAYLOAD_TOO_LARGE` | config value over 256 KB | split or keep it on the device |
| 429 | `SPENDING_LIMIT_EXCEEDED` (`limitType`, `limit`, `current`, `requested`, `resetsAt?`) | team spending limit | show when it resets; link to `/billing/limits` |
| 429 | `RATE_LIMITED` / `rate_limited` | too many requests | back off with jitter |

In React, `authenticatedFetch` + `<HyperyModals />` handles all of this: 401 opens re-auth, 402 opens "add a payment method" or a 1-click $10 / $25 / $50 top-up depending on mode, 429 spending limits get "Manage spending limits". Without React use `parseError(body)` and the `is*Error` guards. In the agents SDK, branch on `AgentModelError.status`.

## Selling: checkout components

Scope `billing:charge` on the app and in `config.scopes`.

```tsx
import { BuyButton, SubscribeButton, useAppSubscription, useCheckout, planPriceCents } from '@hyperyai/sdk';

// One-off purchase, credited to your app. appId = the app's internal id from its dashboard URL.
<BuyButton appId={APP_ID} amountCents={499} description="Pro pack" onSuccess={(r) => unlock(r)} />

// Subscription to one of your app's plans (create plans at /settings/<team>/apps/<id>/plans)
const { plans, isSubscribed, activeSubscription, cancel } = useAppSubscription(APP_ID, { teamId });
<SubscribeButton planId={plans[0]?.id} priceCents={planPriceCents(plans[0], 'month') ?? undefined} interval="month" teamId={teamId} />

// AI credit top-up for the user's team
const { checkout } = useCheckout();
await checkout({ kind: 'topup', usdAmount: 20 });
```

- The flow logs the user in if needed, charges, and adds a card when none is on file, as popups or redirects (`interactionMode`).
- Both buttons ask for a confirming second click by default (`requireConfirmation`); keep it, since the card is charged off-session.
- A token can only buy for its own app: `appId` must be the app the OAuth client belongs to.
- Subscriptions run on Hypery's hosted page, where the user picks team, card and monthly or yearly billing. Year→month switches apply at period end; month→year charges now.
- Unlock features from `useAppSubscription().isSubscribed` (fetched from Hypery), not from a flag the client stores itself.
- Test purchases only in an environment the user controls; never complete a real purchase for the user.
