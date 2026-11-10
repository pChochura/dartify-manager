# Dartify Player Mobile Design System
*Derived from the official Dartify Figma Mobile App Templates (Key: `5tF1zonEezDsYFmgvkvMjn`)*

---

## 1. Executive Summary & Scope

The **Dartify Player Mobile Design System** specifies the user interface, interaction models, and visual foundations for the mobile player experience. Unlike the tournament organizer console or venue TV scoreboards, this application is dedicated exclusively to **the darts player** for two core workflows:

1. **Training & Practice:** Daily challenges, streak tracking, structured training routines (such as *420 Doubles*, *Around the Clock*, *Bob’s 27*, *Shanghai*, *Cricket*, and *Highscore*), and long-term personal analytics.
2. **Score Inputting & Live Play:** Low-friction, high-speed scoring right at the oche (dartboard throw line) supporting solo practice, 1v1 duels, and 3–8 player local matches via both **Per-Turn** and **Per-Dart** scoring.

### Ergonomic & Environmental Requirements
* **Single-Handed Thumb Reach:** High-priority tap targets (keypad keys, confirmation CTAs, undo actions) are weighted toward the lower half of the 890px viewport.
* **Dartboard Glare Resistance:** High contrast dark-first palette (`#1E2225` canvas with `#EF3F36` crimson accents and `#D1D1D1` text) prevents eye strain and glare under direct venue dartboard spotlights.
* **Zero-Friction Scoring:** Massive numeric readouts (up to 64px) readable from 2.37 meters (standard dartboard throwing distance) with instantaneous haptic and visual feedback.
* **Strict Zero-Latency Keypad Execution:** Numeric keys (0–9), BUST, backspace, modifiers (D, BULL), and preset score buttons strictly use `static={true}` with `transition-none`. Decorative active scale squishing (`active:scale-[0.96]`) and transition delays are forbidden on live scoring keypads to guarantee instantaneous 0ms touch registration without spongy key bounce during rapid throwing at the oche.
* **Milestone Victory Celebrations:** In-game scoring is strictly 0ms without delay, but final match completion triggers celebratory micro-burst particle feedback (`celebrateOnClick` on the final victory CTA) and tactile haptic confirmation.

---

## 2. Design Tokens & Foundations

### 2.1 Theme & Color Palette

The system defines a dual-theme token structure with **Dark Mode** as the primary default and **Light Mode** as an accessible alternative.

```
+---------------------------------------------------------------------------------+
|                                 CORE THEME TOKENS                               |
+---------------------+-------------------+-------------------+-------------------+
| Role                | Dark Theme (Def.) | Light Theme       | Usage             |
+---------------------+-------------------+-------------------+-------------------+
| Canvas Background   | #1E2225           | #CEDAE3           | Screen background |
| Primary Surface     | #677580           | #B8C9D6           | Switchers, pills  |
| Secondary Surface   | #525D66           | #99A8B2           | Cards, borders    |
| Text Primary        | #D1D1D1           | #1A1A1A           | High-read text    |
| Brand Accent        | #EF3F36           | #EF3F36           | Primary CTAs, 180 |
| Wood / Board Accent | #504134           | #504134           | Dartboard styling |
+---------------------+-------------------+-------------------+-------------------+
```

#### Detailed Token Reference

