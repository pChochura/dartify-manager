"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface SegmentedControlOption<T extends string | number | boolean> {
  value: T;
  label: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  description?: string;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string | number | boolean> {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedControlOption<T>[];
  disabled?: boolean;
  size?: "sm" | "default" | "lg";
  columns?: number;
  className?: string;
  ariaLabel?: string;
}

export function SegmentedControl<T extends string | number | boolean>({
  value,
  onChange,
  options,
  disabled = false,
  size = "default",
  columns,
  className,
  ariaLabel,
}: SegmentedControlProps<T>) {
  const gridColsClass =
    columns === 2
      ? "grid-cols-2"
      : columns === 3
      ? "grid-cols-3"
      : columns === 4
      ? "grid-cols-4"
      : options.length === 2
      ? "grid-cols-2"
      : options.length === 3
      ? "grid-cols-3"
      : "grid-flow-col auto-cols-fr";

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn("grid gap-2 w-full", gridColsClass, className)}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        const isDisabled = disabled || option.disabled;
        const Icon = option.icon;

        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={isDisabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-center justify-center text-center gap-2 rounded-xl border font-medium transition-all cursor-pointer w-full select-none",
              size === "sm" && "h-8 px-2.5 text-xs",
              size === "default" && "min-h-10 py-2 px-3 text-xs sm:text-sm",
              size === "lg" && "min-h-12 py-2.5 px-4 text-sm sm:text-base",
              isDisabled && "opacity-50 cursor-not-allowed",
              isSelected
                ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                : "border border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
            )}
          >
            {Icon && (
              <Icon
                className={cn(
                  "shrink-0",
                  size === "sm" ? "size-3.5" : "size-4",
                  isSelected ? "text-primary" : "text-muted-foreground"
                )}
              />
            )}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
