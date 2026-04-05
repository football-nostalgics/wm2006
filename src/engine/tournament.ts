import { GroupLetter, GroupStanding, Match, TournamentRound, TournamentState, PostMatchHeadline, PlayerTournamentStats } from '../types';
import { GROUPS, GROUP_MATCH_SCHEDULE, STADIUMS } from '../data/groups';
import { TEAMS, getTeamById } from '../data/teams';
import { generateAILineup, simulateMatch } from './matchEngine';

export function initTournament(playerTeamId: string): TournamentState {
  const matches: Match[] = [];
  let matchId = 0;

  for (const [letter, group] of Object.entries(GROUPS)) {
    for (let day = 0; day < GROUP_MATCH_SCHEDULE.length; day++) {
      for (const fixture of GROUP_MATCH_SCHEDULE[day]) {
        matches.push({
          id: `g-${matchId++}`,
          round: 'group',
          group: letter as GroupLetter,
          homeTeam: group.teams[fixture.home],
          awayTeam: group.teams[fixture.away],
          stadium: STADIUMS[matchId % STADIUMS.length].name,
          city: STADIUMS[matchId % STADIUMS.length].city,
          date: `Spieltag ${day + 1}`,
        });
      }
    }
  }

  const groupStandings = {} as Record<GroupLetter, GroupStanding[]>;
  for (const [letter, group] of Object.entries(GROUPS)) {
    groupStandings[letter as GroupLetter] = group.teams.map(id => ({
      teamId: id,
      played: 0, won: 0, drawn: 0, lost: 0,
      goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0,
    }));
  }

  return {
    playerTeamId,
    currentRound: 'group',
    currentMatchIndex: 0,
    groupStandings,
    matches,
    completedMatches: [],
    playerCards: {},
    playerInjuries: {},
    isEliminated: false,
    morale: 50,
    playerStats: {},
    playerFitness: {},
  };
}

export function getNextPlayerMatch(state: TournamentState): Match | null {
  return state.matches.find(m =>
    !state.completedMatches.includes(m.id) &&
    m.round === state.currentRound &&
    (m.homeTeam === state.playerTeamId || m.awayTeam === state.playerTeamId)
  ) ?? null;
}

export function getMatchesForCurrentRound(state: TournamentState): Match[] {
  return state.matches.filter(m => m.round === state.currentRound);
}

function updateGroupStanding(standings: GroupStanding[], teamId: string, goalsFor: number, goalsAgainst: number) {
  const standing = standings.find(s => s.teamId === teamId);
  if (!standing) return;
  standing.played++;
  standing.goalsFor += goalsFor;
  standing.goalsAgainst += goalsAgainst;
  standing.goalDifference = standing.goalsFor - standing.goalsAgainst;
  if (goalsFor > goalsAgainst) { standing.won++; standing.points += 3; }
  else if (goalsFor === goalsAgainst) { standing.drawn++; standing.points += 1; }
  else { standing.lost++; }
}

function sortStandings(standings: GroupStanding[]): GroupStanding[] {
  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDifference !== a.goalDifference) return b.goalDifference - a.goalDifference;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return 0;
  });
}

export function simulateNonPlayerGroupMatches(state: TournamentState): TournamentState {
  const newState = { ...state };
  const roundMatches = newState.matches.filter(m =>
    m.round === 'group' &&
    !newState.completedMatches.includes(m.id) &&
    m.homeTeam !== state.playerTeamId &&
    m.awayTeam !== state.playerTeamId
  );

  const playerMatch = getNextPlayerMatch(newState);
  if (!playerMatch) {
    for (const match of roundMatches) {
      simulateAIMatch(newState, match);
    }
    return newState;
  }

  const playerMatchDay = playerMatch.date;
  for (const match of roundMatches) {
    if (match.date === playerMatchDay || newState.completedMatches.length > 0) {
      simulateAIMatch(newState, match);
    }
  }

  return newState;
}

function simulateAIMatch(state: TournamentState, match: Match) {
  const homeTeam = getTeamById(match.homeTeam);
  const awayTeam = getTeamById(match.awayTeam);
  if (!homeTeam || !awayTeam) return;

  const homeLineup = generateAILineup(homeTeam.players);
  const awayLineup = generateAILineup(awayTeam.players);
  const isKnockout = match.round !== 'group';
  const result = simulateMatch(homeLineup, awayLineup, isKnockout);

  match.result = result;
  state.completedMatches.push(match.id);

  if (match.round === 'group' && match.group) {
    const standings = state.groupStandings[match.group];
    updateGroupStanding(standings, match.homeTeam, result.homeGoals, result.awayGoals);
    updateGroupStanding(standings, match.awayTeam, result.awayGoals, result.homeGoals);
    state.groupStandings[match.group] = sortStandings(standings);
  }
}

