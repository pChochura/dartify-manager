# Dartify Design System

## Purpose

This document describes the shared product and visual foundations for Dartify. Use it when creating or changing a screen, component, or interaction so the organizer console, player flows, scorer, and public displays feel like parts of one product.

The guidance is grounded in the current Next.js application: its Geist typefaces, CSS-variable theme, Tailwind utilities, shared Radix/shadcn-style components, English and Polish locales, and tournament workflows. Where current screens disagree, this document defines the convention to converge on; it does not claim those differences have already been fixed.

## Architecture and design ownership

The visual system is shared across the product, but screens and components have different owners. Put workflow-specific composition in its feature, reusable presentation in shared components, and keep rendering separate from rules and data access.

| Area | Location | Responsibility and design-system boundary |
| --- | --- | --- |
| Domain | `src/domain/` | Pure rules, state transitions, planning functions, and presentation view models. It has no React, Next.js, or Supabase dependency; view models describe data for a UI but do not render it. |
| Application | `src/application/` | Use cases and the ports (interfaces) they need. It coordinates behavior and returns `Result` values; it does not own visual components or styling. |
| Infrastructure | `src/infrastructure/` | Implements application ports with Supabase repositories, row/domain mappers, read models, and dependency composition. Keep these details out of UI components. |
| Routes and server actions | `src/app/` | Thin Next.js adapters for page data, authentication, use-case calls, cache revalidation, and mapping results to the UI. |
| Feature UI | `src/features/` | Workflow-specific screens, components, and `use*` hooks for UI state and handlers. Compose shared components here; feature UI must not import infrastructure directly. |
| Shared UI | `src/components/` and `src/components/ui/` | Reusable presentational layouts and patterns, including domain-specific patterns shared across workflows, plus UI primitives. Keep one-workflow presentation in its feature. |

Dependencies point inward: routes adapt application behavior and page data to the UI, while infrastructure implements application ports. Features and shared components follow the documented UI import rules and do not access infrastructure directly. The design-system rules in this document govern visual treatment across those boundaries; they do not move feature behavior or data access into shared components. For the fuller dependency rules and feature workflow, see `docs/ARCHITECTURE.md`.

For example, the tournament bracket screen, match cards, and standings belong under `src/features/tournament-bracket/`; its pure bracket view model belongs under `src/domain/tournament/`. Shared UI primitives and cross-workflow patterns remain under `src/components/`.

## Product in one sentence

Dartify helps organizers run a darts tournament, lets players join and score without installing an app, and makes live match information legible to everyone in the venue.

## Product surfaces

| Surface | Primary user and context | Primary job | Design priority |
| --- | --- | --- | --- |
| Home and access | Anyone discovering the product | Choose the right Dartify surface | Explain the four entry points clearly and keep the next action obvious |
| Organizer dashboard and tournament management | Tournament organizer, usually at a laptop or tablet | Set up a tournament, manage players and boards, and keep play moving | Dense information with clear hierarchy, safe actions, and predictable navigation |
| Player join | Player using their own phone, often from a QR code | Find a tournament, register, and understand their current participation state | Fast, mobile-first, low-friction, and reassuring |
| Match scorer | Player or scorekeeper using a phone beside a board | Record throws accurately and see the current leg and match state | Large, immediate, high-contrast controls; minimize error and ambiguity |
| Dartify TV and board displays | Spectators across a room, usually on a large landscape screen | Read board assignments and match progress at a glance | Distance legibility, strong status contrast, and stable layouts |

These surfaces share one visual system, but not one identical layout. Keep the product recognizable while adapting information density, control size, and reading distance to each task.

## Design principles

1. **Make live play unmistakable.** Match state, current player, board assignment, score, and next action should be understandable before secondary details.
2. **Optimize for the real setting.** Scoring happens on touch screens; TV information is read at a distance; organizer work needs efficient scanning. Design for those contexts, not just a desktop browser.
3. **Keep each view focused.** Give each screen one primary action. Make secondary actions visibly secondary, and put infrequent actions in a menu where appropriate.
4. **Treat state as part of the interface.** Show loading, empty, error, offline/reconnecting, and completed states with clear text and a useful next step. Do not rely on color or animation alone.
5. **Use one shared system.** Prefer semantic theme tokens and shared components over one-off hex colors, arbitrary spacing, or screen-specific control styles.
6. **Make the interface resilient.** Layouts must tolerate small screens, long translated text, changing live data, and large display dimensions without hiding important content.

