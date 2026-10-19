'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { 
  buildBracketDraftView, 
  buildGroupDraft, 
  movePlayerToGroup,
  swapDraftPlayers, 
  type DraftGenerationMode,
  type GroupDraft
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
  groups?: GroupDraft[];
  onGroupsChange?: (groups: GroupDraft[]) => void;
}

export function StartTournamentDraftCanvas({
  confirmedPlayers,
  bracketType = 'single_elimination',
  phases: rawPhases,
  orderedPlayers,
  onOrderedPlayersChange,
  draftMode,
  onDraftModeChange,
  groups: externalGroups,
  onGroupsChange,
}: StartTournamentDraftCanvasProps) {
  const t = useTranslations('Tournament');
  const canvasRef = useRef<HTMLDivElement>(null);
  const draggedPlayerIdRef = useRef<string | null>(null);
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const scrollVelocityRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);

  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const [dragOverPlayerId, setDragOverPlayerId] = useState<string | null>(null);
  const [dragOverGroupId, setDragOverGroupId] = useState<number | null>(null);

  const parsedPhases = parseTournamentPhases(rawPhases);
  const firstPhase = parsedPhases[0];
  const isGroupStage = firstPhase?.format === 'groups' || firstPhase?.format === 'round_robin' || bracketType === 'groups' || bracketType === 'round_robin';

  // Compute bracket metrics
  const { bracketSize } = computeBracketMetrics(confirmedPlayers.length);

  // Auto-scroll loop controls for drag & drop
  const stopAutoScroll = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    scrollVelocityRef.current = 0;
  }, []);

  const startAutoScrollLoop = useCallback(() => {
    if (animFrameRef.current !== null) return;

    const loop = () => {
      if (scrollVelocityRef.current !== 0 && scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop += scrollVelocityRef.current;
        animFrameRef.current = requestAnimationFrame(loop);
      } else {
        animFrameRef.current = null;
      }
    };
    animFrameRef.current = requestAnimationFrame(loop);
  }, []);

  const findScrollContainer = (el: HTMLElement | null): HTMLElement | null => {
    if (!el) return null;
    const dialogBody = el.closest('[data-slot="dialog-body"]') as HTMLElement | null;
    if (dialogBody) return dialogBody;
    let parent = el.parentElement;
    while (parent && parent !== document.body) {
      const style = window.getComputedStyle(parent);
      if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
        return parent;
      }
      parent = parent.parentElement;
    }
    return (document.scrollingElement as HTMLElement) || document.documentElement;
  };

  // Edge auto-scrolling listener when dragging
  useEffect(() => {
    if (!draggedPlayerId) {
      stopAutoScroll();
      return;
    }

    const EDGE_THRESHOLD = 70;
    const MAX_SPEED = 14;

    const handleWindowDragOver = (e: DragEvent) => {
      if (!draggedPlayerIdRef.current) {
        stopAutoScroll();
        return;
      }

      const container = scrollContainerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const clientY = e.clientY;

      if (clientY < rect.top + EDGE_THRESHOLD && clientY >= rect.top - 50) {
        const dist = (rect.top + EDGE_THRESHOLD) - clientY;
        const ratio = Math.min(1, Math.max(0.1, dist / EDGE_THRESHOLD));
        scrollVelocityRef.current = -Math.round(ratio * MAX_SPEED);
        startAutoScrollLoop();
      } else if (clientY > rect.bottom - EDGE_THRESHOLD && clientY <= rect.bottom + 50) {
        const dist = clientY - (rect.bottom - EDGE_THRESHOLD);
        const ratio = Math.min(1, Math.max(0.1, dist / EDGE_THRESHOLD));
        scrollVelocityRef.current = Math.round(ratio * MAX_SPEED);
        startAutoScrollLoop();
      } else {
        scrollVelocityRef.current = 0;
      }
    };

    const handleWindowDragEnd = () => {
      stopAutoScroll();
    };

    window.addEventListener('dragover', handleWindowDragOver, { capture: true, passive: true });
    window.addEventListener('dragend', handleWindowDragEnd, { capture: true });
    window.addEventListener('drop', handleWindowDragEnd, { capture: true });

    return () => {
      window.removeEventListener('dragover', handleWindowDragOver, { capture: true });
      window.removeEventListener('dragend', handleWindowDragEnd, { capture: true });
      window.removeEventListener('drop', handleWindowDragEnd, { capture: true });
      stopAutoScroll();
    };
  }, [draggedPlayerId, startAutoScrollLoop, stopAutoScroll]);

  // Drag and drop event handlers
  const handleDragStart = (e: React.DragEvent, playerId: string) => {
    draggedPlayerIdRef.current = playerId;
    scrollContainerRef.current = findScrollContainer(canvasRef.current);
    e.dataTransfer.setData('text/plain', playerId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedPlayerId(playerId);
  };

  const handleDragEnd = () => {
    stopAutoScroll();
    draggedPlayerIdRef.current = null;
    scrollContainerRef.current = null;
    setDraggedPlayerId(null);
    setDragOverPlayerId(null);
    setDragOverGroupId(null);
  };

  const handleDragOver = (e: React.DragEvent, targetPlayerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverPlayerId !== targetPlayerId) {
      setDragOverPlayerId(targetPlayerId);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.stopPropagation();
    setDragOverPlayerId(null);
  };

  const handleDrop = (e: React.DragEvent, targetPlayerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const sourcePlayerId = e.dataTransfer.getData('text/plain') || draggedPlayerIdRef.current || draggedPlayerId;
    handleDragEnd();

    if (!sourcePlayerId || sourcePlayerId === targetPlayerId) return;

    if (isGroupStage && currentGroups.length > 0) {
      // Find source and target in groups
      let srcGroupIdx = -1;
      let tgtGroupIdx = -1;
      currentGroups.forEach((g) => {
        if (g.players.some((p) => p.id === sourcePlayerId)) srcGroupIdx = g.groupIndex;
        if (g.players.some((p) => p.id === targetPlayerId)) tgtGroupIdx = g.groupIndex;
      });

      if (srcGroupIdx !== -1 && tgtGroupIdx !== -1) {
        const nextGroups = currentGroups.map((g) => ({
          ...g,
          players: g.players.map((p) => {
            if (p.id === sourcePlayerId) {
              const tgtP = currentGroups[tgtGroupIdx].players.find((tp) => tp.id === targetPlayerId);
              return tgtP || p;
            }
            if (p.id === targetPlayerId) {
              const srcP = currentGroups[srcGroupIdx].players.find((sp) => sp.id === sourcePlayerId);
              return srcP || p;
            }
            return p;
          }),
        }));
        handleUpdateGroups(nextGroups);
        return;
      }
    }

    onOrderedPlayersChange(swapDraftPlayers(orderedPlayers, sourcePlayerId, targetPlayerId));
  };

  const handleDropIntoGroup = (e: React.DragEvent, targetGroupIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    const sourcePlayerId = e.dataTransfer.getData('text/plain') || draggedPlayerIdRef.current || draggedPlayerId;
    handleDragEnd();

    if (sourcePlayerId) {
      handleMovePlayer(sourcePlayerId, targetGroupIndex);
    }
  };

  const handleSwap = (playerAId: string, playerBId: string) => {
    if (isGroupStage && currentGroups.length > 0) {
      let srcGroupIdx = -1;
      let tgtGroupIdx = -1;
      currentGroups.forEach((g) => {
        if (g.players.some((p) => p.id === playerAId)) srcGroupIdx = g.groupIndex;
        if (g.players.some((p) => p.id === playerBId)) tgtGroupIdx = g.groupIndex;
      });

      if (srcGroupIdx !== -1 && tgtGroupIdx !== -1) {
        const nextGroups = currentGroups.map((g) => ({
          ...g,
          players: g.players.map((p) => {
            if (p.id === playerAId) {
              return currentGroups[tgtGroupIdx].players.find((tp) => tp.id === playerBId) || p;
            }
            if (p.id === playerBId) {
              return currentGroups[srcGroupIdx].players.find((sp) => sp.id === playerAId) || p;
            }
            return p;
          }),
        }));
        handleUpdateGroups(nextGroups);
        return;
      }
    }

    onOrderedPlayersChange(swapDraftPlayers(orderedPlayers, playerAId, playerBId));
  };

  const handleMovePlayer = (playerId: string, targetGroupIndex: number) => {
    const currentGroup = currentGroups.find((g) => g.players.some((p) => p.id === playerId));
    if (currentGroup && currentGroup.groupIndex === targetGroupIndex) {
      return;
    }
    const updated = movePlayerToGroup(currentGroups, playerId, targetGroupIndex);
    handleUpdateGroups(updated);
  };

  const handleUpdateGroups = (newGroups: GroupDraft[]) => {
    if (onGroupsChange) {
      onGroupsChange(newGroups);
    }
    const flattened = newGroups.flatMap((g) => g.players);
    onOrderedPlayersChange(flattened);
  };

  // Group count calculation
  const groupCount = isGroupStage
    ? (firstPhase?.format === 'round_robin' || bracketType === 'round_robin' ? 1 : firstPhase?.groupCount || recommendGroupCount(confirmedPlayers.length))
    : 1;

  // Active groups data (either externally managed or derived from orderedPlayers)
  const currentGroups: GroupDraft[] = externalGroups && externalGroups.length > 0
    ? externalGroups
    : isGroupStage
    ? buildGroupDraft(groupCount, orderedPlayers)
    : [];

  // Partitioned bracket view (BYEs vs. physical Round 1 matches)
  const { byes, round1Matches } = !isGroupStage
    ? buildBracketDraftView(bracketSize, orderedPlayers)
    : { byes: [], round1Matches: [] };

  // Helper to determine where a player currently resides for the in-place swap menu
  const getPlayerLocationLabel = (playerId: string) => {
    if (isGroupStage) {
      for (const group of currentGroups) {
        if (group.players.some((p) => p.id === playerId)) {
          return t('startDialog.inGroup', { letter: group.groupLetter });
        }
      }
    } else {
      const isAdvancing = byes.some((b) => b.player.id === playerId);
      if (isAdvancing) {
        return t('startDialog.directByeBadge');
      }
      for (const match of round1Matches) {
        if (match.slot1.player.id === playerId || match.slot2.player.id === playerId) {
          return t('startDialog.inMatch', { number: match.matchNumber });
        }
      }
    }
    return '';
  };

  return (
    <div ref={canvasRef} className="flex flex-col gap-4">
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

      {/* 2. Draft Canvas Header */}
      <div className="flex items-center justify-between pt-4 pb-1 border-t border-border/40 mt-1">
        <div className="flex flex-col gap-1">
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
            {isGroupStage ? t('startDialog.dragHintGroup') : t('startDialog.dragHintBracket')}
          </span>
        </div>
      </div>

      {/* 3. Interactive Content */}
      {!isGroupStage ? (
        /* Elimination Bracket Draft: Partitioned Direct BYEs + Round 1 Matches */
        <div className="flex flex-col gap-4">
          {/* Direct to Round 2 (BYEs) Section */}
          {byes.length > 0 && (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/[0.04] p-3.5 sm:p-4">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-amber-400 shrink-0" />
                  <span className="text-xs font-bold text-amber-300">
                    {t('startDialog.directByeTitle')}
                  </span>
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full border border-amber-500/40 text-amber-300 bg-amber-500/10 shrink-0 inline-flex items-center justify-center leading-none">
                    {byes.length}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-normal">
                  {t('startDialog.directByeSubtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {byes.map(({ player, seedNumber }) => (
                  <div
                    key={player.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, player.id)}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => handleDragOver(e, player.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, player.id)}
                    className={cn(
                      "flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs transition-colors cursor-grab active:cursor-grabbing",
                      dragOverPlayerId === player.id
                        ? "border-primary bg-primary/20"
                        : "border-amber-500/40 bg-card/85 text-foreground hover:border-amber-500/60 shadow-2xs"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono font-extrabold text-amber-400 shrink-0 px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20">
                        #{seedNumber}
                      </span>
                      <span className="truncate font-semibold">{player.nickname}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[9px] px-1.5 py-0.5 font-bold rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0 select-none pointer-events-none">
                        {t('startDialog.directByeBadge')}
                      </span>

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
                        <DropdownMenuContent align="end" className="w-56 max-h-56 overflow-y-auto">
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
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Round 1 Physical Matches Section */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <Trophy className="size-4 text-primary shrink-0" />
                <span className="text-xs font-bold text-foreground">
                  {t('startDialog.round1MatchesTitle')}
                </span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full border border-border/60 text-muted-foreground bg-muted/20 shrink-0 inline-flex items-center justify-center leading-none">
                  {round1Matches.length}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-normal">
                {t('startDialog.round1MatchesSubtitle')}
              </p>
            </div>

            {round1Matches.length === 0 ? (
              <div className="p-4 rounded-xl border border-border/40 bg-card/20 text-center text-xs text-muted-foreground">
                {t('startDialog.noByesNotice')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {round1Matches.map((m) => (
                  <div
                    key={m.matchIndex}
                    className="flex flex-col gap-1.5 p-3 rounded-2xl border border-border/60 bg-card/40"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground px-0.5">
                      <span>{t('startDialog.matchNumber', { number: m.matchNumber })}</span>
                    </div>

                    {/* Player 1 Slot */}
                    <div
                      draggable
                      onDragStart={(e) => handleDragStart(e, m.slot1.player.id)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleDragOver(e, m.slot1.player.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, m.slot1.player.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 p-2 rounded-xl border text-xs transition-colors cursor-grab active:cursor-grabbing",
                        dragOverPlayerId === m.slot1.player.id
                          ? "border-primary bg-primary/20"
                          : "border-border/50 bg-card/70 text-foreground hover:border-border"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-mono font-bold text-muted-foreground shrink-0 px-1.5 py-0.5 rounded-md bg-muted/30 border border-border/40">
                          #{m.slot1.seedNumber}
                        </span>
                        <span className="truncate font-medium">{m.slot1.player.nickname}</span>
                      </div>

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
                        <DropdownMenuContent align="end" className="w-56 max-h-56 overflow-y-auto">
                          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/40">
                            {t('startDialog.swapWithTitle', { player: m.slot1.player.nickname })}
                          </div>
                          {orderedPlayers
                            .filter((p) => p.id !== m.slot1.player.id)
                            .map((otherPlayer) => (
                              <DropdownMenuItem
                                key={otherPlayer.id}
                                onClick={() => handleSwap(m.slot1.player.id, otherPlayer.id)}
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

                    <div className="flex items-center justify-center my-0.5">
                      <span className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-muted-foreground/50 px-2 py-0.2 rounded-full bg-muted/15 border border-border/30">
                        VS
                      </span>
                    </div>

                    {/* Player 2 Slot */}
                    <div
                      draggable
                      onDragStart={(e) => handleDragStart(e, m.slot2.player.id)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleDragOver(e, m.slot2.player.id)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, m.slot2.player.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 p-2 rounded-xl border text-xs transition-colors cursor-grab active:cursor-grabbing",
                        dragOverPlayerId === m.slot2.player.id
                          ? "border-primary bg-primary/20"
                          : "border-border/50 bg-card/70 text-foreground hover:border-border"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] font-mono font-bold text-muted-foreground shrink-0 px-1.5 py-0.5 rounded-md bg-muted/30 border border-border/40">
                          #{m.slot2.seedNumber}
                        </span>
                        <span className="truncate font-medium">{m.slot2.player.nickname}</span>
                      </div>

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
                        <DropdownMenuContent align="end" className="w-56 max-h-56 overflow-y-auto">
                          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/40">
                            {t('startDialog.swapWithTitle', { player: m.slot2.player.nickname })}
                          </div>
                          {orderedPlayers
                            .filter((p) => p.id !== m.slot2.player.id)
                            .map((otherPlayer) => (
                              <DropdownMenuItem
                                key={otherPlayer.id}
                                onClick={() => handleSwap(m.slot2.player.id, otherPlayer.id)}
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
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Group Stage Draft */
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {currentGroups.map((group) => (
            <div
              key={group.groupIndex}
              className="flex flex-col p-3 rounded-2xl border border-border/60 bg-card/40 gap-2.5"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-border/40">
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
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => handleDragOver(e, player.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, player.id)}
                    className={cn(
                      "flex items-center justify-between gap-2 p-2 rounded-xl border text-xs transition-colors cursor-grab active:cursor-grabbing",
                      dragOverPlayerId === player.id
                        ? "border-primary bg-primary/20"
                        : "border-border/50 bg-card/70 text-foreground hover:border-border"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {player.seed_number ? (
                        <span className="text-[10px] font-mono font-bold text-amber-400 shrink-0 px-1 py-0.2 rounded bg-amber-500/10 border border-amber-500/20">
                          #{player.seed_number}
                        </span>
                      ) : null}
                      <span className="truncate font-medium">{player.nickname}</span>
                    </div>

                    {/* In-Place Actions Dropdown */}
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
                      <DropdownMenuContent align="end" className="w-56 max-h-60 overflow-y-auto">
                        {/* 1. Move to another group options */}
                        {currentGroups.length > 1 && (
                          <>
                            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/40">
                              {t('startDialog.moveToGroup', { letter: '...' })}
                            </div>
                            {currentGroups
                              .filter((g) => g.groupIndex !== group.groupIndex)
                              .map((targetGrp) => (
                                <DropdownMenuItem
                                  key={`move-to-${targetGrp.groupIndex}`}
                                  onClick={() => handleMovePlayer(player.id, targetGrp.groupIndex)}
                                  className="flex items-center gap-2 text-xs cursor-pointer py-1.5 text-primary"
                                >
                                  <ArrowLeftRight className="size-3 shrink-0" />
                                  <span>{t('startDialog.moveToGroup', { letter: targetGrp.groupLetter })}</span>
                                </DropdownMenuItem>
                              ))}
                            <div className="my-1 border-t border-border/40" />
                          </>
                        )}

                        {/* 2. Swap with another player options */}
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

                {/* Drop Zone to Move Player to this Group */}
                {currentGroups.length > 1 && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverGroupId !== group.groupIndex) {
                        setDragOverGroupId(group.groupIndex);
                      }
                    }}
                    onDragLeave={(e) => {
                      e.stopPropagation();
                      if (dragOverGroupId === group.groupIndex) {
                        setDragOverGroupId(null);
                      }
                    }}
                    onDrop={(e) => handleDropIntoGroup(e, group.groupIndex)}
                    className={cn(
                      "h-8 rounded-xl border border-dashed flex items-center justify-center gap-1.5 text-xs font-medium transition-colors select-none",
                      dragOverGroupId === group.groupIndex
                        ? "border-primary bg-primary/20 text-primary font-semibold"
                        : draggedPlayerId
                        ? "border-primary/40 bg-primary/5 text-primary/80"
                        : "border-border/40 bg-muted/10 text-muted-foreground/60 hover:border-border/70 hover:text-muted-foreground hover:bg-muted/20"
                    )}
                  >
                    <ArrowLeftRight className="size-3 shrink-0" />
                    <span>{t('startDialog.moveToGroup', { letter: group.groupLetter })}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
