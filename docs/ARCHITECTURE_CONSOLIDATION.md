# Dartify: Consolidated Architecture Specification
## Hybrid "Local Hub + Cloud Relay" Architecture

**Document Version:** 2.0.0  
**Status:** Approved Architectural Blueprint  
**Authors:** Architecture Team & Antigravity  
**Target System:** Dartify Tournament Platform (`dartify-manager`)

---

## 1. Executive Summary & Problem Statement

### 1.1 The Pub & Basement Constraint ("Piwniczny Problem")
Steel-tip and soft-tip dart tournaments predominantly take place in venue basements, pub backrooms, and sports clubs. These locations suffer from:
1. **Severe cellular dead zones** (thick brick/concrete walls, underground levels).
2. **Unstable or overloaded venue Wi-Fi** (frequent packet drops, captive portals, router crashes).
3. **Zero tolerance for match latency** (players expect instantaneous score updates when entering throws; latency >100ms breaks flow; connectivity drops stall the tournament).

### 1.2 The Player Adoption Constraint
* Players will **not** install native apps from app stores for a Friday night pub tournament.
* The system must offer a **zero-install, scan-to-play Web PWA** accessible on any standard mobile browser (Safari, Chrome).

### 1.3 The Consolidated Solution
A **Hybrid "Local Hub + Web Client + Cloud Relay" Architecture**:
* **Local Hub (Host):** The organizer’s laptop or tablet acts as the authoritative local server on the venue's LAN/Wi-Fi or a standalone mobile hotspot.
* **Local Web Clients (Zero-Install):** Players' smartphones (scorers) and venue TVs connect directly to the Local Hub over LAN via sub-20ms WebSockets.
* **Cloud Relay (Async Outbox):** A background cloud service (Supabase/PostgreSQL) asynchronously ingests tournament snapshots and events for external spectators, league tables, and permanent cloud backups when internet connectivity is present.

```
                  ┌────────────────────────────────────────────────────────┐
                  │                 LOCAL VENUE LAN (Offline-First)        │
                  │                                                        │
                  │  ┌──────────────────────────────────────────────────┐  │
                  │  │          LOCAL HUB (Organizer Device)            │  │
                  │  │  - Desktop App (Compose/Tauri/Node)             │  │
                  │  │  - Embedded HTTP & WebSocket Server             │  │
                  │  │  - Embedded ACID DB (SQLite / SQLDelight)        │  │
                  │  │  - Smart Station Allocator (Event Loop)          │  │
                  │  │  - mDNS / ZeroConf Discovery ("dartify.local")   │  │
                  │  └─────────┬──────────────────────┬─────────────────┘  │
                  │            │                      │                    │
                  │    WebSocket (<20ms)      WebSocket (<20ms)            │
                  │            │                      │                    │
                  │            ▼                      ▼                    │
                  │  ┌──────────────────┐    ┌──────────────────┐          │
                  │  │   PLAYER SCORER  │    │     TV KIOSK     │          │
                  │  │   Web App (PWA)  │    │   Scoreboard TV  │          │
                  │  │  Keypad & Finishes│   │  PDC Split View  │          │
                  │  └──────────────────┘    └──────────────────┘          │
                  └────────────────────────────┬───────────────────────────┘
                                               │
                                  Async Outbox Worker
                                (HTTPS Background Sync)
                                               │
                                               ▼
                  ┌────────────────────────────────────────────────────────┐
                  │                   OPTIONAL CLOUD RELAY                 │
                  │  - Supabase / PostgreSQL (Global Archive)              │
                  │  - Remote Spectator Web View (Outside Pub)             │
                  │  - League Standings & Historical Analytics             │
                  └────────────────────────────────────────────────────────┘
```

---

## 2. System Topology & Dual-Mode Runtime

The platform is designed to operate in two distinct modes without duplicating business logic:

| Feature | Local Hub Mode (Production / Offline Pub) | Cloud-Only Mode (Development / Cloud Host) |
| :--- | :--- | :--- |
| **Primary Host** | Organizer's Laptop / Tablet in Venue | Cloud Server (Vercel / Supabase) |
| **Network Required** | Local Wi-Fi or Mobile Hotspot (No WAN needed) | Stable Internet (WAN) |
| **Latency** | < 20 ms LAN | 80 – 250 ms WAN |
| **Database** | Embedded SQLite (ACID, local file) | Supabase PostgreSQL |
| **Realtime Transport** | Local WebSocket Server (`ws://192.168.x.x`) | Supabase Realtime Channels (PostgreSQL CDC) |
| **Web Assets Delivery** | Served locally from embedded server assets | CDN / Edge Server |
| **WAN Outage Impact** | **Zero effect** (Tournament runs 100% uninterrupted) | Scoring halts until reconnection |

### 2.1 The Two Hub Implementation Paths

1. **Path A — Native KMP / Ktor Server Hub (Architect's Target):**
   * **Host Core:** Kotlin Multiplatform Desktop (Compose for Desktop) or Android Tablet APK.
   * **Server:** Embedded **Ktor Server** (CIO / Netty engine) listening on port `8080`.
   * **Database:** Embedded SQLite via **SQLDelight** or **Room**.
   * **Web Asset Delivery:** Next.js / Vite pre-rendered frontend assets bundled into Ktor's `resources/static`.
   * **Advantages:** Zero Node.js runtime required on user machine, native binary, extreme low memory footprint (<80MB RAM), standalone Android tablet support.

2. **Path B — Embedded Standalone Hub (Immediate Bridge):**
   * **Host Core:** Next.js `output: 'standalone'` packaged with an embedded desktop shell (Tauri / Electron) or local runner.
   * **Database:** Local SQLite / PGLite running locally.
   * **Server:** Local Fastify / Node HTTP + WebSocket (`ws`) server.
   * **Advantages:** 100% direct code reuse of existing Next.js TypeScript server actions, engine routines, and React components.

---

## 3. Data Model Consolidation (Schema Harmonization)

To support the architect's core entities while maintaining full compatibility with the existing `dartify-manager` schema, the models are consolidated as follows:

```
[League] 1 ──── * [Tournament]
                        │
            ┌───────────┴───────────┐
            │                       │
      * [Participant]         * [Station / Board]
            │                       │ (status: IDLE, CALLING, IN_MATCH, DISABLED)
            └───────────┬───────────┘
                        │
                    * [Match]
                        │ (state: SCHEDULED, CALLING, IN_PROGRESS, FINISHED, BYE, WALKOVER)
                        │ (format: BEST_OF_X, SINGLE_ELIM, DOUBLE_ELIM)
                        │ (priority: calculated integer)
                        │
                    * [Leg]
                        │ (leg_number, winner_id, starting_player_id, checkout_points)
                        │
                    * [Throw]
                        │ (points_scored, score_before, score_after, is_bust, round_number)
```

### 3.1 Entity Mapping Table

| Proposed Entity | Existing Table | Schema Extensions Required |
| :--- | :--- | :--- |
| **League** | *(New)* `leagues` | `id`, `name`, `organizer_id`, `season`, `ruleset`, `created_at` |
| **Tournament** | `tournaments` | Added: `league_id` (nullable FK), `rest_time_seconds` (default 300), `calling_timeout_seconds` (default 60), `cloud_sync_status` |
| **Participant** | `players` | Added: `last_match_ended_at` (timestamp for cooldown calculation), `phone_number` / `notification_token` |
| **Station / Board** | `boards` | Status enum expanded: `idle` → `IDLE`, `active` → `IN_MATCH`, added: `CALLING`, `DISABLED`. Added: `is_featured`, `board_name` |
| **Match** | `matches` | Status enum expanded: added `calling`, `scheduled`. Added: `priority` (int), `stage` (`winners` / `losers` / `final`), `next_match_loser_id`, `next_match_loser_slot`, `called_at` |
| **Leg** | *(New / Virtual)* `legs` | `id`, `match_id`, `leg_number`, `winner_id`, `starting_player_id`, `checkout_darts`, `created_at` |
| **Throw** | `throws` | Retained as-is: `match_id`, `leg_number`, `player_id`, `points_scored`, `score_before`, `score_after`, `is_bust`, `round_number` |

---

## 4. Smart Station Allocator (Event-Driven State Machine)

The manual board assignment in earlier prototypes is upgraded to an **automated, event-driven dispatcher**:

```
                       Event: MATCH_FINISHED (Board X)
                                     │
                                     ▼
                      [ 1. Settle Match Results ]
                      - Update winner_id & score
                      - Advance winner (and loser in Double Elim)
                      - Reset downstream match states if cascading
                                     │
                                     ▼
                      [ 2. Free Station X ]
                      - Board status = IDLE
                      - Board.current_match_id = null
                                     │
                                     ▼
                      [ 3. Query Ready Matches ]
                      - Criteria: player1_id != null AND player2_id != null
                      - Criteria: match.status == 'SCHEDULED'
                      - Criteria: Neither player is in another active match
                                     │
                                     ▼
                      [ 4. Compute Priority & Rest Cooldown ]
                      - Base priority: round number * 10
                      - Double Elim: Losers bracket match receives +100 priority
                      - Rest Time check:
                          if (now - player.last_match_ended_at < 300s):
                             Deprioritize unless no other matches ready
                                     │
                                     ▼
                      [ 5. Allocate Match to Station X ]
                      - Match status = CALLING (called_at = now)
                      - Board status = CALLING (current_match_id = match.id)
                                     │
                                     ▼
                      [ 6. Broadcast Realtime Event ]
                      - WebSocket event: 'MATCH_CALLED'
                      - TV: Banner "ZAPRASZAMY: [A vs B] -> TARCZA X"
                      - Scorer: Activates start match screen
                                     │
                                     ▼
                     [ 7. First Throw or Scorer Ack ]
                      - Match status -> IN_PROGRESS
                      - Board status -> IN_MATCH
```

---

## 5. TV Scoreboard & Kiosk Mode Consolidation

The current TV view (`src/app/tv/[id]/TVScoreboardClient.tsx`) already contains:
- **PDC Broadcast Layout:** Stacked player rows with high-contrast scores and leg dots.
- **Dynamic Auto-Scaling:** `AutoFitContainer` with `ResizeObserver` and `transform: scale(...)` ensuring zero scrollbars and zero clipped elements.
- **Unified Header Badges:** Compact `[ Tarcza #X ● ]` badges preventing layout breaks.

### 5.1 Kiosk Consolidation Extensions
1. **2/3 vs 1/3 Kiosk Grid Architecture:**
   * **Left 2/3 (Active Stations Grid):** Displays live boards with real-time turn indicators and high-contrast remaining scores.
   * **Right 1/3 (Dynamic Stage & Stream):**
     * **Top:** "On Deck" calling queue with high-visibility banner (`ZAPRASZAMY NA TARCZĘ`).
     * **Middle:** Highest checkouts leaderboard of the evening and 180s counter.
     * **Bottom:** Sponsor card / local venue promotional banner with QR code.
2. **Offline Resiliency & State Hydration:**
   * TV frontend stores the latest received snapshot in `sessionStorage`.
   * On temporary Wi-Fi blip: Displays an unobtrusive amber indicator (`● Reconnecting (LAN)...`) while maintaining the active scoreboard view without blanking out or throwing 404s.
3. **LAN Exponential Backoff Auto-Reconnect:**
   * Reconnect delays: `500ms -> 1000ms -> 2000ms -> 3000ms (max cap)`.
4. **Organizer Remote Command Channel:**
   * The Organizer Hub can broadcast control events to connected TV screens:
     * `COMMAND_SHOW_BRACKET`: Forces TV to show fullscreen single/double elimination bracket tree.
     * `COMMAND_SHOW_SPONSOR`: Displays full-screen sponsor advertisement during breaks.
     * `COMMAND_SHOW_PODIUM`: Displays closing ceremony winners podium upon tournament completion.

---

## 6. Zero-Config LAN Pairing & Connection Flow

```
   [ 1. Start Organizer Hub ]
                │
                ├─► Connects to Venue Wi-Fi  (OR)  Enables Mobile Hotspot
                │
   [ 2. Auto-Detect Network IP ]
                │
                ├─► Local IP: e.g. 192.168.1.50
                ├─► mDNS Hostname: "dartify.local"
                │
   [ 3. Display Hub Pairing Dashboard ]
                │
        ┌───────┴────────────────────────┐
        ▼                                ▼
   [ QR Code 1: TV ]            [ QR Code 2: Players / Boards ]
   URL: dartify.local/tv        URL: dartify.local/join/{slug}
   (or http://192.168.1.50/tv)  (or http://192.168.1.50/tarcza/{id})
```

* **No App Store Requirement:** Any standard phone camera opens the local Web PWA directly.
* **No DNS Requirement:** Works via direct LAN IP addresses or mDNS.
* **Hotspot Resilience:** If venue Wi-Fi is down or non-existent, the organizer enables their mobile hotspot; all TV sticks, tablets, and phones connect to the hotspot SSID and run at full speed with 0 internet data consumed.

---

## 7. Cloud Relay & Event-Sourced Offline Synchronization

To ensure long-term stats, player profiles, and remote spectator viewing without sacrificing local independence:

### 7.1 Outbox Event Log Pattern
1. Every state mutation on the Local Hub is written to a local append-only `sync_events` SQLite table within the same ACID transaction:
   ```sql
   CREATE TABLE sync_events (
       id INTEGER PRIMARY KEY AUTOINCREMENT,
       event_type TEXT NOT NULL,          -- e.g. 'THROW_RECORDED', 'MATCH_COMPLETED'
       payload TEXT NOT NULL,             -- JSON representation
       created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
       synced_at TIMESTAMP NULL
   );
   ```
2. **Authoritative Master:** During the active tournament, the **Local Hub is the sole authoritative source of truth**. Cloud never overrides the local hub while a tournament is `in_progress`.
3. **Background Sync Worker:**
   * When internet connectivity is detected, a background worker batches unsynced events (`WHERE synced_at IS NULL`) to the Supabase Cloud endpoint via HTTPS.
   * If the internet is disconnected for the entire 4-hour tournament, all events remain in the local queue. Once the organizer connects to home Wi-Fi or mobile data later, the queue flushes in seconds, archiving the entire tournament history, leg statistics, and averages to the cloud.

---

## 8. Migration & Implementation Roadmap

```
Phase 1: Architecture & Model Alignment (Immediate)
├── Unify Data Models (leagues, stages, board statuses, priorities)
├── Extract Client Event Interface (DartifyEventProtocol)
└── Document Consolidated Specifications (this document)

Phase 2: Local Hub Runtime Engine
├── Build Local WebSocket Event Dispatcher
├── Package Standalone Embedded Hub (Tauri/Ktor)
└── Implement Smart Station Allocator (priorities & cooldowns)

Phase 3: TV Kiosk & Scorer Offline Hardening
├── Integrate 2/3 vs 1/3 TV Layout with Live Callout Banner
├── Implement sessionStorage caching & LAN exponential backoff
└── Add Zero-Config LAN QR pairing generator to Dashboard

Phase 4: Async Outbox Cloud Relay
├── Implement local SQLite event outbox
├── Build Supabase background replication worker
└── Verify complete offline tournament lifecycle (0 internet WAN)
```