| Figma Token Name | Hex / RGBA Value | Tailwind Class / Role | Description & Application |
| :--- | :--- | :--- | :--- |
| `dark/background` | `#1E2225` | `bg-[#1E2225]` | Base dark canvas; deep charcoal slate (never pure `#000`). |
| `dark/primary` | `#677580` | `bg-[#677580]` | Mid-tone slate surface; active tab pills, floating panels, snackbars. |
| `dark/secondary` | `#525D66` | `bg-[#525D66]` | Card surface, subtle container backgrounds, input borders. |
| `dark/text primary` | `#D1D1D1` | `text-[#D1D1D1]` | Primary readable typography, high legibility without harsh glare. |
| `accent` | `#EF3F36` | `bg-[#EF3F36]`, `text-[#EF3F36]` | Dartify vibrant crimson; primary action buttons, active streak dots, "No score" alerts, checkout paths. |
| `light/background` | `#CEDAE3` | `bg-[#CEDAE3]` | Soft pale slate canvas for light-mode rendering. |
| `light/primary` | `#B8C9D6` | `bg-[#B8C9D6]` | Light-mode mid surface for tabs and badges. |
| `light/secondary` | `#99A8B2` | `bg-[#99A8B2]` | Light-mode card background and border stroke. |
| `light/text primary`| `#1A1A1A` | `text-[#1A1A1A]` | High-contrast dark typography on light backgrounds. |
| `overlay/scrim` | `rgba(0, 0, 0, 0.70)` | `bg-black/70` | Modal backdrops, confirmation sheets, dialog dimming. |
| `overlay/subtle` | `rgba(0, 0, 0, 0.40)` | `bg-black/40` | Subtle gradient overlays and depth backdrops. |
| `surface/glass-dark`| `rgba(82, 93, 102, 0.70)`| `bg-[#525D66]/70` | Translucent frosted cards with backdrop blur. |

---

### 2.2 Typography System

The interface pairs **Inter** (for numeric clarity and crisp interface controls) with **PT Sans** (for contextual hints and natural readable descriptions).

| Level / Role | Font Family | Weight | Size | Line Height | Usage Example |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display Mega** | Inter | 400 Regular | 64px | 1.0 | Solo match remaining "TO GO" score display |
| **Display Large**| Inter | 700 Bold | 48px | 1.1 | Legs/Sets won counters, turn score summary |
| **Display Medium**| Inter | 700 Bold | 40px | 1.1 | 420 practice accumulated points, countdowns |
| **Headline 1** | Inter | 700 Bold | 32px | 1.2 | X01 finished victor banner, leg score header |
| **Headline 2** | Inter | 700 Bold | 30px | 1.2 | Mode selection titles ("501", "301") |
| **Headline 3** | Inter | 700 / 400 | 24px | 1.2 | Screen header ("daily challenge"), setup titles |
| **Subhead** | Inter | 700 Bold | 20px / 22px | 1.3 | Dialog prompts ("how many throws?"), card titles |
| **Control / Button**| Inter | 700 Bold | 16px | 1.2 | CTA labels, Numberpad digits, switcher options |
| **Body 1** | Inter | 400 Regular | 16px | 1.4 | Form inputs, player names, settings toggles |
| **Body 2** | PT Sans / Inter| 400 Regular | 14px | 1.4 | Descriptions, adaptive checkout suggestions |
| **Body 2 Bold** | Inter | 700 Bold | 14px | 1.4 | Card subheadings, highlighted statistics |
| **Table Header** | Inter | 700 Bold | 12px | 1.2 | Column labels (`S`, `L`, `PLAYER`, `LAST`, `AVG`, `TO GO`) |
| **Caption** | Inter | 400 Regular | 12px | 1.3 | Timestamp, sub-values, secondary hints |
| **Micro Badge** | Inter | 700 / 400 | 10px | 1.1 | Day indicators (`T`, `W`, `T`, `F`, `S`), pill tags |

---

### 2.3 Layout & Viewport Geometry

```
           400px (Base Canvas Viewport)
+------------------------------------------------+
|  [30px Margin]   [340px Content Area]   [30px] |
|                                                |
|  +------------------------------------------+  |
|  | Card / Component Container (w: 340px)    |  |
|  +------------------------------------------+  |
|                                                |
|  +--------------------+  +------------------+  |
|  | Half CTA (150px)   |  | Half CTA (150px) |  |
|  +--------------------+  +------------------+  |
|  (Gap: 20px - Total: 320px + 10px margins)     |
+------------------------------------------------+
```

* **Standard Viewport:** `400px` width $\times$ `890px` height.
* **Content Container:** Fixed `340px` width (`max-w-[340px] mx-auto`), leaving symmetric `30px` lateral margins.
* **Spacing Scale:**
  * `4px`: Micro gap (streak icons, icon-to-badge gaps)
  * `8px`: Standard element padding, tag row padding
  * `10px`: Standard layout gap between cards, inner card padding
  * `16px`: Form field vertical spacing, snackbar padding
  * `20px`: Major section dividers, modal padding
  * `30px`: Screen edge margins, header top offsets

