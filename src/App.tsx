import { useState, useCallback } from 'react';
import { GamePhase, TournamentState, Lineup, MatchResult, Team, Difficulty, Tactic, PostMatchHeadline } from './types';
import { getTeamById } from './data/teams';
import { initTournament, getNextPlayerMatch, simulateNonPlayerGroupMatches, recordPlayerMatchResult, isGroupStageComplete, generateKnockoutRound, simulateNonPlayerKnockoutMatches, getRoundName, generateHeadline, simulateRemainingTournament } from './engine/tournament';
import { simulateMatch, generateAILineup } from './engine/matchEngine';
import TeamSelect from './components/TeamSelect';
import SquadOverview from './components/SquadOverview';
import LineupScreen from './components/LineupScreen';
import MatchScreen from './components/MatchScreen';
import GroupTable from './components/GroupTable';
import PreMatch from './components/PreMatch';
import PostMatch from './components/PostMatch';
import './App.css';

function App() {
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [playerTeam, setPlayerTeam] = useState<Team | null>(null);
  const [lineup, setLineup] = useState<Lineup | null>(null);
  const [currentResult, setCurrentResult] = useState<MatchResult | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [tactic, setTactic] = useState<Tactic>('balanced');
  const [headline, setHeadline] = useState<PostMatchHeadline | null>(null);
  const [lastMatchId, setLastMatchId] = useState<string | null>(null);

  const handleStartGame = useCallback(() => {
    setPhase('team_select');
  }, []);

  const handleTeamSelect = useCallback((teamId: string) => {
    const team = getTeamById(teamId);
    if (!team) return;
    setPlayerTeam(team);
    setLineup(null);
    setCurrentResult(null);
    setHeadline(null);
    const state = initTournament(teamId);
    setTournament(state);
    setPhase('squad_overview');
  }, []);

  const handleProceedToLineup = useCallback(() => {
    setPhase('lineup');
  }, []);

  const handleLineupConfirm = useCallback((newLineup: Lineup) => {
    setLineup(newLineup);
    setPhase('pre_match');
  }, []);

  const handleTacticChange = useCallback((t: Tactic) => {
    setTactic(t);
  }, []);

  const handleStartMatch = useCallback(() => {
    if (!tournament || !lineup) return;

    const match = getNextPlayerMatch(tournament);
    if (!match) return;

    const isHome = match.homeTeam === tournament.playerTeamId;
    const opponentId = isHome ? match.awayTeam : match.homeTeam;
    const opponent = getTeamById(opponentId);
    if (!opponent) return;

    const aiLineup = generateAILineup(opponent.players);
    const isKnockout = match.round !== 'group';

    const result = isHome
      ? simulateMatch(lineup, aiLineup, isKnockout, {
          difficulty, playerIsHome: true, playerTactic: tactic, morale: tournament.morale, playerStats: tournament.playerStats, playerFitness: tournament.playerFitness,
        })
      : simulateMatch(aiLineup, lineup, isKnockout, {
          difficulty, playerIsHome: false, playerTactic: tactic, morale: tournament.morale, playerStats: tournament.playerStats, playerFitness: tournament.playerFitness,
        });

    setCurrentResult(result);
    setLastMatchId(match.id);
    setPhase('match');
  }, [tournament, lineup, difficulty, tactic]);

  const handleMatchComplete = useCallback(() => {
    if (!tournament || !currentResult || !lastMatchId) return;

    const match = getNextPlayerMatch(tournament);
    if (!match) return;

    let newState = recordPlayerMatchResult(tournament, match.id, currentResult);

    // Generate headline
    const hl = generateHeadline(newState, currentResult, match.id);
    setHeadline(hl);

    if (newState.currentRound === 'group') {
      newState = simulateNonPlayerGroupMatches(newState);

      if (isGroupStageComplete(newState)) {
        newState = generateKnockoutRound(newState);
        if (newState.isEliminated) {
          // Simulate remaining tournament
          newState = simulateRemainingTournament(newState);
          setTournament(newState);
          setPhase('post_match');
          return;
        }
      }
    } else {
      if (match.round === 'final') {
        const isHome = match.homeTeam === tournament.playerTeamId;
        const playerGoals = isHome ? currentResult.homeGoals : currentResult.awayGoals;
        const opponentGoals = isHome ? currentResult.awayGoals : currentResult.homeGoals;
        let playerWon = playerGoals > opponentGoals;
        if (currentResult.penalties) {
          const playerPenGoals = (isHome ? currentResult.penalties.home : currentResult.penalties.away).filter(Boolean).length;
          const opponentPenGoals = (isHome ? currentResult.penalties.away : currentResult.penalties.home).filter(Boolean).length;
          playerWon = playerPenGoals > opponentPenGoals;
        }
        setTournament(newState);
        setCurrentResult(null);
        setPhase(playerWon ? 'champion' : 'eliminated');
        return;
      }

      newState = simulateNonPlayerKnockoutMatches(newState);
      const remainingInRound = newState.matches.filter(m =>
        m.round === newState.currentRound && !newState.completedMatches.includes(m.id)
      );
      if (remainingInRound.length === 0) {
        newState = generateKnockoutRound(newState);
        if (newState.isEliminated) {
          newState = simulateRemainingTournament(newState);
          setTournament(newState);
          setPhase('post_match');
          return;
        }
      }
    }

    setTournament(newState);
    setCurrentResult(null);
    setPhase('post_match');
  }, [tournament, currentResult, lastMatchId]);

  const handleContinue = useCallback(() => {
    if (!tournament) return;

    if (tournament.isEliminated) {
      setPhase('eliminated');
      return;
    }

    const nextMatch = getNextPlayerMatch(tournament);
    if (!nextMatch) {
      const finalMatch = tournament.matches.find(m => m.round === 'final' && m.result);
      if (finalMatch && finalMatch.result) {
        const isHome = finalMatch.homeTeam === tournament.playerTeamId;
        const playerGoals = isHome ? finalMatch.result.homeGoals : finalMatch.result.awayGoals;
        const opponentGoals = isHome ? finalMatch.result.awayGoals : finalMatch.result.homeGoals;
        let playerWon = playerGoals > opponentGoals;
        if (finalMatch.result.penalties) {
          const playerPenGoals = (isHome ? finalMatch.result.penalties.home : finalMatch.result.penalties.away).filter(Boolean).length;
          const opponentPenGoals = (isHome ? finalMatch.result.penalties.away : finalMatch.result.penalties.home).filter(Boolean).length;
          playerWon = playerPenGoals > opponentPenGoals;
        }
        setPhase(playerWon ? 'champion' : 'eliminated');
        return;
      }

      let newState = generateKnockoutRound(tournament);
      newState = simulateNonPlayerKnockoutMatches(newState);
      setTournament(newState);

      if (newState.isEliminated) {
        setPhase('eliminated');
        return;
      }
    }

    setHeadline(null);
    setPhase('squad_overview');
  }, [tournament]);

  const handleMoraleChange = useCallback((delta: number) => {
    if (!tournament) return;
    setTournament(prev => prev ? {
      ...prev,
      morale: Math.max(0, Math.min(100, prev.morale + delta)),
    } : prev);
  }, [tournament]);

  const handleViewGroups = useCallback(() => {
    setPhase('tournament_table');
  }, []);

  const handleBackFromGroups = useCallback(() => {
    if (headline) {
      setPhase('post_match');
    } else {
      setPhase('squad_overview');
    }
  }, [headline]);

  return (
    <div className="app">
      {phase === 'menu' && (
        <div className="menu-screen">
          <div className="menu-header">
            <div className="wm-logo">
              <div className="globe">⚽</div>
              <h1>FIFA WM 2006™</h1>
              <h2>MANAGER</h2>
              <p className="subtitle">Deutschland · Die Welt zu Gast bei Freunden</p>
            </div>
          </div>
          <div className="difficulty-selector">
            <span className="difficulty-label">Schwierigkeit:</span>
            <div className="difficulty-buttons">
              {(['easy', 'normal', 'hard'] as Difficulty[]).map(d => (
                <button
                  key={d}
                  className={`difficulty-btn ${difficulty === d ? 'active' : ''}`}
                  onClick={() => setDifficulty(d)}
                >
                  {d === 'easy' ? 'Leicht' : d === 'normal' ? 'Normal' : 'Schwer'}
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary btn-large" onClick={handleStartGame}>
            Turnier starten
          </button>
          <div className="menu-footer">
            <p>Wähle deine Nation. Stelle auf. Werde Weltmeister.</p>
          </div>
        </div>
      )}

      {phase === 'team_select' && (
        <TeamSelect onSelect={handleTeamSelect} />
      )}

      {phase === 'squad_overview' && playerTeam && tournament && (
        <SquadOverview
          team={playerTeam}
          tournament={tournament}
          onProceed={handleProceedToLineup}
          onViewGroups={handleViewGroups}
        />
      )}

      {phase === 'lineup' && playerTeam && tournament && (
        <LineupScreen
          team={playerTeam}
          tournament={tournament}
          existingLineup={lineup}
          onConfirm={handleLineupConfirm}
          onBack={() => setPhase('squad_overview')}
        />
      )}

      {phase === 'pre_match' && tournament && lineup && playerTeam && (
        <PreMatch
          tournament={tournament}
          playerTeam={playerTeam}
          lineup={lineup}
          tactic={tactic}
          onTacticChange={handleTacticChange}
          onStart={handleStartMatch}
          onBack={() => setPhase('lineup')}
        />
      )}

      {phase === 'match' && currentResult && tournament && playerTeam && (
        <MatchScreen
          result={currentResult}
          tournament={tournament}
          playerTeam={playerTeam}
          onComplete={handleMatchComplete}
        />
      )}

      {phase === 'post_match' && tournament && playerTeam && (
        <PostMatch
          tournament={tournament}
          playerTeam={playerTeam}
          headline={headline}
          onContinue={handleContinue}
          onViewGroups={handleViewGroups}
          onMoraleChange={handleMoraleChange}
        />
      )}

      {phase === 'tournament_table' && tournament && (
        <GroupTable
          tournament={tournament}
          playerTeamId={tournament.playerTeamId}
          onBack={handleBackFromGroups}
        />
      )}

      {phase === 'eliminated' && tournament && playerTeam && (
        <div className="menu-screen">
          <div className="eliminated-content">
            <h1>AUSGESCHIEDEN</h1>
            <p className="flag-large">{playerTeam.flag}</p>
            <h2>{playerTeam.name}</h2>
            <p>Eure WM-Reise endet im {getRoundName(tournament.currentRound)}.</p>
            {(() => {
              const finalMatch = tournament.matches.find(m => m.round === 'final' && m.result);
              if (finalMatch && finalMatch.result) {
                const winner = finalMatch.result.homeGoals > finalMatch.result.awayGoals ? finalMatch.homeTeam
                  : finalMatch.result.penalties
                    ? (finalMatch.result.penalties.home.filter(Boolean).length > finalMatch.result.penalties.away.filter(Boolean).length ? finalMatch.homeTeam : finalMatch.awayTeam)
                    : finalMatch.awayTeam;
                const winnerTeam = getTeamById(winner);
                return winnerTeam ? (
                  <p className="tournament-winner-info">
                    {winnerTeam.flag} {winnerTeam.name} wurde Weltmeister 2006.
                  </p>
                ) : null;
              }
              return <p>Vielleicht beim nächsten Mal...</p>;
            })()}
            <button className="btn-primary" onClick={() => { setPhase('menu'); setTournament(null); }}>
              Zurück zum Menü
            </button>
            <button className="btn-secondary" onClick={handleViewGroups}>
              Tabellen ansehen
            </button>
          </div>
        </div>
      )}

      {phase === 'champion' && playerTeam && (
        <div className="menu-screen champion-screen">
          <div className="champion-content">
            <div className="trophy">🏆</div>
            <h1>WELTMEISTER!</h1>
            <p className="flag-large">{playerTeam.flag}</p>
            <h2>{playerTeam.name}</h2>
            <p>Herzlichen Glückwunsch! Du hast die FIFA Weltmeisterschaft 2006 gewonnen!</p>
            <div className="confetti-container">
              {Array.from({ length: 20 }).map((_, i) => (
                <div key={i} className="confetti" style={{
                  left: `${Math.random() * 100}%`,
                  animationDelay: `${Math.random() * 3}s`,
                  backgroundColor: ['#D4AF37', '#FFD700', '#DAA520', '#B8860B', '#FFFFFF'][i % 5],
                }} />
              ))}
            </div>
            <button className="btn-primary btn-large" onClick={() => { setPhase('menu'); setTournament(null); }}>
              Nochmal spielen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
