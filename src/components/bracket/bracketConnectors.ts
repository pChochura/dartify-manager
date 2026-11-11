import type { MatchRow } from '@/types/rows';

export interface BracketConnectorLine {
  id: string;
  path: string;
  isActive: boolean;
  isChampion: boolean;
  status: 'active' | 'champion' | 'muted';
  hasArrow?: boolean;
}

export interface BracketRoundColumn {
  matches: MatchRow[];
}

export function calculateBracketConnectorLines(
  container: HTMLElement,
  columns: BracketRoundColumn[],
  championId?: string | null,
  hasChampionPodium: boolean = true
): BracketConnectorLine[] {
  const containerRect = container.getBoundingClientRect();
  if (containerRect.width === 0 || containerRect.height === 0) return [];

  const scaleX = container.offsetWidth > 0 ? containerRect.width / container.offsetWidth : 1;
  const scaleY = container.offsetHeight > 0 ? containerRect.height / container.offsetHeight : 1;

  const newLines: BracketConnectorLine[] = [];

  for (let c = 0; c < columns.length; c++) {
    const col = columns[c];
    const isLastCol = c === columns.length - 1;

    if (!isLastCol) {
      const nextCol = columns[c + 1];

      nextCol.matches.forEach((targetMatch, tIdx) => {
        const targetEl = container.querySelector<HTMLElement>(`[data-bracket-match="${targetMatch.id}"]`);
        if (!targetEl) return;
        const targetRect = targetEl.getBoundingClientRect();

        const xTarget = Math.round((targetRect.left - containerRect.left) / scaleX) - 2;
        const yTarget = Math.round((targetRect.top + targetRect.height / 2 - containerRect.top) / scaleY);

        // Find matches in current col that feed into targetMatch
        let feeders = col.matches.filter((m) => m.next_match_id === targetMatch.id);
        if (feeders.length === 0) {
          const top = col.matches[2 * tIdx];
          const bottom = col.matches[2 * tIdx + 1];
          feeders = [top, bottom].filter(Boolean) as MatchRow[];
        }

        const feederElements = feeders
          .map((m) => {
            const el = container.querySelector<HTMLElement>(`[data-bracket-match="${m.id}"]`);
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            return {
              match: m,
              x: Math.round((rect.right - containerRect.left) / scaleX),
              y: Math.round((rect.top + rect.height / 2 - containerRect.top) / scaleY),
              isWon: Boolean(
                m.winner_id && (m.status === 'completed' || m.status === 'walkover' || m.status === 'bye')
              ),
            };
          })
          .filter((f): f is NonNullable<typeof f> => f !== null)
          .sort((a, b) => a.y - b.y);

        if (feederElements.length === 2) {
          const feederA = feederElements[0]; // top
          const feederB = feederElements[1]; // bottom

          const xSource = Math.max(feederA.x, feederB.x);
          const availableDx = xTarget - xSource;
          const midX = availableDx > 12 ? Math.round(xSource + availableDx * 0.45) : Math.round(xSource + 6);

          const rA = Math.max(2, Math.min(8, Math.round(Math.abs(midX - feederA.x) / 2), Math.round(Math.abs(yTarget - feederA.y) / 2)));
          const rB = Math.max(2, Math.min(8, Math.round(Math.abs(midX - feederB.x) / 2), Math.round(Math.abs(feederB.y - yTarget) / 2)));

          // Top feeder branch down to yTarget
          const pathA = `M ${feederA.x} ${feederA.y} H ${midX - rA} Q ${midX} ${feederA.y} ${midX} ${feederA.y + rA} V ${yTarget}`;
          newLines.push({
            id: `${feederA.match.id}->${targetMatch.id}-top`,
            path: pathA,
            isActive: feederA.isWon,
            isChampion: false,
            status: feederA.isWon ? 'active' : 'muted',
            hasArrow: false,
          });

          // Bottom feeder branch up to yTarget
          const pathB = `M ${feederB.x} ${feederB.y} H ${midX - rB} Q ${midX} ${feederB.y} ${midX} ${feederB.y - rB} V ${yTarget}`;
          newLines.push({
            id: `${feederB.match.id}->${targetMatch.id}-bot`,
            path: pathB,
            isActive: feederB.isWon,
            isChampion: false,
            status: feederB.isWon ? 'active' : 'muted',
            hasArrow: false,
          });

          // Shared horizontal stem leading into target card with arrowhead
          const stemPath = `M ${midX} ${yTarget} H ${xTarget}`;
          const isStemActive = feederA.isWon || feederB.isWon || Boolean(targetMatch.player1_id || targetMatch.player2_id);
          newLines.push({
            id: `${targetMatch.id}-stem`,
            path: stemPath,
            isActive: isStemActive,
            isChampion: false,
            status: isStemActive ? 'active' : 'muted',
            hasArrow: true,
          });
        } else if (feederElements.length === 1) {
          const feeder = feederElements[0];
          const availableDx = xTarget - feeder.x;
          const dy = yTarget - feeder.y;
          const midX = availableDx > 12 ? Math.round(feeder.x + availableDx * 0.5) : Math.round(feeder.x + 6);

          let path = '';
          if (Math.abs(dy) < 3) {
            path = `M ${feeder.x} ${feeder.y} H ${xTarget}`;
          } else {
            const r = Math.max(2, Math.min(8, Math.round(Math.abs(midX - feeder.x) / 2), Math.round(Math.abs(dy) / 2)));
            if (dy > 0) {
              path = `M ${feeder.x} ${feeder.y} H ${midX - r} Q ${midX} ${feeder.y} ${midX} ${feeder.y + r} V ${yTarget - r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
            } else {
              path = `M ${feeder.x} ${feeder.y} H ${midX - r} Q ${midX} ${feeder.y} ${midX} ${feeder.y - r} V ${yTarget + r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
            }
          }

          newLines.push({
            id: `${feeder.match.id}->${targetMatch.id}-direct`,
            path,
            isActive: feeder.isWon,
            isChampion: false,
            status: feeder.isWon ? 'active' : 'muted',
            hasArrow: true,
          });
        }
      });
    } else if (hasChampionPodium) {
      // Final round connecting to Champion podium
      const championEl = container.querySelector<HTMLElement>('[data-champion-podium="true"]');
      const finalMatch = col.matches[0];
      if (championEl && finalMatch) {
        const finalEl = container.querySelector<HTMLElement>(`[data-bracket-match="${finalMatch.id}"]`);
        if (finalEl) {
          const finalRect = finalEl.getBoundingClientRect();
          const targetCard = typeof championEl.querySelector === 'function'
            ? championEl.querySelector<HTMLElement>('[data-podium-card="true"]') || (championEl.firstElementChild as HTMLElement | null)
            : null;
          const effectiveChampEl = targetCard && targetCard.getBoundingClientRect().width > 0 ? targetCard : championEl;
          const champRect = effectiveChampEl.getBoundingClientRect();

          const x0 = Math.round((finalRect.right - containerRect.left) / scaleX);
          const y0 = Math.round((finalRect.top + finalRect.height / 2 - containerRect.top) / scaleY);
          const xTarget = Math.round((champRect.left - containerRect.left) / scaleX) - 2;
          const yTarget = Math.round((champRect.top + champRect.height / 2 - containerRect.top) / scaleY);

          const availableDx = xTarget - x0;
          const dy = yTarget - y0;
          const midX = availableDx > 12 ? Math.round(x0 + availableDx * 0.5) : Math.round(x0 + 6);

          let path = '';
          if (Math.abs(dy) < 3) {
            path = `M ${x0} ${y0} H ${xTarget}`;
          } else {
            const r = Math.max(2, Math.min(8, Math.round(Math.abs(midX - x0) / 2), Math.round(Math.abs(dy) / 2)));
            if (dy > 0) {
              path = `M ${x0} ${y0} H ${midX - r} Q ${midX} ${y0} ${midX} ${y0 + r} V ${yTarget - r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
            } else {
              path = `M ${x0} ${y0} H ${midX - r} Q ${midX} ${y0} ${midX} ${y0 - r} V ${yTarget + r} Q ${midX} ${yTarget} ${midX + r} ${yTarget} H ${xTarget}`;
            }
          }

          const hasChampion = Boolean(championId);
          newLines.push({
            id: `${finalMatch.id}->champion`,
            path,
            isActive: hasChampion,
            isChampion: true,
            status: hasChampion ? 'champion' : 'muted',
            hasArrow: true,
          });
        }
      }
    }
  }

  return newLines;
}
