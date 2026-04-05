// WM 2006 Manager — Core Types

export type Position = 'GK' | 'CB' | 'LB' | 'RB' | 'CDM' | 'CM' | 'LM' | 'RM' | 'CAM' | 'LW' | 'RW' | 'ST';

export type PositionGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

export const POSITION_GROUPS: Record<Position, PositionGroup> = {
  GK: 'GK',
  CB: 'DEF', LB: 'DEF', RB: 'DEF',
  CDM: 'MID', CM: 'MID', LM: 'MID', RM: 'MID', CAM: 'MID',
  LW: 'FWD', RW: 'FWD', ST: 'FWD',
};

export interface Player {
  id: number;
  name: string;
  number: number;
  position: Position;
  altPositions?: Position[];
  rating: number; // 1-99 overall
  penalty: number; // 1-99 penalty skill
  freeKick: number; // 1-99
  speed: number; // 1-99
  stamina: number; // 1-99
  captain?: boolean;
  age: number;
  club: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  flag: string; // emoji flag
  group: GroupLetter;
  confederation: string;
  coach: string;
  players: Player[];
  fifaRanking: number;
}

export type GroupLetter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';

export interface Group {
  letter: GroupLetter;
  teams: string[]; // team ids
}

export type Formation = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '4-5-1' | '4-1-4-1' | '3-4-3' | '5-3-2' | '5-4-1';

export interface FormationSlot {
  position: Position;
  x: number; // 0-100 percentage on pitch
  y: number; // 0-100 percentage on pitch
}

export interface Lineup {
  formation: Formation;
  starters: (Player | null)[]; // 11 slots
  subs: Player[];
  penaltyOrder: Player[];
  captain: Player | null;
}

// ============ TAKTIK ============
export type Tactic = 'offensive' | 'balanced' | 'defensive' | 'counter';

export interface TacticModifiers {
  attackBonus: number;
  defenseBonus: number;
  midfieldBonus: number;
  goalChanceMod: number;     // multiplier for goal scoring chances
  concedeMod: number;        // multiplier for conceding chances
  label: string;
  description: string;
}

export const TACTIC_SETTINGS: Record<Tactic, TacticModifiers> = {
  offensive: {
    attackBonus: 1.2, defenseBonus: 0.85, midfieldBonus: 1.05,
    goalChanceMod: 1.3, concedeMod: 1.2,
    label: 'Offensiv', description: 'Volle Attacke! Mehr Tore, aber auch verwundbarer.',
  },
  balanced: {
    attackBonus: 1.0, defenseBonus: 1.0, midfieldBonus: 1.0,
    goalChanceMod: 1.0, concedeMod: 1.0,
    label: 'Ausgeglichen', description: 'Solide in allen Bereichen.',
  },
  defensive: {
    attackBonus: 0.8, defenseBonus: 1.2, midfieldBonus: 0.95,
    goalChanceMod: 0.75, concedeMod: 0.7,
    label: 'Defensiv', description: 'Mauer stehen. Wenig Chancen, aber schwer zu knacken.',
  },
  counter: {
    attackBonus: 1.1, defenseBonus: 1.05, midfieldBonus: 0.9,
    goalChanceMod: 0.9, concedeMod: 0.85,
    label: 'Konter', description: 'Lauern und blitzschnell umschalten. Effektiv gegen starke Gegner.',
  },
};

// ============ MATCH EVENTS ============
export type MatchEventType =
  | 'kickoff'
  | 'goal'
  | 'own_goal'
  | 'penalty_goal'
  | 'penalty_miss'
  | 'shot'
  | 'shot_saved'
  | 'corner'
  | 'free_kick'
  | 'foul'
  | 'yellow_card'
  | 'red_card'
  | 'second_yellow'
  | 'injury'
  | 'substitution'
  | 'offside'
  | 'chance'
  | 'half_time'
  | 'full_time'
  | 'extra_time_start'
  | 'extra_time_half'
  | 'penalties_start'
  | 'penalty_shootout'
  | 'final_whistle'
  | 'tactic_change';

export interface MatchEvent {
  minute: number;
  type: MatchEventType;
  team: 'home' | 'away';
  player?: string;
  assistPlayer?: string;
  description: string;
}

export interface MatchResult {
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  homeLineup: Lineup;
  awayLineup: Lineup;
  penalties?: { home: boolean[]; away: boolean[] };
  extraTime: boolean;
  playerSubstitutions?: Substitution[];
}

export interface Substitution {
  minute: number;
  playerOut: Player;
  playerIn: Player;
}

export interface Match {
  id: string;
  round: TournamentRound;
  group?: GroupLetter;
  homeTeam: string;
  awayTeam: string;
  stadium: string;
  city: string;
  date: string;
  result?: MatchResult;
}

export type TournamentRound = 'group' | 'round16' | 'quarter' | 'semi' | 'third_place' | 'final';

export interface GroupStanding {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
}

// ============ PLAYER FORM & MORALE ============
export interface PlayerTournamentStats {
  goals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  appearances: number;
  form: number; // -2 to +2, affects performance
}

export interface TournamentState {
  playerTeamId: string;
  currentRound: TournamentRound;
  currentMatchIndex: number;
  groupStandings: Record<GroupLetter, GroupStanding[]>;
  matches: Match[];
  completedMatches: string[];
  playerCards: Record<number, { yellow: number; red: boolean; suspended: boolean }>;
  playerInjuries: Record<number, number>; // playerId -> matches out
  isEliminated: boolean;
  morale: number; // 0-100, starts at 50
  playerStats: Record<number, PlayerTournamentStats>;
  playerFitness: Record<number, number>; // playerId -> 0-100, starts at 100
}

export interface Stadium {
  name: string;
  city: string;
  capacity: number;
}

export type Difficulty = 'easy' | 'normal' | 'hard';

export type GamePhase = 'menu' | 'team_select' | 'squad_overview' | 'lineup' | 'pre_match' | 'match' | 'post_match' | 'tournament_table' | 'eliminated' | 'champion';

// ============ PRESS CONFERENCE ============
export type PressContext = 'big_win' | 'close_win' | 'draw' | 'loss' | 'big_loss' | 'penalty_win' | 'penalty_loss';

export interface PressAnswer {
  text: string;
  moraleEffect: number;
  responseText: string;
}

export interface PressQuestion {
  question: string;
  context: PressContext[];
  answers: PressAnswer[];
}

// ============ HEADLINES ============
export interface PostMatchHeadline {
  headline: string;
  subline: string;
  mood: 'great' | 'good' | 'neutral' | 'bad' | 'terrible';
}
