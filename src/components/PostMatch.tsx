import { useState } from 'react';
import { TournamentState, Team, PostMatchHeadline } from '../types';
import { getTeamById } from '../data/teams';
import { getRoundName, getNextPlayerMatch } from '../engine/tournament';
import { selectPressQuestion } from '../data/pressConference';

interface Props {
  tournament: TournamentState;
  playerTeam: Team;
  headline: PostMatchHeadline | null;
  onContinue: () => void;
  onViewGroups: () => void;
  onMoraleChange: (delta: number) => void;
}

export default function PostMatch({ tournament, playerTeam, headline, onContinue, onViewGroups, onMoraleChange }: Props) {
  const [pressAnswerIndex, setPressAnswerIndex] = useState<number | null>(null);

  const playerMatches = tournament.matches.filter(m =>
    (m.homeTeam === playerTeam.id || m.awayTeam === playerTeam.id) && m.result
  );
  const lastMatch = playerMatches[playerMatches.length - 1];
  if (!lastMatch || !lastMatch.result) return null;

  const isHome = lastMatch.homeTeam === playerTeam.id;
  const opponentId = isHome ? lastMatch.awayTeam : lastMatch.homeTeam;
  const opponent = getTeamById(opponentId);

  const result = lastMatch.result;
  const playerGoals = isHome ? result.homeGoals : result.awayGoals;
  const opponentGoals = isHome ? result.awayGoals : result.homeGoals;

  const won = playerGoals > opponentGoals || (result.penalties && (
    isHome
      ? result.penalties.home.filter(Boolean).length > result.penalties.away.filter(Boolean).length
      : result.penalties.away.filter(Boolean).length > result.penalties.home.filter(Boolean).length
  ));
  const draw = playerGoals === opponentGoals && !result.penalties;

  const suspendedPlayers = Object.entries(tournament.playerCards)
    .filter(([, card]) => card.suspended)
    .map(([id]) => playerTeam.players.find(p => p.id === Number(id)))
    .filter(Boolean);

  const warnedPlayers = Object.entries(tournament.playerCards)
    .filter(([, card]) => card.yellow === 1 && !card.suspended)
    .map(([id]) => playerTeam.players.find(p => p.id === Number(id)))
    .filter(Boolean);

  const injuredPlayers = Object.entries(tournament.playerInjuries)
    .filter(([, games]) => games > 0)
    .map(([id]) => playerTeam.players.find(p => p.id === Number(id)))
    .filter(Boolean);

  const nextMatch = getNextPlayerMatch(tournament);

  // Find players with notable form
  const hotPlayers = Object.entries(tournament.playerStats)
    .filter(([, stats]) => stats.form >= 1.5)
    .map(([id]) => playerTeam.players.find(p => p.id === Number(id)))
    .filter(Boolean);

  const coldPlayers = Object.entries(tournament.playerStats)
    .filter(([, stats]) => stats.form <= -1.5)
    .map(([id]) => playerTeam.players.find(p => p.id === Number(id)))
    .filter(Boolean);

  // Find low fitness players (starters from this match)
  const tiredPlayers = (isHome ? result.homeLineup : result.awayLineup).starters
    .filter(Boolean)
    .filter(p => (tournament.playerFitness[p!.id] ?? 100) <= 50)
    .map(p => ({ player: p!, fitness: tournament.playerFitness[p!.id] ?? 100 }));

  const moraleLabel = tournament.morale >= 80 ? 'Euphorisch' :
    tournament.morale >= 60 ? 'Gut' :
    tournament.morale >= 40 ? 'Okay' :
    tournament.morale >= 20 ? 'Angespannt' : 'Am Boden';

  const moraleColor = tournament.morale >= 60 ? '#4CAF50' :
    tournament.morale >= 40 ? '#FFC107' : '#f44336';

  const headlineMoodClass = headline ? `mood-${headline.mood}` : '';

  // Press conference
  const pressQuestion = selectPressQuestion(
    playerGoals, opponentGoals, !!result.penalties, !!won
  );

  const handlePressAnswer = (index: number) => {
    if (pressAnswerIndex !== null) return;
    setPressAnswerIndex(index);
    onMoraleChange(pressQuestion.answers[index].moraleEffect);
  };

  return (
    <div className="post-match-screen">
      {/* Headline */}
      {headline && (
        <div className={`post-match-headline ${headlineMoodClass}`}>
          <h1>{headline.headline}</h1>
          <p className="headline-sub">{headline.subline}</p>
        </div>
      )}

      <div className="post-match-result">
        <div className={`result-badge ${won ? 'win' : draw ? 'draw' : 'loss'}`}>
          <span className="flag-large">{playerTeam.flag}</span>
          <span className="post-score">{playerGoals}:{opponentGoals}</span>
          <span className="flag-large">{opponent?.flag}</span>
        </div>
        {result.penalties && (
          <p className="penalty-note">
            ({result.penalties.home.filter(Boolean).length}:{result.penalties.away.filter(Boolean).length} i.E.)
          </p>
        )}
      </div>

      {/* Morale Bar */}
      <div className="morale-section">
        <div className="morale-header">
          <span>Team-Moral</span>
          <span className="morale-value" style={{ color: moraleColor }}>{moraleLabel} ({tournament.morale})</span>
        </div>
        <div className="morale-bar-container large">
          <div className="morale-bar" style={{ width: `${tournament.morale}%`, backgroundColor: moraleColor }} />
        </div>
      </div>

      {/* Goal scorers */}
      <div className="post-match-scorers">
        <h3>Torschützen</h3>
        {result.events
          .filter(e => e.type === 'goal')
          .map((e, i) => (
            <div key={i} className="scorer-line">
              <span className="scorer-minute">{e.minute}'</span>
              <span className={`scorer-team ${e.team === (isHome ? 'home' : 'away') ? 'player-scorer' : ''}`}>
                {e.player}
                {e.assistPlayer && <span className="assist"> (Vorlage: {e.assistPlayer})</span>}
              </span>
            </div>
          ))}
        {result.events.filter(e => e.type === 'goal').length === 0 && (
          <p className="no-goals">Keine Tore gefallen</p>
        )}
      </div>

      {/* Form Updates */}
      {(hotPlayers.length > 0 || coldPlayers.length > 0) && (
        <div className="form-updates">
          {hotPlayers.map(p => p && (
            <div key={p.id} className="form-item form-hot">
              🔥 {p.name} ist in Topform!
            </div>
          ))}
          {coldPlayers.map(p => p && (
            <div key={p.id} className="form-item form-cold">
              ❄️ {p.name} steckt in einem Formtief
            </div>
          ))}
        </div>
      )}

      {/* Fitness warnings */}
      {tiredPlayers.length > 0 && (
        <div className="fitness-warnings">
          {tiredPlayers.map(({ player, fitness }) => (
            <div key={player.id} className="alert alert-orange">
              🏃 {player.name} ist erschöpft (Fitness: {fitness}%) — Rotation empfohlen!
            </div>
          ))}
        </div>
      )}

      {/* Card Alerts */}
      {(suspendedPlayers.length > 0 || warnedPlayers.length > 0 || injuredPlayers.length > 0) && (
        <div className="post-match-alerts">
          {suspendedPlayers.map(p => p && (
            <div key={p.id} className="alert alert-suspension">
              🟨🟥 ACHTUNG: {p.name} ist für das nächste Spiel GESPERRT! Aufstellung anpassen!
            </div>
          ))}
          {warnedPlayers.map(p => p && (
            <div key={p.id} className="alert alert-card-warning">
              🟨 {p.name} steht auf Gelb — nächste Gelbe bedeutet Sperre!
            </div>
          ))}
          {injuredPlayers.map(p => p && (
            <div key={p.id} className="alert alert-red">
              🏥 {p.name} ist VERLETZT (fällt {tournament.playerInjuries[p.id]} Spiel(e) aus)
            </div>
          ))}
        </div>
      )}

      {/* Press Conference */}
      <div className="press-conference">
        <div className="press-header">
          <span className="press-icon">🎙️</span>
          <h3>PRESSEKONFERENZ</h3>
        </div>
        <p className="press-question">{pressQuestion.question}</p>
        <div className="press-answers">
          {pressQuestion.answers.map((answer, i) => (
            <button
              key={i}
              className={`press-answer-btn ${pressAnswerIndex === i ? 'selected' : ''} ${pressAnswerIndex !== null && pressAnswerIndex !== i ? 'dimmed' : ''}`}
              onClick={() => handlePressAnswer(i)}
              disabled={pressAnswerIndex !== null}
            >
              {answer.text}
            </button>
          ))}
        </div>
        {pressAnswerIndex !== null && (
          <div className={`press-response ${pressQuestion.answers[pressAnswerIndex].moraleEffect >= 0 ? 'positive' : 'negative'}`}>
            <p>{pressQuestion.answers[pressAnswerIndex].responseText}</p>
            <span className="morale-change">
              Moral: {pressQuestion.answers[pressAnswerIndex].moraleEffect >= 0 ? '+' : ''}{pressQuestion.answers[pressAnswerIndex].moraleEffect}
            </span>
          </div>
        )}
      </div>

      {/* Eliminated info */}
      {tournament.isEliminated && (
        <div className="eliminated-info">
          <p>Eure WM-Reise endet hier. Das restliche Turnier wurde simuliert.</p>
        </div>
      )}

      {nextMatch && !tournament.isEliminated && (
        <div className="next-match-preview">
          <h3>Nächstes Spiel</h3>
          <p>{getRoundName(tournament.currentRound)}</p>
          {(() => {
            const nextOpp = getTeamById(
              nextMatch.homeTeam === playerTeam.id ? nextMatch.awayTeam : nextMatch.homeTeam
            );
            return nextOpp ? (
              <p>{playerTeam.flag} vs {nextOpp.flag} {nextOpp.name}</p>
            ) : null;
          })()}
        </div>
      )}

      <div className="post-match-actions">
        <button className="btn-secondary" onClick={onViewGroups}>Tabellen</button>
        <button
          className="btn-primary"
          onClick={onContinue}
          disabled={pressAnswerIndex === null}
        >
          {tournament.isEliminated ? 'Turnier-Ergebnis →' : 'Weiter →'}
        </button>
      </div>
    </div>
  );
}
