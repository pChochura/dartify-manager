'use client';

import { CheckCircle2, Clock, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { RosterPlayer, Translator } from './model';

interface Props {
  t: Translator;
  players: RosterPlayer[];
  filteredPlayers: RosterPlayer[];
  isOpen: boolean;
  removingId: string | null;
  onRemove: (playerId: string) => void;
}

export function PlayerRosterList({ t, players: localPlayers, filteredPlayers, isOpen, removingId, onRemove: handleRemovePlayer }: Props) {
  return (
    <>
    {localPlayers.length === 0 ? (
      <div className="p-8 border border-dashed border-border/70 rounded-xl bg-card/20 text-center flex flex-col items-center gap-2">
        <Clock className="w-8 h-8 text-muted-foreground/60" />
        <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
          {t('noPlayersYet')}
        </p>
      </div>
    ) : filteredPlayers.length === 0 ? (
      <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border/50 rounded-xl">
        {t('playersManagement.noSearchResults') || 'No players found matching your search.'}
      </div>
    ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[480px] overflow-y-auto stylized-scrollbar pr-1">
        {filteredPlayers.map((player) => {
          const originalIndex = localPlayers.findIndex((p) => p.id === player.id);
          const isRemoving = removingId === player.id;

          return (
            <div
              key={player.id}
              className={`p-2.5 sm:p-3 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between group transition-colors hover:border-border/90 ${
                isRemoving ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center justify-center shrink-0">
                  #{originalIndex + 1}
                </div>
                <span className="font-semibold text-sm truncate">
                  {player.nickname}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-500/70" />

                {isOpen && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemovePlayer(player.id)}
                    disabled={isRemoving}
                    title={t('playersManagement.removePlayer')}
                    className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-colors ml-1"
                  >
                    {isRemoving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}
    </>
  );
}
