# Dartify Design System — Component Specification

Single source of truth for UI components. Rules here override ad-hoc styling anywhere in `src/`.
Related: `Design.md`, `AGENTS.md`, `.agents/skills/component-consistency-audit`.

Status legend: ✅ implemented in primitives · 🔧 primitive done, call sites still migrating.

---

## 1. Tokens

| Purpose | Token |
|---|---|
| Page / panel / overlay body | `bg-background` / `bg-card` / `bg-muted/20` |
| Hairline | `border-border/40` (dividers), `border-border/60` (controls) |
| Filled primary | `bg-primary-solid` + `text-primary-foreground` (≥ 4.5:1, WCAG AA) |
| Text | `text-foreground`, `text-muted-foreground` |
| Error | `text-destructive`, `border-destructive` |

`--primary` (3 85% 57%) is **only** for accents/borders/indicators — white on it measures 3.9:1 and fails AA.
Any filled surface carrying text must use `primary-solid` (3 85% 46%, 4.9:1). Never use arbitrary hex.

Control heights: **36px** (`h-9`) default · **32px** (`h-8`) dense/filter/table · **44px** (`h-11`) touch (scorer).
All clickable elements sharing a row must share one height.

---

## 2. Overlays (Dialog / Drawer / Sheet) ✅

Component: `Dialog`, `DialogContent`, `DialogHeader`, `DialogBody`, `DialogFooter` (`ui/dialog.tsx`).
No custom `fixed inset-0` shells.

```
┌──────────────────────────────────────────────┐
│ [icon] Title                              [×] │  Header  bg-card, border-b
│        One-line description (optional)        │
├──────────────────────────────────────────────┤
│  scrollable content                           │  Body    bg-muted/20 (distinct)
├──────────────────────────────────────────────┤
│                    [Secondary] [Primary]      │  Footer  bg-card, border-t
└──────────────────────────────────────────────┘
```

- **Header**: `<DialogHeader icon={<Trophy/>} title=… description=… onClose?>`. Icon is bare (no box), 20px, muted.
  Description truncates to one line. Close is an `IconButton` (tooltip "Close") on the far right — the only close affordance.
- **Body**: the only scroll region (`overflow-y-auto`, `stylized-scrollbar`), `p-5 gap-4`.
- **Footer**: **max 2 buttons**, right-aligned: secondary (outline) left, primary (filled) right. A dev warning fires when exceeded.
  Tertiary/extra actions belong in the body or a `MoreMenu`, not the footer. Destructive confirmations use the primary look.
- **Motion** (one definition, in `DialogContent`/`DialogOverlay`): overlay fade; panel `fade + zoom-95`, 200ms in / 150ms out.
  Never override per call site. Shadow `shadow-lg`, radius `rounded-2xl sm:rounded-3xl`.
- Mobile: full-width minus gutters, `max-h-[88dvh]`; back-gesture dismisses (`useDismissOnBack`).

---

## 3. "More" menu and context menus ✅

- Trigger: `<MoreMenu label={t('moreActions')}>` (`ui/more-menu.tsx`) → always the `MoreVertical` icon in a tertiary `IconButton`
  with tooltip. Never `MoreHorizontal`, never a custom button.
- Surface (`DropdownMenuContent`): `rounded-xl border-border/40 bg-popover p-1 shadow-md`, no ring, min-width 12rem.
- Item: `px-2.5 py-2 text-sm font-medium`, 16px bare icon, hover/focus `bg-muted/50` (no accent fill).
  Destructive item: `text-destructive`, hover `bg-destructive/10`. Separators `bg-border/40`.
- Do **not** pass padding/radius/shadow overrides to menu content or items — only width.

---

## 4. Form & settings controls

| Need | Component | Notes |
|---|---|---|
| Two mutually exclusive options | `SegmentedControl` | exactly 2 options; 3+ → select / radio list |
| On/off feature | `Checkbox` (round) + label | no switches, no square boxes |
| Text input | `Input` / `Textarea` inside `<Field>` ✅ | see below |
| Numeric step | `Counter` | |
| Image upload | `ImageUploadField` | Square/video aspect ratios; `cropShape="rounded-full"` for circular avatars; drag-and-drop, 5MB limit |

**Text fields** (`ui/input.tsx`, `ui/textarea.tsx`, `ui/field.tsx`): one surface everywhere —
`rounded-xl border-border/60 bg-muted/20`, focus ring `primary/40`, invalid `border-destructive`.
Layout: label → control → **one** hint line (`text-xs text-muted-foreground`). When validation fails the hint is
**replaced** by the error (`text-destructive`, `role="alert"`). Placeholder shows a realistic sample value
(e.g. `Friday Night Darts`), never an instruction. `aria-invalid`/`aria-describedby` are wired by `Field`.

