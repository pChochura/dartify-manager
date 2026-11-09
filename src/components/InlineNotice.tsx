import { AlertCircle, CheckCircle2, Info } from '@/components/icons';
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const styles = {
  error: "border-destructive/40 bg-destructive/10 text-destructive",
  success:
    "border-emerald-600/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 font-medium",
  information:
    "border-sky-600/30 bg-sky-500/10 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300 font-medium",
} as const;

export function InlineNotice({
  children,
  tone = "error",
  className,
}: {
  children: ReactNode;
  tone?: keyof typeof styles;
  className?: string;
}) {
  const Icon = tone === "error" ? AlertCircle : tone === "success" ? CheckCircle2 : Info;

  return (
    <div className={cn("grid grid-rows-[1fr] motion-safe:animate-banner-expand", className)}>
      <div className="min-h-0 overflow-hidden py-0.5">
        <div
          role={tone === "error" ? "alert" : "status"}
          className={cn("flex items-start gap-3 rounded-xl border p-3.5 text-sm leading-relaxed", styles[tone])}
        >
          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
