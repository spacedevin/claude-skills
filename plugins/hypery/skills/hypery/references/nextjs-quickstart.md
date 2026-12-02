# Next.js / React quickstart

Sign-in with OAuth + PKCE through `HyperyProvider`, a team picker, and streaming chat, all from the browser. No API routes are needed.

## 1. Install

```bash
npm install @hyperyai/sdk@3.4.0
```

Peer dependencies: `react` and `react-dom` 18 or 19. Import the stylesheet once (components are prefixed `hy:`, no global reset, Tailwind not required).

## 2. Environment

The SDK reads **no** environment variable for the client ID: you pass it in `config.clientId`, so the variable name is your choice. The SDK README and some docs pages use `NEXT_PUBLIC_OAUTH_CLIENT_ID`; the checkout docs use `NEXT_PUBLIC_HYPERY_CLIENT_ID`. Pick one and use it everywhere. This guide uses `NEXT_PUBLIC_HYPERY_CLIENT_ID`. The only variable the SDK reads itself is `NEXT_PUBLIC_GATEWAY_URL`, as a fallback for hooks used without a provider `gatewayUrl`.

`.env.local` (the user fills in their own value; don't read or print it):

```bash
NEXT_PUBLIC_HYPERY_CLIENT_ID=YOUR_CLIENT_ID
NEXT_PUBLIC_HYPERY_REDIRECT_URI=http://localhost:3000/callback
```

Register `http://localhost:3000/callback` on the app exactly (localhost matches including the port), plus your production `https://…/callback`.

## 3. Provider

`app/providers.tsx`:

```tsx
'use client';
import { HyperyProvider, HyperyModals } from '@hyperyai/sdk';
import '@hyperyai/sdk/styles.css';

const config = {
  clientId: process.env.NEXT_PUBLIC_HYPERY_CLIENT_ID!,
  redirectUri: process.env.NEXT_PUBLIC_HYPERY_REDIRECT_URI!,
  gatewayUrl: 'https://hypery.ai',
  // Default scopes include `write`; ask only for what you use.
  scopes: ['read', 'ai:chat', 'ai:models', 'billing:read'],
  interactionMode: 'auto' as const,   // popup on desktop, redirect on mobile / blocked popups
};

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <HyperyProvider config={config}>
      {children}
      <HyperyModals />   {/* opens the re-auth and add-funds dialogs on 401 / 402 / 429 */}
    </HyperyProvider>
  );
}
```

Wrap `app/layout.tsx`'s body in `<Providers>`.

## 4. Callback page

The provider handles the callback wherever it is mounted: when the URL has `?code=`, it checks `state`, exchanges the code with the stored PKCE verifier, loads the user and strips the query. In popup mode the callback page posts the code to the opener and closes. So the callback route only has to render inside the provider and move on once signed in.

`app/callback/page.tsx`:

```tsx
'use client';
import { useAuth } from '@hyperyai/sdk';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function Callback() {
  const { isLoading, isAuthenticated, error } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!isLoading && isAuthenticated) router.replace('/');
  }, [isLoading, isAuthenticated, router]);
  if (error) return <p>Sign-in failed: {error}</p>;
  return <p>Signing you in…</p>;
}
```

For popup mode, `redirectUri` must be on the same origin as the app.

## 5. Header with sign-in and a team picker

```tsx
'use client';
import { SignedIn, SignedOut, SignIn, UserButton, useMemberships } from '@hyperyai/sdk';
import { useEffect, useState } from 'react';

export function useTeam() {
  const { data } = useMemberships();
  const [teamId, setTeamId] = useState<string | null>(null);
  useEffect(() => {
    if (!teamId && data) setTeamId(data.activeOrganizationId ?? data.memberships.find(m => m.team.isPersonal)?.team.id ?? null);
  }, [data, teamId]);
  return { teams: data?.memberships.map(m => m.team) ?? [], teamId, setTeamId };
}

export function Header({ team }: { team: ReturnType<typeof useTeam> }) {
  return (
    <header>
      <SignedIn>
        <select value={team.teamId ?? ''} onChange={e => team.setTeamId(e.target.value)}>
          {team.teams.map(t => <option key={t.id} value={t.id}>{t.isPersonal ? 'Personal' : t.name}</option>)}
        </select>
        <UserButton showUserInfo />
      </SignedIn>
      <SignedOut><SignIn /></SignedOut>
    </header>
  );
}
```

`WorkspaceSwitcher` is a ready-made team/workspace switcher; it stores the active team on the server-side OAuth session (`setActiveWorkspace`). Either way, send the team in the header on AI calls.

## 6. Streaming chat from the browser

```tsx
'use client';
import { useAuth, consumeSSEStream } from '@hyperyai/sdk';

export function useChat(teamId: string | null) {
  const { authenticatedFetch, gatewayUrl } = useAuth();
  return async (messages: { role: string; content: string }[], onDelta: (t: string) => void) => {
    const res = await authenticatedFetch(`${gatewayUrl}/api/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json',
                 ...(teamId && { 'x-hypery-active-organization-id': teamId }) },
      body: JSON.stringify({ model: 'openai/gpt-4o-mini', stream: true, messages }),
    });
    if (!res.ok) return; // 401/402/429 already drove <HyperyModals>
    await consumeSSEStream(res.body, {
      onData: d => { if (d !== '[DONE]') onDelta(JSON.parse(d).choices?.[0]?.delta?.content ?? ''); },
      onError: e => console.error(e.code, e.message),
    });
  };
}
```

`authenticatedFetch` injects the bearer token, retries once after a silent refresh on 401, and sets `restriction` on 402/429 so `<HyperyModals>` opens the right dialog. It does not add the team header.

## 7. Model picker

```ts
const r = await fetch('https://hypery.ai/api/v1/models?category=chat&limit=1000');
const { data } = await r.json(); // [{ id, name, owned_by, pricing_tier, capabilities: { function_calling, vision, reasoning }, context_length }]
```

## 8. Credits in the toolbar

```tsx
import { useWallet } from '@hyperyai/sdk';
const { wallet } = useWallet();
// wallet.mode === 'vag_passthrough' → pay-per-use on a card, balance reads 0: hide it.
// else show (wallet.balance.current / 100).toFixed(2) dollars; wallet.lowBalance.isLow → nudge.
```

`useWallet` reads `/api/wallet/state` without a team header, so it shows the token's resolved team. For a per-team balance with your own picker, fetch `/api/wallet/state` with the header yourself.

## Server-side calls (optional)

If you need a Next.js route handler to call Hypery for the user, forward the user's access token from the client (`getAccessToken()`) in a header and call the same endpoints. Don't put a personal API key in a server route of a multi-user app: it bills your team for everyone.