#### Border Radius Scale
* `4px` (`rounded-sm`): Text inputs, form entry boxes, snackbars, table rows.
* `10px` (`rounded-lg`): Standard containers (`Daily challenge card`, `Entry card`, `Input button`).
* `18px`: Circular day indicators in streak tracker.
* `25px`: Small pill action buttons (`75px x 50px`).
* `50px` (`rounded-full`): Switchers/segmented controls, large pill buttons (`150px x 100px`), primary `Simple button`, tiny circle icon buttons (`34px x 34px`).
* `75px`: Big circular action buttons (`150px x 150px`).

---

## 3. Component System Library

### 3.1 Buttons (`COMPONENT_SET "Buttons"`)

| Variant Name | Dimensions | Shape | Fill / Stroke | Radius | Use Case |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Size=Big, Shape=Pill** | `150px x 100px` | Pill | `bg-[#EF3F36]` | `50px` | Game score presets ("501", "301", "Cricket") |
| **Size=Big, Shape=Circle** | `150px x 150px` | Circle | `bg-[#677580]` | `75px` | Primary score throw confirmation, start game |
| **Size=Small, Shape=Pill** | `75px x 50px` | Pill | `bg-[#EF3F36]` | `25px` | Quick throw values (e.g. 20, 60, 100) |
| **Size=Small, Shape=Circle**| `75px x 75px` | Circle | `bg-[#677580]` | `37.5px`| Secondary actions |
| **Size=Tiny, Shape=Circle** | `34px x 34px` | Circle | `bg-[#677580]` | `50px` | Stepper `+`/`-`, header back icon, voice trigger |
| **Simple button (CTA)** | `340px x 55px` (or hug) | Full Pill | `bg-[#EF3F36]` | `50px` | Primary bottom CTA ("Save and close", "Continue") |

---

### 3.2 Form & Navigation Controls

#### 1. Input Button (`COMPONENT_SET "Input button"`)
Used for tournament/match setup options, player selection, and rule configurations.
* **`Type=Simple`:** `340px x 55px`, stroke: `2px solid #525D66`, radius: `10px`. Contains left icon (24px) + title text (16px Bold).
* **`Type=Custom`:** `340px x hug`, stroke: `2px solid #525D66`, radius: `10px`. Contains left icon + title text + right-aligned tag badge / match type ("Double Out", "Single In").

#### 2. Switcher (`COMPONENT "Switcher"`)
A dual-state segmented toggle control.
* **Dimensions:** Hug content, padding: `4px`, radius: `50px`.
* **Surface:** `bg-[#677580]` background.
* **Segment Active State:** `bg-[#EF3F36]` or high-contrast pill with `text-[#D1D1D1]`.
* **Examples:** *Per Turn Score* vs *Per Dart Score*, *Default* vs *Adaptive* checkout suggestions.

#### 3. Counter (`COMPONENT "Counter"`)
Stepper control for incrementing legs, sets, or numeric thresholds.
* **Components:** 
  * Left: `Size=Tiny, Shape=Circle` button with `Icons/Minus`.
  * Center: Centered number (24px Bold Inter) and subtitle label (12px Inter).
  * Right: `Size=Tiny, Shape=Circle` button with `Icons/Plus`.

---

### 3.3 Training & Challenge Cards

#### 1. Daily Challenge Card (`COMPONENT "Daily challenge card"`)
* **Container:** `340px` width, `bg-[#525D66]`, radius: `10px`, padding: `10px`, gap: `10px`.
* **Header:** Title + status pill badge (`bg-[#EF3F36]` or `bg-[#677580]`).
* **Weekly Streak Row:** 7 circular badges (18px radius, `34px x 34px`):
  * Completed days: `bg-[#EF3F36]` with day initial (`M`, `T`, `W`, `T`, `F`, `S`, `S`).
  * Incomplete days: `bg-[#677580]` with day initial.
