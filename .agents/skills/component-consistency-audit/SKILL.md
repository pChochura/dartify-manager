---
name: component-consistency-audit
description: >-
  Audits and enforces visual and component consistency across Dartify's screens, overlays, and workflows.
  Use this skill whenever auditing, reviewing, creating, or refactoring UI components, pages, dialogs, drawers,
  or interactive controls to ensure uniform styling, spacing, component reuse, and action patterns.
---

# Dartify Component & Visual Consistency Audit

This skill guides the inspection, auditing, and refactoring of UI components across Dartify (`src/app`, `src/features`, and `src/components`). Its primary objective is to guarantee that **equivalent actions use identical components, styling, spacing, and interaction patterns**, resulting in a cohesive experience across all screens, modals, and overlays.

---

## 1. Quick Automated Audit

Run the automated consistency audit script from the repository root:

```bash
npm run audit:ui
# or directly:
node .agents/skills/component-consistency-audit/scripts/audit-ui-consistency.mjs
```

To run in strict CI mode (fails with non-zero exit code on errors):

```bash
node .agents/skills/component-consistency-audit/scripts/audit-ui-consistency.mjs --strict
```

The script inspects all TSX/JSX files and flags:
- Raw HTML tags (`<button>`, `<input type="checkbox">`) bypassing shared UI primitives.
- Ad-hoc fixed full-screen modals bypassing `<Dialog>`.
- Arbitrary Tailwind hex classes (`bg-[#...]`) bypassing semantic tokens.
- Tier 2 tabs or filter chips using solid `bg-primary`.
- Tailwind `divide-x` artifacts on wrapping flexbox or multi-row grids.
- Action icon buttons missing `shrink-0` dedicated clearance.

---

## 2. Core Consistency Audit Checklist

When reviewing a screen, feature slice, or pull request, systematically evaluate against the following 10 pillars:

