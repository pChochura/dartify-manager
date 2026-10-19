'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { PlayerRow } from '@/types/rows';
import { 
  ArrowLeftRight, 
  Clock, 
  Dices, 
  Layers, 
  Sparkles, 
  Trophy, 
  Users 
} from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  buildBracketDraftMatches, 
  buildGroupDraft, 
  swapDraftPlayers, 
  type DraftGenerationMode 
} from '@/domain/tournament/seeding';
import { computeBracketMetrics } from '@/domain/tournament/bracket-metrics';
import { parseTournamentPhases, recommendGroupCount } from '@/domain/tournament/phases';
import type { Json } from '@/types/database';
import { cn } from '@/lib/utils';

interface StartTournamentDraftCanvasProps {
  confirmedPlayers: PlayerRow[];
  bracketType?: string;
  phases?: Json | null;
  orderedPlayers: PlayerRow[];
  onOrderedPlayersChange: (players: PlayerRow[]) => void;
  draftMode: DraftGenerationMode;
  onDraftModeChange: (mode: DraftGenerationMode) => void;
}

export function StartTournamentDraftCanvas({
  confirmedPlayers,
  bracketType = 'single_elimination',
  phases: rawPhases,
  orderedPlayers,
  onOrderedPlayersChange,
  draftMode,
  onDraftModeChange,
}: StartTournamentDraftCanvasProps) {
  const t = useTranslations('Tournament');
  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const [dragOverPlayerId, setDragOverPlayerId] = useState<string | null>(null);

  const parsedPhases = parseTournamentPhases(rawPhases);
  const firstPhase = parsedPhases[0];
  const isGroupStage = firstPhase?.format === 'groups' || firstPhase?.format === 'round_robin' || bracketType === 'groups' || bracketType === 'round_robin';

  // Compute bracket metrics
  const { bracketSize } = computeBracketMetrics(confirmedPlayers.length);

  // Drag and drop event handlers
  const handleDragStart = (e: React.DragEvent, playerId: string) => {
    e.dataTransfer.setData('text/plain', playerId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedPlayerId(playerId);
  };

  const handleDragOver = (e: React.DragEvent, targetPlayerId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverPlayerId !== targetPlayerId) {
      setDragOverPlayerId(targetPlayerId);
    }
  };

  const handleDragLeave = () => {
    setDragOverPlayerId(null);
  };

  const handleDrop = (e: React.DragEvent, targetPlayerId: string) => {
    e.preventDefault();
    setDragOverPlayerId(null);
    const sourcePlayerId = e.dataTransfer.getData('text/plain') || draggedPlayerId;
    setDraggedPlayerId(null);
    if (sourcePlayerId && sourcePlayerId !== targetPlayerId) {
      onOrderedPlayersChange(swapDraftPlayers(orderedPlayers, sourcePlayerId, targetPlayerId));
    }
  };

  const handleSwap = (playerAId: string, playerBId: string) => {
    onOrderedPlayersChange(swapDraftPlayers(orderedPlayers, playerAId, playerBId));
  };

  // Bracket matches draft
  const bracketMatches = !isGroupStage ? buildBracketDraftMatches(bracketSize, orderedPlayers) : [];

  // Group draft
  const groupCount = isGroupStage
    ? (firstPhase?.format === 'round_robin' || bracketType === 'round_robin' ? 1 : firstPhase?.groupCount || recommendGroupCount(confirmedPlayers.length))
    : 1;
  const groups = isGroupStage ? buildGroupDraft(groupCount, orderedPlayers) : [];

  // Helper to find location label for in-place swap list
  const getPlayerLocationLabel = (playerId: string) => {
    if (isGroupStage) {
      for (const group of groups) {
        if (group.players.some((p) => p.id === playerId)) {
          return t('startDialog.inGroup', { letter: group.groupLetter });
        }
      }
    } else {
      for (const match of bracketMatches) {
        if (match.slot1.player?.id === playerId || match.slot2.player?.id === playerId) {
          const isAdvancing = match.advancingPlayer?.id === playerId;
          return isAdvancing 
            ? `${t('startDialog.inMatch', { number: match.matchIndex + 1 })} (BYE)`
            : t('startDialog.inMatch', { number: match.matchIndex + 1 });
        }
      }
    }
    return '';
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Generation Mode Selector */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('startDialog.modeLabel')}
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {/* Seeded Mode */}
          <button
            type="button"
            onClick={() => onDraftModeChange('seeded')}
            className={cn(
              "flex flex-col p-3 rounded-xl border text-left transition-all cursor-pointer group",
              draftMode === 'seeded'
                ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                : "border-transparent bg-muted/15 text-muted-foreground hover:bg-muted/25 hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-2">
              <Trophy className={cn("size-4 shrink-0", draftMode === 'seeded' ? "text-amber-400" : "text-muted-foreground")} />
              <span className="text-xs font-bold">{t('startDialog.modeSeeded')}</span>
            </div>
            <span className="text-[10px] text-muted-foreground leading-normal mt-1 pl-6">
              {t('startDialog.modeSeededDesc')}
            </span>
          </button>

          {/* Random Mode */}
          <button
            type="button"
            onClick={() => onDraftModeChange('random')}
            className={cn(
              "flex flex-col p-3 rounded-xl border text-left transition-all cursor-pointer group",
              draftMode === 'random'
                ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                : "border-transparent bg-muted/15 text-muted-foreground hover:bg-muted/25 hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-2">
              <Dices className={cn("size-4 shrink-0", draftMode === 'random' ? "text-primary" : "text-muted-foreground")} />
              <span className="text-xs font-bold">{t('startDialog.modeRandom')}</span>
            </div>
            <span className="text-[10px] text-muted-foreground leading-normal mt-1 pl-6">
              {t('startDialog.modeRandomDesc')}
            </span>
          </button>

          {/* Registration Order Mode */}
          <button
            type="button"
            onClick={() => onDraftModeChange('registration')}
            className={cn(
              "flex flex-col p-3 rounded-xl border text-left transition-all cursor-pointer group",
              draftMode === 'registration'
                ? "bg-card text-foreground font-semibold shadow-xs border-border/60"
                : "border-transparent bg-muted/15 text-muted-foreground hover:bg-muted/25 hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-2">
              <Clock className={cn("size-4 shrink-0", draftMode === 'registration' ? "text-primary" : "text-muted-foreground")} />
              <span className="text-xs font-bold">{t('startDialog.modeRegistration')}</span>
            </div>
            <span className="text-[10px] text-muted-foreground leading-normal mt-1 pl-6">
              {t('startDialog.modeRegistrationDesc')}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Draft Canvas Header with Help Text */}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/40">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
            {isGroupStage ? (
              <>
                <Users className="size-3.5 text-primary" />
                {t('startDialog.draftGroupsTitle')}
              </>
            ) : (
              <>
                <Layers className="size-3.5 text-primary" />
                {t('startDialog.draftTitle')}
              </>
            )}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {t('startDialog.draftSubtitle')}
          </span>
        </div>
      </div>

      {/* 3. Interactive Content: Elimination Matches or Groups */}
      {!isGroupStage ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto stylized-scrollbar pr-1">
          {bracketMatches.map((match) => {
            const hasBye = Boolean(match.advancingPlayer);

            return (
              <div
                key={match.matchIndex}
                className={cn(
                  "flex flex-col p-3 rounded-xl border transition-colors bg-card/40 gap-2",
                  hasBye ? "border-amber-500/30 bg-amber-500/[0.03]" : "border-border/60"
                )}
              >
                {/* Match Header */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                    {t('startDialog.matchNumber', { number: match.matchIndex + 1 })}
                  </span>
                  {hasBye && (
                    <Badge variant="outline" className="text-[9px] font-semibold border-amber-500/40 bg-amber-500/10 text-amber-400 gap-1 py-0 px-1.5">
                      <Sparkles className="size-2.5" />
                      <span>{t('startDialog.byeBadge')}</span>
                    </Badge>
                  )}
                </div>

                {/* Match Slots */}
                <div className="flex flex-col gap-1.5">
                  {/* Slot 1 */}
                  {match.slot1.player ? (
                    <div
                      draggable
                      onDragStart={(e) => handleDragStart(e, match.slot1.player!.id)}
                      onDragOver={(e) => handleDragOver(e, match.slot1.player!.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, match.slot1.player!.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 p-2 rounded-lg border text-xs transition-all cursor-grab active:cursor-grabbing",
                        dragOverPlayerId === match.slot1.player.id
                          ? "border-primary bg-primary/20 scale-[0.99]"
                          : match.advancingPlayer?.id === match.slot1.player.id
                          ? "border-amber-500/30 bg-card font-semibold text-foreground shadow-2xs"
                          : "border-border/50 bg-card/60 text-foreground hover:border-border"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {match.slot1.player.seed_number ? (
                          <span className="text-[10px] font-mono font-bold text-amber-400 shrink-0">
                            #{match.slot1.player.seed_number}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-muted-foreground/60 shrink-0">
                            #{match.slot1.seedNumber}
                          </span>
                        )}
                        <span className="truncate font-medium">{match.slot1.player.nickname}</span>
                      </div>

                      {/* In-Place Swap Trigger */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="size-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors shrink-0 cursor-pointer"
                            title={t('startDialog.swapAction')}
                            aria-label={t('startDialog.swapAction')}
                          >
                            <ArrowLeftRight className="size-3" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52 max-h-56 overflow-y-auto">
                          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/40">
                            {t('startDialog.swapWithTitle', { player: match.slot1.player.nickname })}
                          </div>
                          {orderedPlayers
                            .filter((p) => p.id !== match.slot1.player!.id)
                            .map((otherPlayer) => (
                              <DropdownMenuItem
                                key={otherPlayer.id}
                                onClick={() => handleSwap(match.slot1.player!.id, otherPlayer.id)}
                                className="flex items-center justify-between gap-2 text-xs cursor-pointer py-1.5"
                              >
                                <span className="truncate">{otherPlayer.nickname}</span>
                                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                                  {getPlayerLocationLabel(otherPlayer.id)}
                                </span>
                              </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2 rounded-lg border border-dashed border-border/40 bg-muted/5 text-xs text-muted-foreground/60 italic">
                      <span>{t('startDialog.byeSlot')}</span>
                      <span className="text-[10px] font-mono">#{match.slot1.seedNumber}</span>
                    </div>
                  )}

                  {/* Slot 2 */}
                  {match.slot2.player ? (
                    <div
                      draggable
                      onDragStart={(e) => handleDragStart(e, match.slot2.player!.id)}
                      onDragOver={(e) => handleDragOver(e, match.slot2.player!.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, match.slot2.player!.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 p-2 rounded-lg border text-xs transition-all cursor-grab active:cursor-grabbing",
                        dragOverPlayerId === match.slot2.player.id
                          ? "border-primary bg-primary/20 scale-[0.99]"
                          : match.advancingPlayer?.id === match.slot2.player.id
                          ? "border-amber-500/30 bg-card font-semibold text-foreground shadow-2xs"
                          : "border-border/50 bg-card/60 text-foreground hover:border-border"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {match.slot2.player.seed_number ? (
                          <span className="text-[10px] font-mono font-bold text-amber-400 shrink-0">
                            #{match.slot2.player.seed_number}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-muted-foreground/60 shrink-0">
                            #{match.slot2.seedNumber}
                          </span>
                        )}
                        <span className="truncate font-medium">{match.slot2.player.nickname}</span>
                      </div>

                      {/* In-Place Swap Trigger */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="size-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors shrink-0 cursor-pointer"
                            title={t('startDialog.swapAction')}
                            aria-label={t('startDialog.swapAction')}
                          >
                            <ArrowLeftRight className="size-3" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52 max-h-56 overflow-y-auto">
                          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/40">
                            {t('startDialog.swapWithTitle', { player: match.slot2.player.nickname })}
                          </div>
                          {orderedPlayers
                            .filter((p) => p.id !== match.slot2.player!.id)
                            .map((otherPlayer) => (
                              <DropdownMenuItem
                                key={otherPlayer.id}
                                onClick={() => handleSwap(match.slot2.player!.id, otherPlayer.id)}
                                className="flex items-center justify-between gap-2 text-xs cursor-pointer py-1.5"
                              >
                                <span className="truncate">{otherPlayer.nickname}</span>
                                <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                                  {getPlayerLocationLabel(otherPlayer.id)}
                                </span>
                              </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2 rounded-lg border border-dashed border-border/40 bg-muted/5 text-xs text-muted-foreground/60 italic">
                      <span>{t('startDialog.byeSlot')}</span>
                      <span className="text-[10px] font-mono">#{match.slot2.seedNumber}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Group Stage Draft */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[360px] overflow-y-auto stylized-scrollbar pr-1">
          {groups.map((group) => (
            <div
              key={group.groupIndex}
              className="flex flex-col p-3 rounded-xl border border-border/60 bg-card/40 gap-2.5"
            >
              <div className="flex items-center justify-between pb-1 border-b border-border/40">
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {t('startDialog.groupTitle', { letter: group.groupLetter })}
                </span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {group.players.length} {t('playersRegistered').toLowerCase()}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {group.players.map((player) => (
                  <div
                    key={player.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, player.id)}
                    onDragOver={(e) => handleDragOver(e, player.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, player.id)}
                    className={cn(
                      "flex items-center justify-between gap-2 p-2 rounded-lg border text-xs transition-all cursor-grab active:cursor-grabbing",
                      dragOverPlayerId === player.id
                        ? "border-primary bg-primary/20 scale-[0.99]"
                        : "border-border/50 bg-card/60 text-foreground hover:border-border"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {player.seed_number ? (
                        <span className="text-[10px] font-mono font-bold text-amber-400 shrink-0">
                          #{player.seed_number}
                        </span>
                      ) : null}
                      <span className="truncate font-medium">{player.nickname}</span>
                    </div>

                    {/* In-Place Swap Trigger */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          className="size-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors shrink-0 cursor-pointer"
                          title={t('startDialog.swapAction')}
                          aria-label={t('startDialog.swapAction')}
                        >
                          <ArrowLeftRight className="size-3" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52 max-h-56 overflow-y-auto">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/40">
                          {t('startDialog.swapWithTitle', { player: player.nickname })}
                        </div>
                        {orderedPlayers
                          .filter((p) => p.id !== player.id)
                          .map((otherPlayer) => (
                            <DropdownMenuItem
                              key={otherPlayer.id}
                              onClick={() => handleSwap(player.id, otherPlayer.id)}
                              className="flex items-center justify-between gap-2 text-xs cursor-pointer py-1.5"
                            >
                              <span className="truncate">{otherPlayer.nickname}</span>
                              <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                                {getPlayerLocationLabel(otherPlayer.id)}
                              </span>
                            </DropdownMenuItem>
                          ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
