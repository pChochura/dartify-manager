"use client";

import * as React from "react";
import { Minus, Plus } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface CounterProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  id?: string;
  ariaLabel?: string;
}

export function Counter({
  value,
  onChange,
  min = 1,
  max = 100,
  step = 1,
  disabled = false,
  className,
  id,
  ariaLabel,
}: CounterProps) {
  const [localValue, setLocalValue] = React.useState<string>(value.toString());

  React.useEffect(() => {
    setLocalValue(value.toString());
  }, [value]);

  const handleDecrement = () => {
    if (disabled || value <= min) return;
    onChange(Math.max(min, value - step));
  };

  const handleIncrement = () => {
    if (disabled || value >= max) return;
    onChange(Math.min(max, value + step));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setLocalValue(raw);
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
      onChange(parsed);
    }
  };

  const handleBlur = () => {
    const parsed = parseInt(localValue, 10);
    if (Number.isNaN(parsed) || parsed < min) {
      setLocalValue(min.toString());
      onChange(min);
    } else if (parsed > max) {
      setLocalValue(max.toString());
      onChange(max);
    } else {
      setLocalValue(parsed.toString());
      onChange(parsed);
    }
  };

  return (
    <div
      className={cn(
        "flex items-center justify-between h-11 rounded-xl bg-card border border-border/70 hover:border-border transition-colors p-1 shrink-0 select-none",
        disabled && "opacity-50 cursor-not-allowed",
        className
      )}
    >
      <button
        type="button"
        disabled={disabled || value <= min}
        onClick={handleDecrement}
        className="size-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
        aria-label={`Decrease ${ariaLabel || ''}`}
      >
        <Minus className="size-4" />
      </button>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={localValue}
        disabled={disabled}
        onChange={handleInputChange}
        onBlur={handleBlur}
        className="no-spinners flex-1 text-center font-mono font-bold text-sm bg-transparent border-0 outline-none text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        disabled={disabled || value >= max}
        onClick={handleIncrement}
        className="size-9 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
        aria-label={`Increase ${ariaLabel || ''}`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