export function recordPlayerMatchResult(
  state: TournamentState,
  matchId: string,
  result: import('../types').MatchResult
): TournamentState {
  const newState = { ...state, playerStats: { ...state.playerStats } };
  const match = newState.matches.find(m => m.id === matchId);
  if (!match) return state;

  match.result = result;
  newState.completedMatches.push(matchId);

  if (match.round === 'group' && match.group) {
    const standings = newState.groupStandings[match.group];
    updateGroupStanding(standings, match.homeTeam, result.homeGoals, result.awayGoals);
    updateGroupStanding(standings, match.awayTeam, result.awayGoals, result.homeGoals);
    newState.groupStandings[match.group] = sortStandings(standings);
  }

  // Determine player result
  const playerIsHome = match.homeTeam === state.playerTeamId;
  const playerGoals = playerIsHome ? result.homeGoals : result.awayGoals;
  const opponentGoals = playerIsHome ? result.awayGoals : result.homeGoals;
  let playerWon = playerGoals > opponentGoals;
  let playerDrew = playerGoals === opponentGoals;
  if (result.penalties) {
    const playerPenGoals = (playerIsHome ? result.penalties.home : result.penalties.away).filter(Boolean).length;
    const opponentPenGoals = (playerIsHome ? result.penalties.away : result.penalties.home).filter(Boolean).length;
    playerWon = playerPenGoals > opponentPenGoals;
    playerDrew = false;
  }

  // Update morale based on result
  if (playerWon) {
    const goalDiff = playerGoals - opponentGoals;
    newState.morale = Math.min(100, newState.morale + 10 + goalDiff * 3);
  } else if (playerDrew) {
    newState.morale = Math.max(0, Math.min(100, newState.morale - 2));
  } else {
    const goalDiff = opponentGoals - playerGoals;
    newState.morale = Math.max(0, newState.morale - 10 - goalDiff * 3);
  }

  // Track player stats (goals, assists, cards, form)
  const playerTeamSide: 'home' | 'away' = playerIsHome ? 'home' : 'away';
  for (const event of result.events) {
    if (event.team !== playerTeamSide) continue;
    const team = getTeamById(state.playerTeamId);
    if (!team) continue;

    if (event.type === 'goal' && event.player) {
      const player = team.players.find(p => p.name === event.player);
      if (player) {
        if (!newState.playerStats[player.id]) {
          newState.playerStats[player.id] = { goals: 0, assists: 0, yellowCards: 0, redCards: 0, appearances: 0, form: 0 };
        }
        newState.playerStats[player.id].goals++;
        newState.playerStats[player.id].form = Math.min(2, newState.playerStats[player.id].form + 1);
      }

      if (event.assistPlayer) {
        const assister = team.players.find(p => p.name === event.assistPlayer);
        if (assister) {
          if (!newState.playerStats[assister.id]) {
            newState.playerStats[assister.id] = { goals: 0, assists: 0, yellowCards: 0, redCards: 0, appearances: 0, form: 0 };
          }
          newState.playerStats[assister.id].assists++;
        }
      }
    }
  }

  // Track appearances and update form for all starters
  const lineup = playerIsHome ? result.homeLineup : result.awayLineup;
  const starters = lineup.starters.filter(Boolean) as import('../types').Player[];
  for (const player of starters) {
    if (!newState.playerStats[player.id]) {
      newState.playerStats[player.id] = { goals: 0, assists: 0, yellowCards: 0, redCards: 0, appearances: 0, form: 0 };
    }
    newState.playerStats[player.id].appearances++;
    // Slight form decay for non-scoring players
    if (!result.events.some(e => e.player === player.name && e.type === 'goal' && e.team === playerTeamSide)) {
      if (playerWon) {
        // Winning boosts everyone slightly
        newState.playerStats[player.id].form = Math.min(2, newState.playerStats[player.id].form + 0.3);
      } else if (!playerDrew) {
        // Losing hurts form
        newState.playerStats[player.id].form = Math.max(-2, newState.playerStats[player.id].form - 0.5);
      }
    }
  }

  // Process cards
  const relevantEvents = result.events.filter(e => e.team === playerTeamSide);
  for (const event of relevantEvents) {
    if (event.type === 'yellow_card' || event.type === 'second_yellow') {
      const team = getTeamById(state.playerTeamId);
      const player = team?.players.find(p => p.name === event.player);
      if (player) {
        if (!newState.playerCards[player.id]) {
          newState.playerCards[player.id] = { yellow: 0, red: false, suspended: false };
        }
        newState.playerCards[player.id].yellow++;
        if (newState.playerStats[player.id]) {
          newState.playerStats[player.id].yellowCards++;
        }
        if (event.type === 'second_yellow' || newState.playerCards[player.id].yellow >= 2) {
          newState.playerCards[player.id].suspended = true;
        }
      }
    }
    if (event.type === 'red_card') {
      const team = getTeamById(state.playerTeamId);
      const player = team?.players.find(p => p.name === event.player);
      if (player) {
        if (!newState.playerCards[player.id]) {
          newState.playerCards[player.id] = { yellow: 0, red: false, suspended: false };
        }
        newState.playerCards[player.id].red = true;
        newState.playerCards[player.id].suspended = true;
        if (newState.playerStats[player.id]) {
          newState.playerStats[player.id].redCards++;
        }
      }
    }
    if (event.type === 'injury') {
      const team = getTeamById(state.playerTeamId);
      const player = team?.players.find(p => p.name === event.player);
      if (player) {
        newState.playerInjuries[player.id] = 1 + Math.floor(Math.random() * 2);
      }
    }
  }

  // Update fitness: starters lose fitness, bench recovers
  newState.playerFitness = { ...newState.playerFitness };
  const team = getTeamById(state.playerTeamId);
  if (team) {
    const starterIds = new Set(starters.map(p => p.id));
    for (const player of team.players) {
      const currentFitness = newState.playerFitness[player.id] ?? 100;
      if (starterIds.has(player.id)) {
        // Drain: base 25 minus stamina bonus (stamina 80 → lose ~17, stamina 50 → lose ~20)
        const drain = 25 - (player.stamina / 10);
        newState.playerFitness[player.id] = Math.max(0, Math.round(currentFitness - drain));
      } else {
        // Recovery for bench players
        newState.playerFitness[player.id] = Math.min(100, Math.round(currentFitness + 15));
      }
    }
  }

  return newState;
}

