import type { SVGProps } from "react";

/**
 * 1. Organizer Dashboard Illustration
 * Pure abstract tournament bracket network tree & physical board telemetry.
 * Zero literal text.
 */
export function DashboardIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full select-none"
      aria-hidden="true"
      {...props}
    >
      {/* Precision background dot matrix */}
      <pattern id="dash-matrix" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.75" className="fill-muted-foreground/15" />
      </pattern>
      <rect width="320" height="140" fill="url(#dash-matrix)" />

      {/* Round 1 Match Nodes (Left Column) */}
      <g>
        {/* Match 1 */}
        <rect x="16" y="16" width="76" height="24" rx="5" className="fill-card stroke-border/70 transition-colors duration-300 group-hover:stroke-border" strokeWidth="1" />
        <circle cx="26" cy="28" r="3" className="fill-amber-400" />
        <rect x="34" y="25" width="28" height="3" rx="1.5" className="fill-foreground/70" />
        <rect x="34" y="31" width="18" height="2.5" rx="1" className="fill-muted-foreground/50" />
        <rect x="74" y="24" width="12" height="8" rx="2" className="fill-amber-500/20 stroke-amber-400/50" strokeWidth="0.75" />
        <circle cx="80" cy="28" r="1.5" className="fill-amber-400" />

        {/* Match 2 */}
        <rect x="16" y="50" width="76" height="24" rx="5" className="fill-card stroke-border/70 transition-colors duration-300 group-hover:stroke-border" strokeWidth="1" />
        <circle cx="26" cy="62" r="3" className="fill-primary" />
        <rect x="34" y="59" width="32" height="3" rx="1.5" className="fill-foreground/70" />
        <rect x="34" y="65" width="20" height="2.5" rx="1" className="fill-muted-foreground/50" />
        <rect x="74" y="58" width="12" height="8" rx="2" className="fill-primary/20 stroke-primary/50" strokeWidth="0.75" />
        <circle cx="80" cy="62" r="1.5" className="fill-primary" />
      </g>

      {/* Orthogonal Bracket Connector Paths */}
      <path
        d="M 92 28 H 108 V 45 H 122 M 92 62 H 108 V 45"
        className="stroke-amber-400/50 transition-colors duration-300 group-hover:stroke-amber-400"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Semifinal Node (Center Column) */}
      <g>
        <rect x="122" y="33" width="76" height="26" rx="5" className="fill-card stroke-amber-400/60 transition-colors duration-300 group-hover:stroke-amber-400" strokeWidth="1.25" />
        <circle cx="132" cy="46" r="3.5" className="fill-amber-400" />
        <rect x="140" y="42" width="34" height="3.5" rx="1.5" className="fill-amber-400" />
        <rect x="140" y="49" width="22" height="3" rx="1" className="fill-muted-foreground/60" />
        <rect x="182" y="41" width="10" height="10" rx="2" className="fill-amber-400/25 stroke-amber-400" strokeWidth="1" />
        <circle cx="187" cy="46" r="1.5" className="fill-white" />
      </g>

      {/* Final Connector Track */}
      <path
        d="M 198 46 H 222 V 58 H 236"
        className="stroke-amber-400 transition-colors duration-300 group-hover:stroke-amber-300"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Final Champion Focal Node */}
      <g>
        <rect x="236" y="42" width="68" height="32" rx="6" className="fill-amber-500/10 stroke-amber-400 transition-colors duration-300 group-hover:fill-amber-500/20 group-hover:stroke-amber-300" strokeWidth="1.5" />
        {/* Geometric Crown / Trophy Star */}
        <path
          d="M 252 58 L 256 50 L 260 58 L 268 58 L 262 63 L 264 70 L 256 66 L 248 70 L 250 63 L 244 58 Z"
          className="fill-amber-400/90 stroke-amber-400 transition-opacity duration-300 group-hover:opacity-100"
          strokeWidth="0.75"
          transform="scale(0.7) translate(110, 20)"
        />
        <circle cx="282" cy="58" r="4" className="fill-amber-400" />
        <circle cx="282" cy="58" r="8" className="stroke-amber-400/30 transition-colors duration-300 group-hover:stroke-amber-400/50" strokeWidth="0.75" />
      </g>

      {/* Bottom Physical Boards Allocation Ribbon */}
      <g>
        <rect x="16" y="94" width="288" height="32" rx="6" className="fill-muted/15 stroke-border/50 transition-colors duration-300 group-hover:stroke-border/70" strokeWidth="1" />

        {/* Board 1 Status Pip */}
        <circle cx="32" cy="110" r="3.5" className="fill-emerald-400" />
        <rect x="42" y="106" width="36" height="3.5" rx="1.5" className="fill-foreground/80" />
        <rect x="42" y="113" width="22" height="2.5" rx="1" className="fill-muted-foreground/60" />

        <line x1="96" y1="102" x2="96" y2="118" className="stroke-border/40" strokeWidth="1" />

        {/* Board 2 Status Pip */}
        <circle cx="112" cy="110" r="3.5" className="fill-amber-400" />
        <rect x="122" y="106" width="36" height="3.5" rx="1.5" className="fill-foreground/80" />
        <rect x="122" y="113" width="26" height="2.5" rx="1" className="fill-muted-foreground/60" />

        <line x1="176" y1="102" x2="176" y2="118" className="stroke-border/40" strokeWidth="1" />

        {/* Board 3 Status Pip */}
        <circle cx="192" cy="110" r="3.5" className="fill-emerald-400" />
        <rect x="202" y="106" width="32" height="3.5" rx="1.5" className="fill-foreground/80" />
        <rect x="202" y="113" width="18" height="2.5" rx="1" className="fill-muted-foreground/60" />

        {/* Active Engine Badge */}
        <rect x="256" y="102" width="38" height="16" rx="4" className="fill-amber-500/20 stroke-amber-400/40" strokeWidth="1" />
        <circle cx="266" cy="110" r="2" className="fill-amber-400" />
        <line x1="272" y1="110" x2="286" y2="110" className="stroke-amber-400" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * 2. Player Check-In Illustration
 * Pure abstract smartphone silhouette, precision QR matrix, radar wave ripples.
 * Zero literal text.
 */