## Visual foundations

### Theme and color

Dartify is a **dark-first** interface with full light-theme support via `next-themes` and semantic CSS variables. Both light and dark semantic values are defined in `src/app/globals.css`, and users can toggle themes seamlessly across all surfaces using the `ThemeToggle` control. Use the semantic Tailwind classes backed by those variables (`bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-destructive`) rather than copying raw values into components.

The semantic color tokens establish consistent roles across both themes:

| Role | Dark Token | Light Token | Intended use |
| --- | --- | --- | --- |
| Canvas | `background` (13% dark slate) | `background` (88% calm slate) | Main page background (prevents pure white glare) |
| Primary text | `foreground` (82% light gray) | `foreground` (9% deep charcoal) | Headings, important values, and readable body text (13:1+ contrast) |
| Raised surface | `card` (17% slate surface) | `card` (pure white elevated card) | Cards, panels, and grouped content with clear contrast against canvas |
| Supporting surface | `secondary`, `muted`, `accent` | `secondary`, `muted`, `accent` | Low-emphasis controls, selected areas, and quiet groupings |
| Brand action | `primary` (signature crimson) | `primary` (signature crimson) | The main brand accent and the primary action |
| Destructive | `destructive` | `destructive` | Errors and irreversible or dangerous actions |
| Focus | `ring` | `ring` | Visible keyboard focus, matching the brand accent |
| Dividers and controls | `border`, `input` | `border`, `input` (72% defined slate) | Outlines, hairline separators, and form-control boundaries |

Status badges and indicators automatically adjust for contrast in light theme (e.g. `emerald-600` and `amber-600` in light mode for full WCAG AA compliance).

Use color consistently by **meaning**, not by component or page:

| Meaning | Convention |
| --- | --- |
| Brand and primary action | Rose (`primary`) |
| Registration open / available | Emerald |
| Calling / needs attention | Amber |
| Live / in progress | Emerald with a readable text label and, where useful, a live indicator |
| Completed / inactive | Muted neutral |
| Information or secondary navigation | Sky/blue, used sparingly |
| Error / destructive | `destructive` |

Status colors must always be paired with a word, icon, or other non-color cue. Keep color mappings identical wherever the same tournament, board, or match status appears. In particular, reserve rose for the brand/action role rather than giving one workflow state a different meaning on each surface.

Use the existing subtle rose ambient glow and translucent dark panels as supporting atmosphere, not as a substitute for surface contrast. Glass effects belong on selected panels and persistent chrome; avoid stacking multiple translucent layers behind dense text.

### Typography

- Use the locally loaded **Geist** (`font-sans`) for interface and body text.
- Use **Geist Mono** (`font-mono`) for scores, numeric metrics, board numbers, IDs, and other values whose characters should align or feel instrument-like.
- Keep hierarchy simple: page title, section title, card/item title, body, supporting metadata, and compact labels.
- Use weight and size before uppercase or letter spacing to create hierarchy. Reserve all-caps tracked labels for short utility labels, not sentences or long translated strings.
- Keep scores and other live values visually prominent, but do not let decorative display type reduce legibility.
- Avoid fixed-height text containers. Let headings, labels, and buttons wrap or grow for English, Polish, and future longer translations.

### Shape, borders, and depth

The shared radius token is `--radius: 0.875rem` (14px); the Tailwind `lg`, `md`, and `sm` radii derive from it. Use the shared token scale for new components.

- **Controls:** use the shared button/input radius and consistent control height.
- **Cards and grouped panels:** use a consistent medium-to-large radius; avoid changing the radius arbitrarily between neighboring cards.
- **Dialogs:** use the shared dialog component and its established surface, border, and focus behavior.
- Use a thin border to define a surface or separate content when spacing alone is not enough. Prefer whitespace between groups over decorative divider lines.
- Use shadows and backdrop blur sparingly to distinguish layers. Do not make every card glow or animate.

### Iconography and motion