export function isGroupStageComplete(state: TournamentState): boolean {
  const groupMatches = state.matches.filter(m => m.round === 'group');
  return groupMatches.every(m => state.completedMatches.includes(m.id));
}

export function generateKnockoutRound(state: TournamentState): TournamentState {
  const newState = { ...state };

  if (state.currentRound === 'group') {
    const pairings: [GroupLetter, GroupLetter][] = [
      ['A', 'B'], ['C', 'D'], ['E', 'F'], ['G', 'H'],
      ['B', 'A'], ['D', 'C'], ['F', 'E'], ['H', 'G'],
    ];

    for (let i = 0; i < pairings.length; i++) {
      const [winnerGroup, runnerUpGroup] = pairings[i];
      const winner = newState.groupStandings[winnerGroup][0].teamId;
      const runnerUp = newState.groupStandings[runnerUpGroup][1].teamId;

      newState.matches.push({
        id: `r16-${i}`,
        round: 'round16',
        homeTeam: winner,
        awayTeam: runnerUp,
        stadium: STADIUMS[i % STADIUMS.length].name,
        city: STADIUMS[i % STADIUMS.length].city,
        date: 'Achtelfinale',
      });
    }

    newState.currentRound = 'round16';

    const playerGroup = getTeamById(state.playerTeamId)?.group;
    if (playerGroup) {
      const standings = newState.groupStandings[playerGroup];
      const playerPos = standings.findIndex(s => s.teamId === state.playerTeamId);
      if (playerPos > 1) {
        newState.isEliminated = true;
      }
    }
  } else if (['round16', 'quarter', 'semi'].includes(state.currentRound)) {
    const nextRound: Record<string, TournamentRound> = {
      round16: 'quarter',
      quarter: 'semi',
      semi: 'final',
    };
    const roundLabel: Record<string, string> = {
      quarter: 'Viertelfinale',
      semi: 'Halbfinale',
      final: 'Finale',
    };

    const currentRoundMatches = newState.matches.filter(m => m.round === state.currentRound);
    const winners: string[] = [];

    for (const match of currentRoundMatches) {
      if (!match.result) continue;
      const { homeGoals, awayGoals, penalties } = match.result;
      let winner: string;
      if (penalties) {
        const homePenGoals = penalties.home.filter(Boolean).length;
        const awayPenGoals = penalties.away.filter(Boolean).length;
        winner = homePenGoals > awayPenGoals ? match.homeTeam : match.awayTeam;
      } else {
        winner = homeGoals > awayGoals ? match.homeTeam : match.awayTeam;
      }
      winners.push(winner);
    }

    if (!winners.includes(state.playerTeamId)) {
      newState.isEliminated = true;
    }

    const next = nextRound[state.currentRound];
    newState.currentRound = next;

    if (next === 'final' && winners.length === 2) {
      const losers: string[] = [];
      for (const match of currentRoundMatches) {
        if (!match.result) continue;
        const { homeGoals, awayGoals, penalties } = match.result;
        let loser: string;
        if (penalties) {
          const homePenGoals = penalties.home.filter(Boolean).length;
          const awayPenGoals = penalties.away.filter(Boolean).length;
          loser = homePenGoals > awayPenGoals ? match.awayTeam : match.homeTeam;
        } else {
          loser = homeGoals > awayGoals ? match.awayTeam : match.homeTeam;
        }
        losers.push(loser);
      }

      if (losers.length === 2) {
        newState.matches.push({
          id: 'third-place',
          round: 'third_place',
          homeTeam: losers[0],
          awayTeam: losers[1],
          stadium: 'FIFA WM-Stadion Stuttgart',
          city: 'Stuttgart',
          date: 'Spiel um Platz 3',
        });
      }

      newState.matches.push({
        id: 'final',
        round: 'final',
        homeTeam: winners[0],
        awayTeam: winners[1],
        stadium: 'Olympiastadion',
        city: 'Berlin',
        date: 'FINALE',
      });
    } else {
      for (let i = 0; i < winners.length; i += 2) {
        if (i + 1 < winners.length) {
          newState.matches.push({
            id: `${next}-${i / 2}`,
            round: next,
            homeTeam: winners[i],
            awayTeam: winners[i + 1],
            stadium: STADIUMS[(i / 2) % STADIUMS.length].name,
            city: STADIUMS[(i / 2) % STADIUMS.length].city,
            date: roundLabel[next] ?? next,
          });
        }
      }
    }
  }

  // Clear suspensions
  for (const playerId of Object.keys(newState.playerCards)) {
    const card = newState.playerCards[Number(playerId)];
    if (card.suspended && !card.red) {
      card.suspended = false;
      card.yellow = 0;
    }
  }

  // Reduce injuries
  for (const playerId of Object.keys(newState.playerInjuries)) {
    newState.playerInjuries[Number(playerId)]--;
    if (newState.playerInjuries[Number(playerId)] <= 0) {
      delete newState.playerInjuries[Number(playerId)];
    }
  }

  return newState;
}

