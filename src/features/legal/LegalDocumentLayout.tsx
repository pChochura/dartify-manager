'use client';

import type { ReactNode } from 'react';
import { Mail } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/AppLayout';

export interface TocItem {
  id: string;
  label: string;
}

export interface LegalDocumentLayoutProps {
  type: 'privacy' | 'terms';
  title: string;
  description: string;
  tocTitle: string;
  toc: TocItem[];
  contactTitle: string;
  contactDesc: string;
  contactButton: string;
  contactEmail: string;
  children: ReactNode;
}

export function LegalDocumentLayout({
  title,
  description,
  tocTitle,
  toc,
  contactTitle,
  contactDesc,
  contactButton,
  contactEmail,
  children,
}: LegalDocumentLayoutProps) {
  return (
    <PageContainer className="py-6 sm:py-10">
      {/* Editorial Document Header */}
      <header className="flex flex-col gap-2 pb-6 border-b border-border/40">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-3xl">
          {description}
        </p>
      </header>

      {/* Table of Contents Container */}
      <nav aria-label={tocTitle} className="rounded-2xl border border-border/60 bg-card/25 p-5 sm:p-6 backdrop-blur-[2px]">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
          {tocTitle}
        </div>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs sm:text-sm">
          {toc.map((item, idx) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                className="text-muted-foreground hover:text-primary transition-colors inline-flex items-baseline gap-2 py-0.5"
              >
                <span className="font-mono text-xs text-muted-foreground/60 w-4 text-right shrink-0">
                  {idx + 1}.
                </span>
                <span className="truncate">{item.label}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {/* Document Prose Content */}
      <main className="prose-clean flex flex-col gap-10 pt-2 text-sm sm:text-base text-muted-foreground leading-relaxed">
        {children}
      </main>

      {/* Contact & Data Controller Card */}
      <section className="rounded-2xl border border-border/60 bg-card/30 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 mt-6">
        <div className="flex flex-col gap-1.5 max-w-xl">
          <div className="flex items-center gap-2 text-foreground font-bold text-base sm:text-lg">
            <Mail className="size-4 text-primary shrink-0" />
            <span>{contactTitle}</span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {contactDesc}
          </p>
          <span className="font-mono text-xs text-foreground mt-1">
            {contactEmail}
          </span>
        </div>

        <Button asChild size="default" className="h-9 px-4 rounded-xl shrink-0 font-semibold shadow-xs">
          <a href={`mailto:${contactEmail}`}>
            <Mail className="size-4 me-2" />
            <span>{contactButton}</span>
          </a>
        </Button>
      </section>
    </PageContainer>
  );
}