- **Strictly closed, centralized icon set**: Dartify uses a curated, custom icon set defined in `icons/style-spec.json`, stored in `icons/`, and exported exclusively from `@/components/icons` (`src/components/icons/index.tsx`).
  - **Agents must ONLY use existing icons exported from `@/components/icons`**.
  - **NEVER** import from external icon packages (e.g. `lucide-react`, `@tabler/icons`, `@heroicons`, `react-icons`).
  - **NEVER** hand-roll raw inline `<svg>` elements inside components, pages, or features.
  - **NEVER** create new SVG icon files or introduce one-off icons inside feature folders. If an icon is missing, you must compose from or reuse an existing semantic icon from the set, or ask the user.
- **Zero unicode icons or emojis**: Never use unicode emojis (🏆, 🥇, 🥈, 🥉, ⭐, etc.), unicode arrows (→, ⇄, ←), or graphical symbols (✓, ✕, ➕) in JSX, component templates, or translation dictionaries (`messages/en.json`, `messages/pl.json`). Every graphical indicator must be an SVG icon component from `@/components/icons`.
- **Restricted icons (scope locks)**:
  - `Crown`: Strictly reserved and locked to the TV scoreboard avatar badge (`TVPlayerAvatar.tsx`) and the TV scoreboard all-stats table (`PlayerStatsTableView.tsx`). It must **NEVER** be placed on winner badges, tournament cards, podium headers, or regular management screens.
- **Action and semantic parity**: Equivalent concepts and actions must use the identical icon across all screens:
  - Double Elimination format: `GitMerge`
  - Round Robin format: `RotateCw`
  - Single Elimination format: `Trophy`
  - Edit score / Rename: `Pencil`
  - Clubs / Leagues: `Shield`
  - Tournaments / Champions: `Trophy`
  - Player: `User`
  - Add / Create: `Plus`
  - Delete / Trash: `Trash2`
  - Walkover / Kick / Remove player: `UserX`
  - More actions: `MoreVertical` (via `MoreMenu`)
  - Date / Schedule: `Calendar`
  - Time / Duration: `Clock`
  - Venue / Location: `Building2` or `MapPin`
- **Sizing and alignment**:
  - `size-3.5` (14px) for compact tags, sub-pills, and table badges.
  - `size-4` (16px) for standard buttons (`h-9`), dense buttons (`h-8`), tabs, and inputs.
  - `size-4.5` (18px) for standalone control rows and medium headers.
  - `size-5` (20px) for `DialogHeader` bare icons, touch buttons (`h-11`), and primary headers.
  - `size-6` (24px) for empty states (`EmptyState`).
  - All controls sharing a row must have uniform icon sizes. Always pair an icon with a visible text label or use `IconButton` with a mandatory `label` for accessible tooltip and `aria-label`. Never place icons inside arbitrary decorative colored boxes or tiles.
- **Motion & Micro-interactions**:
  - Motion must confirm an interaction or communicate a meaningful live state without introducing input latency. Dartify follows a 4-tier motion taxonomy:
    1. **Action-Finishing Micro-Celebration (350ms–450ms, `cubic-bezier(0.16, 1, 0.3, 1)`)**: Terminal milestone buttons (e.g. creating a tournament, saving settings, launching a tournament, concluding a match) emit a radiant micro-burst (8 subtle crimson `#EF3F36`, gold, and white particles + expanding ripple ring wave + optional tactile haptic pulse). Non-blocking and self-clearing.
    2. **Smooth Layout Banners & Notices (200ms–220ms, `ease-out`)**: Dynamic inline notices (`InlineNotice`), unconfirmed player banners, and guest claim alerts use GPU-accelerated CSS Grid row transitions (`grid-template-rows: 0fr <-> 1fr` with `min-h-0 overflow-hidden`) to smoothly move adjacent content down when mounting and glide it up when dismissed, eliminating sudden layout snap.
    3. **Tactile Control Feedback (100ms–180ms)**: Interactive buttons provide instant active compression (`enabled:active:scale-[0.96]`); checkboxes pop with a spring scale curve (`scale(0.7) -> scale(1.15) -> scale(1.0)`); tab active indicators glide smoothly with scale-x and opacity transitions.
    4. **Strict Zero-Latency Exclusion Zones (0ms, `transition: none`)**: High-frequency sports execution contexts must remain completely instantaneous. Darts scorer keypad digits (0–9), BUST, backspace, modifiers (D, BULL), quick score presets, and TV scoreboards MUST use `static={true}` with zero transition delay to guarantee 0ms latency at the oche.
  - **Accessibility (`prefers-reduced-motion`)**: All decorative animations, particle bursts, and transitions are globally bypassed when `prefers-reduced-motion: reduce` is enabled. State changes must never rely solely on animation.