* **Description:** 14px PT Sans detailing the challenge objective (e.g., "Hit 5 doubles in fewer than 20 darts").

#### 2. Entry Card (`COMPONENT "Entry card"`)
* **Container:** `340px` width, `bg-[#525D66]`, radius: `10px`, padding: `10px`.
* **Content:** Mode icon (e.g. Robot, Target, Trophy) + Game mode title ("X01", "420", "Cricket") + Mode badge ("Standard") + Right chevron.

---

### 3.4 In-Game Scoring Interfaces

#### 1. X01 Standard Numberpad + No Score Keypad (`#146:1489`)
Engineered specifically for entering turn scores without looking away from the dartboard:
* **Numeric Grid (0–9):** High-contrast buttons with 2px `#525D66` borders and 24px Bold digits.
* **"No Score" Bust / Miss Button:** Dedicated wide button with `bg-[#EF3F36]` accent fill and 16px Bold text to register 0 immediately with a single tap.
* **Action Row:** Left-aligned `Undo` icon button + Right-aligned `Done` confirmation button.

#### 2. 420 Training Keypad
Specialized keypad for the classic "420 Doubles" practice routine (3 darts thrown at each double from D1 to D20 + Bull):
* **Hit Counter Buttons:** Quick buttons `1`, `2`, `3` for the number of successful hits on the active target double.
* **Miss Button:** High-contrast `no score` button (`bg-[#EF3F36]`).
* **Target Banner:** Massive display of current double target (e.g. `D1`, `D2`, ..., `Bull`), running score (`points: 180`), and personal benchmark (`high score: 240`).

#### 3. Multiplayer Match Table (3–8 Players)
Compact tabular scoreboard maintaining real-time legibility:
* **Columns:**
  * `S`: Sets won (12px Bold)
  * `L`: Legs won (12px Bold)
  * `PLAYER`: Player name with throwing indicator dart/dot
  * `LAST`: Score of previous turn (e.g. `140`)
  * `AVG`: Running 3-dart average (e.g. `78.4`)
  * `DOUBLE`: Checkout percentage (e.g. `33%`)
  * `TO GO`: Remaining score (prominent, 16px Bold)
* **Current Thrower Highlight:** Active player row elevated with `bg-[#677580]` and left crimson marker.

#### 4. Checkout Guidance Pill
* Displays the optimal checkout path for scores $\le 170$ (e.g., `T20 T20 Bull`, `T20 D20`).
* Mode toggle in settings: **Static/Default** (standard PDC checkout table) vs **Adaptive** (learned from player’s preferred and highest-percentage double training data).

---

### 3.5 Feedback & Notifications (`COMPONENT_SET "Snackbar"`)

* **Container:** `340px` width, `bg-[#677580]`, elevation shadow (`effect_2157eab2`), radius: `4px`, padding: `16px`.
* **`HasAction=false`:**
  * Left: `Icons/Warning` (24px).
  * Center: Informational or error text (14px Bold Inter: "Score inputted is incorrect!").
* **`HasAction=true`:**
  * Warning icon + message text.
  * Right: High-contrast action trigger ("UNDO" in `#1E2225` bold text).

---

## 4. Screen Templates & Workflows

### 4.1 Training & Practice Screens
1. **Daily Challenge Dashboard (`#15:227`):**
   * Top: Daily Challenge title and current streak counter.
   * Weekly streak visual tracker with day pills.
   * Active challenge cards with goal, difficulty, and "Start Training" CTA.
2. **420 Game Setup (`#146:759`):**
   * Player selection (Solo, 2-player duel, or Bot opponent).
   * Option toggle: "Stop the game on 0 or negative points".
   * Primary action: Start 420.
3. **420 In-Game (`#146:1380`):**
   * Active double indicator (`D1` – `Bull`), score tally, high score record.
   * Direct hit selector (`1`, `2`, `3`, `no score`) + quick Undo.

