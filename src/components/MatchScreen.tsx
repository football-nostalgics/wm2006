import { useState, useEffect, useRef, useMemo } from 'react';
import { MatchResult, TournamentState, Team, Player } from '../types';
import { getNextPlayerMatch, getRoundName } from '../engine/tournament';
import { getTeamById } from '../data/teams';

interface Props {
  result: MatchResult;
  tournament: TournamentState;
  playerTeam: Team;
  onComplete: () => void;
}

interface PlayerAnnotation {
  goals: number;
  yellow: boolean;
  red: boolean;
}

function getPlayerAnnotations(events: MatchResult['events'], visibleCount: number) {
  const home = new Map<string, PlayerAnnotation>();
  const away = new Map<string, PlayerAnnotation>();

  for (let i = 0; i < visibleCount && i < events.length; i++) {
    const e = events[i];
    const map = e.team === 'home' ? home : away;

    if (!e.player) continue;
    if (!map.has(e.player)) {
      map.set(e.player, { goals: 0, yellow: false, red: false });
    }
    const ann = map.get(e.player)!;

    if (e.type === 'goal' || e.type === 'penalty_goal') {
      ann.goals++;
    } else if (e.type === 'yellow_card') {
      ann.yellow = true;
    } else if (e.type === 'red_card' || e.type === 'second_yellow') {
      ann.red = true;
    }
  }
  return { home, away };
}

function getLastName(name: string): string {
  const parts = name.split(' ');
  return parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
}

