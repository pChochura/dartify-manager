'use client';

import React from 'react';
import { QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { AutoFitContainer } from './AutoFitContainer';
import type { TvViewModel } from './model';

/** Registration lobby shown before the tournament starts. */
export function OpenLobbyView({ model }: { model: TvViewModel }) {
  const { t, tournament, players, boards, joinUrl } = model;

  return (
    <AutoFitContainer key="open">
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center py-4">
        {/* Left 7 cols: Tournament Rules & Registered Players List */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          <div className="flex flex-col gap-2.5">
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-black uppercase tracking-widest self-start">
              {t('tournamentOpen')}
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight">
              {tournament.name}
            </h2>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              {t('tournamentOpenDesc')}
            </p>
          </div>

          {/* Tournament Specs Summary */}
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200 p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-lg">
            <span className="font-black text-white">{tournament.game_mode} Double Out</span>
            <span className="text-slate-600 font-bold">•</span>
            <span className="font-black text-white">{t('firstToLegs', { count: tournament.legs_to_win })}</span>
            <span className="text-slate-600 font-bold">•</span>
            <span className="font-black text-white">{t('boardsCount', { count: boards.length })}</span>
          </div>

          {/* Registered Players List */}
          <div className="flex flex-col gap-3">
            <span className="text-sm font-extrabold text-white">
              {t('registeredPlayers', { count: players.length, max: tournament.max_players })}
            </span>

            {players.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-800 text-center text-slate-500 text-sm">
                {t('noPlayersYet')}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[300px] overflow-hidden">
                {players.slice(0, 15).map((player, idx) => (
                  <div
                    key={player.id}
                    className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center gap-2.5 shadow-sm"
                  >
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-mono font-black text-xs flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </div>
                    <span className="font-extrabold text-sm truncate text-white">
                      {player.nickname}
                    </span>
                  </div>
                ))}
                {players.length > 15 && (
                  <div className="p-2.5 rounded-xl bg-slate-900/50 border border-dashed border-slate-800 flex items-center justify-center text-xs text-slate-400 font-bold">
                    +{players.length - 15}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 cols: Giant High-Contrast QR Code Card */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center p-8 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-2xl text-center gap-4">
          <span className="text-xs font-black tracking-widest text-primary uppercase flex items-center gap-2">
            <QrCode className="w-4 h-4" />
            {t('scanToJoin')}
          </span>

          <div className="p-4 bg-white rounded-2xl shadow-xl flex items-center justify-center">
            <QRCodeSVG value={joinUrl} size={200} level="M" />
          </div>

          <div className="flex flex-col gap-1 max-w-xs">
            <span className="text-xs font-mono font-bold text-white break-all">
              {joinUrl}
            </span>
          </div>
        </div>
      </div>
    </AutoFitContainer>
  );
}