**Layout of settings**: never nest boxes. Split sections with hairline dividers (`divide-y divide-border/40`).
Only standalone settings pages may show several separate boxed sections (one level deep).

---

## 5. Buttons ✅

| Role | `variant` | Look |
|---|---|---|
| Primary | `default` | filled red (`primary-solid`), white text |
| Secondary | `outline` | card surface + outline |
| Tertiary | `ghost` | text only, muted → foreground on hover. Only when nothing else fits |

Legacy `destructive`/`secondary`/`link` alias to these looks (deprecated; migrate then delete).
Sizes: `default` h-9, `sm`/`xs` h-8, `lg` h-11, `icon` 36px, `icon-sm` 32px.
One primary per view/overlay. Raw `<button>` is forbidden except inside primitives.

**Icon buttons**: `IconButton` (`ui/icon-button.tsx`) only. `label` is mandatory → tooltip + `aria-label`.
Icons are never placed inside a decorative box/tile.
**Iconography**: Strictly closed set exported exclusively from `@/components/icons`. Never import from external icon packages (e.g. `lucide-react`), never hand-roll raw inline `<svg>` elements, and never use unicode emojis/icons (🏆, 🥇, 🥈, 🥉, etc.) in UI or localization messages.

---

## 6. Badges & indicators ✅

- `StatusBadge` is the only badge. Tones: `neutral` (default), `brand` (single point of attention, e.g. in progress),
  `danger` (cancelled/failed). Text is always `text-foreground` on a faint tint — colour lives in the border (AA safe).
- Show a badge only when it carries state the user must act on or know. One badge per entity header.
- No status dots, pulsing/pinging elements or glows. (Skeleton `animate-pulse` is allowed; the active-thrower marker in
  the scorer is a static dot because it encodes information.)
- `positive`/`attention`/`information` tones are deprecated aliases of `neutral`; `live` prop removed.

---

## 7. Remaining components — specification stubs (to be migrated)

| Component | Spec |
|---|---|
| Tabs | Tier 1 `variant="line"` for page navigation; Tier 2 elevated pills for view switches/filters (h-9 / h-8); never solid primary |
| Cards / list rows | Entity stack: status → title → venue → date → capacity → right CTA; whole row is the link |
| Empty state | `EmptyState`: bare icon (`size-8` default, `size-6` compact; no nested badges/boxes), title, one-line hint, optional single action (`h-9` / `h-8`), dashed border surface (`size="default" \| "compact"`) |
| Inline notice | `InlineNotice`: neutral surface, bare icon, no coloured fills beyond `danger` |
| Tooltip | `TooltipGuide`; required for every icon-only control |
| Loading | skeletons only; spinners `Loader2` inside buttons |
| Top navigation bar | `AppHeader` with back button (`ArrowLeft`, ghost icon button) on sub-pages |
| In-page page header | `PageHeader` (`@/components/AppLayout`): unified `font-extrabold text-2xl sm:text-3xl`, optional bare `size-5 text-muted-foreground` icon element (e.g. `icon={<Shield />}`) for workflow/form pages, optional `divided` hairline divider (`pb-6 border-b border-border/40`), right-aligned `h-9` actions. Guardrail: never repeat navbar context in `eyebrow`. |
| Icons | Strictly closed set from `@/components/icons`; no external icon libraries, no raw `<svg>`, no unicode emojis/symbols |

---

## 8. Migration status & plan

Baseline (`npm run audit:ui`): 203 raw `<button>`, 12 `divide-x` wrap artefacts, 4 ad-hoc modal shells, 1 raw checkbox.

Done: tokens, Button, IconButton, MoreMenu, DropdownMenu, Dialog header/body/footer, Input/Textarea/Field, StatusBadge,
removal of `live` dots and decorative pulses, three "more" menus.

Next, in order:
1. Convert the 51 `DialogHeader` call sites to `icon/title/description` props; cap footers at 2 buttons.
2. Replace 203 raw `<button>` with `Button`/`IconButton` (audit script lists files).
3. Replace raw icon-only buttons with `IconButton` + tooltip (28 `size="icon"` sites).
4. Wrap every `Input`/`Textarea` usage in `Field` (hint → error); add sample-value placeholders in both locales.
5. Replace the 4 `MatchScorerClient` overlays with `Dialog`; resolve the 12 `divide-x` artefacts.
6. Remove deprecated aliases (`destructive`, `secondary`, `link`, legacy badge tones) and add audit rules for them.