export function CheckInIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full select-none"
      aria-hidden="true"
      {...props}
    >
      {/* Background dot matrix */}
      <pattern id="join-matrix" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.75" className="fill-muted-foreground/15" />
      </pattern>
      <rect width="320" height="140" fill="url(#join-matrix)" />

      {/* Concentric Radar / NFC Wave Rings radiating from scanner */}
      <circle cx="160" cy="70" r="80" className="stroke-emerald-500/10" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx="160" cy="70" r="62" className="stroke-emerald-500/20" strokeWidth="1" />
      <circle cx="160" cy="70" r="48" className="stroke-emerald-400/30" strokeWidth="1.25" />

      {/* Left Abstract NFC Symbol Badge */}
      <g>
        <rect x="24" y="42" width="56" height="56" rx="8" className="fill-card stroke-border/70 transition-colors duration-300 group-hover:stroke-emerald-500/50" strokeWidth="1" />
        <path
          d="M 44 58 A 12 12 0 0 1 60 74 M 44 64 A 6 6 0 0 1 52 72 M 44 70 A 2 2 0 0 1 46 72"
          className="stroke-emerald-400"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="44" cy="74" r="2" className="fill-emerald-400" />
      </g>

      {/* Center Phone Silhouette */}
      <g className="transition-transform duration-300 group-hover:scale-[1.02] origin-center">
        <rect x="115" y="10" width="90" height="120" rx="14" className="fill-card stroke-border transition-colors duration-300 group-hover:stroke-border/80" strokeWidth="1.25" />
        {/* Phone Notch */}
        <line x1="148" y1="16" x2="172" y2="16" className="stroke-border/80" strokeWidth="2.5" strokeLinecap="round" />

        {/* Viewfinder Target Frame */}
        <rect x="127" y="26" width="66" height="66" rx="8" className="fill-background/60 stroke-emerald-500/40" strokeWidth="1" />

        {/* QR Finder Pattern Top-Left */}
        <rect x="133" y="32" width="16" height="16" rx="2" className="stroke-emerald-400 fill-emerald-500/10" strokeWidth="1.5" />
        <rect x="137" y="36" width="8" height="8" rx="1" className="fill-emerald-400" />

        {/* QR Finder Pattern Top-Right */}
        <rect x="171" y="32" width="16" height="16" rx="2" className="stroke-emerald-400 fill-emerald-500/10" strokeWidth="1.5" />
        <rect x="175" y="36" width="8" height="8" rx="1" className="fill-emerald-400" />

        {/* QR Finder Pattern Bottom-Left */}
        <rect x="133" y="70" width="16" height="16" rx="2" className="stroke-emerald-400 fill-emerald-500/10" strokeWidth="1.5" />
        <rect x="137" y="74" width="8" height="8" rx="1" className="fill-emerald-400" />

        {/* Dense Abstract Data Matrix Grid */}
        <circle cx="157" cy="36" r="1.5" className="fill-emerald-400" />
        <circle cx="163" cy="40" r="1.5" className="fill-foreground/50" />
        <circle cx="155" cy="48" r="1.5" className="fill-emerald-400" />
        <circle cx="165" cy="52" r="1.5" className="fill-emerald-400" />
        <circle cx="157" cy="60" r="1.5" className="fill-foreground/50" />
        <circle cx="173" cy="64" r="1.5" className="fill-emerald-400" />
        <circle cx="159" cy="74" r="1.5" className="fill-emerald-400" />
        <circle cx="177" cy="78" r="1.5" className="fill-foreground/50" />

        {/* Sweeping Laser Line */}
        <line x1="129" y1="59" x2="191" y2="59" className="stroke-emerald-400" strokeWidth="1.5" strokeDasharray="3 2" />

        {/* Bottom Verification Status Indicator */}
        <rect x="127" y="98" width="66" height="20" rx="5" className="fill-emerald-500/15 stroke-emerald-500/40" strokeWidth="1" />
        <path d="M 154 108 L 158 112 L 166 104" className="stroke-emerald-400" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Right Verified Token Card */}
      <g>
        <rect x="236" y="34" width="64" height="72" rx="8" className="fill-card stroke-emerald-500/40 transition-colors duration-300 group-hover:stroke-emerald-400/70" strokeWidth="1" />
        <circle cx="268" cy="54" r="12" className="fill-emerald-500/15 stroke-emerald-400" strokeWidth="1.25" />
        <path d="M 263 54 L 267 58 L 274 50" className="stroke-emerald-400" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="246" y="76" width="44" height="4" rx="2" className="fill-foreground/70" />
        <rect x="252" y="84" width="32" height="3" rx="1.5" className="fill-emerald-400/80" />
        <rect x="256" y="92" width="24" height="3" rx="1.5" className="fill-muted-foreground/40" />
      </g>
    </svg>
  );
}

