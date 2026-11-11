# Dartify Design System — Component Specification

Single source of truth for UI components and design tokens in Dartify. Rules here override ad-hoc styling anywhere in `src/`.
Related specifications: `Design.md`, `AGENTS.md`, and `.agents/skills/component-consistency-audit`.

---

## 1. Tokens & Foundations

Dartify is a **dark-first** system with complete light-mode support via `next-themes` and semantic CSS variables defined in `src/app/globals.css`. Never use arbitrary hex, rgb, or raw palette colors (`bg-red-500`, `text-gray-400`).

### Color Tokens

| Purpose | Semantic Token | Theme Role / Notes |
|---|---|---|
| Main canvas | `bg-background` | Deep slate (dark: `206 10% 13%`, light: `215 18% 88%` to avoid glare) |
| Raised card surface | `bg-card` / `text-card-foreground` | Cards, panels, elevated active tabs |
| Form field surface | `bg-field` / `text-field-foreground` | Inputs, textareas, selects, counter surfaces (`--surface-field`) |
| Overlay body | `bg-overlay-body` | Distinct lighter surface for dialog & sheet scrollable body |
| Overlay chrome | `bg-muted/10` | Header and footer chrome in dialogs and sheets |
| Hairline dividers | `border-border/40` | Section dividers, header borders, card footers |
| Control borders | `border-border/60` | Interactive controls, inputs, inactive pill borders |
| Primary filled CTA | `bg-primary-solid` + `text-primary-foreground` | WCAG AA (≥ 4.5:1) for filled buttons carrying text |
| Primary accent | `--primary` (`3 85% 57%`) | Accents, indicators, and focus rings only (never text fill) |
| Text hierarchy | `text-foreground`, `text-muted-foreground` | High-contrast readable copy (≥ 13:1) and secondary hints |
| Destructive / Error | `text-destructive`, `border-destructive` | Validation errors, destructive dialogs, danger badges |

### Radius & Elevation Tokens

- **Control Radius**: `--radius-control: 0.625rem` (`rounded-control` / 10px) — buttons, inputs, segmented controls, selects, counters.
- **Surface Radius**: `--radius-surface: 0.875rem` (`rounded-surface` / 14px) — dialog panels, sheets, cards (`rounded-xl` / `rounded-2xl`).
- **Circular**: `rounded-full` — checkboxes, badges, circular avatars, toggle pills.
- **Soft Shadows**: `shadow-overlay` (dialogs/sheets) and `shadow-popover` (select/popover/dropdown menus).

### Standardized Control Heights

Controls sharing a row or toolbar must share the exact same height:

| Height | Token | Used For |
|---|---|---|
| **36px** | `h-9` | **Default**: top bar controls, primary/secondary buttons, segmented controls, view switchers, icon buttons |
| **32px** | `h-8` | **Dense / Table / Filter**: table filters, secondary form pills, sub-tabs, compact icon buttons (`size="sm"`) |
| **40px** | `h-10` | **Form Fields**: single-line text inputs (`Input`), select triggers (`SelectTrigger`) — prevents iOS auto-zoom |
| **44px** | `h-11` | **Touch / Scorer**: mobile match scorer keypad, large touch targets, scorer action buttons (`size="touch"`) |
| **56px** | `h-14` | **Display**: prominent hero CTAs (`size="display"`) |

### Motion Tokens & Micro-Animation Foundations

Dartify uses a lightweight, CSS-driven motion foundation built on GPU-accelerated properties (`transform`, `opacity`, `grid-template-rows`):