export function simulateNonPlayerKnockoutMatches(state: TournamentState): TournamentState {
  const newState = { ...state };
  const roundMatches = newState.matches.filter(m =>
    m.round === state.currentRound &&
    !newState.completedMatches.includes(m.id) &&
    m.homeTeam !== state.playerTeamId &&
    m.awayTeam !== state.playerTeamId
  );

  for (const match of roundMatches) {
    simulateAIMatch(newState, match);
  }

  return newState;
}

// Simulate remaining tournament when player is eliminated
export function simulateRemainingTournament(state: TournamentState): TournamentState {
  const newState = { ...state };

  const roundOrder: TournamentRound[] = ['round16', 'quarter', 'semi', 'final'];
  let currentIdx = roundOrder.indexOf(newState.currentRound);
  if (currentIdx < 0) return newState;

  // Simulate any remaining matches in current round
  const remainingCurrent = newState.matches.filter(m =>
    m.round === newState.currentRound && !newState.completedMatches.includes(m.id)
  );
  for (const match of remainingCurrent) {
    simulateAIMatch(newState, match);
  }

  // Generate and simulate next rounds
  while (currentIdx < roundOrder.length - 1) {
    const tempState = generateKnockoutRound(newState);
    Object.assign(newState, tempState);
    currentIdx++;

    const roundMatches = newState.matches.filter(m =>
      m.round === newState.currentRound && !newState.completedMatches.includes(m.id)
    );
    for (const match of roundMatches) {
      simulateAIMatch(newState, match);
    }
  }

  return newState;
}

