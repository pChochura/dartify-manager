# Dartify Engineering & Design Guardrails

These guidelines are strictly enforced for all code modifications in Dartify. Refer to `docs/DESIGN_SYSTEM.md`, `Design.md` and `docs/ARCHITECTURE.md` as primary sources of truth. **Section 0 (Design System Compliance) applies to every UI change.**

---

## 0. MANDATORY: Design System Compliance for ANY UI Change

**This section overrides convenience.** Any change that adds, edits, or removes UI (anything under `src/app`, `src/features`, `src/components`, plus JSX, Tailwind classes, or `messages/*.json` strings shown to users) MUST follow the Dartify design system. "It looks fine" is not a justification for deviating.

### 0.1 Sources of truth (read BEFORE editing UI)
1. `docs/DESIGN_SYSTEM.md` — component specification (tokens, overlays, menus, forms, buttons, badges). Overrides ad-hoc styling anywhere in `src/`.
2. `Design.md` — product/visual foundations, surfaces, typography, layout.
3. `docs/PLAYER_MOBILE_DESIGN_SYSTEM.md` — required for player join and scorer (mobile) screens.
4. `.agents/skills/component-consistency-audit/SKILL.md` and its `references/` — MUST be read and followed when creating, reviewing, or refactoring UI.
5. `docs/ARCHITECTURE.md` — where UI code belongs.

If these documents conflict with your instinct, the documents win. If they conflict with each other or are silent, ask the user rather than inventing a pattern.

### 0.2 Non-negotiable rules
- **Reuse before you build.** Use the shared primitives in `src/components/ui/` (`Button`, `IconButton`, `Dialog*`, `Sheet`, `Tabs`, `SegmentedControl`, `Select`, `Input`, `Field`, `Checkbox`, `Badge`, `Card`, `MoreMenu`, `DropdownMenu`, `Tooltip`, `Counter`, `DateTimePicker`, ...) and shared patterns in `src/components/` (`StatusBadge`, `TournamentCard`, `EmptyState`, `InlineNotice`, ...). Check these directories first.
- **Never hand-roll** a primitive that already exists: no raw `<button>` styled as a button, no custom `fixed inset-0` modal shells, no custom dropdowns, tabs, toggles, badges, or checkboxes, no `MoreHorizontal` menus (use `MoreMenu`).
- **Icons from `@/components/icons` only.** Strictly use ONLY existing icons exported by `@/components/icons` (`icons/style-spec.json`). Never import from external icon packages (e.g. `lucide-react`), never hand-roll raw inline `<svg>` elements, never create ad-hoc SVG files inside features, and never use unicode icons/emojis in UI or translations.
- **Tokens only.** Semantic Tailwind tokens (see section 3 and `docs/DESIGN_SYSTEM.md` §1). No hex/rgb/hsl literals, no arbitrary one-off colors, no raw palette colors (`bg-red-500`, `text-gray-400`). Filled surfaces carrying text use `bg-primary-solid text-primary-foreground`; `--primary` is for accents/borders/indicators only (contrast).
- **Equivalent actions look and behave identically** across screens. Same intent → same component, variant, size, icon, placement, and copy pattern.
- **Control heights** are `h-9` (default), `h-8` (dense/filter/table), `h-11` (touch/scorer). All controls sharing a row share one height.
- **Overlays**: use `Dialog`/`DialogHeader`/`DialogBody`/`DialogFooter`; footer has at most 2 buttons (secondary left, primary right); motion and radius are defined only in `DialogContent`. Never override per call site.
- **Do not extend the system silently.** If a needed pattern does not exist, (a) compose it from existing primitives, or (b) add/extend the shared primitive AND document it in `docs/DESIGN_SYSTEM.md` in the same change. Never create a one-off variant inside a feature.
- **Accessibility is part of the design system**: WCAG AA contrast, visible focus states, accessible names/tooltips on icon-only buttons, sufficient touch targets on mobile.
- **i18n applies to UI**: every visible string goes through `next-intl` with `en.json`/`pl.json` parity (section 2).
- **Dark-first**: verify the change reads correctly in dark theme, then light.
- **Responsive**: check mobile widths for player/scorer surfaces and narrow desktop for organizer screens; no horizontal clipping.

### 0.3 Required workflow for every UI change
1. **Before**: read the relevant design docs/skill sections; locate the existing components to reuse; look at a comparable existing screen for the established pattern.
2. **During**: build with shared primitives and tokens; keep creation and edit flows at parity; keep feature code free of infrastructure imports.
3. **After (all must pass, fix violations rather than suppressing them)**:
   - `npm run audit:ui` — must report no new violations versus before your change (never add exceptions/ignores just to pass).
   - `npm test`, `npm run typecheck`, `npm run build` (section 5).
