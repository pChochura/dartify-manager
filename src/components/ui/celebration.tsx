'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface CelebrationParticle {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
}

// Fixed radiant angles for 8 balanced particles around the button
const PARTICLES: readonly CelebrationParticle[] = [
  { id: 1, x: 0, y: -22, size: 4, color: 'bg-primary', delay: 0 },
  { id: 2, x: 16, y: -16, size: 3.5, color: 'bg-amber-400', delay: 20 },
  { id: 3, x: 22, y: 0, size: 4, color: 'bg-primary-foreground', delay: 10 },
  { id: 4, x: 16, y: 16, size: 3, color: 'bg-primary', delay: 30 },
  { id: 5, x: 0, y: 22, size: 4, color: 'bg-amber-400', delay: 0 },
  { id: 6, x: -16, y: 16, size: 3.5, color: 'bg-primary-foreground', delay: 20 },
  { id: 7, x: -22, y: 0, size: 4, color: 'bg-primary', delay: 10 },
  { id: 8, x: -16, y: -16, size: 3, color: 'bg-amber-400', delay: 30 },
] as const;

export interface CelebrationBurstProps {
  active: boolean;
  className?: string;
}

/**
 * Lightweight, non-blocking celebration burst.
 * Renders 8 micro particles and an expanding ring wave around its parent container.
 * Zero external libraries, hardware-accelerated CSS animations, and self-clearing.
 */
export function CelebrationBurst({ active, className }: CelebrationBurstProps) {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 z-50 overflow-visible flex items-center justify-center motion-reduce:hidden',
        className
      )}
    >
      {/* Expanding Ripple Ring */}
      <span className="absolute inset-0 rounded-control border-2 border-primary/40 animate-celebration-ring pointer-events-none" />

      {/* Radiant Micro-Particles */}
      {PARTICLES.map((p) => (
        <span
          key={p.id}
          style={
            {
              '--particle-x': `${p.x}px`,
              '--particle-y': `${p.y}px`,
              animationDelay: `${p.delay}ms`,
            } as React.CSSProperties
          }
          className={cn(
            'absolute size-1 rounded-full animate-particle-burst pointer-events-none shadow-xs',
            p.color
          )}
        />
      ))}
    </div>
  );
}

/**
 * Hook to trigger a micro celebration programmatically on action completion.
 * Dispatches optional tactile haptic vibration on mobile devices.
 */
export function useCelebration(durationMs = 450) {
  const [isCelebrating, setIsCelebrating] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerCelebration = React.useCallback(() => {
    // Tactile micro haptic feedback on supported mobile devices
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([10, 20]);
      } catch {
        // Ignore if blocked by browser policy
      }
    }

    setIsCelebrating(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setIsCelebrating(false);
    }, durationMs);
  }, [durationMs]);

  return { isCelebrating, triggerCelebration };
}