function LineupPanel({ starters, teamFlag, teamName, formation, side, annotations }: {
  starters: (Player | null)[];
  teamFlag: string;
  teamName: string;
  formation: string;
  side: 'home' | 'away';
  annotations: Map<string, PlayerAnnotation>;
}) {
  return (
    <div className={`lineup-panel ${side}`}>
      <div className="lineup-panel-header">
        <span className="lineup-flag">{teamFlag}</span>
        <span className="lineup-team-name">{teamName}</span>
        <span className="lineup-formation">{formation}</span>
      </div>
      <div className="lineup-player-list">
        {starters.filter(Boolean).map((player) => {
          const p = player!;
          const ann = annotations.get(p.name);
          return (
            <div key={p.id} className={`lineup-player ${ann?.red ? 'sent-off' : ''}`}>
              <span className="lineup-number">{p.number}</span>
              <span className="lineup-name">{getLastName(p.name)}</span>
              <span className="lineup-icons">
                {ann?.goals ? Array.from({ length: ann.goals }).map((_, i) => (
                  <span key={i} className="icon-goal">⚽</span>
                )) : null}
                {ann?.yellow && !ann?.red && <span className="icon-yellow">🟨</span>}
                {ann?.red && <span className="icon-red">🟥</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MatchScreen({ result, tournament, playerTeam, onComplete }: Props) {
  const [visibleEvents, setVisibleEvents] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const tickerRef = useRef<HTMLDivElement>(null);

  const match = getNextPlayerMatch(tournament);
  const isHome = match?.homeTeam === playerTeam.id;
  const opponentId = match ? (isHome ? match.awayTeam : match.homeTeam) : '';
  const opponent = getTeamById(opponentId);

  const homeTeamData = isHome ? playerTeam : opponent;
  const awayTeamData = isHome ? opponent : playerTeam;

  // Count goals up to current event
  const goalsAtEvent = (eventIndex: number) => {
    let home = 0, away = 0;
    for (let i = 0; i <= eventIndex; i++) {
      const e = result.events[i];
      if (e.type === 'goal' || e.type === 'penalty_goal') {
        if (e.team === 'home') home++;
        else away++;
      }
    }
    return { home, away };
  };

  // Live annotations based on visible events
  const annotations = useMemo(
    () => getPlayerAnnotations(result.events, visibleEvents),
    [result.events, visibleEvents]
  );

  useEffect(() => {
    if (!isPlaying || visibleEvents >= result.events.length) return;

    const baseDelay = 800;
    const eventDelay = baseDelay / speed;

    const nextEvent = result.events[visibleEvents];
    const importantTypes = ['goal', 'penalty_goal', 'penalty_miss', 'red_card', 'second_yellow', 'half_time', 'full_time', 'final_whistle', 'penalties_start'];
    const delay = importantTypes.includes(nextEvent?.type) ? eventDelay * 2.5 : eventDelay;

    const timer = setTimeout(() => {
      setVisibleEvents(prev => prev + 1);
    }, delay);

    return () => clearTimeout(timer);
  }, [visibleEvents, isPlaying, speed, result.events]);

  useEffect(() => {
    if (tickerRef.current) {
      tickerRef.current.scrollTop = tickerRef.current.scrollHeight;
    }
  }, [visibleEvents]);

  const currentGoals = visibleEvents > 0 ? goalsAtEvent(visibleEvents - 1) : { home: 0, away: 0 };
  const currentMinute = visibleEvents > 0 ? result.events[visibleEvents - 1]?.minute ?? 0 : 0;
  const isFinished = visibleEvents >= result.events.length;

  const getEventClass = (type: string) => {
    if (type === 'goal' || type === 'penalty_goal') return 'event-goal';
    if (type === 'red_card' || type === 'second_yellow') return 'event-red';
    if (type === 'yellow_card') return 'event-yellow';
    if (type === 'penalty_miss') return 'event-miss';
    if (type === 'half_time' || type === 'full_time' || type === 'extra_time_start' || type === 'penalties_start') return 'event-break';
    if (type === 'final_whistle') return 'event-final';
    return '';
  };

  return (
    <div className="match-screen">
      <div className="match-header">
        <span className="round-badge">{getRoundName(tournament.currentRound)}</span>
        {match && <span className="stadium-label">{match.stadium}</span>}
      </div>

      <div className="scoreboard">
        <div className="score-team home">
          <span className="score-flag">{homeTeamData?.flag}</span>
          <span className="score-name">{homeTeamData?.shortName}</span>
        </div>
        <div className="score-center">
          <div className="score-numbers">
            <span className="score-num">{currentGoals.home}</span>
            <span className="score-sep">:</span>
            <span className="score-num">{currentGoals.away}</span>
          </div>
          <div className="match-minute">
            {isFinished ? 'Abpfiff' : `${currentMinute}'`}
          </div>
        </div>
        <div className="score-team away">
          <span className="score-name">{awayTeamData?.shortName}</span>
          <span className="score-flag">{awayTeamData?.flag}</span>
        </div>
      </div>

      {result.penalties && isFinished && (
        <div className="penalty-result">
          ({result.penalties.home.filter(Boolean).length}:{result.penalties.away.filter(Boolean).length} i.E.)
        </div>
      )}

      <div className="match-body">
        <LineupPanel
          starters={result.homeLineup.starters}
          teamFlag={homeTeamData?.flag ?? ''}
          teamName={homeTeamData?.shortName ?? ''}
          formation={result.homeLineup.formation}
          side="home"
          annotations={annotations.home}
        />

        <div className="ticker-container" ref={tickerRef}>
          <div className="ticker">
            {result.events.slice(0, visibleEvents).map((event, i) => (
              <div key={i} className={`ticker-event ${getEventClass(event.type)} ${event.team === (isHome ? 'home' : 'away') ? 'player-team' : ''}`}>
                <span className="event-minute">{event.minute}'</span>
                <span className="event-text">{event.description}</span>
              </div>
            ))}
          </div>
        </div>

        <LineupPanel
          starters={result.awayLineup.starters}
          teamFlag={awayTeamData?.flag ?? ''}
          teamName={awayTeamData?.shortName ?? ''}
          formation={result.awayLineup.formation}
          side="away"
          annotations={annotations.away}
        />
      </div>

      <div className="match-controls">
        {!isFinished ? (
          <>
            <button className="btn-secondary btn-small" onClick={() => setIsPlaying(!isPlaying)}>
              {isPlaying ? '⏸ Pause' : '▶ Weiter'}
            </button>
            <div className="speed-controls">
              {[1, 2, 4].map(s => (
                <button
                  key={s}
                  className={`speed-btn ${speed === s ? 'active' : ''}`}
                  onClick={() => setSpeed(s)}
                >
                  {s}x
                </button>
              ))}
            </div>
            <button className="btn-secondary btn-small" onClick={() => setVisibleEvents(result.events.length)}>
              ⏩ Überspringen
            </button>
          </>
        ) : (
          <button className="btn-primary" onClick={onComplete}>
            Weiter →
          </button>
        )}
      </div>
    </div>
  );
}