4. **Report**: in your final message to the user, state which design-system components/docs you applied and call out any deliberate deviation with its reason. If you touched legacy non-compliant code in the area you edited, migrate it to the design system or flag it explicitly.
5. **Docs stay in sync**: when a primitive's API or visual spec changes, update `docs/DESIGN_SYSTEM.md` (and `Design.md` if foundations change) in the same change.

### 0.4 Review gate (self-check before declaring done)
- [ ] No new hand-rolled primitives; shared components used
- [ ] No hex/raw palette colors; semantic tokens only
- [ ] Heights, spacing, radius, and typography match the spec
- [ ] Only existing icons from `@/components/icons` used (no raw SVGs, no external icon packages, no unicode emojis)
- [ ] Same action = same component/variant as elsewhere in the app
- [ ] Strings localized in both `en.json` and `pl.json`
- [ ] Dark + light + mobile checked
- [ ] `npm run audit:ui`, `npm test`, `npm run typecheck`, `npm run build` all pass

---

## 1. Architectural Layer Boundaries

Dartify strictly follows an inward-pointing layered architecture:

- **Domain (`src/domain/`)**:
  - Pure TypeScript business rules, calculations, and data models.
  - ZERO imports from React, Next.js, `@supabase`, or `@/infrastructure`.
  - Language-agnostic: Never hardcode localized strings in domain functions. Return semantic keys (e.g. `roundTitleKey: 'final'`, `letter: 'A'`) and let the UI handle translation.
- **Application (`src/application/`)**:
  - Use cases and ports. Coordinates domain logic and returns typed `Result` objects.
  - Zero JSX or visual UI dependencies.
- **Infrastructure (`src/infrastructure/`)**:
  - Supabase client, repository implementations, DB queries, and external APIs.
  - NEVER import infrastructure directly into UI components or feature hooks.
- **Features (`src/features/`) & Shared UI (`src/components/`)**:
  - Feature UI encapsulates workflow screens and components.
  - Interacts with data strictly via server actions, use cases, or custom hooks.
  - Dependencies must point inward only.
- **Creation vs. Edit Flow Parity**:
  - The tournament edit flow must share the exact same UI layout, section hierarchy, and capabilities (including temporary boards, division config, and structure preview) as the creation flow with prefilled data. Never create separate or degraded forms for editing.

---

## 2. Localization & Content (i18n)

- **100% Translation Parity**: Always maintain identical keys in `messages/en.json` and `messages/pl.json`. When adding a key, add both versions immediately.
- **Zero Hardcoded Strings**: All user-visible text, tooltips, validation messages, and button labels must use `next-intl` (`t('key')`). Never use `.replace('_', ' ')` or raw English format labels in badges.
- **Parameter Interpolation**: Always verify placeholder syntax in message strings (e.g. `{name}`, `{number}`, `{round}`) and ensure parameters are passed correctly in the calling component to avoid uninterpolated tokens.
- **Grammatical Pluralization**: For Polish localization, support natural slavic grammatical inflections (1 item, 2-4 items, 5+ items; e.g. `mecz`/`mecze`/`meczów`, `tarcza`/`tarcze`/`tarcz`) rather than appending a static suffix.
- **Separation of Tokens**: Keep database/domain tokens (e.g. status keys, game modes) distinct from their localized display labels.

---

## 3. Design System & Styling (Dark-First)

- **Semantic Tokens Only**: Dartify uses dark-first Tailwind semantic tokens (`bg-background`, `text-foreground`, `border-border/40`, `bg-muted/20`, `text-muted-foreground`, `bg-primary`, `text-destructive`). Never use arbitrary one-off hex colors.
- **Dividers Over Nested Boxes**: Prefer hairline dividers (`divide-x divide-border/40`, `border-y border-border/40`) and clean whitespace over nesting boxes inside boxes.
- **Two-Tier Tab Hierarchy**:
  - **Tier 1 (Page & Entity Navigation)**: Use `<TabsList variant="line">` with hairline bottom border (`border-b border-border/40`) and bottom indicator line (`after:h-0.5 after:bg-primary after:rounded-full`) for full-page navigation (Organizer Dashboard, Player Profile, Club Management). Tabs should use `<TabsBadge>` for counts and consistent primary text accents when active.
  - **Tier 2 (View Switchers & Filter Chips)**: Use unboxed elevated card pills (`<TabsList variant="default">` / `<TabsList size="sm">` with `bg-card text-foreground font-semibold shadow-xs border border-border/60 rounded-xl` when active) for in-page mode switches (`h-9`), table filters, and sub-tabs (`h-8`). Never use solid `bg-primary text-primary-foreground` for selection tabs or filters; reserve solid primary exclusively for primary call-to-action buttons.
