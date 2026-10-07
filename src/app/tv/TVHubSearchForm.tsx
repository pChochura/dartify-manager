'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, ArrowRight } from 'lucide-react';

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
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
        <Input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className="pl-10 h-11 bg-slate-900/90 border-slate-800 text-white rounded-xl placeholder:text-slate-500 focus:border-primary text-sm shadow-inner"
        />
      </div>
      <Button
        type="submit"
        disabled={!query.trim()}
        className="h-11 px-4 rounded-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-md transition-all shrink-0"
      >
        <span>{openText}</span>
        <ArrowRight className="w-4 h-4 ml-1.5" />
      </Button>
    </form>
  );
}
