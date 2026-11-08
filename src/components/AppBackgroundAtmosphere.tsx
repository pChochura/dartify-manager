"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

interface GridPoint {
  baseX: number;
  baseY: number;
  x: number;
  y: number;
}

export function AppBackgroundAtmosphere() {
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isPrintPage = pathname?.includes("/print");

  useEffect(() => {
    if (isPrintPage) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Grid Configuration
    const GRID_SPACING = 54;
    const ARM_LENGTH = 3.5; // Half-length of "+" sign (total size 7px)
    const INFLUENCE_RADIUS = 160;
    const MAX_DISPLACEMENT = 13;
    const SPRING_EASING = 0.12;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let points: GridPoint[] = [];

    const mouse = { x: -9999, y: -9999, active: false };
    let animFrameId: number | null = null;
    let isRunning = false;

    function initPoints() {
      points = [];
      const cols = Math.ceil(width / GRID_SPACING) + 1;
      const rows = Math.ceil(height / GRID_SPACING) + 1;

      const offsetX = (width % GRID_SPACING) / 2;
      const offsetY = (height % GRID_SPACING) / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * GRID_SPACING + offsetX;
          const by = r * GRID_SPACING + offsetY;
          points.push({
            baseX: bx,
            baseY: by,
            x: bx,
            y: by,
          });
        }
      }
    }

    function resize() {
      if (!canvas || !ctx) return;
      const dpr = window.devicePixelRatio || 1;
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initPoints();
      draw();
    }

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 0.85;

      let needsMoreFrames = false;

      for (let i = 0; i < points.length; i++) {
        const p = points[i];

        let targetX = p.baseX;
        let targetY = p.baseY;
        let factor = 0;

        if (mouse.active && !prefersReducedMotion) {
          const dx = mouse.x - p.baseX;
          const dy = mouse.y - p.baseY;
          const dist = Math.hypot(dx, dy);

          if (dist < INFLUENCE_RADIUS && dist > 0.001) {
            // Smooth quadratic falloff towards cursor
            factor = 1 - dist / INFLUENCE_RADIUS;
            const pull = factor * factor * MAX_DISPLACEMENT;
            targetX = p.baseX + (dx / dist) * pull;
            targetY = p.baseY + (dy / dist) * pull;
          }
        }

        // Spring / Easing
        const diffX = targetX - p.x;
        const diffY = targetY - p.y;

        if (Math.abs(diffX) > 0.05 || Math.abs(diffY) > 0.05) {
          p.x += diffX * SPRING_EASING;
          p.y += diffY * SPRING_EASING;
          needsMoreFrames = true;
        } else {
          p.x = targetX;
          p.y = targetY;
        }

        // Color & Opacity: calm minimalist base, subtle crimson pull
        const isDark = document.documentElement.classList.contains("dark");
        if (factor > 0.25) {
          const alpha = (0.12 + factor * 0.35).toFixed(3);
          ctx.strokeStyle = `rgba(239, 63, 54, ${alpha})`;
        } else {
          ctx.strokeStyle = isDark ? "rgba(215, 225, 235, 0.09)" : "rgba(30, 41, 59, 0.08)";
        }

        // Render "+" sign
        ctx.beginPath();
        ctx.moveTo(p.x - ARM_LENGTH, p.y);
        ctx.lineTo(p.x + ARM_LENGTH, p.y);
        ctx.moveTo(p.x, p.y - ARM_LENGTH);
        ctx.lineTo(p.x, p.y + ARM_LENGTH);
        ctx.stroke();
      }

      if (needsMoreFrames) {
        animFrameId = requestAnimationFrame(draw);
        isRunning = true;
      } else {
        isRunning = false;
      }
    }

    function startLoop() {
      if (!isRunning) {
        isRunning = true;
        animFrameId = requestAnimationFrame(draw);
      }
    }

    function onPointerMove(e: PointerEvent) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      startLoop();
    }

    function onPointerLeave() {
      mouse.active = false;
      startLoop();
    }

    const themeObserver = new MutationObserver(() => {
      startLoop();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("resize", resize, { passive: true });

    resize();

    return () => {
      themeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", resize);
      if (animFrameId) cancelAnimationFrame(animFrameId);
    };
  }, [isPrintPage]);

  if (isPrintPage) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 select-none overflow-hidden print:hidden"
      aria-hidden="true"
    >
      {/* Subtle ambient lighting */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_45%_at_50%_-10%,rgba(239,63,54,0.06),transparent)] dark:bg-[radial-gradient(ellipse_80%_45%_at_50%_-10%,rgba(239,63,54,0.10),transparent)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_35%_at_100%_30%,rgba(56,189,248,0.02),transparent)] dark:bg-[radial-gradient(ellipse_60%_35%_at_100%_30%,rgba(56,189,248,0.03),transparent)]" />

      {/* Interactive magnetic "+" crosshair matrix */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
