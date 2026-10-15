'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, ArrowRight } from '@/components/icons';

interface TVHubSearchFormProps {
  placeholder: string;
  openText: string;
}

export function TVHubSearchForm({ placeholder, openText }: TVHubSearchFormProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim().replace(/^\/tv\//, '').replace(/^\//, '');
    if (clean) {
      router.push(`/tv/${encodeURIComponent(clean)}`);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 max-w-md w-full">
      <div className="relative flex-1">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="pl-10 h-11 bg-background/50 border-border/60 text-foreground rounded-xl placeholder:text-muted-foreground focus-visible:border-primary text-base sm:text-sm"
        />
      </div>
      <Button
        type="submit"
        disabled={!query.trim()}
        className="h-11 px-5 rounded-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs transition-all shrink-0 enabled:active:scale-[0.96]"
      >
        <span>{openText}</span>
        <ArrowRight className="size-4 ml-1.5" />
      </Button>
    </form>
  );
}
