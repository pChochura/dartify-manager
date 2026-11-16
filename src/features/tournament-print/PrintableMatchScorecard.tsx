'use client';

import React from 'react';
import { useTranslations } from 'next-intl';

export interface ScorecardMatchData {
  tournamentName?: string;
  tournamentDate?: string;
  divisionName?: string;
  boardNumber?: number | string | null;
  matchNumber?: number | string | null;
  roundName?: string;
  formatDescription?: string;
  player1Name?: string;
  player1Seed?: number | null;
  player2Name?: string;
  player2Seed?: number | null;
  legsToWin?: number;
}

export const COMMON_CHECKOUTS: { score: number; route: string }[] = [
  { score: 170, route: 'T20 T20 Bull' },
  { score: 167, route: 'T20 T19 Bull' },
  { score: 164, route: 'T20 T18 Bull' },
  { score: 161, route: 'T20 T17 Bull' },
  { score: 160, route: 'T20 T20 D20' },
  { score: 156, route: 'T20 T20 D18' },
  { score: 150, route: 'T20 T18 D18' },
  { score: 140, route: 'T20 T20 D10' },
  { score: 130, route: 'T20 T20 D5' },
  { score: 121, route: 'T20 T15 D8' },
  { score: 110, route: 'T20 18 D16' },
  { score: 100, route: 'T20 D20' },
  { score: 80, route: 'T20 D10' },
  { score: 60, route: '20 D20' },
  { score: 50, route: '10 D20' },
  { score: 40, route: 'D20' },
  { score: 36, route: 'D18' },
  { score: 32, route: 'D16' },
];

