# Dartify Design Tokens, Component Mappings & Consistency Guardrails

This reference document defines the canonical UI components, styling tokens, control heights, and interaction patterns required across all Dartify surfaces. Use this as the definitive standard when evaluating or resolving audit findings.

---

## 1. Action-to-Component Mapping Matrix

Identical user actions across any screen, card, or overlay must use the exact same component and variant.

| User Action / Intent | Required Component | Allowed Props & Classes | Anti-pattern / Prohibited |
| :--- | :--- | :--- | :--- |
| **Primary Action (View/Page)** | `<Button variant="default">` | `size="default"` (`min-h-10 px-4`) or `size="sm"` (`h-9 px-3`) or `size="lg"` (`min-h-11 px-8`). Only 1 per view/modal. Terminal actions support `celebrateOnClick`. | Multiple solid primary buttons competing on one screen; custom styled `<button>`. |
| **Secondary / Neutral Action** | `<Button variant="outline">` or `<Button variant="ghost">` | Standard heights `h-9` or `h-8` or `size="lg" px-6`. | Raw `<button class="border ...">`. |
| **Destructive Action** | `<Button variant="destructive">` | Always requires a confirmation `<Dialog>`. | Red `<button>`, or destructive actions without confirmation. |
| **Close / Dismiss Overlay** | `<DialogHeader onClose={...}>` or `<DialogClose asChild><Button variant="ghost" size="icon">` | `size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground` | Ad-hoc `X` text, unstyled button, or close button missing from top-right. |
| **Action Icon (Card/Row)** | `<Button variant="ghost" size="icon" className="shrink-0 size-8 sm:size-9">` | Must have `shrink-0` and dedicated flex clearance. | Floating absolute icon overlapping badges or title text; unstyled `<button>`. |
| **Tier 1 Navigation (Page-level)** | `<TabsList variant="line">` | Hairline bottom border (`border-b border-border/40`), active indicator line with smooth scale-x and opacity transition (`after:h-0.5 after:bg-primary-solid after:rounded-full`). | Boxed tab containers; solid filled tab buttons. |
| **Tier 2 Mode Switch / Filter** | `<TabsList variant="default">` / `<TabsList size="sm">` | Unboxed elevated card pills (`bg-card border-border/60 text-foreground font-semibold shadow-xs` when active; `h-9` or `h-8`). | Solid `bg-primary` on selection tabs; heavy outer bordered tab bars. |
| **Binary / Segmented Mode Choice** | `<SegmentedControl>` | Standard segmented toggle primitive (`@/components/ui/segmented-control.tsx`). | Ad-hoc paired `<button>` grids with custom border toggling. |
| **Binary Checkbox / Toggle** | `<Checkbox>` | `@/components/ui/checkbox.tsx` (custom `rounded-full` circular style with `animate-checkmark-pop`). | Native square browser `<input type="checkbox">` or custom switch buttons. |
| **Numeric Increment/Decrement** | `<Counter>` | `@/components/ui/counter.tsx` (e.g. legs, sets, target scores). | Ad-hoc `+` and `-` button pairs. |
| **Entity Status Display** | `<StatusBadge status={...} />` | `@/components/StatusBadge.tsx` (paired with icon and localized text). | Raw `<span>` with arbitrary emerald/amber/red classes; raw untranslated status string. |
| **Empty State** | `<EmptyState icon={...} title={...} description={...} action={...} />` | `@/components/EmptyState.tsx`. | Custom dashed border box with arbitrary padding and text. |
| **In-Page Alert / Notice** | `<InlineNotice tone="error" \| "warning" \| "info" \| "success">` | `@/components/InlineNotice.tsx` (smooth GPU grid layout expansion via `animate-banner-expand`). | Ad-hoc `bg-red-500/10 border-red-500` div. |
| **Collapsible Banner Container** | `<CollapsibleBanner open={...}>` | `@/components/ui/collapsible-banner.tsx` (GPU accordion interpolation `0fr <-> 1fr`). | Sudden unmounting causing jarring layout jumps. |
| **Modals, Dialogs & Drawers** | `<Dialog>` + `<DialogContent>` + `<DialogHeader>` + `<DialogBody>` + `<DialogFooter>` | `@/components/ui/dialog.tsx`. | Ad-hoc `fixed inset-0 z-50 bg-background/50` custom modal divs. |

