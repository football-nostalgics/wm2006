import { TournamentState, GroupLetter } from '../types';
import { getTeamById } from '../data/teams';

interface Props {
  tournament: TournamentState;
  playerTeamId: string;
  onBack: () => void;
}

export default function GroupTable({ tournament, playerTeamId, onBack }: Props) {
  const groups = Object.entries(tournament.groupStandings) as [GroupLetter, typeof tournament.groupStandings['A']][];

  return (
    <div className="group-table-screen">
      <div className="group-table-header">
        <button className="btn-back" onClick={onBack}>← Zurück</button>
        <h1>Gruppenphase</h1>
      </div>

      <div className="groups-container">
        {groups.map(([letter, standings]) => (
          <div key={letter} className="group-table">
            <h3>Gruppe {letter}</h3>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th className="team-col">Team</th>
                  <th>Sp</th>
                  <th>S</th>
                  <th>U</th>
                  <th>N</th>
                  <th>Tore</th>
                  <th>Diff</th>
                  <th>Pkt</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((s, i) => {
                  const team = getTeamById(s.teamId);
                  const isPlayer = s.teamId === playerTeamId;
                  const qualified = i < 2 && s.played === 3;
                  return (
                    <tr key={s.teamId} className={`${isPlayer ? 'player-row' : ''} ${qualified ? 'qualified' : ''} ${i >= 2 && s.played === 3 ? 'eliminated-row' : ''}`}>
                      <td className="rank">{i + 1}</td>
                      <td className="team-col">
                        <span className="table-flag">{team?.flag}</span>
                        <span>{team?.shortName}</span>
                      </td>
                      <td>{s.played}</td>
                      <td>{s.won}</td>
                      <td>{s.drawn}</td>
                      <td>{s.lost}</td>
                      <td>{s.goalsFor}:{s.goalsAgainst}</td>
                      <td className={s.goalDifference > 0 ? 'positive' : s.goalDifference < 0 ? 'negative' : ''}>{s.goalDifference > 0 ? '+' : ''}{s.goalDifference}</td>
                      <td className="points">{s.points}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* Show knockout results if available */}
      {tournament.currentRound !== 'group' && (
        <div className="knockout-results">
          <h2>KO-Runde</h2>
          {['round16', 'quarter', 'semi', 'third_place', 'final'].map(round => {
            const matches = tournament.matches.filter(m => m.round === round && m.result);
            if (matches.length === 0) return null;
            const roundNames: Record<string, string> = {
              round16: 'Achtelfinale',
              quarter: 'Viertelfinale',
              semi: 'Halbfinale',
              third_place: 'Spiel um Platz 3',
              final: 'Finale',
            };
            return (
              <div key={round} className="knockout-round">
                <h3>{roundNames[round]}</h3>
                <div className="knockout-matches">
                  {matches.map(m => {
                    const home = getTeamById(m.homeTeam);
                    const away = getTeamById(m.awayTeam);
                    const r = m.result!;
                    const isPlayerMatch = m.homeTeam === playerTeamId || m.awayTeam === playerTeamId;
                    return (
                      <div key={m.id} className={`knockout-match ${isPlayerMatch ? 'player-match' : ''}`}>
                        <span className="ko-team">{home?.flag} {home?.shortName}</span>
                        <span className="ko-score">{r.homeGoals}:{r.awayGoals}{r.penalties ? ` (${r.penalties.home.filter(Boolean).length}:${r.penalties.away.filter(Boolean).length} i.E.)` : ''}</span>
                        <span className="ko-team">{away?.shortName} {away?.flag}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
