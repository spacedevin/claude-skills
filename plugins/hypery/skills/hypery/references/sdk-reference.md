# @hyperyai/sdk reference

Latest on npm: **3.4.0** (`npm view @hyperyai/sdk version`). Signatures below are from the published 3.2.x type declarations; 3.4.0 keeps the same entry points (`.`, `./agents`, `./agents/node`, `./agents/react`, `./testing`, `./styles.css`). Check `node_modules/@hyperyai/sdk/dist/*.d.ts` in the project if something doesn't match.

```bash
npm install @hyperyai/sdk@3.4.0
```

| Entry | For |
|---|---|
| `@hyperyai/sdk` | React: provider, hooks, components, OAuth helpers, error parsing, SSE helpers |
| `@hyperyai/sdk/styles.css` | Component styles (prefixed `hy:`, theme with `--hy-*` variables) |
| `@hyperyai/sdk/agents` | Agent loop, subagents, orchestration, `createHyperyModel`, `indexedDbStore`. No dependencies; works in browsers, Node, Deno, artifacts |
| `@hyperyai/sdk/agents/node` | Node stores for agent sessions |
| `@hyperyai/sdk/agents/react` | React bindings for the agent runtime |
| `@hyperyai/sdk/testing` | `HyperyTestProvider` for tests and Storybook |

## Provider

```ts
<HyperyProvider config={HyperyAuthConfig}>…</HyperyProvider>

interface HyperyAuthConfig {
  clientId: string;                 // your app's public client ID
  redirectUri: string;              // registered exactly (loopback IPs: any port)
  gatewayUrl: string;               // 'https://hypery.ai'
  scopes?: string[];                // default ['read','write','ai:chat','ai:completions','ai:models','ai:images','billing:read']
                                    // add 'billing:charge' for checkout; prefer a minimal list
  storage?: 'localStorage' | 'sessionStorage' | 'memory';   // default localStorage
  interactionMode?: 'auto' | 'popup' | 'redirect';          // default auto
  onUnauthorized?: () => void;      // 401 after one silent refresh
  onRestricted?: (error: ParsedError) => void;               // 402 / 429
  postLogoutRedirect?: string | false | null | (() => string | false | null | void); // default '/'
}
```

The provider exchanges `?code=` on whatever page it is mounted on (it verifies `state` first), so a callback route only needs to render inside it.

## Auth hooks

```ts
const auth = useAuth();      // alias of useHyperyAuth()
auth.user                    // { id, email, name, image? } | null
auth.isAuthenticated, auth.isLoading, auth.error
auth.login(opts?)            // redirect; opts { provider?: 'google'|'github', hideProviders?: ('apple'|'google'|'github')[] }
auth.loginPopup(opts?)       // → { ok, blocked, cancelled }
auth.signUp?.()              // login with prompt=select_account
auth.logout()                // revoke, clear, navigate per postLogoutRedirect
auth.getAccessToken(forceRefresh?)   // single-flight refresh
auth.authenticatedFetch(input, init) // bearer + 401 retry + restriction state (does NOT add the team header)
auth.restriction, auth.clearRestriction(), auth.authRequired, auth.clearAuthRequired()
auth.clientId, auth.gatewayUrl, auth.redirectUri, auth.interactionMode

const { user, isLoading } = useUser();
```

## Teams and workspaces

```ts
const { data, isLoading, error, reload } = useMemberships({ gatewayUrl? });
// data: { activeOrganizationId, activeWorkspaceId, memberships: [{ team: { id, name, slug, isPersonal, role }, workspaces: [...] }] }
const { active } = useActiveWorkspace();   // { teamId, teamName, workspaceId, workspaceName, role } | null
await setActiveWorkspace({ teamId, workspaceId, getAccessToken, gatewayUrl });  // stored on the OAuth session
<WorkspaceSwitcher />
```

Roles: `owner | admin | developer | viewer`.

## Wallet and checkout

