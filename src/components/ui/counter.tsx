"use client";

import * as React from "react";
import { Minus, Plus } from "@/components/icons";
import { IconButton } from "@/components/ui/icon-button";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export interface CounterProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  size?: "sm" | "default";
  className?: string;
  id?: string;
  ariaLabel?: string;
  decreaseLabel?: string;
  increaseLabel?: string;
}

export function Counter({
  value,
  onChange,
  min = 1,
  max = 100,
  step = 1,
  disabled = false,
  size = "default",
  className,
  id,
  ariaLabel,
  decreaseLabel,
  increaseLabel,
}: CounterProps) {
  const tCommon = useTranslations("Common");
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

  const decLabel =
    decreaseLabel ??
    (ariaLabel
      ? `${tCommon("decrease")} (${ariaLabel})`
      : tCommon("decrease"));

  const incLabel =
    increaseLabel ??
    (ariaLabel
      ? `${tCommon("increase")} (${ariaLabel})`
      : tCommon("increase"));

  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-control bg-field border border-border/60 hover:border-border transition-colors p-0.5 shrink-0 select-none",
        size === "sm" ? "h-8" : "h-9",
        disabled && "opacity-50 cursor-not-allowed",
        className
      )}
    >
      <IconButton
        label={decLabel}
        size={size === "sm" ? "sm" : "default"}
        disabled={disabled || value <= min}
        onClick={handleDecrement}
        className="rounded-lg"
      >
        <Minus />
      </IconButton>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={localValue}
        disabled={disabled}
        onChange={handleInputChange}
        onBlur={handleBlur}
        aria-label={ariaLabel}
        className="no-spinners flex-1 text-center font-mono font-bold text-sm bg-transparent border-0 outline-none text-field-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none min-w-0"
      />
      <IconButton
        label={incLabel}
        size={size === "sm" ? "sm" : "default"}
        disabled={disabled || value >= max}
        onClick={handleIncrement}
        className="rounded-lg"
      >
        <Plus />
      </IconButton>
    </div>
  );
}