### Pillar 1: Action-to-Component Mapping
Refer to the [Action-to-Component Mapping Matrix](./references/design-tokens-and-rules.md#1-action-to-component-mapping-matrix).
* [ ] **Primary Action**: Exactly one solid primary button (`<Button variant="default">`) per view or dialog.
* [ ] **Secondary Actions**: Styled with `<Button variant="outline">` or `variant="ghost"`. Never raw `<button>` elements.
* [ ] **Destructive Actions**: Use `<Button variant="destructive">` and always require confirmation via a `<Dialog>`.
* [ ] **Close / Dismiss Buttons**: Use standard `<DialogHeader onClose={...}>` or `<DialogClose asChild><Button variant="ghost" size="icon">` with `size-9 p-0 rounded-xl`.
* [ ] **Numeric Steppers**: Use `<Counter>` from `@/components/ui/counter` for leg, set, or point adjustments.
* [ ] **Status Badges**: Use `<StatusBadge status={...} />` from `@/components/StatusBadge`.
* [ ] **Empty States**: Use `<EmptyState />` from `@/components/EmptyState`.
* [ ] **In-page Notices**: Use `<InlineNotice />` from `@/components/InlineNotice`.

### Pillar 2: Standardized Control Heights
Refer to the [Control Heights Scale](./references/design-tokens-and-rules.md#2-standardized-control-heights--sizing).
* [ ] **Top Bar Controls**: Header buttons, view switchers, search bars, clock badges, and icon toggles must be uniform **`h-9`** (36px).
* [ ] **Secondary Pills & Filters**: Sub-tabs, filter chips, and table row action buttons must be uniform **`h-8`** (32px).
* [ ] **Primary Form Buttons**: Standard `min-h-10` or `min-h-11`.
* [ ] **Touch Targets at Dartboard**: Match scorer controls must have at least 44px (`min-h-11` or `min-h-12`) touch targets for thumb operation.

### Pillar 3: Top Bar Back Button Consistency
Refer to the [Top Bar Back Button Contract](./references/design-tokens-and-rules.md#6-top-bar-back-button-contract).
* [ ] All sub-pages, edit screens, creation screens, and entity detail views must pass `backHref` and `backLabel` to `<AppHeader>`.
* [ ] Back buttons must use the unified ghost icon button (`ArrowLeft`, `size-4`, `h-9 w-9 rounded-xl`) rendered in `<AppHeader>`.
* [ ] Root hub screens (`/`, `/dashboard`, `/join`, `/leagues`, `/clubs`, `/scorer`, `/tv`) do not render a back button.

### Pillar 4: Form Save & Cancel Button Hierarchy & Placement
Refer to [Form Action Button Placement](./references/design-tokens-and-rules.md#7-form-action-button-placement--hierarchy).
* [ ] **Strictly INSIDE `<form>`**: Save and Cancel buttons must always sit inside the `<form>` element at the bottom (or within `<DialogFooter>` enclosed by `<form>`).
* [ ] **Ordering**: Cancel on the left (`variant="outline"`), Save/Submit on the right (`variant="default"` with `type="submit"`).
* [ ] **Container**: `flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2`.

### Pillar 5: Checkbox vs. SegmentedControl Heuristics
Refer to [Checkbox vs. SegmentedControl](./references/design-tokens-and-rules.md#8-checkbox-vs-segmentedcontrol-decision-heuristics).
* [ ] **`<SegmentedControl>`**: Use for 2–4 mutually exclusive modes, states, or formats (e.g. Instant vs. Scheduled, Public vs. Private, WDF vs. Continuous). Never hand-roll segmented controls with custom button grids.
* [ ] **`<Checkbox>`**: Use for independent boolean flags, permissions, or multi-select items. Always use `<Checkbox>` from `@/components/ui/checkbox` (custom `rounded-full` circular style). Never use native square `<input type="checkbox">` or custom switch sliders.

### Pillar 6: Settings Pages Grouping & Layout
Refer to [Settings Screen Pattern](./references/design-tokens-and-rules.md#9-settings-pages-grouping--layout-specification).
* [ ] Group settings into distinct cards (`rounded-2xl sm:rounded-3xl border border-border/50 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col`).
* [ ] Standard card header: `px-5 py-4 border-b border-border/40 bg-muted/10` with primary icon, uppercase title (`text-sm font-bold uppercase tracking-wider text-foreground`), and description (`text-xs text-muted-foreground`).
* [ ] Standard body padding: `p-5 sm:p-6 flex flex-col gap-5`.

### Pillar 7: Modals, Drawers & Overlays
Refer to [Modal Anatomy Standards](./references/design-tokens-and-rules.md#3-modal--overlay-anatomy-standards).
* [ ] All overlays and dialogs must use the shared `<Dialog>` primitives (`DialogContent`, `DialogHeader`, `DialogBody`, `DialogFooter`).
* [ ] No raw `<div className="fixed inset-0 z-50 bg-background/50...">` custom modal shells.
* [ ] Uniform padding:
  - Header: `px-5 py-4 border-b border-border/40 bg-muted/10`
  - Body: `p-5 flex flex-col gap-4 overflow-y-auto overscroll-contain stylized-scrollbar`
  - Footer: `px-5 py-3.5 border-t border-border/40 bg-muted/10 flex items-center justify-end gap-2.5`
* [ ] Containers: `rounded-2xl sm:rounded-3xl border border-border/50 bg-card shadow-2xl overflow-hidden`.

### Pillar 8: Two-Tier Tab Hierarchy & Filter Strips
Refer to [Pill & Filter Strip Formatting](./references/design-tokens-and-rules.md#5-pill-badge--filter-strip-formatting).
* [ ] **Tier 1 (Page/Entity Navigation)**: `<TabsList variant="line">` with hairline bottom border (`border-b border-border/40`) and bottom indicator line (`after:h-0.5 after:bg-primary after:rounded-full`). Tabs use `<TabsBadge>` for counts.
* [ ] **Tier 2 (View Switchers & Filter Chips)**: `<TabsList variant="default">` or `<TabsList size="sm">` with unboxed elevated card pills (`bg-card border border-border/60 text-foreground font-semibold shadow-xs` when active; `h-9` or `h-8`).
* [ ] **Never use solid `bg-primary` on selection tabs or filters**: Reserve solid primary exclusively for primary CTA buttons.
* [ ] **Filter strip line limits**: Maximum 1 line on desktop, maximum 2 balanced lines on mobile (`grid-cols-2` or `grid-cols-3` with `sm:flex`).

### Pillar 9: Entity Presentation Parity
Refer to [Entity Presentation & Card Parity](./references/design-tokens-and-rules.md#4-entity-presentation--card-parity).
* [ ] Tournament, match, club, and player cards across `/join`, `/dashboard`, `/leagues`, and detail views must convey the exact same metadata stack in the same order:
  1. Status indicator at top (`StatusBadge` only).
  2. Primary entity title.
  3. Location / venue info (`Building2` + `MapPin`).
  4. Scheduled date & time (`Calendar`).
  5. Capacity & participant metrics (`Users`).
  6. Right-aligned action CTA button (`h-8` or `h-9`) or stat summary column.
* [ ] Action buttons (edit, delete, menu) on cards or badges must have dedicated flex clearance (`flex items-center gap-1.5 shrink-0`) and never overlap status badges or titles.

### Pillar 10: Spacing, Dividers & Dark-First Semantic Tokens
Refer to the [Semantic Token Dictionary](./references/design-tokens-and-rules.md#10-dark-first-semantic-tokens).
* [ ] Semantic dark-first tokens only: `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `border-border/40`, `bg-primary`, `text-destructive`.
* [ ] **Zero arbitrary hex colors** (`-[#[...]]`).
* [ ] **No `divide-x` wrapping artifacts**: Never use `divide-x` on `flex-wrap` or multi-row grids. Use gap spacing or continuous horizontal flex strips (`overflow-x-auto stylized-scrollbar`).
* [ ] Scores, PINs, leg counts, checkout routes, and board numbers must use `font-mono`.

---

## 3. Remediation Workflow

1. **Top Bar Back Buttons**:
   ```tsx
   // Sub-route header
   <AppHeader
     context={tournament.name}
     backHref="/dashboard"
     backLabel={t('backToDashboard')}
   />
   ```

2. **Form Save & Cancel Placement**:
   ```tsx
   <form onSubmit={handleSubmit} className="flex flex-col gap-6">
     {/* Form Fields & Sections */}
     <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-2">
       <Button asChild variant="outline" size="lg" className="w-full sm:w-auto rounded-xl px-6 font-semibold">
         <Link href="/parent-route">{tCommon('cancel')}</Link>
       </Button>
       <Button type="submit" size="lg" disabled={saving} className="w-full sm:w-auto rounded-xl px-8 font-bold shadow-xs gap-2">
         {saving ? <Loader2 className="animate-spin size-4" /> : <Save className="size-4" />}
         <span>{t('save')}</span>
       </Button>
     </div>
   </form>
   ```

3. **Replacing Hand-Rolled Mode Buttons with `<SegmentedControl>`**:
   ```tsx
   // ❌ Anti-pattern: Hand-rolled grid with raw <button>
   <div className="grid grid-cols-2 gap-2">
     <button onClick={() => setMode('instant')}>...</button>
     <button onClick={() => setMode('planned')}>...</button>
   </div>

   // ✅ Standardized
   import { SegmentedControl } from "@/components/ui/segmented-control";
   <SegmentedControl<boolean>
     value={isScheduled}
     onChange={setIsScheduled}
     columns={2}
     options={[
       { value: false, label: t('playNow'), icon: Zap },
       { value: true, label: t('planned'), icon: Calendar },
     ]}
     ariaLabel={t('scheduleMode')}
   />
   ```

4. **Replacing Custom Switches with `<Checkbox>`**:
   ```tsx
   // ❌ Anti-pattern: Custom role="switch" slider
   <button type="button" role="switch" aria-checked={val} onClick={() => setVal(!val)}>
     <span className="..." />
   </button>

   // ✅ Standardized
   import { Checkbox } from "@/components/ui/checkbox";
   <Checkbox
     checked={val}
     onCheckedChange={(checked) => setVal(Boolean(checked))}
     className="size-5 rounded-full shrink-0"
   />
   ```

---

## 4. Verification

After applying consistency fixes, execute the mandatory verification suite:

```bash
# 1. Run UI consistency audit
npm run audit:ui

# 2. Run unit & integration tests
npm test

# 3. TypeScript compiler check
npm run typecheck

# 4. Production build check
npm run build
```
