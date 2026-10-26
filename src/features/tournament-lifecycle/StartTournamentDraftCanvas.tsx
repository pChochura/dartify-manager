'use client';

import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import type { PlayerRow, MatchRow, TournamentRow } from '@/types/rows';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Crown,
  Dices,
  Layers,
  Loader2,
  Trophy,
  Users,
  X,
} from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  buildGroupDraft,
  groupDraftToSnakeOrderedPlayers,
  movePlayerToGroup,
  shouldApplyDraftModeSelection,
  swapDraftPlayers,
  type DraftGenerationMode,
  type GroupDraft,
} from '@/domain/tournament/seeding';
import { useTournamentDraftSafe } from '@/features/tournament-lifecycle/TournamentDraftContext';
import { buildBracketView, type RoundTitle } from '@/domain/tournament/bracket-view';
import { buildTournamentPhaseMatches } from '@/domain/tournament/phase-engine';
import {
  useBracketConnectorLines,
  BracketConnectorSvg,
} from '@/components/bracket/BracketConnectorSvg';
import {
  parseTournamentPhases,
  recommendGroupCount,
  resolvePhaseSemanticName,
  type TournamentPhase,
  type TournamentPhaseFormat,
} from '@/domain/tournament/phases';
import { resolveCheckInStatus } from '@/domain/tournament/roster';
import type { Json } from '@/types/database';
import { cn } from '@/lib/utils';

interface StartTournamentDraftCanvasProps {
  players?: PlayerRow[];
  confirmedPlayers?: PlayerRow[];
  bracketType?: string;
  phases?: Json | null;
  orderedPlayers: PlayerRow[];
  onOrderedPlayersChange: (players: PlayerRow[]) => void;
  draftMode: DraftGenerationMode;
  onDraftModeChange: (mode: DraftGenerationMode) => void;
  groups?: GroupDraft[];
  onGroupsChange?: (groups: GroupDraft[]) => void;
  teamFormat?: 'singles' | 'doubles';
}

