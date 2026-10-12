# Code architecture

Dependencies point inward: `app / features / components` → `application` → `domain`. `infrastructure` implements the ports that `application` defines.

| Layer | Path | May import | Contents |
|---|---|---|---|
| Domain | `src/domain/*` | itself, `@/types`, `@/lib/result` | Pure TypeScript: rules, state transitions, planning functions. No React, Next or Supabase. |
| Application | `src/application/*` | domain, `@/lib/result` | Use-cases (`recordThrow`, `undoLastThrow`, …) and the ports (repository interfaces) they need. Return `Result<T>`. |
| Infrastructure | `src/infrastructure/*` | anything below it | Supabase repositories, row↔domain mappers, and the composition of use-case dependencies (`createMatchDeps`). |
| Server actions / routes | `src/app/**/actions.ts`, `page.tsx` | all | Thin adapters: authenticate, call a use-case, `revalidatePath`, map the `Result` to the client response. |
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

## Still to migrate
All Supabase access from the UI goes through `@/lib/supabase/realtime` helpers or server actions (lint-enforced). Row types live in `@/types/rows`. `src/components` still holds shared UI and a few tournament widgets (`TournamentBracket`, `BoardMonitor`, `TournamentStatusControls`, QR components) whose data/behaviour already lives in hooks under `src/features`; they may move into features when they grow.

## Commands
`npm test` (Vitest), `npm run typecheck`, `npm run lint`.