| Animation / Curve | Token | Timing / Keyframe | Purpose |
|---|---|---|---|
| **Banner Expand** | `animate-banner-expand` | 220ms `out-expo` (`0fr -> 1fr`) | Smooth accordion height entrance pushing adjacent content down without layout jumps |
| **Banner Collapse** | `animate-banner-collapse` | 180ms `out-expo` (`1fr -> 0fr`) | Smooth accordion height collapse pulling adjacent content back up |
| **Celebration Ring** | `animate-celebration-ring` | 450ms `out-expo` | Translucent expanding ripple wave around finished action buttons |
| **Particle Burst** | `animate-particle-burst` | 400ms `out-expo` | 8 radial radiant particles radiating from action-finishing buttons |
| **Checkmark Pop** | `animate-checkmark-pop` | 180ms `spring` | Spring scale pop (`scale: 0.7 -> 1.15 -> 1.0`) on checkbox selection |
| **Easing: Out-Expo** | `ease-out-expo` | `cubic-bezier(0.16, 1, 0.3, 1)` | Standard snappy deceleration curve for natural, rapid interface feedback |
| **Easing: Spring** | `ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Tactile spring curve for micro selection controls |

- **Reduced Motion**: Automatically enforced via `@media (prefers-reduced-motion: reduce)` in `globals.css` (bypasses all decorative animations and particle bursts).

---

## 2. Overlays (Dialog & Sheet)

Components: `Dialog`, `DialogContent`, `DialogHeader`, `DialogBody`, `DialogFooter`, `DialogActions`, `DialogSection` (`@/components/ui/dialog`), and `Sheet` (`@/components/ui/sheet`). Hand-rolled `fixed inset-0` modal shells are strictly forbidden.

### Dialog Layout & Anatomy

```
┌──────────────────────────────────────────────┐
│ [icon] Title                              [×] │  Header: bg-muted/10, border-b border-border/40
│        One-line description (optional)        │
├──────────────────────────────────────────────┤
│  Scrollable content                           │  Body: bg-overlay-body, p-5 gap-4
│  (Optional DialogSection dividers)            │
├──────────────────────────────────────────────┤
│                    [Secondary] [Primary]      │  Footer: bg-muted/10, border-t border-border/40
└──────────────────────────────────────────────┘
```

- **Header (`DialogHeader`)**:
  - Props: `icon`, `title`, `description`, `showCloseButton`, `onClose`.
  - Icon is bare (no box/tile), `size-5`, `text-muted-foreground`.
  - Description is truncated to 1 line (`truncate text-xs text-muted-foreground`).
  - Close button is an `IconButton` (`label={tCommon('close')}`) on the far right.
- **Body (`DialogBody`)**:
  - The single scrollable region (`overflow-y-auto stylized-scrollbar overscroll-contain`).
  - Background is `bg-overlay-body` with `p-5 flex flex-col gap-4`.
- **Sub-sections (`DialogSection`)**:
  - Use hairline dividers (`border-t border-border/40 pt-4`) instead of nesting cards inside dialogs.
  - Supports uppercase tracking header `title` and `description`.
- **Footer (`DialogFooter`)**:
  - **Maximum 2 buttons**, right-aligned: secondary (outline) left, primary (filled) right.
  - A dev warning fires if more than 2 buttons are passed. Extra actions belong in `DialogBody` or a `MoreMenu`.
  - **`DialogActions`**: Helper component providing standardized `cancelLabel`/`onCancel` + `confirmLabel`/`onConfirm` buttons with built-in loading spinner and disabled states.
- **Sizes (`size`)**: `sm` (`max-w-sm`), `md` (`max-w-lg`, default), `lg` (`max-w-2xl`), `xl` (`max-w-4xl`), `full` (responsive fullscreen with gutters).
- **Motion & Autofocus**:
  - Fade overlay (`bg-background/60 backdrop-blur-sm`); panel `zoom-in-95` duration-150.
  - `onOpenAutoFocus` automatically suppresses accidental focus on the close button to prevent unwanted tooltip popups on modal open.
- **Mobile Back Gesture**:
  - Integrated `useDismissOnBack` automatically hooks browser history / Android back gesture to dismiss open overlays.

### Sheet (Drawer)

- Slides in from `side="right"` (default, desktop drawers) or `side="bottom"` (mobile sheets).
- Shares the exact same header, body, footer, surface tokens, and dismiss-on-back behavior as `Dialog`.

---

## 3. "More" Menu & Context Menus

- **Trigger (`MoreMenu`)**: `<MoreMenu label={t('moreActions')}>` (`@/components/ui/more-menu`).
  - Always uses the `MoreVertical` icon in a tertiary `IconButton` with mandatory tooltip label.
  - Never use `MoreHorizontal` and never build custom dropdown triggers.
- **Surface (`DropdownMenuContent`)**:
  - `rounded-control border border-border/40 bg-popover p-1 shadow-popover text-popover-foreground`.
- **Items (`DropdownMenuItem`)**:
  - Standard: `px-2.5 py-2 text-sm font-medium`, 16px bare icon (`[&_svg]:size-4`), hover/focus `bg-muted/50`.
  - Destructive: `data-[variant=destructive]:text-destructive data-[variant=destructive]:focus:bg-destructive/10`.
  - Checkbox & Radio items: `DropdownMenuCheckboxItem` and `DropdownMenuRadioGroup`.
- **Touch Safety**:
  - Built-in drag/scroll disambiguation: moving a finger more than 8px cancels the tap so native mobile scrolling is never hijacked.

---

## 4. Form & Settings Controls

All input controls share the unified `bg-field text-field-foreground border-border/60 rounded-control` styling and neutral focus ring (`focus:border-foreground/40 focus:ring-1 focus:ring-foreground/15`).

| Need | Component | Spec & Behavior |
|---|---|---|
| Text input | `Input` inside `<Field>` | `h-10` single-line text field; `text-base sm:text-sm` (prevents iOS zoom); sample placeholder |
| Multi-line text | `Textarea` inside `<Field>` | `min-h-[96px]` resizable textarea; shares field styling with `Input` |
| Form field wrapper | `Field` | Wraps control with `<Label>`, handles ARIA wiring, swaps `hint` for `error` (`role="alert"`) |
| Selection dropdown | `Select` | Radix-based select; `SelectTrigger` (`h-10`), `SelectContent` (`z-[70] shadow-popover`) |
| 2 exclusive modes | `SegmentedControl` | Exactly 2 options; unboxed elevated card pill (`bg-card` when active, `bg-muted/20` inactive) |
| On/off feature | `CheckboxField` / `Checkbox` | Circular `rounded-full` checkbox with clickable label, description, and tactile spring pop (`animate-checkmark-pop`) |
| Numeric stepper | `Counter` | `h-9` or `h-8` field with `Minus`/`Plus` icon buttons and direct numeric text input |
| Date / Time picker | `DateTimePicker` | Popover calendar & time picker (`mode="date" \| "time" \| "datetime"`) |
| Image upload | `ImageUploadField` | Drag-and-drop, aspect ratio (`square` \| `video`), crop shape (`square` \| `rounded-full`), 5MB check |
| Inline notice / Alert | `InlineNotice` | Smooth layout-expanding notification (`animate-banner-expand`) in `error`, `success`, `information` tones |
| Collapsible banner container | `CollapsibleBanner` | GPU-interpolated accordion wrapper (`0fr <-> 1fr`) to smoothly push and pull layout on banner toggle |

### Settings Layout Guardrail
Never nest boxes inside boxes. Divide settings sections cleanly with hairline dividers (`divide-y divide-border/40`). Only standalone top-level settings pages may display separate single-level boxed cards.

---

## 5. Buttons & Iconography

### Button Variants (`@/components/ui/button`)

| Role | `variant` | Styling & Contrast |
|---|---|---|
| **Primary** | `default` | Filled crimson `bg-primary-solid text-primary-foreground hover:bg-primary-solid/90` (WCAG AA ≥ 4.5:1) |
| **Secondary** | `outline` | Elevated card `border border-border bg-card text-foreground hover:bg-muted/40` |
| **Tertiary** | `ghost` | Text-only `text-muted-foreground hover:bg-muted/40 hover:text-foreground` |

- **Rule**: Exactly **one primary button** per screen or overlay view.
- **Raw `<button>` is forbidden** anywhere outside of primitive components.
- **Micro-interaction**: Native subtle tap feedback `enabled:active:scale-[0.96]` (disable with `static={true}`).
- **Micro-celebration**: Buttons concluding major workflows (e.g. tournament creation, saving settings, starting tournament, match victory) support `celebrateOnClick={true}` or `celebrate={boolean}` to emit radiant micro-particles and ripple feedback. Ultra-high-frequency controls (e.g. scorer keypad digits 0-9, BUST, backspace) must use `static={true}` with zero transition delay.
- **Smooth Banners (`CollapsibleBanner`, `InlineNotice`)**: Dynamic banners and alerts must smoothly move adjacent content via GPU-accelerated CSS Grid interpolation (`grid-template-rows: 0fr <-> 1fr`, 200ms `ease-out`) to eliminate abrupt layout jumps. Respects `prefers-reduced-motion`.

### Icon Buttons (`@/components/ui/icon-button`)

- Rendered exclusively via `<IconButton label={t('...')} size="default" | "sm" | "touch">`.
- `label` is **mandatory** and automatically provides a `Tooltip` and `aria-label`.
- Icons are **always bare**: never wrap an icon in an arbitrary colored box, tile, or background badge.

### Iconography Rules (`@/components/icons`)

- **Strictly closed set**: All icons are defined in `icons/style-spec.json` and exported exclusively from `@/components/icons`.
  - **Never** import from external icon packages (`lucide-react`, `@tabler/icons`, `@heroicons`, `react-icons`).
  - **Never** hand-roll inline `<svg>` elements in components or features.
  - **Never** create ad-hoc SVG icon files inside feature directories.
- **Zero unicode emojis / symbols**: Never use unicode emojis (🏆, 🥇, 🥈, 🥉, ⭐) or graphical text characters (✓, ✕, →) in JSX or translation files. Use canonical icon components instead.
- **Scope lock on `Crown`**: The `Crown` icon is strictly reserved for the Dartify TV scoreboard avatar badge and all-stats table. It is forbidden on regular organizer cards, winner badges, or podiums.
- **Semantic Action Parity**:
  - Edit / Rename: `Pencil`
  - Delete / Trash: `Trash2`
  - Remove / Kick / Walkover: `UserX`
  - Create / Add: `Plus`
  - More actions: `MoreVertical` (via `MoreMenu`)
  - Date: `Calendar` · Time: `Clock` · Venue: `Building2` or `MapPin` · Tournament: `Trophy` · Club: `Shield`

---

## 6. Badges & Indicators

### Status Badges (`@/components/StatusBadge`)

`StatusBadge` is the canonical component for displaying entity states. It uses high-contrast foreground text on a subtle tint, with state color carried by the border to guarantee WCAG AA compliance across both themes:

| Tone | Styling | Intended Use |
|---|---|---|
| `neutral` (default) | `border-border/70 bg-muted/30 text-foreground` | Open, Scheduled, Completed, Draft |
| `brand` | `border-primary/60 bg-primary/10 text-foreground` | The single thing requiring live focus (e.g. `in_progress`) |
| `danger` | `border-destructive/60 bg-destructive/10 text-foreground` | Cancelled, Failed, Disqualified |

- **One badge per entity**: Avoid competing status tags, date badges, or duplicate registration chips.
- **No decorative dots or glows**: No pulsing elements, pinging dots, or animated glowing rings (skeleton `animate-pulse` is permitted).
- **Status mapping helper**: Use `getTournamentStatusTone(status)` to map domain statuses to canonical tones.

### Count Badges (`@/components/ui/badge`)

- Numerical counter pill for tabs and chips: `<CountBadge count={4} />`.
- Fixed height `h-5 min-w-5 px-1.5 rounded-md font-mono text-[11px] font-bold bg-muted/40 border border-border/40`.

---

## 7. Navigation & Structural Patterns

### Two-Tier Tab Hierarchy (`@/components/ui/tabs`)

- **Tier 1 — Page & Entity Navigation (`variant="line"`)**:
  - Hairline bottom border (`border-b border-border/40`) with active primary indicator line (`after:h-0.5 after:bg-primary-solid after:rounded-full`).
  - Active line indicator smoothly glides into view via micro scale-x and opacity transition (`after:scale-x-75 after:opacity-0 data-[state=active]:after:scale-x-100 data-[state=active]:after:opacity-100 after:transition-[opacity,transform] after:duration-150`).
  - Standard padding (`py-2.5 sm:py-3`).
  - Uses `<TabsBadge>` / `<TabsCount>` for counts.
- **Tier 2 — View Switchers & Sub-Filters (`variant="default"`, `size="sm" | "default"`)**:
  - Unboxed borderless container (`bg-transparent border-0 p-0 gap-1.5`).
  - Inactive options: subtle border and muted fill (`border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground`).
  - Active option: elevated card pill (`bg-card text-foreground font-semibold shadow-xs border border-border/60 rounded-control`).
  - **Never use solid primary fill for tabs or filters.**
- **URL Synchronization**:
  - Set `syncWithUrl={true}` and `paramName="tab"` on `<Tabs>` to automatically synchronize tab selection with browser URL query parameters without reloading.

### Page Headers (`@/components/PageHeader`)

- Layout: `text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground`.
- Optional bare icon: `size-5 text-muted-foreground` (e.g. `icon={<Shield />}`).
- Optional `eyebrow` (never repeat navbar context or back button label).
- Optional `badge` inline next to title.
- Right-aligned `actions` toolbar (`h-9` buttons).
- Optional hairline bottom divider (`divided={true}` -> `pb-6 border-b border-border/40`).

### Top Navigation Bar (`@/components/AppHeader`)

- Standardized `h-9` interactive controls across the entire bar (ThemeToggle, LanguageSwitcher, NotificationBell, user menu).
- Brand link uses `<BrandLink>` with unified `<DartifyLogo size={32} />`.
- Sub-pages render a unified ghost back icon button (`ArrowLeft`, `size-4`, `h-9 w-9 rounded-xl`).

### Entity Presentation & Cards (`@/components/TournamentCard`)

Cards and list rows representing entities across views (`/join`, `/dashboard`, `/player`, headers) must maintain visual parity:
- The entire card is interactive and clickable (`role="link"`, `tabIndex={0}`, keyboard navigation, suppresses child button click bubbling).
- Standard metadata stack:
  1. Top bar: single `StatusBadge` + optional font-mono identifier.
  2. Entity title: `text-base font-bold tracking-tight text-foreground`.
  3. Venue info: `<TournamentVenueInfo>` (`Building2` club link + `MapPin` address).
  4. Scheduled date & time (`Calendar` icon).
  5. Capacity & participant count (`Users` icon).
  6. Bottom action bar: `min-h-14` with hairline top border (`border-t border-border/40`) and right-aligned CTA button (`h-8` or `h-9`).

### Empty States (`@/components/EmptyState`)

- Surface: `rounded-2xl border border-dashed border-border/60 bg-card/20 backdrop-blur-xs text-center`.
- Icon is bare (never boxed): `size-8 text-muted-foreground` (default) or `size-6` (compact).
- Clear heading, one-line hint description, and optional action button.

### Inline Notices (`@/components/InlineNotice`)

- Tones: `error` (destructive), `success` (emerald), `information` (sky).
- Surface: `rounded-xl border p-3.5 text-sm`, bare icon (`AlertCircle`, `CheckCircle2`, `Info`).
- No heavy saturated background boxes.

### Safe-Area & Cutout Handling

- Surfaces touching physical screen edges (e.g. `AppFooter`, bottom navigation bars) must own their safe-area insets (`pb-[calc(2rem+env(safe-area-inset-bottom,0px))]`) and extend their surface background to the edge of the viewport so that system cutouts and home indicators match the component surface rather than exposing the underlying page background.
- Root frames (`AppFrame`) must remain transparent and avoid applying double padding underneath bottom-anchored chrome.

### TV Scoreboard Presentation Rules

- **Zero Horizontal Scrolling**: Scoreboards and stage views (`GroupsView`, `SplitView`) must always fit within the 10-foot TV display without horizontal scrollbars (`table-fixed w-full overflow-hidden`).
- **Zero Unclickable Controls**: TV screens operate autonomously without mouse or touch interactions. View modes and statistics rotate automatically via monotonic presentation cycles (`podium` -> `winner` -> `stats` -> `table` -> `bracket`). Never rely on interactive button tabs for TV-only views.

### Tactile Physics & Optimistic Motion

- **Micro-Scale Feedback**: Interactive primitives must incorporate subtle tactile physics on press:
  - `Button`, `IconButton`: `enabled:active:scale-[0.97]`
  - `TournamentCard`: `active:scale-[0.99]`
  - `Checkbox`: `active:scale-[0.92]`
  - `SegmentedControl`, `TabsTrigger`: `active:scale-[0.98]`
- **Optimistic State Exit Transitions**:
  - Elements being deleted, archived, or restored must apply exit animation (`transition-all duration-200 ease-out`, scaling to `opacity-0 scale-95 pointer-events-none -translate-y-1` for ~180ms) prior to being purged from the client DOM.
- **Refresh-Free UI Invariant**:
  - UI components must never trigger `router.refresh()` or `window.location.reload()` upon state changes. Collections must update optimistically via local state or pure helpers (`useOptimisticList`), and server actions must never force client RSC re-fetches via `revalidatePath` on dynamic authenticated pages like `/dashboard`.

---

## 8. Verification & Enforcement

All UI additions and refactorings must pass the automated consistency and quality gate:

1. `npm run audit:ui` — scans 290+ files for UI violations (raw buttons, unstyled icons, missing clearance, unboxed tabs, broken heights). Baseline is **0 violations**.
2. `npm test` — all Vitest unit, contract, and integration tests pass.
3. `npm run typecheck` — TypeScript compiler passes with 0 errors.
4. `npm run build` — Next.js production build succeeds.
5. **Localization Parity**: 100% parity between `messages/en.json` and `messages/pl.json`. Zero hardcoded user strings.
