"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Tabs as TabsPrimitive } from "radix-ui"
import { useTabQueryState } from "@/hooks/useTabQueryState"

export interface TabsProps extends React.ComponentProps<typeof TabsPrimitive.Root> {
  syncWithUrl?: boolean;
  paramName?: string;
}

function Tabs({
  className,
  orientation = "horizontal",
  value: controlledValue,
  defaultValue,
  onValueChange,
  syncWithUrl = false,
  paramName = "tab",
  ...props
}: TabsProps) {
  const [urlTab, setUrlTab] = useTabQueryState<string>({
    param: paramName,
    defaultValue: (defaultValue as string) || "",
  });

  const isSync = Boolean(syncWithUrl && controlledValue === undefined);

  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "group/tabs flex gap-2 data-[orientation=horizontal]:flex-col min-w-0 max-w-full",
        className
      )}
      value={isSync ? urlTab : controlledValue}
      defaultValue={isSync ? undefined : defaultValue}
      onValueChange={(val) => {
        if (isSync) {
          setUrlTab(val);
        }
        onValueChange?.(val);
      }}
      {...props}
    />
  )
}

const TabsListContext = React.createContext<{
  variant?: "default" | "line"
  size?: "sm" | "default" | "md"
}>({
  variant: "default",
  size: "default",
})

const tabsListVariants = cva(
  "group/tabs-list inline-flex text-muted-foreground group-data-[orientation=horizontal]/tabs:h-auto group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col",
  {
    variants: {
      variant: {
        default: "w-fit max-w-full overflow-x-auto no-scrollbar items-center justify-start bg-transparent border-0 p-0 gap-1.5",
        line: "w-full items-center justify-start border-b border-border/40 bg-transparent p-0 gap-2 sm:gap-6 max-w-full overflow-x-auto no-scrollbar",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function TabsList({
  className,
  variant = "default",
  size = "default",
  children,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> &
  VariantProps<typeof tabsListVariants> & {
    size?: "sm" | "default" | "md"
  }) {
  return (
    <TabsListContext.Provider value={{ variant: variant ?? "default", size }}>
      <TabsPrimitive.List
        data-slot="tabs-list"
        data-variant={variant}
        className={cn(tabsListVariants({ variant }), className)}
        {...props}
      >
        {children}
      </TabsPrimitive.List>
    </TabsListContext.Provider>
  )
}

const tabsTriggerVariants = cva(
  "group/tabs-trigger relative inline-flex items-center justify-center whitespace-nowrap shrink-0 font-semibold transition-all duration-150 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: [
          "rounded-control border",
          "border-border/40 bg-muted/20 text-muted-foreground hover:text-foreground hover:bg-muted/35 hover:border-border/60",
          "data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:border-border/60 data-[state=active]:font-semibold",
          "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5 [&_svg]:text-muted-foreground group-hover/tabs-trigger:[&_svg]:text-foreground group-data-[state=active]/tabs-trigger:[&_svg]:text-primary [&_svg]:transition-colors",
        ],
        line: [
          "-mb-px border-b-2 border-transparent text-muted-foreground hover:text-foreground",
          "data-[state=active]:text-foreground data-[state=active]:font-bold",
          "after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-primary-solid after:rounded-full after:opacity-0 after:scale-x-75 data-[state=active]:after:opacity-100 data-[state=active]:after:scale-x-100 after:transition-[opacity,transform] after:duration-150",
          "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [&_svg]:text-muted-foreground group-hover/tabs-trigger:[&_svg]:text-foreground group-data-[state=active]/tabs-trigger:[&_svg]:text-primary [&_svg]:transition-colors",
        ],
      },
      size: {
        sm: "min-h-8 py-1.5 px-3 text-xs gap-1.5",
        default: "min-h-9 py-2 px-3.5 text-xs gap-2",
        md: "min-h-9 py-2 px-3.5 text-xs gap-2",
      },
    },
    compoundVariants: [
      {
        variant: "line",
        className: "h-auto px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm gap-2 shrink-0",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function TabsTrigger({
  className,
  variant: variantProp,
  size: sizeProp,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger> &
  VariantProps<typeof tabsTriggerVariants>) {
  const context = React.useContext(TabsListContext)
  const variant = variantProp ?? context.variant ?? "default"
  const size = sizeProp ?? context.size ?? "default"

  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      data-variant={variant}
      className={cn(tabsTriggerVariants({ variant, size }), className)}
      {...props}
    />
  )
}

function TabsBadge({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "font-mono tabular-nums text-[10px] sm:text-xs rounded-md px-1.5 py-0.5 transition-colors",
        "bg-muted/40 text-muted-foreground group-data-[state=active]/tabs-trigger:bg-muted/60 group-data-[state=active]/tabs-trigger:text-foreground group-data-[state=active]/tabs-trigger:font-bold",
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}

function TabsCount({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "font-mono text-[11px] text-muted-foreground/70 group-data-[state=active]/tabs-trigger:text-primary group-data-[state=active]/tabs-trigger:font-bold transition-colors",
        className
      )}
      {...props}
    >
      ({children})
    </span>
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn(
        "flex-1 text-sm outline-none data-[state=inactive]:hidden",
        className
      )}
      {...props}
    />
  )
}

export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsBadge,
  TabsCount,
  TabsContent,
  tabsListVariants,
  tabsTriggerVariants,
}