export function StartTournamentDraftCanvas({
  players,
  confirmedPlayers,
  bracketType = 'single_elimination',
  phases: rawPhases,
  orderedPlayers,
  onOrderedPlayersChange,
  draftMode,
  onDraftModeChange,
  groups: externalGroups,
  onGroupsChange,
  teamFormat = 'singles',
}: StartTournamentDraftCanvasProps) {
  const t = useTranslations('Tournament');
  const tBracket = useTranslations('Tournament.bracket');
  const tCommon = useTranslations('Common');
  const draftContext = useTournamentDraftSafe();
  const isSavingSeeding = draftContext?.isSavingSeeding ?? false;

  const canvasRef = useRef<HTMLDivElement>(null);
  const bracketContainerRef = useRef<HTMLDivElement>(null);
  const draggedPlayerIdRef = useRef<string | null>(null);
  const dragOverPlayerIdRef = useRef<string | null>(null);
  const dragOverGroupIdRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const swapOverlayOpenedAtRef = useRef<number>(0);
  const handledByPointerDownRef = useRef<boolean>(false);

  const [hasManualCustomization, setHasManualCustomization] = useState(false);
  const [pendingMode, setPendingMode] = useState<DraftGenerationMode | null>(null);

  const [draggedPlayerId, setDraggedPlayerId] = useState<string | null>(null);
  const [dragOverPlayerId, setDragOverPlayerId] = useState<string | null>(null);
  const [dragOverGroupId, setDragOverGroupId] = useState<number | null>(null);
  const [isTouchMode, setIsTouchMode] = useState<boolean>(false);
  const [swapOverlay, setSwapOverlay] = useState<{
    playerId: string;
    rect: { top: number; bottom: number; left: number; right: number };
  } | null>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  const handleRequestDraftMode = (newMode: DraftGenerationMode) => {
    if (!shouldApplyDraftModeSelection(draftMode, newMode, hasManualCustomization)) return;
    if (hasManualCustomization) {
      setPendingMode(newMode);
    } else {
      setHasManualCustomization(false);
      onDraftModeChange(newMode);
    }
  };

  const handleConfirmResetAndChange = () => {
    if (pendingMode) {
      setHasManualCustomization(false);
      onDraftModeChange(pendingMode);
      setPendingMode(null);
    }
  };

  const updateDragOverPlayer = useCallback((id: string | null) => {
    dragOverPlayerIdRef.current = id;
    setDragOverPlayerId(id);
    if (id !== null) {
      dragOverGroupIdRef.current = null;
      setDragOverGroupId(null);
    }
  }, []);

  const updateDragOverGroup = useCallback((groupId: number | null) => {
    dragOverGroupIdRef.current = groupId;
    setDragOverGroupId(groupId);
    if (groupId !== null) {
      dragOverPlayerIdRef.current = null;
      setDragOverPlayerId(null);
    }
  }, []);

  const resetDragState = useCallback(() => {
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    draggedPlayerIdRef.current = null;
    dragOverPlayerIdRef.current = null;
    dragOverGroupIdRef.current = null;
    setDraggedPlayerId(null);
    setDragOverPlayerId(null);
    setDragOverGroupId(null);
  }, []);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined' && window.matchMedia) {
      setIsTouchMode(window.matchMedia('(pointer: coarse)').matches);
    }
  }, []);

  const swapOverlayPlayerId = swapOverlay?.playerId ?? null;

  useEffect(() => {
    if (!swapOverlayPlayerId) return;

    const updatePosition = (e: Event) => {
      if (popupRef.current && e.target && popupRef.current.contains(e.target as Node)) {
        return;
      }
      const triggerEl = document.querySelector<HTMLElement>(
        `[data-swap-trigger="${swapOverlayPlayerId}"]`
      );
      if (!triggerEl) return;
      const rect = triggerEl.getBoundingClientRect();
      setSwapOverlay((prev) =>
        prev && prev.playerId === swapOverlayPlayerId
          ? {
              ...prev,
              rect: {
                top: rect.top,
                bottom: rect.bottom,
                left: rect.left,
                right: rect.right,
              },
            }
          : prev
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSwapOverlay(null);
    };

    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [swapOverlayPlayerId]);

  const effectivePlayers = players || confirmedPlayers || [];

  const parsedPhases = parseTournamentPhases(rawPhases);
  const firstPhase = parsedPhases[0];
  const isGroupStage =
    firstPhase?.format === 'groups' ||
    firstPhase?.format === 'round_robin' ||
    bracketType === 'groups' ||
    bracketType === 'round_robin';

  const effectivePhase = useMemo((): TournamentPhase => {
    if (firstPhase) return firstPhase;
    const format: TournamentPhaseFormat =
      bracketType === 'double_elimination' ? 'double_elimination' : 'single_elimination';
    return {
      name: format === 'double_elimination' ? 'Double Elimination' : 'Single Elimination',
      format,
      gameMode: '501',
      legsToWin: 2,
      groupCount: 1,
      qualifiersPerGroup: 1,
      hasGroupReferees: true,
    };
  }, [firstPhase, bracketType]);

  const dummyTournament = useMemo(
    () =>
      ({
        id: 'draft-tournament',
        name: 'Draft Tournament',
        game_mode: effectivePhase.gameMode || '501',
        legs_to_win: effectivePhase.legsToWin || 2,
        status: 'open',
        bracket_type: effectivePhase.format,
        has_group_referees: true,
      } as unknown as TournamentRow),
    [effectivePhase]
  );

  // Generate full elimination matches for the entire bracket tree with deterministic IDs
  // so React never unmounts and remounts match cards or draggable slots when players swap.
  const draftMatches = useMemo(() => {
    if (isGroupStage || orderedPlayers.length < 2) return [];
    try {
      const rawMatches = buildTournamentPhaseMatches(
        dummyTournament,
        effectivePhase,
        0,
        orderedPlayers
      );
      const idMap = new Map<string, string>();
      for (const m of rawMatches) {
        if (m.id) {
          idMap.set(m.id, `draft-match-${m.phase_index ?? 0}-${m.round}-${m.match_order}`);
        }
      }
      return rawMatches.map((m) => {
        const stableId =
          (m.id && idMap.get(m.id)) ||
          `draft-match-${m.phase_index ?? 0}-${m.round}-${m.match_order}`;
        return {
          ...m,
          id: stableId,
          next_match_id: m.next_match_id ? idMap.get(m.next_match_id) ?? m.next_match_id : null,
          next_loser_match_id: m.next_loser_match_id
            ? idMap.get(m.next_loser_match_id) ?? m.next_loser_match_id
            : null,
          created_at: '2026-01-01T00:00:00.000Z',
        };
      }) as MatchRow[];
    } catch (err) {
      console.error('Failed to generate draft matches:', err);
      return [];
    }
  }, [isGroupStage, orderedPlayers, dummyTournament, effectivePhase]);

  // Derive round columns and bracket view
  const bracketView = useMemo(() => {
    if (isGroupStage || draftMatches.length === 0) {
      return { columns: [], championId: null };
    }
    return buildBracketView(draftMatches, orderedPlayers, [effectivePhase]);
  }, [isGroupStage, draftMatches, orderedPlayers, effectivePhase]);

  const { lines } = useBracketConnectorLines({
    containerRef: bracketContainerRef,
    columns: bracketView.columns,
    championId: bracketView.championId,
    hasChampionPodium: true,
    isVisible: !isGroupStage && orderedPlayers.length >= 2,
  });

  const playerMap = useMemo(() => {
    return new Map(orderedPlayers.map((p) => [p.id, p]));
  }, [orderedPlayers]);

  const roundTitleText = (title: RoundTitle) => {
    switch (title.kind) {
      case 'round':
        return tBracket('round', { round: title.round });
      case 'round1':
        return tBracket('round1');
      default:
        return tBracket(title.kind);
    }
  };

  const resolvePhaseName = (p: TournamentPhase) => {
    const semantic = resolvePhaseSemanticName(p);
    if (semantic.kind === 'format') {
      const label = tBracket(`phaseFormats.${semantic.format}`);
      return semantic.number ? `${label} ${semantic.number}` : label;
    }
    if (semantic.kind === 'phase') {
      return tBracket('phaseNumber', { number: semantic.number });
    }
    return semantic.name;
  };

  const renderConfirmationBadge = (player: PlayerRow) => {
    const isConfirmed = resolveCheckInStatus(player) === 'confirmed';
    return isConfirmed ? (
      <span
        className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md border border-emerald-500/30 text-emerald-400 bg-emerald-500/10 flex items-center gap-1 shrink-0 select-none pointer-events-none"
        title={t('startDialog.confirmedBadge')}
      >
        <CheckCircle2 className="size-2.5" />
        <span className="hidden sm:inline">{t('startDialog.confirmedBadge')}</span>
      </span>
    ) : (
      <span
        className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md border border-amber-500/30 text-amber-400 bg-amber-500/10 flex items-center gap-1 shrink-0 select-none pointer-events-none"
        title={t('startDialog.pendingBadge')}
      >
        <Clock className="size-2.5" />
        <span className="hidden sm:inline">{t('startDialog.pendingBadge')}</span>
      </span>
    );
  };

  const toggleSwapOverlay = useCallback(
    (triggerEl: HTMLElement, playerId: string) => {
      resetDragState();
      swapOverlayOpenedAtRef.current = Date.now();
      const rect = triggerEl.getBoundingClientRect();
      setSwapOverlay((prev) =>
        prev?.playerId === playerId
          ? null
          : {
              playerId,
              rect: {
                top: rect.top,
                bottom: rect.bottom,
                left: rect.left,
                right: rect.right,
              },
            }
      );
    },
    [resetDragState]
  );

  const handleToggleSwapOverlay = (e: React.MouseEvent<HTMLButtonElement>, playerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (handledByPointerDownRef.current) {
      handledByPointerDownRef.current = false;
      return;
    }
    toggleSwapOverlay(e.currentTarget, playerId);
  };

  const handleDragStart = (e: React.DragEvent, playerId: string) => {
    if (isTouchMode) {
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest('button') || target?.closest('[data-swap-trigger]')) {
      e.preventDefault();
      return;
    }

    // Clear any leftover drag state before starting a fresh drag
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    dragOverPlayerIdRef.current = null;
    dragOverGroupIdRef.current = null;
    setDragOverPlayerId(null);
    setDragOverGroupId(null);
    setSwapOverlay(null);

    e.dataTransfer.setData('text/plain', playerId);
    e.dataTransfer.setData('application/x-dartify-player', playerId);
    e.dataTransfer.effectAllowed = 'move';
    draggedPlayerIdRef.current = playerId;

    // Use requestAnimationFrame so the browser captures the clean, full-opacity
    // drag ghost image FIRST before the in-flight opacity style is applied.
    dragRafRef.current = requestAnimationFrame(() => {
      dragRafRef.current = null;
      if (draggedPlayerIdRef.current === playerId) {
        setDraggedPlayerId(playerId);
      }
    });
  };

  const handleDragOver = (e: React.DragEvent, playerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const activeSourceId = draggedPlayerIdRef.current;
    if (activeSourceId && activeSourceId !== playerId) {
      if (dragOverPlayerIdRef.current !== playerId) {
        updateDragOverPlayer(playerId);
      }
    } else if (activeSourceId === playerId && dragOverPlayerIdRef.current !== null) {
      updateDragOverPlayer(null);
    }
  };

  const handleUpdateGroups = useCallback(
    (newGroups: GroupDraft[]) => {
      if (onGroupsChange) {
        onGroupsChange(newGroups);
      }
      const snakeOrdered = groupDraftToSnakeOrderedPlayers(newGroups);
      onOrderedPlayersChange(snakeOrdered);
    },
    [onGroupsChange, onOrderedPlayersChange]
  );

  // Group count calculation
  const groupCount = isGroupStage
    ? firstPhase?.format === 'round_robin' || bracketType === 'round_robin'
      ? 1
      : firstPhase?.groupCount || recommendGroupCount(effectivePlayers.length)
    : 1;

  // Active groups data (either externally managed or derived from orderedPlayers)
  const currentGroups: GroupDraft[] = useMemo(
    () =>
      externalGroups && externalGroups.length > 0
        ? externalGroups
        : isGroupStage
        ? buildGroupDraft(groupCount, orderedPlayers)
        : [],
    [externalGroups, isGroupStage, groupCount, orderedPlayers]
  );

  const handleSwap = useCallback(
    (playerAId: string, playerBId: string) => {
      if (playerAId === playerBId) return;
      setHasManualCustomization(true);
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
    },
    [isGroupStage, currentGroups, handleUpdateGroups, onOrderedPlayersChange, orderedPlayers]
  );

  const handleMovePlayer = useCallback(
    (playerId: string, targetGroupIndex: number) => {
      const currentGroup = currentGroups.find((g) => g.players.some((p) => p.id === playerId));
      if (currentGroup && currentGroup.groupIndex === targetGroupIndex) {
        return;
      }
      setHasManualCustomization(true);
      const updated = movePlayerToGroup(currentGroups, playerId, targetGroupIndex);
      handleUpdateGroups(updated);
    },
    [currentGroups, handleUpdateGroups]
  );

  // Commits any active drop target (if highlighted in red) and resets drag state.
  // Guarantees that if a drop target changed state (turned red), releasing the mouse
  // ANYWHERE (even outside the target bounds) still registers and executes the swap!
  const commitActiveDrop = useCallback(
    (explicitSourceId?: string | null) => {
      const sourcePlayerId = explicitSourceId || draggedPlayerIdRef.current;
      const targetPlayerId = dragOverPlayerIdRef.current;
      const targetGroupIndex = dragOverGroupIdRef.current;

      resetDragState();

      if (!sourcePlayerId) return;

      if (targetPlayerId && targetPlayerId !== sourcePlayerId) {
        handleSwap(sourcePlayerId, targetPlayerId);
      } else if (targetGroupIndex !== null) {
        handleMovePlayer(sourcePlayerId, targetGroupIndex);
      }
    },
    [handleMovePlayer, handleSwap, resetDragState]
  );

  const commitActiveDropRef = useRef(commitActiveDrop);
  commitActiveDropRef.current = commitActiveDrop;

  const handleDragEnd = () => {
    commitActiveDropRef.current();
  };

  const handleDrop = (e: React.DragEvent, targetPlayerId: string) => {
    e.preventDefault();
    e.stopPropagation();
    const sourcePlayerId =
      draggedPlayerIdRef.current ||
      e.dataTransfer.getData('application/x-dartify-player') ||
      e.dataTransfer.getData('text/plain');
    resetDragState();

    if (!sourcePlayerId || sourcePlayerId === targetPlayerId) {
      return;
    }

    handleSwap(sourcePlayerId, targetPlayerId);
  };

  const handleDropIntoGroup = (e: React.DragEvent, targetGroupIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    const sourcePlayerId =
      draggedPlayerIdRef.current ||
      e.dataTransfer.getData('application/x-dartify-player') ||
      e.dataTransfer.getData('text/plain');
    resetDragState();

    if (sourcePlayerId) {
      handleMovePlayer(sourcePlayerId, targetGroupIndex);
    }
  };

  // Global drag listeners:
  // 1. Always call preventDefault() on window dragover during an active draft drag so macOS/Brave
  //    never triggers the slow snap-back animation that locks out subsequent drags.
  // 2. Commit active red drop target on drop/dragend anywhere in the window.
  // 3. Self-heal on pointermove (when buttons === 0) or pointerdown if the OS ever swallowed dragend.
  useEffect(() => {
    const handleWindowDragOver = (e: DragEvent) => {
      if (draggedPlayerIdRef.current) {
        e.preventDefault();
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = 'move';
        }
      }
    };
    const handleWindowDrop = (e: DragEvent) => {
      if (draggedPlayerIdRef.current) {
        e.preventDefault();
        commitActiveDropRef.current();
      } else {
        resetDragState();
      }
    };
    const handleWindowDragEnd = () => {
      commitActiveDropRef.current();
    };
    const handleWindowPointerMove = (e: PointerEvent) => {
      if (
        e.buttons === 0 &&
        (draggedPlayerIdRef.current !== null ||
          dragOverPlayerIdRef.current !== null ||
          dragOverGroupIdRef.current !== null)
      ) {
        commitActiveDropRef.current();
      }
    };
    const handleWindowBlur = () => {
      resetDragState();
    };
    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && draggedPlayerIdRef.current) {
        resetDragState();
      }
    };

    window.addEventListener('dragover', handleWindowDragOver);
    window.addEventListener('drop', handleWindowDrop);
    window.addEventListener('dragend', handleWindowDragEnd, true);
    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('keydown', handleWindowKeyDown);
    return () => {
      window.removeEventListener('dragover', handleWindowDragOver);
      window.removeEventListener('drop', handleWindowDrop);
      window.removeEventListener('dragend', handleWindowDragEnd, true);
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('keydown', handleWindowKeyDown);
    };
  }, [resetDragState]);

  // Helper to determine where a player currently resides for the in-place swap menu
  const getPlayerLocationLabel = (playerId: string) => {
    if (isGroupStage) {
      for (const group of currentGroups) {
        if (group.players.some((p) => p.id === playerId)) {
          return t('startDialog.inGroup', { letter: group.groupLetter });
        }
      }
    } else {
      const seedIndex = orderedPlayers.findIndex((p) => p.id === playerId);
      if (seedIndex !== -1) {
        return `#${seedIndex + 1}`;
      }
    }
    return '';
  };

  const renderDraftSlot = (
    player: PlayerRow | null | undefined,
    isByeSlot: boolean,
    slotKey: string
  ) => {
    if (player) {
      const isDragOver = dragOverPlayerId === player.id;
      const isBeingDragged = draggedPlayerId === player.id;
      const seedNumber =
        player.seed_number ?? orderedPlayers.findIndex((p) => p.id === player.id) + 1;
      const isOpen = swapOverlay?.playerId === player.id;
      const canDrag = !isTouchMode;

      return (
        <div
          key={slotKey}
          data-player-slot={player.id}
          onDragOver={(e) => handleDragOver(e, player.id)}
          onDrop={(e) => handleDrop(e, player.id)}
          className={cn(
            'flex items-center justify-between gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2 text-xs transition-colors select-none group',
            isDragOver
              ? 'border-primary bg-primary/20 text-primary'
              : 'text-foreground hover:bg-card/40',
            isBeingDragged && 'opacity-40'
          )}
        >
          {/* Draggable Player Info Area (sibling to the swap button so the button is NEVER inside a draggable ancestor, and NEVER given pointer-events-none) */}
          <div
            draggable={canDrag}
            onPointerDown={(e) => {
              if (
                draggedPlayerIdRef.current !== null ||
                dragOverPlayerIdRef.current !== null ||
                dragOverGroupIdRef.current !== null
              ) {
                resetDragState();
              }
              const touch = e.pointerType === 'touch';
              if (touch !== isTouchMode) {
                setIsTouchMode(touch);
              }
            }}
            onDragStart={(e) => handleDragStart(e, player.id)}
            onDragEnd={handleDragEnd}
            className={cn(
              'flex items-center gap-1.5 min-w-0 flex-1 mr-1 py-0.5 -my-0.5',
              canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            )}
          >
            <span className="text-[10px] font-mono font-extrabold shrink-0 px-1.5 py-0.5 rounded-md border transition-colors text-muted-foreground bg-muted/20 border-border/40 pointer-events-none">
              #{seedNumber}
            </span>
            <div className="flex flex-col min-w-0 flex-1 pointer-events-none">
              <span className="truncate font-semibold">{player.team_name || player.nickname}</span>
              {teamFormat === 'doubles' && player.team_player1_name && player.team_player2_name && (
                <span className="text-[10px] text-muted-foreground truncate leading-tight">
                  {player.team_player1_name} & {player.team_player2_name}
                </span>
              )}
            </div>
            {renderConfirmationBadge(player)}
          </div>

          <div className="flex items-center gap-1 shrink-0 relative z-20">
            <button
              type="button"
              data-swap-trigger={player.id}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (e.pointerType === 'mouse' && e.button === 0) {
                  e.preventDefault();
                  handledByPointerDownRef.current = true;
                  toggleSwapOverlay(e.currentTarget, player.id);
                }
              }}
              onClick={(e) => handleToggleSwapOverlay(e, player.id)}
              className={cn(
                'size-7 sm:size-6 rounded-lg flex items-center justify-center transition-all shrink-0 cursor-pointer touch-manipulation',
                isOpen
                  ? 'bg-primary text-primary-foreground shadow-xs ring-1 ring-primary'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/40 border border-transparent hover:border-border/60'
              )}
              title={t('startDialog.swapAction')}
              aria-label={t('startDialog.swapAction')}
            >
              <ArrowLeftRight className="size-3.5 sm:size-3 pointer-events-none" />
            </button>
          </div>
        </div>
      );
    }

    if (isByeSlot) {
      return (
        <div
          key={slotKey}
          className="flex items-center justify-between px-3 py-2 sm:px-3.5 sm:py-2 text-xs text-muted-foreground bg-muted/5 opacity-70 select-none"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[10px] font-mono text-muted-foreground/40 shrink-0 px-1.5 py-0.5 rounded-md border border-border/20">
              —
            </span>
            <span className="truncate italic">{tBracket('bye')}</span>
          </div>
        </div>
      );
    }

    // Awaiting previous round winner
    return (
      <div
        key={slotKey}
        className="flex items-center justify-between px-3 py-2 sm:px-3.5 sm:py-2 text-xs text-muted-foreground/60 bg-muted/5 select-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[10px] font-mono text-muted-foreground/40 shrink-0 px-1.5 py-0.5 rounded-md border border-border/20">
            —
          </span>
          <span className="truncate italic flex items-center gap-1">
            <Clock className="size-2.5 text-muted-foreground/40 shrink-0" />
            <span>{tBracket('tbd')}</span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={canvasRef}
      className="flex flex-col gap-4 w-full max-w-full min-w-0"
      onDragOver={(e) => {
        if (draggedPlayerIdRef.current) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        const explicitSource =
          e.dataTransfer.getData('application/x-dartify-player') ||
          e.dataTransfer.getData('text/plain') ||
          null;
        commitActiveDropRef.current(explicitSource);
      }}
    >
      {/* 1. Generation Mode Selector */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('startDialog.modeLabel')}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {/* Seeded Mode */}
          <button
            type="button"
            onClick={() => handleRequestDraftMode('seeded')}
            className={cn(
              'flex flex-col p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer group',
              draftMode === 'seeded'
                ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
            )}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 justify-center sm:justify-start">
              <Trophy
                className={cn(
                  'size-3.5 sm:size-4 shrink-0',
                  draftMode === 'seeded' ? 'text-amber-400' : 'text-muted-foreground'
                )}
              />
              <span className="text-xs font-bold truncate">{t('startDialog.modeSeeded')}</span>
            </div>
            <span className="text-[10px] text-muted-foreground leading-normal mt-1 pl-6 hidden sm:block">
              {t('startDialog.modeSeededDesc')}
            </span>
          </button>

          {/* Random Mode */}
          <button
            type="button"
            onClick={() => handleRequestDraftMode('random')}
            className={cn(
              'flex flex-col p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer group',
              draftMode === 'random'
                ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
            )}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 justify-center sm:justify-start">
              <Dices
                className={cn(
                  'size-3.5 sm:size-4 shrink-0',
                  draftMode === 'random' ? 'text-primary' : 'text-muted-foreground'
                )}
              />
              <span className="text-xs font-bold truncate">{t('startDialog.modeRandom')}</span>
            </div>
            <span className="text-[10px] text-muted-foreground leading-normal mt-1 pl-6 hidden sm:block">
              {t('startDialog.modeRandomDesc')}
            </span>
          </button>

          {/* Registration Order Mode */}
          <button
            type="button"
            onClick={() => handleRequestDraftMode('registration')}
            className={cn(
              'flex flex-col p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer group',
              draftMode === 'registration'
                ? 'bg-card text-foreground font-semibold shadow-xs border-border/60'
                : 'border-border/40 bg-muted/20 text-muted-foreground hover:bg-muted/35 hover:text-foreground hover:border-border/60'
            )}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 justify-center sm:justify-start">
              <Clock
                className={cn(
                  'size-3.5 sm:size-4 shrink-0',
                  draftMode === 'registration' ? 'text-primary' : 'text-muted-foreground'
                )}
              />
              <span className="text-xs font-bold truncate">{t('startDialog.modeRegistration')}</span>
            </div>
            <span className="text-[10px] text-muted-foreground leading-normal mt-1 pl-6 hidden sm:block">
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

        {isSavingSeeding && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground animate-in fade-in duration-150">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            <span className="text-[11px] font-medium">{t('startDialog.savingSeeding')}</span>
          </div>
        )}
      </div>

      {/* 3. Interactive Content */}
      {orderedPlayers.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-dashed border-border/60 bg-muted/5 gap-3">
          <div className="size-12 rounded-2xl bg-muted/20 border border-border/40 flex items-center justify-center text-muted-foreground">
            <Users className="size-6" />
          </div>
          <div className="flex flex-col gap-1 max-w-sm">
            <span className="text-sm font-semibold text-foreground">{t('noPlayersYet')}</span>
          </div>
        </div>
      ) : !isGroupStage ? (
        /* Elimination Bracket Draft: Whole Interactive Tournament Bracket Tree */
        orderedPlayers.length === 1 ? (
          <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-dashed border-amber-500/40 bg-amber-500/[0.04] gap-3">
            <div className="size-12 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Users className="size-6" />
            </div>
            <div className="flex flex-col gap-1 max-w-sm">
              <span className="text-sm font-semibold text-foreground">
                {t('startDialog.minConfirmedNotice')}
              </span>
              <span className="text-xs text-muted-foreground">
                {orderedPlayers[0].nickname} (#{orderedPlayers[0].seed_number ?? 1})
              </span>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-full min-w-0 overflow-x-auto pb-4 pt-2 stylized-scrollbar">
            <div
              ref={bracketContainerRef}
              className="relative flex items-stretch gap-6 sm:gap-11 min-w-max select-none"
            >
              {/* SVG Connector Layer */}
              <BracketConnectorSvg lines={lines} markerPrefix="draft" />

              {bracketView.columns.map(({ phaseIndex, round, phase, matches: roundMatches, title }) => (
                <div
                  key={`${phaseIndex}-${round}`}
                  className="relative z-10 flex flex-col w-[260px] sm:w-[280px]"
                >
                  {/* Round Header */}
                  <div className="mb-4 pb-2 border-b border-border/60 flex items-center justify-between">
                    <div className="flex min-w-0 flex-col">
                      {phase ? (
                        <span className="truncate text-[10px] font-bold uppercase tracking-wider text-primary">
                          {resolvePhaseName(phase)}
                        </span>
                      ) : null}
                      <span className="font-extrabold text-xs uppercase tracking-wider text-muted-foreground">
                        {roundTitleText(title)}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border-border/60"
                    >
                      {roundMatches.length}
                    </Badge>
                  </div>

                  {/* Match Cards Stack */}
                  <div className="flex flex-col justify-around flex-1 gap-5">
                    {roundMatches.map((match) => {
                      const p1 = match.player1_id ? playerMap.get(match.player1_id) : null;
                      const p2 = match.player2_id ? playerMap.get(match.player2_id) : null;
                      const isBye = match.status === 'bye';
                      const resolveCardTargetId = (
                        clientY: number,
                        cardEl: HTMLElement
                      ): string | null => {
                        if (p1 && p2) {
                          const rect = cardEl.getBoundingClientRect();
                          return clientY < rect.top + rect.height / 2 ? p1.id : p2.id;
                        }
                        return p1?.id ?? p2?.id ?? null;
                      };

                      return (
                        <div
                          key={match.id}
                          data-bracket-match={match.id}
                          onDragOver={(e) => {
                            const targetId = resolveCardTargetId(e.clientY, e.currentTarget);
                            if (targetId) {
                              handleDragOver(e, targetId);
                            }
                          }}
                          onDrop={(e) => {
                            const targetId =
                              dragOverPlayerIdRef.current ??
                              resolveCardTargetId(e.clientY, e.currentTarget);
                            if (targetId) {
                              handleDrop(e, targetId);
                            }
                          }}
                          className={cn(
                            'w-full relative z-10 rounded-2xl border transition-all duration-200 overflow-hidden backdrop-blur-[2px] shadow-xs bg-card/85',
                            isBye ? 'border-amber-500/40 bg-amber-500/[0.03]' : 'border-border/50'
                          )}
                        >
                          {/* Match Order & Status Header */}
                          <div className="px-3 py-1.5 sm:px-3.5 sm:py-2 border-b border-border/40 bg-muted/5 flex items-center justify-between gap-1.5 text-[11px]">
                            <span className="font-semibold text-muted-foreground shrink-0">
                              {tBracket('match', { order: match.match_order })}
                            </span>
                            {isBye ? (
                              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-400">
                                {t('startDialog.directByeBadge') || 'BYE'}
                              </span>
                            ) : (
                              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md border border-border/40 bg-muted/20 text-muted-foreground">
                                {tBracket('matchStatus.pending')}
                              </span>
                            )}
                          </div>

                          {/* Player Slots Stack (stable slot keys so DOM nodes never unmount on swap) */}
                          <div className="divide-y divide-border/40">
                            {renderDraftSlot(p1, isBye && !p1, `${match.id}-slot-1`)}
                            {renderDraftSlot(p2, isBye && !p2, `${match.id}-slot-2`)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Champion Podium Column */}
              <div
                data-champion-podium="true"
                className="relative z-10 flex flex-col w-[200px] justify-center items-center shrink-0"
              >
                <div className="p-5 rounded-3xl border border-dashed border-border/50 bg-card/5 flex flex-col items-center text-center gap-2 opacity-60">
                  <Crown className="size-8 text-muted-foreground/50" />
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-muted-foreground">
                      {tBracket('champion')}
                    </span>
                    <span className="text-xs font-semibold text-muted-foreground italic">
                      {tBracket('tbd')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        /* Group Stage Draft */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {currentGroups.map((group) => (
            <div
              key={group.groupIndex}
              className="flex items-stretch flex-col p-3 rounded-2xl border border-border/60 bg-card/40 gap-2.5"
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-border/40">
                <div className="flex items-center gap-1.5">
                  <Users className="size-3.5 text-primary" />
                  <span className="text-xs font-bold text-foreground">
                    {t('startDialog.groupTitle', { letter: group.groupLetter })}
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border border-border/40 bg-muted/20 text-muted-foreground">
                  {t('startDialog.groupPlayerCount', { count: group.players.length })}
                </span>
              </div>

              <div className="flex flex-col gap-1.5 min-h-[140px]">
                {group.players.map((player, pIdx) => {
                  const isDragOver = dragOverPlayerId === player.id;
                  const isDraggingThis = draggedPlayerId === player.id;
                  const isOpen = swapOverlay?.playerId === player.id;
                  const canDrag = !isTouchMode;

                  return (
                    <div
                      key={`group-${group.groupIndex}-slot-${pIdx}`}
                      data-player-slot={player.id}
                      onDragOver={(e) => handleDragOver(e, player.id)}
                      onDrop={(e) => handleDrop(e, player.id)}
                      className={cn(
                        'flex items-center justify-between gap-2 p-2 rounded-xl border text-xs transition-colors select-none group',
                        isDragOver
                          ? 'border-primary bg-primary/20 text-primary'
                          : 'border-border/50 bg-card/70 text-foreground hover:border-border',
                        isDraggingThis && 'opacity-40'
                      )}
                    >
                      <div
                        draggable={canDrag}
                        onPointerDown={(e) => {
                          if (
                            draggedPlayerIdRef.current !== null ||
                            dragOverPlayerIdRef.current !== null ||
                            dragOverGroupIdRef.current !== null
                          ) {
                            resetDragState();
                          }
                          if (e.pointerType === 'touch') {
                            setIsTouchMode(true);
                          } else if (e.pointerType === 'mouse') {
                            setIsTouchMode(false);
                          }
                        }}
                        onDragStart={(e) => handleDragStart(e, player.id)}
                        onDragEnd={handleDragEnd}
                        className={cn(
                          'flex items-center gap-2 min-w-0 flex-1 py-0.5 -my-0.5',
                          canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
                        )}
                      >
                        <span className="text-[10px] font-mono font-bold shrink-0 px-1.5 py-0.5 rounded-md border transition-colors text-muted-foreground bg-muted/30 border-border/40 pointer-events-none">
                          #{pIdx + 1}
                        </span>
                        <span className="truncate font-medium pointer-events-none">
                          {player.nickname}
                        </span>
                        {renderConfirmationBadge(player)}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 relative z-20">
                        <button
                          type="button"
                          data-swap-trigger={player.id}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            if (e.pointerType === 'mouse' && e.button === 0) {
                              e.preventDefault();
                              handledByPointerDownRef.current = true;
                              toggleSwapOverlay(e.currentTarget, player.id);
                            }
                          }}
                          onClick={(e) => handleToggleSwapOverlay(e, player.id)}
                          className={cn(
                            'size-7 sm:size-6 rounded-md flex items-center justify-center transition-all shrink-0 cursor-pointer touch-manipulation',
                            isOpen
                              ? 'bg-primary text-primary-foreground shadow-xs ring-1 ring-primary'
                              : 'text-muted-foreground hover:text-foreground hover:bg-muted/40 border border-transparent hover:border-border/60'
                          )}
                          title={t('startDialog.swapAction')}
                          aria-label={t('startDialog.swapAction')}
                        >
                          <ArrowLeftRight className="size-3.5 sm:size-3 pointer-events-none" />
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Drop Zone to Move Player to this Group */}
                {currentGroups.length > 1 && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverGroupIdRef.current !== group.groupIndex) {
                        updateDragOverGroup(group.groupIndex);
                      }
                    }}
                    onDrop={(e) => handleDropIntoGroup(e, group.groupIndex)}
                    className={cn(
                      'h-8 rounded-xl border border-dashed flex items-center justify-center gap-1.5 text-xs font-medium transition-colors select-none',
                      dragOverGroupId === group.groupIndex
                        ? 'border-primary bg-primary/20 text-primary font-semibold'
                        : draggedPlayerId
                        ? 'border-primary/40 bg-primary/5 text-primary/80'
                        : 'border-border/40 bg-muted/10 text-muted-foreground/60 hover:border-border/70 hover:text-muted-foreground hover:bg-muted/20'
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

      {/* Floating Swap Player Overlay Popup (Rendered into document.body to avoid clipping) */}
      {mounted && swapOverlay && (() => {
        const targetPlayer = orderedPlayers.find((p) => p.id === swapOverlay.playerId);
        if (!targetPlayer) return null;

        const playerGroup = isGroupStage
          ? currentGroups.find((g) => g.players.some((p) => p.id === targetPlayer.id))
          : null;

        const popoverWidth = 268;
        const popoverMaxHeight = 288;
        const padding = 12;

        let left = swapOverlay.rect.right - popoverWidth;
        if (left < padding) {
          left = swapOverlay.rect.left;
        }
        if (typeof window !== 'undefined') {
          left = Math.max(padding, Math.min(left, window.innerWidth - popoverWidth - padding));
        }

        let top = swapOverlay.rect.bottom + 6;
        if (typeof window !== 'undefined') {
          if (
            top + popoverMaxHeight > window.innerHeight - padding &&
            swapOverlay.rect.top > popoverMaxHeight + padding
          ) {
            top = Math.max(padding, swapOverlay.rect.top - popoverMaxHeight - 6);
          } else {
            top = Math.max(
              padding,
              Math.min(top, Math.max(padding, window.innerHeight - popoverMaxHeight - padding))
            );
          }
        }

        return createPortal(
          <>
            {/* Transparent backdrop catching outside clicks - Clean without blur to prevent top bar flicker */}
            <div
              className="fixed inset-0 z-[100] bg-black/20"
              onPointerDown={(e) => {
                if (Date.now() - swapOverlayOpenedAtRef.current < 80) return;
                e.preventDefault();
                e.stopPropagation();
                setSwapOverlay(null);
              }}
              onClick={(e) => {
                if (Date.now() - swapOverlayOpenedAtRef.current < 80) return;
                e.preventDefault();
                e.stopPropagation();
                setSwapOverlay(null);
              }}
            />

            {/* Floating Popover Panel */}
            <div
              ref={popupRef}
              data-swap-overlay-popup="true"
              style={{
                position: 'fixed',
                top: `${top}px`,
                left: `${left}px`,
                width: `${popoverWidth}px`,
              }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              className="z-[101] max-h-72 overflow-y-auto stylized-scrollbar rounded-2xl border border-border/70 bg-card/95 backdrop-blur-xl shadow-2xl p-1.5 flex flex-col gap-1 animate-in fade-in-0 zoom-in-95 duration-150 text-foreground text-xs transform-gpu"
            >
              <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border/40 flex items-center justify-between gap-1.5">
                <span className="truncate">{t('startDialog.swapWithTitle', { player: targetPlayer.nickname })}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-muted-foreground/70">
                    {getPlayerLocationLabel(targetPlayer.id)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSwapOverlay(null)}
                    className="size-4 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
                    aria-label={t('close')}
                  >
                    <X className="size-3" />
                  </button>
                </div>
              </div>

              {/* Group Movement Options */}
              {isGroupStage && currentGroups.length > 1 && (
                <div className="flex flex-col gap-0.5 pb-1 border-b border-border/40">
                  <span className="px-2 pt-1 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('startDialog.moveToGroup', { letter: '...' })}
                  </span>
                  {currentGroups
                    .filter((g) => g.groupIndex !== playerGroup?.groupIndex)
                    .map((targetGrp) => (
                      <button
                        key={`move-to-${targetGrp.groupIndex}`}
                        type="button"
                        onClick={() => {
                          handleMovePlayer(targetPlayer.id, targetGrp.groupIndex);
                          setSwapOverlay(null);
                        }}
                        className="flex items-center gap-2 w-full px-2 py-1.5 rounded-lg text-left text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                      >
                        <ArrowLeftRight className="size-3 shrink-0" />
                        <span>{t('startDialog.moveToGroup', { letter: targetGrp.groupLetter })}</span>
                      </button>
                    ))}
                </div>
              )}

              {/* Player Candidates List */}
              <div className="flex flex-col gap-0.5 pt-0.5">
                {orderedPlayers
                  .filter((p) => p.id !== targetPlayer.id)
                  .map((otherPlayer) => {
                    const seedNum =
                      otherPlayer.seed_number ??
                      orderedPlayers.findIndex((p) => p.id === otherPlayer.id) + 1;
                    return (
                      <button
                        key={otherPlayer.id}
                        type="button"
                        onClick={() => {
                          handleSwap(targetPlayer.id, otherPlayer.id);
                          setSwapOverlay(null);
                        }}
                        className="flex items-center justify-between gap-2 w-full px-2 py-1.5 rounded-lg text-left text-xs hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer group"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-muted/30 text-muted-foreground group-hover:text-primary border border-border/40 shrink-0">
                            #{seedNum}
                          </span>
                          <span className="truncate font-semibold">{otherPlayer.nickname}</span>
                          {renderConfirmationBadge(otherPlayer)}
                        </div>
                        <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                          {getPlayerLocationLabel(otherPlayer.id)}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>
          </>,
          document.body
        );
      })()}

      <Dialog open={pendingMode !== null} onOpenChange={(open) => !open && setPendingMode(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader onClose={() => setPendingMode(null)}>
            <DialogTitle className="flex items-center gap-2.5">
              <AlertTriangle className="size-5 text-amber-500 shrink-0" />
              <span>{t('startDialog.resetCustomDraftTitle')}</span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t('startDialog.resetCustomDraftDesc')}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="gap-3">
            <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
              {t('startDialog.resetCustomDraftDesc')}
            </p>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPendingMode(null)}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold border-border/60 hover:bg-muted/30"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmResetAndChange}
              className="h-9 px-4 rounded-xl text-xs sm:text-sm font-semibold"
            >
              {t('startDialog.resetConfirmBtn')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