### 4.2 Score Inputting Screens
1. **X01 Mode Setup (`#34:565`):**
   * Starting points selector (Pill buttons: `301`, `501`, `701`, custom).
   * In-mode (`Straight In`, `Double In`, `Master In`).
   * Out-mode (`Straight Out`, `Double Out`, `Master Out`).
   * Sets & legs counter limits.
   * Player assignment (1 to 8 players, bot latency and average settings).
2. **X01 In-Game Solo (`#249:1156`):**
   * Huge 64px "TO GO" remaining score.
   * Last turn badge, 3-dart average, checkout hint pill.
   * Ergonomic numberpad + "no score" + quick undo.
3. **X01 In-Game Multiplayer (`#251:1270`):**
   * Multi-player comparison grid with active thrower highlight.
   * Quick score input with "Done" submission.
4. **Endgame Verification Dialog (`#719:4120`):**
   * Checkout confirmation modal: "How many throws?" (`1`, `2`, or `3` darts).
   * Match summary, legs tally, save and close.

### 4.3 Statistics & History Screens
1. **Filter Screen (`#706:2123`, `#737:3180`):**
   * Player selection filter (Multi-player selection).
   * Calendar / Time Range picker: Predefined (`today`, `yesterday`, `this week`, `last week`, `this month`, `entire period`) or custom date picker.
   * Game Mode filter (`X01`, `cricket`, `shanghai`, `around the clock`, `highscore`, `bob’s 27`).
2. **Stats Overview (`#785:2406`):**
   * 3-dart average graph, checkout percentage, high checkouts, throw counts (180s, 140+, 100+, 60+).

---

## 5. Complete Iconography Directory

The design templates define 38 custom vector icons (standard 24px bounding box, scalable):

```
+---------------------------------------------------------------------------------+
|                                 FIGMA ICON SET                                  |
+-----------------------------------+---------------------------------------------+
| Category                          | Icons                                       |
+-----------------------------------+---------------------------------------------+
| Navigation & Chrome               | Arrow left, Arrow right, Close, Move handle |
| Darts Game Actions                | Darts, Dart, Per Turn Score, Per Dart Score |
| Multipliers & Modifiers           | Double, Triple, Score                       |
| Controls & Steppers               | Plus, Minus, Done, Undo, Delete, Restart    |
| Players & AI                      | Person, Players, Robot                      |
| Analytics & Rewards               | Stats, Ranking, Trophy, Favourite, Improve  |
| Configuration & Utility           | Settings, Calendar, Time, Filter, Help      |
| Hardware & System                 | Theme, Voice, IconsVibration                |
| Privacy & Status                  | Visibility, Visibility Off, Warning, Save   |
+-----------------------------------+---------------------------------------------+
```

---

## 6. Code Implementation Mapping

### 6.1 Tailwind CSS Configuration (`tailwind.config.ts`)

Add the mobile player design tokens to your Tailwind configuration:

```typescript
// tailwind.config.ts extension for Dartify Player Mobile
export const playerMobileTheme = {
  colors: {
    player: {
      canvas: "#1E2225",
      primary: "#677580",
      secondary: "#525D66",
      text: "#D1D1D1",
      accent: "#EF3F36",
      wood: "#504134",
      light: {
        canvas: "#CEDAE3",
        primary: "#B8C9D6",
        secondary: "#99A8B2",
        text: "#1A1A1A",
      },
    },
  },
  spacing: {
    "mobile-width": "400px",
    "mobile-content": "340px",
  },
  borderRadius: {
    "player-card": "10px",
    "player-pill": "50px",
    "player-circle-big": "75px",
    "player-circle-sm": "18px",
  },
};
```

### 6.2 CSS Variables Mapping (`src/app/globals.css`)

```css
:root {
  /* Player Mobile Light Theme Tokens */
  --player-bg: #CEDAE3;
  --player-surface-primary: #B8C9D6;
  --player-surface-secondary: #99A8B2;
  --player-text: #1A1A1A;
  --player-accent: #EF3F36;
}

.dark {
  /* Player Mobile Dark Theme Tokens (Primary) */
  --player-bg: #1E2225;
  --player-surface-primary: #677580;
  --player-surface-secondary: #525D66;
  --player-text: #D1D1D1;
  --player-accent: #EF3F36;
}
```