## Layout and responsive behavior

### Shared structure

- Use a centered `max-w-6xl` content column for browse and organizer management surfaces. Keep the shared app header content at the same width so navigation and page content align. Narrower widths are reserved for focused mobile-first flows such as player joining and match scoring.
- Align page headings, forms, lists, and card grids to the same content edges.
- Group related content with spacing. Keep within-group spacing visibly tighter than between-group spacing.
- Keep site navigation and utility controls in a consistent header zone. On narrow screens, retain essential actions and allow less important labels to collapse without making the controls ambiguous.
- For long or dense tournament views, make scrolling and continuation obvious. Do not scale text down merely to force all content into the first viewport.

### Breakpoints and adaptation

Adapt when the content stops fitting, rather than targeting a particular device label:

- **Small screens:** one-column content, comfortable page gutters, full-width forms and primary actions where useful, and controls sized for touch.
- **Medium screens:** introduce two-column grids or side-by-side form/header regions only when labels and actions still fit.
- **Wide screens:** use multi-column tournament or board grids and make effective use of the available width without stretching body text across the screen.
- **TV / kiosk:** prioritize landscape layouts, high-contrast status and score information, and a stable composition readable from across the venue.

Use responsive utility classes already in the project for page-level changes. For reusable components that need to adapt independently of their viewport, prefer container-based sizing where practical. Keep DOM order aligned with visual reading order. Use CSS logical properties for direction-dependent spacing and alignment so layouts can be mirrored if right-to-left locales are added; the current locale set is English and Polish.

Test narrow mobile widths, a typical desktop width, and a large landscape display. Check that translated labels wrap, no critical action is clipped, and scoreboards remain readable without relying on browser zoom or hidden overflow.

## Component and interaction conventions

### Shared and feature components

Start with the existing shared components rather than recreating familiar patterns. These components provide cross-workflow presentation; compose them in the relevant feature instead of moving feature-specific screens into `src/components/`:

- `src/components/AppLayout.tsx` provides the page frame, header slots, centered content, and page heading. Inject brand/context/actions into the header instead of cloning navigation markup.
- `src/components/TournamentCard.tsx` provides the shared tournament-card hierarchy; use its status, identifier, metadata, body, and action slots for workflow-specific content.
- `src/components/StatusBadge.tsx`, `EmptyState.tsx`, and `InlineNotice.tsx` define reusable state, no-content, and feedback treatments.
- `src/components/AuthLayout.tsx` keeps authentication pages on one responsive card shell while leaving each form specific to its task.
- `src/components/TournamentConfigurationFields.tsx` is the shared settings form for creating and editing tournaments.
- `src/components/ui/` contains primitives: `Button` for actions/navigation, `Input` and `Label` for forms, `Card` for related content, `Badge` for compact categories, and `Dialog`, `Tabs`, `DropdownMenu`, `Tooltip`, and `Separator` for their established patterns.
- `src/features/tournament-bracket/` contains the bracket screen and its match-card and standings presentation; its reusable domain calculations and view model stay in `src/domain/tournament/`.

Use `cn` from `src/lib/utils.ts` to compose conditional classes. Extend a shared primitive when a pattern is reused; keep genuinely unique presentation with the relevant feature component. Keep domain modules pure: they may prepare view data, but should not import or render UI components.

### Actions and controls

- Give each view one clear primary action, styled with the shared primary button.
- Use outline, secondary, or ghost variants for supporting actions. Use destructive styling only for destructive consequences.
- Make disabled, pending, success, and error feedback visible. A submitted form should not appear to do nothing while waiting.
- Confirm actions that remove players, discard meaningful work, or alter match/tournament state in a consequential way. Keep routine reversible actions direct.
- Keep touch controls comfortably operable on phones. Scoring controls need the largest targets and clearest pressed/disabled feedback because they are used repeatedly during play.
- Every interactive element needs a visible control treatment and a keyboard-visible focus state. Do not make static text look like a button or hide the only indication that a card is interactive.

### Forms and feedback

- Place a visible label with every field; placeholder text is an example or hint, not a replacement for the label.
- Show validation feedback beside the field it describes, and use an error summary or banner for broader server failures.
- Preserve entered values when it is safe to do so after validation errors.
- Provide explicit empty states that explain why there is no content and what the user can do next.
- For real-time views, make stale, disconnected, or reconnecting state visible if it affects the reliability of the information.
- Use confirmation or celebration overlays only when they clarify a meaningful match event; do not let them obscure essential score context or the next step.