---

## 2. Standardized Control Heights & Sizing

Uniform heights ensure optical alignment across navigation bars, headers, and toolbars:

* **`h-9` (36px)**:
  * Top bar interactive controls (AppHeader, TVHeader).
  * Main action buttons (`Button size="sm"` with `h-9`).
  * Primary view switchers & mode switchers.
  * Search input fields, language selector, theme toggle, and fullscreen toggle.
* **`h-8` (32px)**:
  * Secondary form pills, sub-tabs, table filters, search chips.
  * Inline table row actions (`Button size="xs"` with `min-h-8`).
* **`min-h-10` (40px)** / **`min-h-11` (44px)**:
  * Primary form submission buttons.
  * Form inputs (`h-11 rounded-xl bg-background/35 border-border/70`).
  * Mobile-first player join and match scorer touch controls (ensuring 44px+ touch targets for oche throwers).
* **Tier 1 Navigation Tabs**:
  * Underline tabs use standard vertical padding: `py-2.5 sm:py-3`.

---

## 3. Modal & Overlay Anatomy Standards

All dialogs, modals, and drawers must use `@/components/ui/dialog.tsx` components to guarantee mobile safe areas, focus trapping, synthetic Escape dismissal, and background backdrop blur:

```tsx
<Dialog open={isOpen} onOpenChange={setIsOpen}>
  <DialogContent className="max-w-md">
    <DialogHeader onClose={() => setIsOpen(false)}>
      <DialogTitle>{t('modalTitle')}</DialogTitle>
      <DialogDescription>{t('modalDescription')}</DialogDescription>
    </DialogHeader>
    <DialogBody className="gap-4">
      {/* Scrollable form/body content */}
    </DialogBody>
    <DialogFooter>
      <Button variant="outline" onClick={() => setIsOpen(false)}>
        {t('cancel')}
      </Button>
      <Button variant="default" onClick={handleConfirm}>
        {t('confirm')}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### Overlay Specifications
* **Header**: `px-5 py-4 border-b border-border/40 bg-muted/10` with title, optional description, and standard ghost `XIcon` close button.
* **Body**: `flex-1 min-h-0 overflow-y-auto overscroll-contain stylized-scrollbar p-5 flex flex-col gap-4`.
* **Footer**: `px-5 py-3.5 border-t border-border/40 bg-muted/10 flex items-center justify-end gap-2.5 shrink-0`.
* **Container**: `rounded-2xl sm:rounded-3xl border border-border/50 bg-card text-card-foreground shadow-2xl overflow-hidden`.

---

## 4. Entity Presentation & Card Parity

Elements representing the same entity (tournament, match, club, player) across `/join`, `/dashboard`, `/leagues`, and detail headers must render the exact same visual stack in identical order:

1. **Status Indicator** (`StatusBadge` only; avoid competing badges or tags).
2. **Primary Title** (`text-base sm:text-lg font-bold text-foreground truncate`).
3. **Location / Venue Info** (`Building2` + `MapPin` icons with `text-muted-foreground text-xs`).
4. **Scheduled Date & Time** (`Calendar` icon with localized date/time).
5. **Capacity & Participant Metrics** (`Users` icon with font-mono counts).
6. **Right-aligned Action CTA** (`h-8` or `h-9` Button) or stat summary column.

---

## 5. Pill, Badge & Filter Strip Formatting

* **Line Constraints**: All filter strips, status pills, and mode switchers must render on **1 line on desktop** and a maximum of **2 balanced lines on mobile**.
* **Column Grids Over Unconstrained Flex-Wrap**: Use responsive grids (`grid-cols-2`, `grid-cols-3` with `sm:flex`) to prevent orphaned buttons or uneven whitespace.
* **Inactive Option Affordance**: Inactive selectable chips must provide clear affordance:
  `border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60`.
* **Never use Tailwind `divide-x` on wrapping containers**: Wrapping grids or `flex-wrap` rows with `divide-x` produce orphaned vertical pipes (`|`). Use continuous horizontal scroll strips (`flex items-stretch divide-x ... overflow-x-auto stylized-scrollbar`) or container gaps.

---

## 6. Top Bar Back Button Contract

All sub-pages, edit screens, creation screens, and entity detail screens must provide a contextual back button in the top bar using `<AppHeader>`:

```tsx
<AppHeader
  context={entity.name}
  backHref="/parent-route"
  backLabel={t('parentSection')}