/**
 * 3. Board Scorer Pad Illustration
 * Pure abstract dartboard crosshairs, numeric tactile matrix, throw arcs.
 * Zero literal text.
 */
export function ScorerIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full select-none"
      aria-hidden="true"
      {...props}
    >
      {/* Background dot matrix */}
      <pattern id="score-matrix" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.75" className="fill-muted-foreground/15" />
      </pattern>
      <rect width="320" height="140" fill="url(#score-matrix)" />

      {/* Left Tactile Keypad & Counter Console */}
      <g>
        <rect x="18" y="14" width="124" height="112" rx="8" className="fill-card stroke-border transition-colors duration-300 group-hover:stroke-border/80" strokeWidth="1.25" />

        {/* Abstract Segmented Score Counter Header */}
        <rect x="30" y="26" width="56" height="18" rx="4" className="fill-background/80 stroke-border/60" strokeWidth="1" />
        <rect x="36" y="32" width="10" height="6" rx="1" className="fill-foreground" />
        <rect x="50" y="32" width="10" height="6" rx="1" className="fill-foreground" />
        <rect x="64" y="32" width="10" height="6" rx="1" className="fill-foreground" />

        {/* Turn Pill (Crimson Accent) */}
        <rect x="94" y="26" width="36" height="18" rx="4" className="fill-primary/20 stroke-primary/50" strokeWidth="1" />
        <circle cx="104" cy="35" r="3" className="fill-primary" />
        <rect x="112" y="33" width="12" height="4" rx="1" className="fill-primary" />

        <line x1="30" y1="54" x2="130" y2="54" className="stroke-border/40" strokeWidth="1" />

        {/* Abstract Tactile Keypad 3x3 Grid */}
        <g className="fill-muted/20 stroke-border/60">
          <rect x="30" y="62" width="22" height="16" rx="3.5" strokeWidth="1" />
          <circle cx="41" cy="70" r="2" className="fill-foreground/70" />

          <rect x="56" y="62" width="22" height="16" rx="3.5" strokeWidth="1" />
          <circle cx="67" cy="70" r="2" className="fill-foreground/70" />

          <rect x="82" y="62" width="22" height="16" rx="3.5" strokeWidth="1" />
          <circle cx="93" cy="70" r="2" className="fill-foreground/70" />

          <rect x="108" y="62" width="22" height="16" rx="3.5" strokeWidth="1" className="fill-destructive/20 stroke-destructive/40" />
          <path d="M 116 70 L 122 70 M 119 67 L 116 70 L 119 73" className="stroke-destructive" strokeWidth="1.25" strokeLinecap="round" />

          <rect x="30" y="84" width="22" height="16" rx="3.5" strokeWidth="1" />
          <circle cx="41" cy="92" r="2" className="fill-foreground/70" />

          <rect x="56" y="84" width="22" height="16" rx="3.5" strokeWidth="1" />
          <circle cx="67" cy="92" r="2" className="fill-foreground/70" />

          {/* Active Key Pressed (Primary Accent) */}
          <rect x="82" y="84" width="22" height="16" rx="3.5" strokeWidth="1.25" className="fill-primary/30 stroke-primary" />
          <circle cx="93" cy="92" r="2.5" className="fill-primary" />

          <rect x="108" y="84" width="22" height="16" rx="3.5" strokeWidth="1" className="fill-primary stroke-primary" />
          <path d="M 116 92 L 122 92" className="stroke-primary-foreground" strokeWidth="1.5" strokeLinecap="round" />
        </g>

        {/* Bottom Checkout Status Ribbon */}
        <rect x="30" y="106" width="100" height="12" rx="3" className="fill-emerald-500/15 stroke-emerald-500/30" strokeWidth="0.75" />
        <circle cx="40" cy="112" r="2" className="fill-emerald-400" />
        <rect x="46" y="110.5" width="48" height="3" rx="1.5" className="fill-emerald-400/80" />
      </g>

      {/* Trajectory Parabolic Flight Curve */}
      <path
        d="M 142 48 C 172 36, 196 46, 226 56"
        className="stroke-primary"
        strokeWidth="1.5"
        strokeDasharray="4 2"
      />
      <circle cx="226" cy="56" r="3" className="fill-primary" />

      {/* Right Precision Dartboard Wireframe */}
      <g className="transition-transform duration-300 group-hover:scale-105 origin-[248px_70px]">
        {/* Outer Ring */}
        <circle cx="248" cy="70" r="54" className="stroke-border/40" strokeWidth="1" strokeDasharray="2 2" />
        <circle cx="248" cy="70" r="48" className="stroke-border/60" strokeWidth="1" />

        {/* Double Wire Ring */}
        <circle cx="248" cy="70" r="42" className="stroke-border/50" strokeWidth="1" />

        {/* Treble Wire Ring (Crimson Highlight) */}
        <circle cx="248" cy="70" r="28" className="stroke-primary/40" strokeWidth="1" />
        <circle cx="248" cy="70" r="22" className="stroke-primary" strokeWidth="1.25" />

        {/* Radial Wire Spoke Lines */}
        <line x1="248" y1="16" x2="248" y2="124" className="stroke-border/30" strokeWidth="1" />
        <line x1="194" y1="70" x2="302" y2="70" className="stroke-border/30" strokeWidth="1" />
        <line x1="210" y1="32" x2="286" y2="108" className="stroke-border/30" strokeWidth="1" />
        <line x1="286" y1="32" x2="210" y2="108" className="stroke-border/30" strokeWidth="1" />

        {/* Outer Bull & Bullseye */}
        <circle cx="248" cy="70" r="10" className="fill-emerald-500/20 stroke-emerald-500/50" strokeWidth="1" />
        <circle cx="248" cy="70" r="4" className="fill-primary stroke-primary" strokeWidth="1" />

        {/* Treble 20 Hit Cluster Marker */}
        <rect x="244" y="42" width="8" height="6" rx="2" className="fill-primary/60 stroke-primary" strokeWidth="1" />
        <circle cx="248" cy="45" r="2" className="fill-white" />
        <circle cx="248" cy="45" r="5" className="stroke-primary/30" strokeWidth="0.75" />
      </g>
    </svg>
  );
}