## Workflow-specific guidance

### Organizer

Treat the dashboard as a work surface: lead with the organizer's next meaningful action and tournament status, then present metrics and tournament lists. Keep tournament setup and match/player management forms grouped and predictable. Distinguish routine management controls from state-changing actions, and make board and player assignments easy to scan.

### Player join

Make the route from QR code or tournament slug to joining as short as possible. Prominently show the tournament identity and registration state, then the nickname/join action or the player's current state. Explain capacity, closed registration, and removal in direct language. Do not require installation or expose organizer-only navigation as a competing primary action.

### Scorer

Make the active match, throwing player, remaining score, and throw-entry controls the visual priority. Use the mono typeface for score values and maintain a consistent order for player identity, legs, and remaining score. Make undo and correction available but visually secondary to recording the next throw. Give invalid throws, busts, leg completion, and match completion distinct text and clear feedback.

### TV and board displays

Present board number, match/player names, and state in a consistent hierarchy on every board card. Ensure active/calling/completed states are readable from a distance and not color-only. Prefer stable grids and deliberate density over shrinking everything to fit; if content overflows, provide a legible continuation or view-mode change.

## Content and localization

- All user-facing text should use `next-intl` message catalogs under `messages/`; do not add a hard-coded English label to a translated flow.
- Keep labels concise, familiar, and action-oriented. Use the same term for a tournament, board, match, player, and match state throughout the app.
- Write messages so they can expand in translation. Allow buttons, cards, and headers to grow or wrap rather than clipping text.
- Format counts and pluralized strings through localization messages rather than composing English-only fragments in JSX.
- Keep internal values such as status keys and game modes separate from their localized display labels.

## Accessibility baseline

- Preserve semantic headings, landmarks, labels, and button/link semantics.
- Ensure text and meaningful interface states contrast against dark surfaces.
- Keep keyboard focus visible and do not remove native interaction semantics from shared components.
- Pair status color with text or an icon, and provide accessible names for icon-only controls.
- Do not use animation as the sole signal; respect reduced-motion preferences for non-essential motion.
- Keep touch controls usable without precision tapping, particularly on the join and scoring routes.

## Source of truth and change checklist

The implementation sources for this system are:

- `src/app/globals.css` — semantic color variables and global styles.
- `tailwind.config.ts` — token mappings, container defaults, and radius scale.
- `src/app/layout.tsx` — global typefaces, document locale, and root theme.
- `src/components/` and `src/components/ui/` — shared presentational layouts, cross-workflow state patterns, and interaction primitives.
- `icons/style-spec.json` & `src/components/icons/index.tsx` — canonical unified icon set specification and exports. Agents must strictly use existing icons from this set.
- `src/features/` — workflow-specific screens, feature components, and UI hooks.
- `src/domain/` — pure business rules and view models that prepare data for presentation.
- `src/application/` and `src/infrastructure/` — use cases/ports and their data-access implementations; these define behavior and data boundaries, not visual styling.
- `src/app/` — Next.js routes and server actions that adapt application behavior and page data to the UI.
- `messages/en.json` and `messages/pl.json` — localized interface copy.
- `docs/PLAYER_MOBILE_DESIGN_SYSTEM.md` — dedicated player mobile app design system (training, practice, and score inputting) derived from Figma.
- `docs/ARCHITECTURE.md` — dependency rules, layer responsibilities, and the feature implementation workflow.

Before adding a new pattern, check whether an existing token, shared component, or established workflow already solves it. Put screen-specific layout and presentation in the owning feature, and promote it to shared UI only when it serves multiple workflows. Before finishing a screen change, verify:

- It follows the dark theme and semantic token roles.
- Its visual hierarchy matches the user's task and has one primary action.
- It behaves at mobile, desktop, and (where relevant) large landscape sizes.
- Interactive, pending, empty, error, and live states are visible and understandable.
- English and Polish copy fit without clipping or breaking alignment.
- Status color, terminology, focus behavior, and control styling agree with the same pattern elsewhere.
- Only existing icons from `@/components/icons` are used (no raw SVGs, no external icon packages, no unicode emojis/symbols).
