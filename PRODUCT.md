# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Tournament Organizers**: Local pub, dart club, and grassroots tournament managers operating from a laptop or tablet at the venue. Needs high-efficiency tournament setup, group stage generation, knockout brackets, board dispatching, and match flow control.
- **Darts Players & Scorers**: Amateur, pub, and league players standing at the oche (dartboard throw line, 2.37m away) using their personal smartphones. Accesses the match via QR code or short slug with zero app installation. Requires large, tactile touch scoring (per-turn and per-dart), bust detection, remaining score readouts, and checkout paths.
- **Spectators & Waiting Players**: People in the pub or clubroom tracking tournament progress, current board calls, and live leg scores on wall-mounted TV or kiosk monitors from 2 to 10 meters away.
- **Solo & Practice Players (Secondary)**: Individual players running daily challenges, practice routines (Bob's 27, Around the Clock, 420 Doubles), and personal training stats.

## Product Purpose

Dartify empowers darts organizers to seamlessly run live tournaments without dedicated hardware or paper sheets, allows players to join and score immediately on their own phones without installing an app, and broadcasts real-time match progress and board assignments clearly across the venue. Success means zero delay between matches, error-free scorekeeping at the board, and complete transparency for every participant in the room.

## Positioning

Zero-friction, venue-tailored darts operations. Unlike traditional desktop tournament managers or hardware-bound scoring kiosks, Dartify runs entirely on the modern web with instant QR-code mobile entry, real-time multi-device synchronization via Supabase, and interface surfaces ergonomically tuned for physical pub conditions (glare resistance, large readouts, single-handed thumb scoring).

## Operating Context

- **Environment**: Pubs, clubrooms, sports bars, and social halls. High ambient noise, direct dartboard spotlight glare, dim room lighting, and variable mobile network quality.
- **Devices**: 
  - Desktop/tablet laptops for the organizer control station.
  - Mobile web on iOS/Android smartphones at the throw line.
  - Large landscape TV screens and monitors mounted on venue walls.
- **Domain Rituals**: 501 / 301 double-out, cricket, round-robin group stages, single/double elimination knockout brackets, leg-by-leg scoring, busts, throw corrections, and automated board dispatching ("Tarcza 1", "Tarcza 2").

## Capabilities and Constraints

- **Tournament Lifecycle**: Setup, registration management, automated round-robin and bracket generation, board scheduling, and match completion flows.
- **Live Scoring Engine**: Rapid numeric score entry, turn-based scoring, bust detection, checkout route advice, and robust undo history.
- **Dartify TV Scoreboard**: Stable multi-board landscape grid and single-board kiosk display with high-contrast status cues visible from across the venue.
- **Architectural Boundary**: Strict inward-pointing layered architecture (Domain `src/domain/` → Application `src/application/` → Infrastructure `src/infrastructure/` & Features `src/features/`). Zero infrastructure imports in UI or domain.
- **Dual Locale Parity**: 100% string parity between English (`en`) and Polish (`pl`) with natural slavic grammatical pluralization.
- **Design Tokens**: Dark-first semantic color palette, strictly avoiding arbitrary hex colors.

## Brand Commitments

- **Name**: Dartify
- **Voice**: Direct, authoritative, sport-focused, clear, and unhedged.
- **Visual Identity**: Dark-first deep charcoal slate canvas (`#1E2225`), crisp neutral text (`#D1D1D1`), and signature crimson/rose accent (`#EF3F36`).
- **Typography**: Geist Sans for interface typography, Geist Mono for scores, PINs, and numeric metrics.

## Evidence on Hand

- Documented architectural layer boundaries in `docs/ARCHITECTURE.md`.
- Comprehensive design system principles in `Design.md`.
- Player mobile design system and Figma specifications in `docs/PLAYER_MOBILE_DESIGN_SYSTEM.md`.
- Complete message catalogs with 100% parity in `messages/en.json` and `messages/pl.json`.
- Full Vitest test suite and Next.js 14 application codebase.
- Note: Commercial marketing claims, pricing plans, and external customer testimonials are currently absent and must not be fabricated.

## Product Principles

1. **Make live match state unmistakable**: Current thrower, board assignment, remaining score, and required action take visual precedence over secondary metadata.
2. **Zero friction at the oche**: No required downloads or account barriers for players; instant entry via QR code or short PIN on mobile web.
3. **Engineered for physical venue reality**: Resilient to spotlight glare, readable at distance, and operable with one-handed thumb touch.
4. **State resilience & auditability**: Score corrections, undo stacks, and offline/reconnecting states must be transparently signaled without data loss.
5. **Bilingual by default**: Polish and English parity across every screen, label, and validation message.

## Accessibility & Inclusion

- WCAG AA contrast compliance across both dark-first and light themes.
- Touch targets sized >= 44px (with up to 64px scoring keys) for rapid thumb entry.
- State colors (Emerald, Amber, Crimson) always paired with clear text labels or icons, never relied on in isolation.
- Full visible keyboard focus indicators and semantic navigation landmarks.
