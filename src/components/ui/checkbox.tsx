"use client";

import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check } from '@/components/icons';
import { cn } from "@/lib/utils";

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    data-slot="checkbox"
    className={cn(
      "peer size-5 shrink-0 rounded-full border border-border/80 bg-background/60 shadow-xs transition-all duration-150 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/40 focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary-solid data-[state=checked]:bg-primary-solid data-[state=checked]:text-primary-foreground hover:border-primary/60 cursor-pointer flex items-center justify-center active:scale-[0.92]",
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator
      data-slot="checkbox-indicator"
      className={cn("flex items-center justify-center text-current motion-safe:animate-checkmark-pop motion-reduce:animate-none")}
    >
      <Check className="size-3.5 stroke-[3]" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export interface CheckboxFieldProps
  extends React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root> {
  label: React.ReactNode;
  description?: React.ReactNode;
  containerClassName?: string;
}

/**
 * Standard on/off feature control: rounded checkbox with clickable label and optional one-line description.
 */
const CheckboxField = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  CheckboxFieldProps
>(({ label, description, containerClassName, id, disabled, ...props }, ref) => {
  const generatedId = React.useId();
  const controlId = id ?? generatedId;
  const descriptionId = description ? `${controlId}-description` : undefined;

  return (
    <div
      className={cn(
        "flex items-start gap-3 select-none",
        disabled && "opacity-60 cursor-not-allowed",
        containerClassName
      )}
    >
      <Checkbox
        ref={ref}
        id={controlId}
        disabled={disabled}
        aria-describedby={descriptionId}
        className="mt-0.5"
        {...props}
      />
      <div className="flex flex-col gap-0.5 min-w-0">
        <label
          htmlFor={controlId}
          className={cn(
            "text-sm font-medium text-foreground leading-snug cursor-pointer",
            disabled && "cursor-not-allowed"
          )}
        >
          {label}
        </label>
        {description ? (
          <p
            id={descriptionId}
            className="text-xs text-muted-foreground leading-snug truncate"
          >
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
});
CheckboxField.displayName = "CheckboxField";

export { Checkbox, CheckboxField };
