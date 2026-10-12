'use client';

import React from 'react';
import { Trophy } from 'lucide-react';

export function VictoryToast({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="fixed top-16 right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-300 pointer-events-none">
      <div className="p-4 rounded-2xl bg-slate-900/95 border border-amber-500/50 shadow-2xl backdrop-blur-xl flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
          <Trophy className="w-5 h-5" />
        </div>
        <div className="flex flex-col">
          <span className="text-base font-black text-white">{title}</span>
          <span className="text-xs text-slate-400">{subtitle}</span>
        </div>
      </div>
    </div>
  );
}
