"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "@/components/icons";
import { Select as SelectPrimitive } from "radix-ui";

const SelectRoot = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;

const SelectTrigger = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger> & {
    error?: boolean;
  }
>(({ className, children, error, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    data-slot="select-trigger"
    className={cn(
      "flex h-10 w-full items-center justify-between gap-2 rounded-control border border-border/60 bg-field px-3.5 py-2 text-base sm:text-sm text-field-foreground outline-none transition-colors",
      "focus:border-foreground/40 focus:ring-1 focus:ring-foreground/15 focus-visible:outline-none focus-visible:border-foreground/40 focus-visible:ring-1 focus-visible:ring-foreground/15",
      "hover:border-border cursor-pointer select-none",
      "disabled:cursor-not-allowed disabled:bg-muted/30 disabled:opacity-60",
      "aria-[invalid=true]:border-destructive aria-[invalid=true]:focus:ring-destructive/40",
      error && "border-destructive focus:ring-destructive/40",
      className
    )}
    {...props}
  >
    <div className="truncate text-left flex-1 min-w-0">{children}</div>
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectContent = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = "popper", sideOffset = 4, ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      data-slot="select-content"
      position={position}
      sideOffset={sideOffset}
      className={cn(
        "z-[70] max-h-[min(20rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-control border border-border/40 bg-popover p-1 text-popover-foreground shadow-popover duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 motion-safe:data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-safe:data-[state=closed]:zoom-out-95",
        position === "popper" &&
          "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
        className
      )}
      {...props}
    >
      <SelectPrimitive.Viewport
        className={cn(
          "p-0.5",
          position === "popper" &&
            "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]"
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectLabel = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    data-slot="select-label"
    className={cn("px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground", className)}
    {...props}
  />
));
SelectLabel.displayName = SelectPrimitive.Label.displayName;

const SelectItem = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    data-slot="select-item"
    className={cn(
      "relative flex w-full min-h-[36px] cursor-pointer select-none items-center justify-between rounded-md px-3 py-2 text-sm outline-none transition-colors",
      "focus:bg-muted/50 focus:text-foreground hover:bg-muted/50",
      "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      "data-[state=checked]:font-semibold data-[state=checked]:text-foreground",
      className
    )}
    {...props}
  >
    <SelectPrimitive.ItemText className="truncate">{children}</SelectPrimitive.ItemText>
    <SelectPrimitive.ItemIndicator className="ml-2 inline-flex items-center text-primary">
      <Check className="size-4 shrink-0" />
    </SelectPrimitive.ItemIndicator>
  </SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

const SelectSeparator = React.forwardRef<
  React.ElementRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    data-slot="select-separator"
    className={cn("-mx-1 my-1 h-px bg-border/40", className)}
    {...props}
  />
));
SelectSeparator.displayName = SelectPrimitive.Separator.displayName;

export interface SelectOptionItem {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface SelectProps {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  onValueChange?: (value: string) => void;
  onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  placeholder?: string;
  error?: boolean;
  options?: SelectOptionItem[];
  children?: React.ReactNode;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
}

function flattenOptions(children: React.ReactNode): SelectOptionItem[] {
  const result: SelectOptionItem[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;

    if (child.type === "option") {
      result.push({
        value: String(child.props.value ?? ""),
        label: child.props.children,
        disabled: Boolean(child.props.disabled),
      });
    } else if (child.props?.children) {
      result.push(...flattenOptions(child.props.children));
    }
  });

  return result;
}

/**
 * Redesigned Select component adhering to Dartify design tokens:
 * - Unified `bg-field`, `text-field-foreground`, `rounded-control`, neutral focus outline
 * - Custom options menu with soft shadow, z-[70] layering over dialogs, and check indicators
 * - Fully compatible with both composable Radix subcomponents and declarative `<option>` children
 */
const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      id,
      name,
      value,
      defaultValue,
      onValueChange,
      onChange,
      disabled,
      className,
      contentClassName,
      placeholder,
      error,
      options,
      children,
      "aria-label": ariaLabel,
      "aria-invalid": ariaInvalid,
    },
    ref
  ) => {
    // Check if composable Radix pattern is being passed (e.g. contains SelectTrigger or SelectContent)
    const isComposable = React.Children.toArray(children).some(
      (child) =>
        React.isValidElement(child) &&
        (child.type === SelectTrigger || child.type === SelectContent)
    );

    if (isComposable) {
      return (
        <SelectRoot
          value={value !== undefined ? String(value) : undefined}
          defaultValue={defaultValue !== undefined ? String(defaultValue) : undefined}
          onValueChange={onValueChange}
          disabled={disabled}
          name={name}
        >
          {children}
        </SelectRoot>
      );
    }

    const parsedOptions = options || flattenOptions(children);
    const currentValue = value !== undefined ? String(value) : undefined;
    const defaultVal = defaultValue !== undefined ? String(defaultValue) : undefined;
    const activeValue = currentValue ?? defaultVal;

    const selectedOption = parsedOptions.find((opt) => opt.value === activeValue);
    const displayText = selectedOption?.label ?? placeholder ?? "";

    return (
      <SelectRoot
        value={currentValue}
        defaultValue={defaultVal}
        disabled={disabled}
        name={name}
        onValueChange={(nextVal) => {
          onValueChange?.(nextVal);
          if (onChange) {
            const syntheticEvent = {
              target: { value: nextVal, name: name || id || "", id: id || "" },
              currentTarget: { value: nextVal, name: name || id || "", id: id || "" },
              bubbles: true,
              preventDefault() {},
              stopPropagation() {},
            } as unknown as React.ChangeEvent<HTMLSelectElement>;
            onChange(syntheticEvent);
          }
        }}
      >
        <SelectTrigger
          ref={ref}
          id={id}
          className={className}
          error={error || Boolean(ariaInvalid && ariaInvalid !== "false")}
          aria-label={ariaLabel}
        >
          <SelectValue placeholder={placeholder}>{displayText}</SelectValue>
        </SelectTrigger>
        <SelectContent className={contentClassName}>
          {parsedOptions.map((opt) => (
            <SelectItem key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </SelectRoot>
    );
  }
);
Select.displayName = "Select";

export {
  Select,
  SelectRoot,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
};
