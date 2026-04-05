import { Team, TournamentState, POSITION_GROUPS } from '../types';
import { getNextPlayerMatch } from '../engine/tournament';
import { getTeamById } from '../data/teams';
import { getRoundName } from '../engine/tournament';

interface Props {
  team: Team;
  tournament: TournamentState;
  onProceed: () => void;
  onViewGroups: () => void;
}

export default function SquadOverview({ team, tournament, onProceed, onViewGroups }: Props) {
  const nextMatch = getNextPlayerMatch(tournament);
  const opponent = nextMatch
    ? getTeamById(nextMatch.homeTeam === team.id ? nextMatch.awayTeam : nextMatch.homeTeam)
    : null;

  const positionOrder = ['GK', 'DEF', 'MID', 'FWD'] as const;
  const positionLabels = { GK: 'Tor', DEF: 'Abwehr', MID: 'Mittelfeld', FWD: 'Sturm' };

  const grouped = positionOrder.map(group => ({
    group,
    label: positionLabels[group],
    players: team.players.filter(p => POSITION_GROUPS[p.position] === group),
  }));

  return (
    <div className="squad-screen">
      <div className="squad-header">
        <div className="team-info">
          <span className="flag-large">{team.flag}</span>
          <div>
            <h1>{team.name}</h1>
            <p>Trainer: {team.coach} · FIFA Ranking: #{team.fifaRanking}</p>
          </div>
        </div>

        {nextMatch && opponent && (
          <div className="next-match-banner">
            <span className="round-label">{getRoundName(tournament.currentRound)}</span>
            <div className="matchup">
              <span>{team.flag} {team.shortName}</span>
              <span className="vs">vs</span>
              <span>{opponent.shortName} {opponent.flag}</span>
            </div>
            <span className="stadium-info">{nextMatch.stadium}, {nextMatch.city}</span>
          </div>
        )}
      </div>

      <div className="squad-list">
        {grouped.map(({ group, label, players }) => (
          <div key={group} className="position-group">
            <h3 className={`position-header pos-${group.toLowerCase()}`}>{label}</h3>
            <div className="players-list">
              {players.map(player => {
                const isSuspended = tournament.playerCards[player.id]?.suspended;
                const injuryGames = tournament.playerInjuries[player.id];
                const isInjured = injuryGames && injuryGames > 0;

                const yellowCards = tournament.playerCards[player.id]?.yellow ?? 0;
                const hasYellowWarning = yellowCards === 1 && !isSuspended;
                const fitness = tournament.playerFitness[player.id] ?? 100;
                const fitnessColor = fitness > 70 ? '#4CAF50' : fitness > 40 ? '#FFC107' : '#f44336';

                return (
                  <div key={player.id} className={`player-row ${isSuspended ? 'suspended' : ''} ${isInjured ? 'injured' : ''}`}>
                    <span className="player-number">{player.number}</span>
                    <span className="player-name">
                      {player.name}
                      {player.captain && <span className="captain-badge">C</span>}
                      {hasYellowWarning && <span className="card-icon" title="Verwarnt — nächste Gelbe = Sperre!">🟨</span>}
                    </span>
                    <span className="player-position">{player.position}</span>
                    <span className="player-rating-bar">
                      <span className="rating-fill" style={{ width: `${player.rating}%` }} />
                      <span className="rating-value">{player.rating}</span>
                    </span>
                    <span className="player-fitness-bar" title={`Fitness: ${fitness}%`}>
                      <span className="fitness-fill" style={{ width: `${fitness}%`, backgroundColor: fitnessColor }} />
                      <span className="fitness-value">{fitness}%</span>
                    </span>
                    {isSuspended && <span className="status-badge suspended-badge">GESPERRT</span>}
                    {isInjured && <span className="status-badge injury-badge">VERLETZT ({injuryGames} Spiel{injuryGames > 1 ? 'e' : ''})</span>}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="squad-actions">
        <button className="btn-secondary" onClick={onViewGroups}>Tabellen</button>
        <button className="btn-primary" onClick={onProceed}>Aufstellung wählen →</button>
      </div>
    </div>
  );
}
