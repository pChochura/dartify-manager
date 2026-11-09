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
  options: [SegmentedControlOption<T>, SegmentedControlOption<T>] | SegmentedControlOption<T>[];
  disabled?: boolean;
  size?: "sm" | "default" | "lg";
  columns?: number;
  className?: string;
  itemClassName?: string;
  ariaLabel?: string;
}

/**
 * Standard segmented control for exactly two mutually exclusive actions or modes.
 * Displays unboxed elevated card pills: active is elevated bg-card with subtle border;
 * inactive is muted/20 with subtle border. Never uses solid primary fill.
 */
export function SegmentedControl<T extends string | number | boolean>({
  value,
  onChange,
  options,
  disabled = false,
  size = "default",
  columns,
  className,
  itemClassName,
  ariaLabel,
}: SegmentedControlProps<T>) {
  if (process.env.NODE_ENV !== "production" && options.length !== 2) {
    console.warn(
      `[SegmentedControl] Segmented control is intended for exactly 2 exclusive options. Received ${options.length}. Consider using ChoiceList or Select.`
    );
  }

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
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("grid gap-1.5 w-full", gridColsClass, className)}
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
              "flex items-center justify-center text-center gap-2 rounded-control border transition-all cursor-pointer w-full select-none leading-tight enabled:active:scale-[0.98]",
              size === "sm" && "min-h-8 py-1.5 px-3 text-xs font-medium",
              size === "default" && "min-h-9 py-2 px-3.5 text-xs sm:text-sm font-semibold",
              size === "lg" && "min-h-11 py-2.5 px-4 text-sm sm:text-base font-semibold",
              isDisabled && "opacity-50 cursor-not-allowed",
              isSelected
                ? "bg-card text-foreground font-semibold border-border/60"
                : "border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60",
              itemClassName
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
            <span className="whitespace-normal text-balance">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface ChoiceListOption<T extends string | number | boolean> {
  value: T;
  label: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
}

export interface ChoiceListProps<T extends string | number | boolean> {
  value: T;
  onChange: (value: T) => void;
  options: ChoiceListOption<T>[];
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

/**
 * Standard choice list for selecting between 3+ options as a vertical card list.
 * Replaces wide multi-button segmented controls.
 */
export function ChoiceList<T extends string | number | boolean>({
  value,
  onChange,
  options,
  disabled = false,
  className,
  ariaLabel,
}: ChoiceListProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("flex flex-col gap-2 w-full", className)}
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
              "flex items-start gap-3 rounded-control border p-3.5 text-left transition-colors cursor-pointer w-full select-none",
              isDisabled && "opacity-50 cursor-not-allowed",
              isSelected
                ? "bg-card border-border/60 text-foreground"
                : "border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "mt-0.5 size-4 shrink-0 rounded-full border flex items-center justify-center transition-colors",
                isSelected
                  ? "border-primary-solid bg-primary-solid text-primary-foreground"
                  : "border-border/70 bg-background/50"
              )}
            >
              {isSelected ? (
                <span className="size-1.5 rounded-full bg-white" />
              ) : null}
            </span>

            {Icon && (
              <Icon
                className={cn(
                  "size-4 shrink-0 mt-0.5",
                  isSelected ? "text-primary" : "text-muted-foreground"
                )}
              />
            )}

            <div className="flex flex-col min-w-0 flex-1">
              <span
                className={cn(
                  "text-sm leading-snug",
                  isSelected ? "font-semibold text-foreground" : "font-medium text-foreground/90"
                )}
              >
                {option.label}
              </span>
              {option.description ? (
                <span className="text-xs text-muted-foreground leading-snug mt-0.5">
                  {option.description}
                </span>
              ) : null}
            </div>
          </button>
        );
      })}
    </div>
  );
}
