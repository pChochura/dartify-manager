'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { QrCode, ArrowRight } from 'lucide-react';

interface JoinHubSearchFormProps {
  placeholder: string;
  submitText: string;
}

export function JoinHubSearchForm({ placeholder, submitText }: JoinHubSearchFormProps) {
  const [slug, setSlug] = useState('');
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSlug = slug.trim().toLowerCase().replace(/^\/+/, '');
    if (cleanSlug) {
      router.push(`/join/${cleanSlug}`);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2 w-full max-w-md">
      <div className="relative flex-1">
        <QrCode className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          type="text"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder={placeholder}
          className="pl-10 h-11 rounded-2xl bg-card/60 border-border/80 text-sm focus-visible:ring-primary/30"
        />
      </div>
      <Button
        type="submit"
        disabled={!slug.trim()}
        className="h-11 px-5 rounded-2xl font-semibold gap-1.5 shrink-0 shadow-sm"
      >
        <span>{submitText}</span>
        <ArrowRight className="w-4 h-4" />
      </Button>
    </form>
  );
}
