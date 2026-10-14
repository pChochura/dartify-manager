import { Badge } from '@/components/ui/badge';
import type { GroupStandingsSection as GroupStandingsData } from '@/domain/tournament/bracket-view';
import type { Translator } from './model';

interface Props {
  section: GroupStandingsData;
  t: Translator;
}

/** Standings tables of one group-stage phase. */
export function GroupStandingsSection({ section: { phase, groups, isComplete }, t: tBracket }: Props) {
  return (
    <section className="rounded-2xl border border-border/40 bg-card/10 backdrop-blur-[2px] overflow-hidden shadow-xs">
      <div className="px-5 py-3.5 border-b border-border/40 bg-muted/5 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground">{tBracket('standings')}</h3>
          <p className="text-xs text-muted-foreground">{phase.name}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-px bg-border/40">
        {groups.map((standings, groupIndex) => (
          <div key={groupIndex} className="bg-card/10 flex flex-col">
            <div className="border-b border-border/40 bg-muted/5 px-4 py-2 text-xs font-bold text-foreground">
              {tBracket('groupNumber', { number: groupIndex + 1 })}
            </div>
            <div className="divide-y divide-border/40">
              {standings.map((standing, position) => (
                <div key={standing.player.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-3 px-4 py-2.5 text-xs hover:bg-card/20 transition-colors">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-4 shrink-0 text-right font-mono text-muted-foreground">{position + 1}</span>
                    <span className="truncate font-medium text-foreground">{standing.player.nickname}</span>
                    {position < phase.qualifiersPerGroup && (
                      <Badge variant="outline" className="shrink-0 px-1.5 py-0 text-[9px] border-emerald-500/30 text-emerald-400 bg-emerald-500/10">
                        {tBracket(isComplete ? 'qualified' : 'qualifying')}
                      </Badge>
                    )}
                  </div>
                  <span className="w-6 text-end font-mono text-muted-foreground" title={tBracket('played')}>
                    {standing.played}
                  </span>
                  <span className="w-6 text-end font-mono font-semibold text-foreground" title={tBracket('wins')}>
                    {standing.wins}
                  </span>
                  <span className="w-8 text-end font-mono text-muted-foreground" title={tBracket('legDifference')}>
                    {standing.legsFor - standing.legsAgainst > 0 ? '+' : ''}
                    {standing.legsFor - standing.legsAgainst}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