```ts
const { wallet, isLoading, error, reload, addFunds, addPaymentMethod } = useWallet({ gatewayUrl? });
// wallet: { mode: 'metered'|'prepaid'|'vag_passthrough', balance: { current, reserved, monthlySpent, monthlyLimit },
//           paymentMethod: { exists, last4?, brand? }, autoTopUp, lowBalance: { isLow, threshold, current },
//           topupTiers: [{ name, usdAmount, credits, bonus, popular? }], settingsUrls: { billing, topup, addPaymentMethod } }

const { checkout, status, isRunning, error, lastResult } = useCheckout();
await checkout({ kind: 'purchase', appId, amountCents, description?, idempotencyKey? });
await checkout({ kind: 'topup', usdAmount: 20 });
await checkout({ kind: 'subscription', planId, interval?: 'month'|'year', teamId? });

const sub = useAppSubscription(appId, { teamId? });
// sub.plans, sub.activeSubscription, sub.isSubscribed, sub.remainingCreditUsd, sub.subscribe(planId, opts?),
// sub.cancel(id?), sub.resume(id?), sub.switchInterval(id | undefined, 'month'|'year'), sub.refresh()

<BuyButton appId amountCents description? label? requireConfirmation? onSuccess? onError? branding? />
<SubscribeButton planId priceCents? interval? teamId? label? requireConfirmation? onSuccess? onError? branding? />
planPriceCents(plan, interval)   // price for an interval, or null
```

`appId` here is the app's **internal id** (the 24-character id in its dashboard URL, `/settings/<team>/apps/<id>`), not the client ID, and a token can only buy for its own app. Both buttons ask for a confirming second click by default. See `billing-and-errors.md`.

## Components

`SignIn`, `SignUp`, `SignInForm`, `AuthButton`, `AuthModal`, `ModernAuthForm`, `UserButton` (`showUserInfo`), `UserProfile`, `SignedIn`, `SignedOut`, `RedirectToSignIn`, `Protect`, `WorkspaceSwitcher`, `BuyButton`, `SubscribeButton`, `HyperyModals` (auto-opens re-auth and funds dialogs from `authenticatedFetch` state), `RestrictionModal`, `SpendingLimitAlert`, `InsufficientCreditsAlert`, `ErrorBoundary`, `NativeSignInDialog` (Sign in with Apple in native shells).

`BrandingConfig`: `{ logo?, appName?, primaryColor? }`.

## Low-level OAuth (no React)

```ts
import { getAuthorizationUrl, exchangeCodeForToken, refreshAccessToken, getUserInfo, TokenStorage } from '@hyperyai/sdk';

const url = await getAuthorizationUrl({ clientId, redirectUri, gatewayUrl, scopes, storage: 'sessionStorage' });
// → https://hypery.ai/api/oauth/authorize?client_id&response_type=code&redirect_uri&scope&code_challenge&code_challenge_method=S256&state
const tokens = await exchangeCodeForToken(code, { clientId, redirectUri, gatewayUrl, storage, state });
// → { accessToken, refreshToken, expiresIn, tokenType }
const fresh = await refreshAccessToken(tokens.refreshToken, { clientId, gatewayUrl });
const user = await getUserInfo(tokens.accessToken, gatewayUrl);   // GET /api/user/me
```

The SDK has no device-flow helper; use the two requests in `static-device-flow.md`.

## Errors and streaming

```ts
import { parseError, isInsufficientCreditsError, isSpendingLimitError, isPaymentMethodRequiredError,
         isPaymentDeclinedError, isAuthError, isPermissionDeniedError, isRateLimitError, isBillingRestriction,
         formatTimeUntilReset, consumeSSEStream, parseSSEFrame, parseSSEError } from '@hyperyai/sdk';

const parsed = parseError(await res.json());   // ParsedError { code, message, status?, isAuth, isInsufficientCredits, … , data }
await consumeSSEStream(res.body, { onData: (d) => …, onError: (e: ParsedError) => …, onDone: () => … });
```

`onData` gets each `data:` payload (the `[DONE]` sentinel is skipped). A failure after the stream starts arrives as an `event: error` frame and goes to `onError`, classified the same way as a non-streaming error.

## Testing

```tsx
import { HyperyTestProvider } from '@hyperyai/sdk/testing';
<HyperyTestProvider user={{ id: 'u_1', name: 'Ada Lovelace', email: '' }}><UserButton showUserInfo /></HyperyTestProvider>
```

Every `useHyperyAuth()` field can be passed as a prop; methods default to no-ops.
