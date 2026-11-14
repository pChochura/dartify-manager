'use client';

import { useState, useEffect, useRef, type ReactNode } from "react";
import { AppFrame, AppHeader, AppFooter } from "@/components/AppLayout";
import { cn } from "@/lib/utils";

export function AuthLayout({
  title,
  description,
  children,
  footer,
  illustration,
  secondaryCard,
}: {
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  illustration?: ReactNode;
  secondaryCard?: ReactNode;
}) {
  const hasSecondary = Boolean(secondaryCard);
  const [isOpen, setIsOpen] = useState(hasSecondary);
  const [isMounted, setIsMounted] = useState(hasSecondary);
  const lastSecondaryRef = useRef<ReactNode>(secondaryCard);

  if (secondaryCard) {
    lastSecondaryRef.current = secondaryCard;
  }

  useEffect(() => {
    if (hasSecondary) {
      setIsMounted(true);
      const frame = requestAnimationFrame(() => {
        setIsOpen(true);
      });
      return () => cancelAnimationFrame(frame);
    } else {
      setIsOpen(false);
      const timeout = setTimeout(() => {
        setIsMounted(false);
      }, 350);
      return () => clearTimeout(timeout);
    }
  }, [hasSecondary]);

  const secondaryContent = secondaryCard || lastSecondaryRef.current;

  return (
    <AppFrame>
      <AppHeader showPlayerNav={false} />

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="flex flex-col lg:flex-row items-center lg:items-start justify-center w-full max-w-5xl">
          {/* Primary Card */}
          <div className="w-full max-w-md lg:w-[28rem] shrink-0 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
            {/* Editorial Heading */}
            <div className="flex flex-col gap-1.5 px-6 pt-7 pb-2 sm:px-8 sm:pt-8 sm:pb-2">
              {illustration ? <div className="mb-2">{illustration}</div> : null}
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[26px]">
                {title}
              </h1>
              {description ? (
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>

            {/* Form Body */}
            <div className="flex flex-col gap-4 p-6 pt-3 sm:px-8 sm:pb-8">
              {children}
            </div>

            {/* Flat Footer with Hairline Divider */}
            {footer ? (
              <div className="border-t border-border/40 px-6 py-4 text-center text-sm text-muted-foreground sm:px-8 bg-card/10">
                {footer}
              </div>
            ) : null}
          </div>

          {/* Secondary Card (if present) with smooth animated entrance and exit */}
          {isMounted ? (
            <div
              className={cn(
                'transition-all duration-300 ease-out motion-reduce:transition-none overflow-hidden',
                isOpen
                  ? 'w-full max-w-md lg:w-[28rem] lg:max-w-[28rem] max-h-[1600px] lg:max-h-none opacity-100 scale-100 mt-6 lg:mt-0 lg:ml-6'
                  : 'w-full max-w-md lg:w-0 lg:max-w-0 max-h-0 lg:max-h-none opacity-0 scale-95 mt-0 lg:mt-0 lg:ml-0 pointer-events-none'
              )}
            >
              <div className="w-full max-w-md lg:w-[28rem] shrink-0 rounded-2xl border border-border/60 bg-card/25 backdrop-blur-[2px] shadow-xs overflow-hidden flex flex-col">
                {secondaryContent}
              </div>
            </div>
          ) : null}
        </div>
      </main>

      <AppFooter />
    </AppFrame>
  );
}