export function PrintableMatchScorecard({
  data,
  compact = false,
}: {
  data?: ScorecardMatchData;
  compact?: boolean;
}) {
  const t = useTranslations('Tournament.printableScorecard');

  const p1 = data?.player1Name || '___________________________';
  const p2 = data?.player2Name || '___________________________';
  const p1Seed = data?.player1Seed ? `(#${data.player1Seed})` : '';
  const p2Seed = data?.player2Seed ? `(#${data.player2Seed})` : '';
  const rowCount = compact ? 12 : 15;

  const displayBoardNumber = (() => {
    if (data?.boardNumber == null) return '—';
    const str = String(data.boardNumber).trim();
    // Never display raw UUID in the board number box
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)) {
      return '—';
    }
    return str || '—';
  })();

  return (
    <div className="w-full max-w-[210mm] mx-auto p-4 bg-white text-black font-sans text-xs print:p-0 print:max-w-none print:m-0 print:mb-0 print-avoid-break border-0 print:border-0 print:border-none mb-6">
      {/* 1. Header Information */}
      <div className="border-b-2 border-black pb-2 mb-3">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500 print:text-black">
              {t('documentTitle')}
            </span>
            <h1 className="text-base font-black tracking-tight uppercase">
              {data?.tournamentName || t('defaultTournament')}
            </h1>
          </div>
          <div className="flex items-center gap-4 text-right">
            <div>
              <span className="text-[10px] text-neutral-500 print:text-black block">{t('board')}</span>
              <span className="text-sm font-bold border border-black px-2 py-0.5 rounded-xs inline-block min-w-8 text-center">
                {displayBoardNumber}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-neutral-500 print:text-black block">{t('matchNumber')}</span>
              <span className="text-sm font-bold border border-black px-2 py-0.5 rounded-xs inline-block min-w-8 text-center">
                {data?.matchNumber ?? '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-neutral-200 print:border-neutral-400 text-[11px]">
          <div>
            <span className="font-semibold">{t('round')} </span>
            <span>{data?.roundName || '_____________________'}</span>
            {data?.divisionName && <span className="ml-2 font-semibold">({data.divisionName})</span>}
          </div>
          <div>
            <span className="font-semibold">{t('format')} </span>
            <span>{data?.formatDescription || '501 Double Out'}</span>
          </div>
          <div>
            <span className="font-semibold">{t('date')} </span>
            <span>{data?.tournamentDate || new Date().toISOString().split('T')[0]}</span>
          </div>
        </div>
      </div>

      {/* 2. Player Roster Headers */}
      <div className="grid grid-cols-2 gap-4 mb-2">
        <div className="border-2 border-black p-2 bg-neutral-50 print:bg-transparent">
          <div className="text-[10px] uppercase font-bold text-neutral-500 print:text-black">{t('player1')}</div>
          <div className="text-sm font-bold truncate">
            {p1} <span className="text-xs font-normal text-neutral-600 print:text-black">{p1Seed}</span>
          </div>
        </div>
        <div className="border-2 border-black p-2 bg-neutral-50 print:bg-transparent">
          <div className="text-[10px] uppercase font-bold text-neutral-500 print:text-black">{t('player2')}</div>
          <div className="text-sm font-bold truncate">
            {p2} <span className="text-xs font-normal text-neutral-600 print:text-black">{p2Seed}</span>
          </div>
        </div>
      </div>

      {/* 3. Leg Score Grid */}
      <table className="w-full border-collapse border-2 border-black text-center mb-3">
        <thead>
          <tr className="bg-neutral-100 print:bg-neutral-200 text-[11px] font-bold border-b-2 border-black">
            <th className="border border-black py-1 px-1 w-8">#</th>
            <th className="border border-black py-1 px-2 w-[22%]">{t('throw')}</th>
            <th className="border border-black py-1 px-2 w-[22%]">{t('left')}</th>
            <th className="border-x-2 border-black py-1 px-1 w-6 bg-neutral-200 print:bg-neutral-300">VS</th>
            <th className="border border-black py-1 px-2 w-[22%]">{t('throw')}</th>
            <th className="border border-black py-1 px-2 w-[22%]">{t('left')}</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rowCount }).map((_, idx) => (
            <tr key={idx} className="border-b border-neutral-300 print:border-black h-5.5">
              <td className="border border-black font-mono text-[10px] text-neutral-500 print:text-black bg-neutral-50 print:bg-transparent">
                {idx + 1}
              </td>
              <td className="border border-black font-mono text-xs"></td>
              <td className="border border-black font-mono text-xs"></td>
              <td className="border-x-2 border-black bg-neutral-100 print:bg-neutral-200"></td>
              <td className="border border-black font-mono text-xs"></td>
              <td className="border border-black font-mono text-xs"></td>
            </tr>
          ))}
          {/* Leg Summary Row */}
          <tr className="bg-neutral-100 print:bg-neutral-200 font-bold border-t-2 border-black text-[10px]">
            <td className="border border-black py-1" colSpan={1}>{t('leg')}</td>
            <td className="border border-black py-1" colSpan={2}>
              {t('legSummary')}
            </td>
            <td className="border-x-2 border-black py-1">{t('win')}</td>
            <td className="border border-black py-1" colSpan={2}>
              {t('legSummary')}
            </td>
          </tr>
        </tbody>
      </table>

      {/* 4. Match Results & Milestones */}
      <div className="grid grid-cols-2 gap-4 border-t-2 border-black pt-2 mb-2">
        <div className="border border-black p-2">
          <div className="font-bold text-[11px] mb-1">{t('player1Stats')}</div>
          <div className="grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
            <div className="border border-neutral-400 p-1">
              <div>100+</div>
              <div className="h-4"></div>
            </div>
            <div className="border border-neutral-400 p-1">
              <div>140+</div>
              <div className="h-4"></div>
            </div>
            <div className="border border-neutral-400 p-1">
              <div>180</div>
              <div className="h-4"></div>
            </div>
            <div className="border border-neutral-400 p-1">
              <div>HF</div>
              <div className="h-4"></div>
            </div>
          </div>
        </div>

        <div className="border border-black p-2">
          <div className="font-bold text-[11px] mb-1">{t('player2Stats')}</div>
          <div className="grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
            <div className="border border-neutral-400 p-1">
              <div>100+</div>
              <div className="h-4"></div>
            </div>
            <div className="border border-neutral-400 p-1">
              <div>140+</div>
              <div className="h-4"></div>
            </div>
            <div className="border border-neutral-400 p-1">
              <div>180</div>
              <div className="h-4"></div>
            </div>
            <div className="border border-neutral-400 p-1">
              <div>HF</div>
              <div className="h-4"></div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Final Result Box & Signatures */}
      <div className="border-2 border-black p-2 mb-2 bg-neutral-50 print:bg-transparent">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-bold text-xs uppercase">{t('finalResult')}</span>
            <div className="flex items-center gap-1 font-mono font-black text-sm">
              <span className="border border-black w-8 h-7 flex items-center justify-center bg-white"></span>
              <span>:</span>
              <span className="border border-black w-8 h-7 flex items-center justify-center bg-white"></span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-xs uppercase">{t('winner')}</span>
            <span className="border-b border-black min-w-44 h-5 inline-block"></span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 pt-1 text-[10px] text-neutral-600 print:text-black">
        <div>
          {t('player1Sign')}
          <div className="border-b border-black mt-4 h-1"></div>
        </div>
        <div>
          {t('player2Sign')}
          <div className="border-b border-black mt-4 h-1"></div>
        </div>
        <div>
          {t('markerSign')}
          <div className="border-b border-black mt-4 h-1"></div>
        </div>
      </div>

      {/* 6. Checkout Guide Table Footer */}
      <div className="mt-2.5 pt-1.5 border-t border-neutral-300 print:border-black text-[9px]">
        <div className="font-bold uppercase tracking-wider text-neutral-500 print:text-black mb-1">
          {t('outshotTable')}
        </div>
        <div className="grid grid-cols-6 gap-x-2 gap-y-0.5 font-mono text-[9px] text-neutral-700 print:text-black">
          {COMMON_CHECKOUTS.map((item) => (
            <div key={item.score} className="truncate">
              <strong className="text-black">{item.score}:</strong> {item.route}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
