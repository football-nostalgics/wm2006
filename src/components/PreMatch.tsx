import { Team, TournamentState, Lineup, Tactic, TACTIC_SETTINGS } from '../types';
import { getNextPlayerMatch, getRoundName } from '../engine/tournament';
import { getTeamById } from '../data/teams';
import { FORMATIONS } from '../data/formations';
import { calculateTeamStrength } from '../engine/matchEngine';

interface Props {
  tournament: TournamentState;
  playerTeam: Team;
  lineup: Lineup;
  tactic: Tactic;
  onTacticChange: (t: Tactic) => void;
  onStart: () => void;
  onBack: () => void;
}

export default function PreMatch({ tournament, playerTeam, lineup, tactic, onTacticChange, onStart, onBack }: Props) {
  const match = getNextPlayerMatch(tournament);
  if (!match) return null;

  const isHome = match.homeTeam === playerTeam.id;
  const opponentId = isHome ? match.awayTeam : match.homeTeam;
  const opponent = getTeamById(opponentId);
  if (!opponent) return null;

  const slots = FORMATIONS[lineup.formation];
  const strength = calculateTeamStrength(lineup, slots, tournament.playerStats, tournament.morale, tournament.playerFitness);

  const moraleLabel = tournament.morale >= 80 ? 'Euphorisch' :
    tournament.morale >= 60 ? 'Gut' :
    tournament.morale >= 40 ? 'Okay' :
    tournament.morale >= 20 ? 'Angespannt' : 'Am Boden';

  const moraleColor = tournament.morale >= 60 ? '#4CAF50' :
    tournament.morale >= 40 ? '#FFC107' : '#f44336';

  return (
    <div className="pre-match-screen">
      <div className="pre-match-header">
        <span className="round-badge">{getRoundName(tournament.currentRound)}</span>
        <h2>{match.stadium}</h2>
        <p className="city">{match.city}</p>
      </div>

      <div className="pre-match-matchup">
        <div className="team-card home">
          <span className="flag-xlarge">{isHome ? playerTeam.flag : opponent.flag}</span>
          <h2>{isHome ? playerTeam.name : opponent.name}</h2>
          {isHome && <span className="you-badge">DEIN TEAM</span>}
        </div>
        <div className="vs-circle">VS</div>
        <div className="team-card away">
          <span className="flag-xlarge">{isHome ? opponent.flag : playerTeam.flag}</span>
          <h2>{isHome ? opponent.name : playerTeam.name}</h2>
          {!isHome && <span className="you-badge">DEIN TEAM</span>}
        </div>
      </div>

      {/* Tactic Selector */}
      <div className="tactic-selector">
        <h3>Taktik</h3>
        <div className="tactic-options">
          {(Object.keys(TACTIC_SETTINGS) as Tactic[]).map(t => {
            const cfg = TACTIC_SETTINGS[t];
            return (
              <button
                key={t}
                className={`tactic-btn ${tactic === t ? 'active' : ''}`}
                onClick={() => onTacticChange(t)}
              >
                <span className="tactic-icon">
                  {t === 'offensive' ? '⚔️' : t === 'defensive' ? '🛡️' : t === 'counter' ? '⚡' : '⚖️'}
                </span>
                <span className="tactic-name">{cfg.label}</span>
              </button>
            );
          })}
        </div>
        <p className="tactic-description">{TACTIC_SETTINGS[tactic].description}</p>
      </div>

      {/* Team Info */}
      <div className="pre-match-info">
        <div className="info-row">
          <span>Aufstellung: {lineup.formation}</span>
          <span>Stärke: {Math.round(strength.overall)}</span>
          <span>Chemie: {Math.round(strength.chemistry * 100)}%</span>
        </div>
        <div className="info-row morale-row">
          <span>Moral:</span>
          <div className="morale-bar-container">
            <div className="morale-bar" style={{ width: `${tournament.morale}%`, backgroundColor: moraleColor }} />
          </div>
          <span className="morale-label" style={{ color: moraleColor }}>{moraleLabel}</span>
        </div>
      </div>

      <div className="pre-match-actions">
        <button className="btn-secondary" onClick={onBack}>← Aufstellung ändern</button>
        <button className="btn-primary btn-large" onClick={onStart}>
          Anpfiff!
        </button>
      </div>
    </div>
  );
}
