'use client';

import React from 'react';
import { Calendar, Clock, QrCode, Users } from '@/components/icons';
import { EmptyState } from '@/components/EmptyState';
import { QRCodeSVG } from 'qrcode.react';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

/** Registration lobby shown before the tournament starts. */
export function OpenLobbyView({ model }: { model: TvViewModel }) {
  const { t, tournament, players, boards, joinUrl } = model;

  return (
    <AutoFitContainer key="open" autoScroll={model.autoScroll}>
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-4">
        {/* Left 7 cols: Tournament Rules & Registered Players List */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="flex flex-col gap-2.5">
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-black uppercase tracking-widest self-start">
              {t('tournamentOpen')}
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-foreground tracking-tight">
              {tournament.name}
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
              {t('tournamentOpenDesc')}
            </p>
            {(tournament.starts_at || tournament.check_in_deadline) && (
              <div className="flex items-center gap-2 flex-wrap pt-1">
                {tournament.starts_at && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold font-mono">
                    <Calendar className="size-3.5" />
                    <span suppressHydrationWarning>
                      {t('startsAtPrefix', {
                        date: (() => {
                          try {
                            const d = new Date(tournament.starts_at);
                            return isNaN(d.getTime()) ? tournament.starts_at : d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
                          } catch {
                            return tournament.starts_at;
                          }
                        })(),
                      })}
                    </span>
                  </span>
                )}
                {tournament.check_in_deadline && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-muted/20 border border-border/40 text-muted-foreground text-xs font-semibold font-mono">
                    <Clock className="size-3.5" />
                    <span suppressHydrationWarning>
                      {t('deadlinePrefix', {
                        date: (() => {
                          try {
                            const d = new Date(tournament.check_in_deadline);
                            return isNaN(d.getTime()) ? tournament.check_in_deadline : d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
                          } catch {
                            return tournament.check_in_deadline;
                          }
                        })(),
                      })}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Tournament Specs Summary - Divided Strip */}
          <div className="grid grid-cols-3 rounded-2xl border border-border/40 bg-card/15 backdrop-blur-[2px] divide-x divide-border/40 overflow-hidden text-center py-2.5">
            <div className="px-3">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">{t('format')}</span>
              <span className="font-bold text-foreground text-xs sm:text-sm">{t('formatDoubleOut', { mode: tournament.game_mode })}</span>
            </div>
            <div className="px-3">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">{t('legs')}</span>
              <span className="font-bold text-foreground font-mono text-xs sm:text-sm">{t('firstToLegs', { count: tournament.legs_to_win })}</span>
            </div>
            <div className="px-3">
              <span className="text-[10px] uppercase font-bold text-muted-foreground block">{t('boardsTitle')}</span>
              <span className="font-bold text-foreground font-mono text-xs sm:text-sm">{t('boardsCount', { count: boards.length })}</span>
            </div>
          </div>

          {/* Registered Players List - Unified Divided Grid */}
          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-extrabold text-foreground">
              {t('registeredPlayers', {
                count: tournament.team_format === 'doubles'
                  ? players.reduce((sum, p) => sum + (p.is_unpaired ? 1 : 2), 0)
                  : players.length,
                max: tournament.team_format === 'doubles'
                  ? tournament.max_players * 2
                  : tournament.max_players,
              })}
            </span>

            {players.length === 0 ? (
              <EmptyState
                icon={<Users />}
                title={t('noPlayersYet')}
              />
            ) : (
              <div className="rounded-2xl border border-border/40 bg-card/15 backdrop-blur-[2px] overflow-hidden">
                <div className="grid grid-cols-2 sm:grid-cols-3 border-t border-l border-border/40">
                  {players.map((player, idx) => (
                    <div
                      key={player.id}
                      className="p-2.5 flex items-center gap-2.5 border-r border-b border-border/40 hover:bg-card/20 transition-colors"
                    >
                      <span className="font-mono font-bold text-xs text-emerald-400 shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="font-bold text-sm truncate text-foreground">
                        {player.nickname}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Giant High-Contrast QR Code Card */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center p-8 rounded-3xl bg-card/25 border border-border/70 backdrop-blur-[2px] text-center gap-4">
          <span className="text-xs font-black tracking-widest text-primary uppercase flex items-center gap-2">
            <QrCode className="w-4 h-4" />
            {t('scanToJoin')}
          </span>

          <div className="p-4 bg-white rounded-2xl flex items-center justify-center">
            <QRCodeSVG value={joinUrl} size={200} level="M" />
          </div>

          <div className="flex flex-col gap-1 max-w-xs">
            <span className="text-xs font-mono font-bold text-foreground break-all">
              {joinUrl}
            </span>
          </div>
        </div>
      </div>
    </AutoFitContainer>
  );
}
