'use client';

import React, { useState, useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createClient } from '@/lib/supabase/client';
import { 
  Users, 
  UserPlus, 
  Plus, 
  Trash2, 
  ClipboardList, 
  CheckCircle2, 
  Clock, 
  Search, 
  AlertCircle, 
  Loader2 
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { addPlayerAction, bulkAddPlayersAction, removePlayerAction } from '@/app/dashboard/tournaments/actions';

interface Player {
  id: string;
  nickname: string;
  seed_number?: number | null;
  checked_in?: boolean | null;
  created_at?: string | null;
  tournament_id?: string;
}

interface ManualPlayerManagerProps {
  tournamentId: string;
  players: Player[];
  maxPlayers: number;
  isOpen: boolean;
}

export function ManualPlayerManager({
  tournamentId,
  players,
  maxPlayers,
  isOpen,
}: ManualPlayerManagerProps) {
  const t = useTranslations('Tournament');
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Single player input state
  const [singleNickname, setSingleNickname] = useState('');
  const [isAddingSingle, setIsAddingSingle] = useState(false);
  const [singleError, setSingleError] = useState<string | null>(null);

  // Bulk paste state
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [isAddingBulk, setIsAddingBulk] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Removal state
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Search filter state
  const [searchQuery, setSearchQuery] = useState('');

  // Local players state synced with props and updated live via WebSockets
  const [localPlayers, setLocalPlayers] = useState<Player[]>(players);
  const localPlayersRef = useRef<Player[]>(localPlayers);

  useEffect(() => {
    setLocalPlayers(players);
  }, [players]);

  useEffect(() => {
    localPlayersRef.current = localPlayers;
  }, [localPlayers]);

  // Real-time Supabase WebSockets listener for organizer lobby
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`organizer_lobby_players_${tournamentId}_${Date.now()}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'players',
        },
        (payload) => {
          const newPlayer = payload.new as Player | undefined;
          const oldPlayer = payload.old as { id?: string; tournament_id?: string } | undefined;
          const newTournId = newPlayer?.tournament_id;
          const oldTournId = oldPlayer?.tournament_id;
          const oldId = oldPlayer?.id;

          const isForThisTournament =
            newTournId === tournamentId ||
            oldTournId === tournamentId ||
            (oldId && localPlayersRef.current.some((p) => p.id === oldId));

          if (!isForThisTournament) return;

          if (payload.eventType === 'INSERT' && newPlayer) {
            setLocalPlayers((prev) => {
              if (prev.some((p) => p.id === newPlayer.id)) return prev;
              return [...prev, newPlayer];
            });
          } else if (payload.eventType === 'DELETE' && oldId) {
            setLocalPlayers((prev) => prev.filter((p) => p.id !== oldId));
          } else if (payload.eventType === 'UPDATE' && newPlayer) {
            setLocalPlayers((prev) =>
              prev.map((p) => (p.id === newPlayer.id ? newPlayer : p))
            );
          }

          startTransition(() => {
            router.refresh();
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId, router]);

  const remainingSlots = Math.max(0, maxPlayers - localPlayers.length);
  const isFull = localPlayers.length >= maxPlayers;

  // Real-time bulk parsing & validation preview
  const parsedBulkNames = React.useMemo(() => {
    if (!bulkText.trim()) return [];
    return bulkText
      .split(/[\n,;]+/)
      .map((n) => n.trim())
      .filter((n) => n.length >= 2);
  }, [bulkText]);

  const uniqueBulkNames = React.useMemo(() => {
    const list: string[] = [];
    const seen = new Set<string>();
    for (const name of parsedBulkNames) {
      const lower = name.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(name);
      }
    }
    return list;
  }, [parsedBulkNames]);

  const hasInternalDuplicates = parsedBulkNames.length > uniqueBulkNames.length;
  
  const existingNicknames = React.useMemo(() => {
    return new Set(localPlayers.map((p) => p.nickname.toLowerCase()));
  }, [localPlayers]);

  const conflictingWithExisting = React.useMemo(() => {
    return uniqueBulkNames.filter((name) => existingNicknames.has(name.toLowerCase()));
  }, [uniqueBulkNames, existingNicknames]);

  const bulkExceedsCapacity = uniqueBulkNames.length > remainingSlots;

  // Add single player handler
  const handleAddSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = singleNickname.trim();
    if (!trimmed) return;

    if (trimmed.length < 2) {
      setSingleError(t('playersManagement.nicknameTooShort'));
      return;
    }

    if (isFull) {
      setSingleError(t('playersManagement.capacityReached', { max: maxPlayers }));
      return;
    }

    if (existingNicknames.has(trimmed.toLowerCase())) {
      setSingleError(t('playersManagement.nicknameTaken', { name: trimmed }));
      return;
    }

    setSingleError(null);
    setIsAddingSingle(true);

    try {
      const result = await addPlayerAction(tournamentId, trimmed);
      if (result.error) {
        setSingleError(result.error);
      } else {
        setSingleNickname('');
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setSingleError('Failed to add player. Please try again.');
    } finally {
      setIsAddingSingle(false);
    }
  };

  // Add bulk players handler
  const handleAddBulk = async () => {
    if (uniqueBulkNames.length === 0) return;

    if (bulkExceedsCapacity) {
      setBulkError(t('playersManagement.capacityReached', { max: maxPlayers }));
      return;
    }

    if (conflictingWithExisting.length > 0) {
      setBulkError(t('playersManagement.nicknameTaken', { name: conflictingWithExisting.join(', ') }));
      return;
    }

    setBulkError(null);
    setIsAddingBulk(true);

    try {
      const result = await bulkAddPlayersAction(tournamentId, bulkText);
      if (result.error) {
        setBulkError(result.error);
      } else {
        setBulkText('');
        setIsBulkOpen(false);
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setBulkError('Failed to bulk add players. Please try again.');
    } finally {
      setIsAddingBulk(false);
    }
  };

  // Remove player handler
  const handleRemovePlayer = async (playerId: string) => {
    if (!isOpen || removingId) return;

    setRemovingId(playerId);
    try {
      const result = await removePlayerAction(tournamentId, playerId);
      if (result.error) {
        setSingleError(result.error);
      } else {
        startTransition(() => {
          router.refresh();
        });
      }
    } catch {
      setSingleError('Failed to remove player.');
    } finally {
      setRemovingId(null);
    }
  };

  // Filtered players list
  const filteredPlayers = localPlayers.filter((player) =>
    player.nickname.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  return (
    <Card className="border border-border/70 bg-card/50 backdrop-blur-sm rounded-3xl shadow-sm">
      <CardHeader className="p-6 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              <span>{t('waitingLobby')}</span>
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {t('waitingLobbySubtitle')}
            </CardDescription>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Badge 
              variant="outline" 
              className={`font-mono text-xs px-2.5 py-1 rounded-lg ${
                isFull 
                  ? 'border-amber-500/30 text-amber-400 bg-amber-500/10' 
                  : 'border-border/70 bg-muted/30'
              }`}
            >
              {localPlayers.length} / {maxPlayers}
            </Badge>

            {isOpen && (
              <Dialog open={isBulkOpen} onOpenChange={setIsBulkOpen}>
                <DialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    disabled={isFull}
                    className="rounded-xl gap-2 text-xs sm:text-sm h-9 sm:h-10 px-3.5 border-border/80 hover:bg-muted/50 font-semibold"
                  >
                    <ClipboardList className="w-4 h-4 text-primary" />
                    <span>{t('playersManagement.bulkAdd')}</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md w-full overflow-x-hidden min-w-0 box-border">
                  <DialogHeader className="min-w-0">
                    <DialogTitle className="flex items-center gap-2 text-base font-bold min-w-0">
                      <UserPlus className="w-5 h-5 text-primary shrink-0" />
                      <span className="truncate">{t('playersManagement.bulkAddTitle')}</span>
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      {t('playersManagement.bulkAddDesc')}
                    </DialogDescription>
                  </DialogHeader>

                  <div className="flex flex-col gap-3 py-2 min-w-0 w-full">
                    <Textarea
                      value={bulkText}
                      onChange={(e) => {
                        setBulkText(e.target.value);
                        setBulkError(null);
                      }}
                      placeholder={t('playersManagement.bulkAddPlaceholder')}
                      rows={6}
                      className="font-mono text-xs leading-relaxed w-full min-w-0"
                    />

                    {/* Live Preview Info */}
                    {uniqueBulkNames.length > 0 && (
                      <div className="flex flex-col gap-1.5 text-xs min-w-0 w-full">
                        <div className="flex items-center justify-between text-muted-foreground px-1 min-w-0 gap-2">
                          <span className="truncate">{t('playersManagement.bulkAddCount', { count: uniqueBulkNames.length })}</span>
                          <span className="shrink-0">{t('playersManagement.slotsRemaining', { count: remainingSlots })}</span>
                        </div>

                        {hasInternalDuplicates && (
                          <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2 min-w-0">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span className="min-w-0 break-words">{t('playersManagement.duplicateInList')}</span>
                          </div>
                        )}

                        {conflictingWithExisting.length > 0 && (
                          <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2 min-w-0">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span className="min-w-0 break-words">{t('playersManagement.nicknameTaken', { name: conflictingWithExisting.join(', ') })}</span>
                          </div>
                        )}

                        {bulkExceedsCapacity && (
                          <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{t('playersManagement.capacityReached', { max: maxPlayers })}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {bulkError && (
                      <div className="p-2.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{bulkError}</span>
                      </div>
                    )}
                  </div>

                  <DialogFooter className="gap-2 sm:gap-0 mt-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsBulkOpen(false)}
                      className="h-10 sm:h-11 px-4 rounded-xl text-xs sm:text-sm font-semibold"
                    >
                      {t('playersManagement.cancel') || 'Cancel'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleAddBulk}
                      disabled={
                        uniqueBulkNames.length === 0 || 
                        bulkExceedsCapacity || 
                        conflictingWithExisting.length > 0 || 
                        isAddingBulk
                      }
                      className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl text-xs sm:text-sm font-bold gap-2 shadow-xs"
                    >
                      {isAddingBulk ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{t('playersManagement.bulkAdding')}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          <span>{t('playersManagement.bulkAddSubmit', { count: uniqueBulkNames.length })}</span>
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Quick Add Single Player Input Bar (When Registration is Open) */}
        {isOpen && (
          <form onSubmit={handleAddSingle} className="mt-4 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Input
                  value={singleNickname}
                  onChange={(e) => {
                    setSingleNickname(e.target.value);
                    if (singleError) setSingleError(null);
                  }}
                  placeholder={
                    isFull 
                      ? t('playersManagement.capacityReached', { max: maxPlayers }) 
                      : t('playersManagement.addPlayerPlaceholder')
                  }
                  disabled={isFull || isAddingSingle}
                  maxLength={30}
                  className="rounded-xl text-xs sm:text-sm h-10 sm:h-11 bg-background/60"
                />
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={isFull || isAddingSingle || singleNickname.trim().length < 2}
                className="rounded-xl text-xs sm:text-sm h-10 sm:h-11 px-4 sm:px-5 shrink-0 gap-2 shadow-xs font-semibold"
              >
                {isAddingSingle ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t('playersManagement.adding')}</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>{t('playersManagement.addPlayer')}</span>
                  </>
                )}
              </Button>
            </div>

            {singleError && (
              <div className="text-xs text-destructive flex items-center gap-1.5 pl-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{singleError}</span>
              </div>
            )}
          </form>
        )}

        {/* Quick Filter Bar (Displayed when 6 or more players are registered) */}
        {localPlayers.length > 6 && (
          <div className="relative mt-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/60" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('playersManagement.searchPlaceholder')}
              className="pl-9 text-xs sm:text-sm h-9 sm:h-10 rounded-xl bg-background/40"
            />
          </div>
        )}
      </CardHeader>

      <CardContent className="p-6 pt-0">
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
      </CardContent>
    </Card>
  );
}