- **Unboxed Tabs & Filters**: Tab bars, filter pills, and mode switchers must not sit inside heavy outlined boxes. In Tier 2, use borderless containers (`bg-transparent border-0 p-0 gap-1.5`). Inactive options must provide clear affordance with subtle border and muted fill (`border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60`).
- **Standardized Control Heights**: Top bar interactive controls must share a uniform `h-9` (36px) height (buttons, view switchers, clock badges, fullscreen toggles, language selectors). Secondary form pills, sub-tabs, and table filters should be `h-8` (32px). Tier 1 underline tabs use standard padding (`py-2.5 sm:py-3`).
- **Pill, Badge & Filter Strip Formatting**:
  - All pill, badge, and chip containers must render on 1 line on desktop and a maximum of 2 balanced lines on mobile/narrow viewports.
  - Avoid unconstrained `flex flex-wrap` for structured controls; use responsive column grids (`grid-cols-2`, `grid-cols-3`, `grid-cols-4`, etc., with `sm:flex` or `sm:grid-cols-N`) to prevent orphaned buttons and dead whitespace.
  - When wrapping across 2 lines: buttons must expand to full column width, center their content (`justify-center text-center`), and use standard heights (`h-8` or `h-9 px-3`).
  - Inactive selectable options must provide clear affordance with subtle border and muted fill (`border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60`).
- **Interactive Action Clearance**:
  - Action buttons on cards or badges (such as delete, edit, or close icons) must have dedicated flex clearance (`flex items-center gap-1.5 shrink-0`) and must never overlap status badges or title labels.
- **Linear Strips vs. divide-x Wrapping Artifacts**: Never use Tailwind `divide-x` on wrapping grids or flex-wrap containers, as wrapped items will receive an orphaned left border line (`|`). Render linear progressions (such as tournament bracket rounds) as a single continuous horizontal flex strip (`flex items-stretch divide-x ... overflow-x-auto stylized-scrollbar`).
- **Metric Stacking in Columns**: In stat tiles and pacing strips, avoid horizontal `items-baseline` placements for secondary metadata. Stack secondary labels vertically beneath the centered bold number (`text-[10px] whitespace-nowrap leading-tight`). Use nominative category nouns for stat headers ("Mecze", "Gracze", "Tarcze", "Czas").
- **Custom Round Checkboxes**: All checkboxes must use the rounded circular style (`rounded-full`) matching the design system, rather than standard square browser checkboxes.
- **Entity Presentation & Cross-View Consistency Parity**:
  - Elements, cards, and list rows representing the same entity (such as tournaments, clubs, players, or matches) across different views (e.g. `/join` lobbies, `/dashboard`, `/player` profile tabs, and `/tournaments/{id}` detail headers) must convey the exact same core set of data points using a consistent visual hierarchy and typography.
  - The standard entity metadata stack must remain uniform:
    1. Status indicator at top (single `StatusBadge` only; avoid competing date badges, slug pills, or redundant registration state tags).
    2. Primary entity title.
    3. Location/venue info (`Building2` + `MapPin`).
    4. Scheduled date & time (`Calendar`).
    5. Capacity & participant metrics (`Users`).
    6. Right-aligned action CTA button (`h-8` or `h-9`) or stat summary column.
  - The whole card or list entry must be interactive and clickable where navigation exists (`href` on root card, avoiding nested links).
  - Data layer read models and repositories backing these views must provide parity in the underlying fields (e.g. resolving venue profile details and active participant counts) so no screen renders a degraded or mismatched variant of the entity.
- **Responsive Layout & Spacing**:
  - Design mobile-first for player join and scoring views.
  - Ensure dialogs, inputs, and cards have proper gutters and padding without horizontal clipping.
  - Use mono font (`font-mono`) for scores, PINs, and numeric metrics.