/>
```

### Route-to-BackHref Mapping:
* **Tournament Creation / Details**: `/dashboard/tournaments/new` and `/dashboard/tournaments/[id]` → `backHref="/dashboard"`
* **Tournament Edit**: `/dashboard/tournaments/[id]/edit` → `backHref="/dashboard/tournaments/[id]"`
* **League Creation / Edit**: `/dashboard/leagues/new` and `/dashboard/leagues/[id]/edit` → `backHref="/dashboard?tab=leagues"`
* **Public League View**: `/leagues/[slug]` → `backHref="/leagues"`
* **Club Dashboard**: `/dashboard/clubs` → `backHref="/dashboard"`
* **Club Creation / Management**: `/dashboard/clubs/new` and `/dashboard/clubs/[id]` → `backHref="/dashboard/clubs"`
* **Public Club View**: `/clubs/[slug]` → `backHref="/clubs"`
* **TV Pair Screen**: `/tv/pair` → `backHref="/tv"`
* **Player Join Detail**: `/join/[slug]` → `backHref="/join"`
* **Public Tournament Bracket**: `/tournaments/[id]` → `backHref="/join"`
* **Settings**: `/settings` → `backHref="/dashboard"`

---

## 7. Form Action Button Placement & Hierarchy

Form action buttons (Save / Submit and Cancel) must follow strict placement rules:

* **Placement strictly INSIDE `<form>`**:
  The action buttons must always be rendered inside the `<form>` element at the bottom (or inside `<DialogFooter>` enclosed by `<form>`), guaranteeing native Enter-key submission and form association.
* **Ordering**:
  Cancel button on the left, Save/Submit button on the right:
  ```tsx
  <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
    <Button asChild variant="outline" size="lg" className="w-full sm:w-auto rounded-xl px-6 font-semibold">
      <Link href="/parent-route">{tCommon('cancel')}</Link>
    </Button>
    <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto rounded-xl px-8 font-bold shadow-xs gap-2">
      {submitting ? <Loader2 className="animate-spin size-4" /> : <Save className="size-4" />}
      <span>{t('save')}</span>
    </Button>
  </div>
  ```
* **Dialog Forms**:
  In modals, wrap `DialogBody` and `DialogFooter` inside `<form>` so the footer buttons remain within the form context.

---

## 8. Checkbox vs. SegmentedControl Decision Heuristics

Choosing between `<Checkbox>` and `<SegmentedControl>` must follow a deterministic rule:

1. **Use `<SegmentedControl>` when**:
   * Choosing between **2 to 4 mutually exclusive modes, states, or formats** where both states have distinct semantic labels (e.g., Timing: "Play Now" vs "Planned"; Visibility: "Public" vs "Private"; Approval: "Instant Entry" vs "Approval Required"; Fee: "Free Entry" vs "Entry Fee Required"; Rotation: "WDF Leg Reset" vs "Continuous").
   * The options represent radio/mode choices, not boolean checklists.
   * Never hand-roll a segmented control with `<div className="grid grid-cols-2">` and raw `<button>` elements.

2. **Use `<Checkbox>` when**:
   * Controlling an **independent boolean flag or permission** (e.g., "Remember this device", "Terms of service consent", row selection in rosters or tables).
   * The control is a self-contained toggle on a card or form row.
   * Always use `<Checkbox>` from `@/components/ui/checkbox` (custom `rounded-full` circular style). Never use raw HTML `<input type="checkbox">` or ad-hoc `<button role="switch">` sliders.

---

## 9. Settings Pages Grouping & Layout Specification

All settings screens (`/settings`, `/dashboard` venue settings, club settings, player profile) must follow the unified Settings Card Pattern:

1. **Card Shell**:
   `rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col`
2. **Card Header**:
   `px-5 py-4 border-b border-border/40 bg-muted/10 flex flex-wrap items-center justify-between gap-3`
   * Left: Primary icon (`size-5 text-primary shrink-0`) + Title (`text-sm font-bold uppercase tracking-wider text-foreground`) + Description (`text-xs text-muted-foreground`).
   * Right: Master toggle or auxiliary action (e.g. `<Checkbox>`, `<Badge>`, or test button).
3. **Card Body**:
   * Row-based options: `flex flex-col divide-y divide-border/30` with `p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`.
   * Form-based fields: `p-5 sm:p-6 flex flex-col gap-5`.
4. **Action Footer**:
   Right-aligned primary CTA (`size="lg"` or `h-10 px-8 rounded-xl font-bold`) inside the `<form>`.

---

## 10. Dark-First Semantic Tokens

Dartify strictly disallows arbitrary hex colors. Always map styles to semantic tokens:

| Role | Semantic Token | Meaning |
| :--- | :--- | :--- |
| **Canvas** | `bg-background` | Deep slate canvas |
| **Surfaces** | `bg-card`, `bg-muted/20`, `bg-muted/10` | Elevated cards, dialog bodies, and headers |
| **Text** | `text-foreground`, `text-muted-foreground` | High-contrast copy and secondary metadata |
| **Borders** | `border-border/40`, `border-border/60` | Hairline dividers and surface boundaries |
| **Brand CTA** | `bg-primary text-primary-foreground` | Primary action buttons and active brand cues |
| **Destructive**| `text-destructive`, `bg-destructive` | Destructive actions, errors, and forfeits |
| **Monospace** | `font-mono` | Scores, PINs, leg counts, checkout routes, board numbers |

---

## 11. Motion, Micro-Animations & Zero-Latency Rules

To balance athletic sports responsiveness with high-end polish, Dartify enforces a strict 4-tier motion architecture:

### 1. Action-Finishing Celebrations (`celebrateOnClick={true}`)
* **Permitted**: Terminal milestone actions concluding a workflow (e.g. creating/saving tournaments, starting tournaments, finalizing matches, claiming guest entries, and `DialogActions` confirm buttons).
* **Behavior**: Emits 8 radiant micro-particles (`animate-particle-burst`) and an expanding ripple wave (`animate-celebration-ring`) in a 450ms non-blocking pointer-events-none layer.

### 2. Smooth Layout Banners (`CollapsibleBanner`, `InlineNotice`)
* **Behavior**: Dynamic notices expand and collapse using GPU CSS Grid row interpolation (`grid-template-rows: 0fr <-> 1fr` at 200ms `ease-out`) via `animate-banner-expand` and `animate-banner-collapse`.
* **Rule**: Banners must push adjacent layout down fluidly when mounting and glide it up when dismissed; sudden layout jumps are prohibited.

### 3. Tactile Control Feedback
* **Buttons**: Subtle active tap scale `enabled:active:scale-[0.96]`.
* **Checkboxes**: Tactile spring scale pop on check selection (`animate-checkmark-pop`).
* **Tabs**: Underline indicator smoothly transitions scale-x and opacity.

### 4. Strict Zero-Latency Exclusion Zones (NO Delay / NO Animations)
* **Match Scorer Keypad (`/scorer`, `/match`)**: Number keys (0–9), BUST, Backspace, modifiers (D, BULL), and quick score presets (26, 60, 100, 140, 180) MUST use `static={true}` with `transition: none`. Active scale squishing and transition delays are forbidden on live scoring keypads to guarantee 0ms latency at the oche.
* **TV Scoreboards & Live Board Stations (`/tv`, `/board`)**: Live score and leg state updates must flip instantaneously without decorative transitions to remain synchronous with dartboard caller announcements.
* **Bulk Check-in Rosters**: Rapid attendee marking across 32–128 players must register without multi-step celebratory delays.
* **Accessibility**: All decorative animations are disabled under `@media (prefers-reduced-motion: reduce)`.