export function getRoundName(round: TournamentRound): string {
  const names: Record<TournamentRound, string> = {
    group: 'Gruppenphase',
    round16: 'Achtelfinale',
    quarter: 'Viertelfinale',
    semi: 'Halbfinale',
    third_place: 'Spiel um Platz 3',
    final: 'Finale',
  };
  return names[round];
}

// Generate a headline based on the match result
export function generateHeadline(
  state: TournamentState,
  result: import('../types').MatchResult,
  matchId: string
): PostMatchHeadline {
  const match = state.matches.find(m => m.id === matchId);
  if (!match) return { headline: 'Spiel beendet', subline: '', mood: 'neutral' };

  const playerIsHome = match.homeTeam === state.playerTeamId;
  const playerGoals = playerIsHome ? result.homeGoals : result.awayGoals;
  const opponentGoals = playerIsHome ? result.awayGoals : result.homeGoals;
  const opponentId = playerIsHome ? match.awayTeam : match.homeTeam;
  const opponent = getTeamById(opponentId);
  const opponentName = opponent?.name ?? 'Gegner';

  let playerWon = playerGoals > opponentGoals;
  let playerDrew = playerGoals === opponentGoals && !result.penalties;

  if (result.penalties) {
    const playerPenGoals = (playerIsHome ? result.penalties.home : result.penalties.away).filter(Boolean).length;
    const opponentPenGoals = (playerIsHome ? result.penalties.away : result.penalties.home).filter(Boolean).length;
    playerWon = playerPenGoals > opponentPenGoals;
  }

  // Find scorers
  const playerTeamSide: 'home' | 'away' = playerIsHome ? 'home' : 'away';
  const scorers = result.events
    .filter(e => e.type === 'goal' && e.team === playerTeamSide && e.player)
    .map(e => e.player!);

  const topScorer = scorers.length > 0 ? scorers[0] : null;
  const goalDiff = playerGoals - opponentGoals;
  const isRout = goalDiff >= 3;
  const isCloseWin = playerWon && goalDiff === 1;
  const isEmbarrassment = !playerWon && !playerDrew && goalDiff <= -3;
  const isCleanSheet = playerWon && opponentGoals === 0;

  if (playerWon) {
    if (isRout && isCleanSheet) {
      return {
        headline: `Gala! ${playerGoals}:0 gegen ${opponentName}!`,
        subline: topScorer ? `${topScorer} überragend!` : 'Was für eine Leistung!',
        mood: 'great',
      };
    }
    if (isRout) {
      return {
        headline: `Kantersieg! ${playerGoals}:${opponentGoals} gegen ${opponentName}`,
        subline: topScorer ? `${topScorer} trifft und glänzt` : 'Dominante Vorstellung!',
        mood: 'great',
      };
    }
    if (result.penalties) {
      return {
        headline: `Nervenkrimi! Sieg im Elfmeterschießen gegen ${opponentName}`,
        subline: 'Was für ein Drama!',
        mood: 'good',
      };
    }
    if (isCloseWin) {
      return {
        headline: `Zittersieg! ${playerGoals}:${opponentGoals} gegen ${opponentName}`,
        subline: topScorer ? `${topScorer} erlöst das Team` : 'Eng, aber drei Punkte!',
        mood: 'good',
      };
    }
    return {
      headline: `Souverän! ${playerGoals}:${opponentGoals} gegen ${opponentName}`,
      subline: topScorer ? `${topScorer} trifft zum Sieg` : 'Verdienter Erfolg',
      mood: 'good',
    };
  }

  if (playerDrew) {
    return {
      headline: `Remis! ${playerGoals}:${opponentGoals} gegen ${opponentName}`,
      subline: playerGoals === 0 ? 'Keine Tore, keine Höhepunkte...' : 'Punkt gerettet, mehr nicht.',
      mood: 'neutral',
    };
  }

  // Loss
  if (result.penalties) {
    return {
      headline: `Aus im Elfmeterschießen gegen ${opponentName}!`,
      subline: 'So nah und doch so fern...',
      mood: 'bad',
    };
  }
  if (isEmbarrassment) {
    return {
      headline: `Blamage! ${playerGoals}:${opponentGoals} gegen ${opponentName}`,
      subline: 'Ein Abend zum Vergessen.',
      mood: 'terrible',
    };
  }
  return {
    headline: `Niederlage! ${playerGoals}:${opponentGoals} gegen ${opponentName}`,
    subline: 'Nicht unser Tag.',
    mood: 'bad',
  };
}