- **Micro-Animations & Zero-Latency Motion Architecture**:
  - **Action-Finishing Celebrations**: Terminal actions (e.g. creating/saving tournaments, starting tournaments, concluding matches, and modal confirmations) use `celebrateOnClick` to emit a non-blocking radiant micro-burst (8 particles + ripple ring wave).
  - **Smooth Layout Banners**: Dynamic notices (`InlineNotice`, `CollapsibleBanner`) use GPU CSS Grid row interpolation (`grid-template-rows: 0fr <-> 1fr` at 200ms `ease-out`) to smoothly push adjacent layout down when mounting and glide it up when dismissed without abrupt content pops.
  - **Strict Zero-Latency Scorer Exclusion Zone**: Scorer keypad buttons (0–9, BUST, backspace, modifiers, presets) and TV scoreboards MUST use `static={true}` with `transition: none` to guarantee 0ms touch registration without spongy key bounce at the oche.
  - **Reduced Motion**: All decorative animation is bypassed under `@media (prefers-reduced-motion: reduce)`.

---

## 4. Domain Integrity, Lifecycle & Realtime Channels

- **Board Allocation Invariants**:
  - Physical board availability queries must always exclude soft-deleted/trashed tournaments (`status !== 'trashed'`).
  - Boards assigned to a tournament may be shared across its divisions; validation must prevent collisions only against other active external tournaments.
  - Temporary boards must be treated as first-class boards in all allocation, match scheduling, and creation/edit flows.
- **Attendee Check-in vs. Tournament Start Separation**:
  - Confirming attendance (`confirmAll` or individual presence) must strictly register presence; it must NEVER trigger tournament start. Starting a tournament is an explicit, separate action.
  - Provide distinct bulk operations for attendance confirmation vs. fee-paid status.
  - Preset pickers in creation/edit forms must only modify their targeted properties and must never reset customized tournament fields.
- **Realtime Channel Lifecycle**:
  - When performing major lifecycle transitions (e.g. starting a tournament, reopening a completed tournament), ensure WebSocket/Realtime subscriptions are cleanly torn down via their unsubscribe/removeChannel callbacks and re-initialized via soft client transitions (`router.replace(url)` inside `startTransition`), never brute-force `window.location.reload()`, keeping client memory leak-free without flashing blank white screens.
- **Native-Feel Zero-Latency Optimism & Refresh-Free Architecture**:
  - **Zero Full-Page Reloads**: Never call `window.location.reload()`, `window.location.assign()`, or assign to `window.location.href` in application workflows. Fatal error boundaries (such as TV display recovery) are the sole exception. Always use client-side navigation (`router.replace` or `router.push`).
  - **Server Action `revalidatePath` Invariant**: Never call `revalidatePath` on dynamic authenticated pages (such as `/dashboard`, `/player`, `/settings`) inside Server Actions for mutations that are already handled optimistically by client state. In Next.js App Router, calling `revalidatePath(currentPath)` inside a Server Action forces Next.js to stream a revalidated RSC flight payload for the current route, resulting in an artificial delayed (~1s) background page re-fetch and micro-stutter that resets component filter state and tabs. Dynamic authenticated pages already query database on-demand on initial load. Reserve `revalidatePath` strictly for static or cached entity pages (e.g. `/tv/[id]`, `/match/[id]`, `/tournaments/[id]`).
  - **Optimistic State Pattern**: All mutations (add, edit, toggle, reorder, delete, move to trash, restore) MUST update local UI state immediately (using pure helpers such as `useOptimisticList`). Network requests to server actions run in the background. On network failure, roll back the local state and surface an inline notice.
  - **Polling & BFCache Invariant**: Background intervals and BFCache/visibility restoration hooks (`usePageRestorationSync`) must NEVER execute `router.refresh()`. Periodic sync or tab-focus reconciliation must query lightweight background endpoints or leverage Supabase Realtime listeners, keeping the screen calm and flicker-free.
  - **Parent-Child Controller Parity**: When a child section provides mutation callbacks (`onLeagueDeleted`, `onTournamentDeleted`, `onRestored`), parent containers (such as `OrganizerDashboardTabs`) MUST implement and pass them to keep badges, tab counters, and collections in sync without relying on server roundtrips.
- **Terminal Flow & Navigation History Invariants**:
  - Any navigation away from a setup, creation, configuration, terminal connection, match completion, or deletion workflow MUST prune or replace the workflow entry in history using `router.replace()`, `redirect(url, RedirectType.replace)`, or `<Link replace>`.
  - Navigating back must NEVER return the user to a completed setup wizard, an already submitted edit form, an active hardware pairing screen, a finalized match scoring console, or an already deleted entity.

---

## 5. Mandatory Verification Checklist

Before finishing any feature or bugfix, the following verification suite MUST pass:
1. `npm test` — all Vitest unit and integration tests pass.
2. `npm run typecheck` — TypeScript compiler (`tsc --noEmit`) passes with 0 errors.
3. `npm run build` — Next.js production build compiles successfully.