/**
 * 4. Live TV Scoreboard Illustration
 * Pure abstract 16:9 broadcast monitor, telemetry wave spectrum, dual board split.
 * Zero literal text.
 */
export function TvIllustration(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 320 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full select-none"
      aria-hidden="true"
      {...props}
    >
      {/* Background dot matrix */}
      <pattern id="tv-matrix" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="0.75" className="fill-muted-foreground/15" />
      </pattern>
      <rect width="320" height="140" fill="url(#tv-matrix)" />

      {/* Sweeping Broadcast Radio Wave Ripples */}
      <path d="M 16 20 A 40 40 0 0 1 56 60" className="stroke-sky-400/20" strokeWidth="1.25" strokeDasharray="3 3" />
      <path d="M 16 10 A 60 60 0 0 1 76 70" className="stroke-sky-400/10" strokeWidth="1" />
      <path d="M 304 20 A 40 40 0 0 0 264 60" className="stroke-sky-400/20" strokeWidth="1.25" strokeDasharray="3 3" />

      {/* Main 16:9 Pub TV Monitor Frame */}
      <g className="transition-transform duration-300 group-hover:scale-[1.01] origin-center">
        <rect x="24" y="10" width="272" height="114" rx="8" className="fill-card stroke-border" strokeWidth="1.25" />
        {/* Monitor Base Stand */}
        <line x1="138" y1="126" x2="182" y2="126" className="stroke-border" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="160" y1="124" x2="160" y2="126" className="stroke-border" strokeWidth="3" />

        {/* Top TV Header Bar */}
        <rect x="24" y="10" width="272" height="20" rx="8" className="fill-muted/20" />
        {/* Live Beacon Pip */}
        <circle cx="38" cy="20" r="3" className="fill-sky-400" />
        <circle cx="38" cy="20" r="6" className="stroke-sky-400/40" strokeWidth="0.75" />
        <rect x="48" y="18" width="32" height="4" rx="2" className="fill-sky-400/80" />

        {/* Audio / Data Spectrum Visualizer Bars */}
        <g className="fill-sky-400/60">
          <rect x="140" y="18" width="2" height="4" rx="1" />
          <rect x="144" y="16" width="2" height="8" rx="1" />
          <rect x="148" y="17" width="2" height="6" rx="1" />
          <rect x="152" y="15" width="2" height="10" rx="1" />
          <rect x="156" y="17" width="2" height="6" rx="1" />
          <rect x="160" y="16" width="2" height="8" rx="1" />
          <rect x="164" y="18" width="2" height="4" rx="1" />
        </g>

        {/* Top Right Broadcast Tag */}
        <rect x="252" y="16" width="34" height="8" rx="2" className="fill-muted/30 stroke-border/50" strokeWidth="0.75" />
        <circle cx="258" cy="20" r="1.5" className="fill-foreground/60" />

        {/* Split Screen: 2 Live Board Telemetry Tiles */}

        {/* Tile 1: Board 1 */}
        <rect x="34" y="36" width="120" height="78" rx="5" className="fill-background/80 stroke-border/60" strokeWidth="1" />
        <rect x="34" y="36" width="120" height="16" rx="5" className="fill-muted/25" />
        <circle cx="44" cy="44" r="2.5" className="fill-emerald-400" />
        <rect x="52" y="42" width="28" height="4" rx="2" className="fill-foreground/80" />
        <rect x="126" y="41" width="20" height="6" rx="2" className="fill-emerald-500/20 stroke-emerald-400/40" strokeWidth="0.5" />

        {/* Player 1 Row */}
        <circle cx="44" cy="62" r="3.5" className="fill-sky-400" />
        <rect x="52" y="60" width="48" height="4" rx="2" className="fill-foreground" />
        <rect x="126" y="55" width="20" height="14" rx="3" className="fill-sky-500/20 stroke-sky-400/50" strokeWidth="0.75" />
        <circle cx="136" cy="62" r="2.5" className="fill-sky-400" />

        {/* Player 2 Row */}
        <circle cx="44" cy="80" r="3.5" className="fill-muted-foreground/60" />
        <rect x="52" y="78" width="40" height="4" rx="2" className="fill-muted-foreground/80" />
        <rect x="126" y="73" width="20" height="14" rx="3" className="fill-muted/20 stroke-border/40" strokeWidth="0.75" />
        <circle cx="136" cy="80" r="2" className="fill-muted-foreground/50" />

        {/* Board 1 Progress Track */}
        <line x1="42" y1="96" x2="146" y2="96" className="stroke-border/40" strokeWidth="0.75" />
        <circle cx="44" cy="104" r="2" className="fill-sky-400" />
        <rect x="52" y="102" width="42" height="3.5" rx="1.5" className="fill-sky-400/80" />
        <rect x="118" y="101" width="28" height="6" rx="2" className="fill-muted/20" />

        {/* Tile 2: Board 2 */}
        <rect x="166" y="36" width="120" height="78" rx="5" className="fill-background/80 stroke-border/60" strokeWidth="1" />
        <rect x="166" y="36" width="120" height="16" rx="5" className="fill-muted/25" />
        <circle cx="176" cy="44" r="2.5" className="fill-amber-400" />
        <rect x="184" y="42" width="28" height="4" rx="2" className="fill-foreground/80" />
        <rect x="258" y="41" width="20" height="6" rx="2" className="fill-amber-500/20 stroke-amber-400/40" strokeWidth="0.5" />

        {/* Player 1 Row */}
        <circle cx="176" cy="62" r="3.5" className="fill-primary" />
        <rect x="184" y="60" width="44" height="4" rx="2" className="fill-foreground" />
        <rect x="258" y="55" width="20" height="14" rx="3" className="fill-primary/25 stroke-primary/60" strokeWidth="0.75" />
        <circle cx="268" cy="62" r="2.5" className="fill-primary" />

        {/* Player 2 Row */}
        <circle cx="176" cy="80" r="3.5" className="fill-muted-foreground/60" />
        <rect x="184" y="78" width="36" height="4" rx="2" className="fill-muted-foreground/80" />
        <rect x="258" y="73" width="20" height="14" rx="3" className="fill-muted/20 stroke-border/40" strokeWidth="0.75" />
        <circle cx="268" cy="80" r="2" className="fill-muted-foreground/50" />

        {/* Board 2 Progress Track */}
        <line x1="174" y1="96" x2="278" y2="96" className="stroke-border/40" strokeWidth="0.75" />
        <circle cx="176" cy="104" r="2" className="fill-primary" />
        <rect x="184" y="102" width="48" height="3.5" rx="1.5" className="fill-primary/80" />
        <rect x="250" y="101" width="28" height="6" rx="2" className="fill-primary/20 stroke-primary/40" strokeWidth="0.5" />
      </g>
    </svg>
  );
}

/**
 * 5-9. Section Background Artworks
 * Retired in favor of the clean, minimalist interactive "+" matrix atmosphere.
 */
export function HeroBackgroundArtwork() {
  return null;
}

export function WorkflowBackgroundArtwork() {
  return null;
}

export function MissionBackgroundArtwork() {
  return null;
}

export function RolesBackgroundArtwork() {
  return null;
}

export function CtaBackgroundArtwork() {
  return null;
}
