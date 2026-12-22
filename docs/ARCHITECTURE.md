# Code architecture

Dependencies point inward: `app / features / components` → `application` → `domain`. `infrastructure` implements the ports that `application` defines.

| Layer | Path | May import | Contents |
|---|---|---|---|
| Domain | `src/domain/*` | itself, `@/types`, `@/lib/result` | Pure TypeScript: rules, state transitions, planning functions. No React, Next or Supabase. |
| Application | `src/application/*` | domain, `@/lib/result` | Use-cases (`recordThrow`, `undoLastThrow`, …) and the ports (repository interfaces) they need. Return `Result<T>`. |
| Infrastructure | `src/infrastructure/*` | anything below it | Supabase repositories, row↔domain mappers, and the composition of use-case dependencies (`createMatchDeps`). |
| Server actions / routes | `src/app/**/actions.ts`, `page.tsx` | all | Thin adapters: authenticate, call a use-case, optionally revalidate static entity paths, map `Result` to client response. |
| UI | `src/features/*`, `src/components/*` | domain, hooks, server actions | `use*` hooks hold state and handlers; components render. UI never imports `@/infrastructure/*`. |

ESLint (`no-restricted-imports` in `.eslintrc.json`) enforces the domain, application and UI rules.

## Adding a feature
1. Model the rule as a pure function in `src/domain/<feature>` and unit-test it.
2. Define the storage it needs as an interface in `src/application/<feature>/ports.ts`.
3. Write the use-case against those ports; test it with in-memory fakes (see `match-use-cases.test.ts`).
4. Implement the ports in `src/infrastructure/supabase`.
5. Add a thin server action and a `use<Feature>` hook; keep components presentational.

## Reference slice
Match scoring is the reference implementation: `domain/match/scoring.ts` → `application/match/*` → `infrastructure/supabase/match-repositories.ts` → `app/match/actions.ts` → `features/match-scorer/*`.

## Navigation & Terminal Flows
When navigating away from completed one-way processes (tournament creation, settings submission, hardware pairing, match finalization, entity deletion), the transition must always prune the intermediate setup state from browser history using `router.replace()`, `redirect(url, RedirectType.replace)`, or `<Link replace>`. Users navigating back must never land on completed forms, paired terminals, finished matches, or deleted entities.

## Native Zero-Latency Optimism & Server Action Invariants
Dartify is designed to feel indistinguishable from a native desktop/mobile app:

1. **Optimistic Updates First**:
   Every state mutation (add, edit, reorder, delete, move to trash, restore) must update client React state synchronously with 0ms latency. Server actions are dispatched strictly in the background. On network or business logic failure, the local state is rolled back and an error notice is displayed.
2. **Server Action `revalidatePath` Rules**:
   - **Never call `revalidatePath` on dynamic authenticated pages** (e.g. `/dashboard`, `/player`, `/settings`) inside Server Actions for mutations already handled optimistically. In Next.js App Router, calling `revalidatePath(currentPath)` inside a Server Action forces Next.js to stream a revalidated RSC flight payload for the current route, resulting in an artificial delayed (~1s) background page re-fetch and micro-stutter that resets component filter state and tabs. Dynamic authenticated pages already query the database directly on initial load.
   - **Targeted Revalidation Only**: `revalidatePath` should only be called for static or cached public entity pages (such as `/tv/[id]`, `/match/[id]`, `/tournaments/[slug]`).
3. **No Brute-Force Page Reloads**:
   Never use `window.location.reload()`, `window.location.assign()`, or direct `window.location.href = ...` assignments in normal application workflows. Fatal error boundaries (such as TV display crash recovery) are the sole exception. Always use client-side router navigation (`router.replace` or `router.push`).
4. **Refresh-Free Polling & BFCache Sync**:
   Background intervals and BFCache/visibility restoration hooks (`usePageRestorationSync`) must NEVER execute `router.refresh()`. Periodic sync or tab-focus reconciliation must query lightweight background endpoints or leverage Supabase Realtime listeners, keeping the screen calm and flicker-free.
   Polls that back up a Realtime subscription must use `useRealtimeFallbackPoll`, which runs every 20s while the channel is connected and every 3.5s only while it is down.
5. **Parent-Child Controller Parity**:
   When child components provide optimistic callbacks (`onLeagueDeleted`, `onTournamentDeleted`, `onRestored`), parent dashboard containers must implement and pass them to maintain synchronization of badges, tab counters, and collections without relying on server roundtrips.

## Still to migrate
All Supabase access from the UI goes through `@/lib/supabase/realtime` helpers or server actions, and pages read data through `infrastructure/supabase/read-models` (all lint-enforced). Row types live in `@/types/rows`. `src/components` holds only shared presentational UI; tournament-specific screens live in `src/features`.

## Commands
`npm test` (Vitest), `npm run typecheck`, `npm run lint`.
