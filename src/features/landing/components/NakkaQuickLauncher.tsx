"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { InlineNotice } from "@/components/InlineNotice";
import { parseAnyNakkaResource } from "@/domain/integrations/nakka/mapper";
import { ArrowRight, Radio } from "@/components/icons";

export function NakkaQuickLauncher() {
  const router = useRouter();
  const t = useTranslations("Home.nakkaStrip");
  const [inputVal, setInputVal] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = inputVal.trim();
    if (!trimmed) return;

    const parsed = parseAnyNakkaResource(trimmed);
    if (!parsed) {
      setError(t("invalidInput"));
      return;
    }

    router.push(`/nakka/${encodeURIComponent(parsed.id)}`);
  };

  return (
    <div className="w-full rounded-2xl border border-border/50 bg-card/20 p-6 sm:p-8 flex flex-col gap-4">
      <div className="flex flex-col gap-1 text-left sm:text-center sm:items-center">
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
          {t("heading")}
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed sm:text-center">
          {t("subheading")}
        </p>
      </div>

      <form onSubmit={handleLaunch} className="flex flex-col gap-3 w-full pt-2">
        <div className="flex flex-col sm:flex-row gap-2 w-full">
          <Input
            value={inputVal}
            onChange={(e) => {
              setInputVal(e.target.value);
              if (error) setError(null);
            }}
            placeholder={t("placeholder")}
            className="h-10 sm:h-11 rounded-xl text-sm bg-background border-border/60 flex-1 font-mono w-full"
          />
          <Button
            type="submit"
            className="h-10 sm:h-11 px-6 rounded-xl font-semibold gap-2 shrink-0 bg-primary-solid text-primary-foreground hover:bg-primary-solid/90"
          >
            <Radio className="size-4" />
            <span>{t("openBtn")}</span>
            <ArrowRight className="size-3.5" />
          </Button>
        </div>

        {error && (
          <InlineNotice tone="error">
            {error}
          </InlineNotice>
        )}

        <p className="text-xs text-muted-foreground/80 text-left sm:text-center">
          {t("importNotice")}
        </p>
      </form>
    </div>
  );
}
