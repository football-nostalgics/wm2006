import { Player, Lineup, MatchEvent, MatchResult, Position, POSITION_GROUPS, FormationSlot, Difficulty, Tactic, TACTIC_SETTINGS, PlayerTournamentStats } from '../types';
import { FORMATIONS } from '../data/formations';

// ============ DIFFICULTY SETTINGS ============
interface DifficultySettings {
  playerAttackBonus: number;
  playerDefenseBonus: number;
  aiAttackBonus: number;
  aiDefenseBonus: number;
}

const DIFFICULTY_SETTINGS: Record<Difficulty, DifficultySettings> = {
  easy: { playerAttackBonus: 1.15, playerDefenseBonus: 1.1, aiAttackBonus: 0.85, aiDefenseBonus: 0.9 },
  normal: { playerAttackBonus: 1.0, playerDefenseBonus: 1.0, aiAttackBonus: 1.0, aiDefenseBonus: 1.0 },
  hard: { playerAttackBonus: 0.9, playerDefenseBonus: 0.9, aiAttackBonus: 1.1, aiDefenseBonus: 1.1 },
};

// ============ POSITION FIT ============
// How well can a player with position X play in slot Y?
// Read as: POSITION_COMPATIBILITY[slotPosition][playerPosition]
// e.g. POSITION_COMPATIBILITY['LM']['CAM'] = 0.82 means a CAM playing LM gets 82% fit
const POSITION_COMPATIBILITY: Record<string, Record<string, number>> = {
  GK: { GK: 1.0 },
  CB: { CB: 1.0, RB: 0.75, LB: 0.75, CDM: 0.6 },
  RB: { RB: 1.0, CB: 0.7, RM: 0.7, LB: 0.75, CDM: 0.55 },
  LB: { LB: 1.0, CB: 0.7, LM: 0.7, RB: 0.75, CDM: 0.55 },
  CDM: { CDM: 1.0, CM: 0.88, CB: 0.6, CAM: 0.6 },
  CM: { CM: 1.0, CDM: 0.85, CAM: 0.85, LM: 0.75, RM: 0.75 },
  LM: { LM: 1.0, LW: 0.9, RM: 0.75, CM: 0.75, CAM: 0.82, LB: 0.5 },
  RM: { RM: 1.0, RW: 0.9, LM: 0.75, CM: 0.75, CAM: 0.82, RB: 0.5 },
  CAM: { CAM: 1.0, CM: 0.85, LW: 0.78, RW: 0.78, LM: 0.78, RM: 0.78, ST: 0.65 },
  LW: { LW: 1.0, LM: 0.88, ST: 0.7, RW: 0.75, CAM: 0.72 },
  RW: { RW: 1.0, RM: 0.88, ST: 0.7, LW: 0.75, CAM: 0.72 },
  ST: { ST: 1.0, CAM: 0.6, LW: 0.6, RW: 0.6, CF: 0.95 },
};

function getPositionFit(player: Player, slotPosition: Position): number {
  // GK mismatch is always catastrophic
  if (slotPosition === 'GK' && player.position !== 'GK') return 0.05;
  if (player.position === 'GK' && slotPosition !== 'GK') return 0.05;

  const compat = POSITION_COMPATIBILITY[slotPosition];
  if (!compat) return 0.1;

  let rawFit = compat[player.position] ?? 0.15;

  if (player.altPositions) {
    for (const alt of player.altPositions) {
      const altFit = compat[alt] ?? 0.15;
      // altPositions give a strong boost — treated as near-native
      const boostedAltFit = Math.min(1.0, altFit * 1.1);
      if (boostedAltFit > rawFit) rawFit = boostedAltFit;
    }
  }

  // Soften the curve: small mismatches should barely matter
  // rawFit 1.0 → 1.0, 0.85 → 0.955, 0.75 → 0.925, 0.5 → 0.85, 0.15 → 0.745
  const softFit = 0.7 + rawFit * 0.3;

  return softFit;
}

// ============ TEAM STRENGTH CALCULATION ============

interface TeamStrength {
  overall: number;
  attack: number;
  midfield: number;
  defense: number;
  goalkeeping: number;
  fitness: number;
  chemistry: number;
}

export function calculateTeamStrength(lineup: Lineup, slots: FormationSlot[], playerStats?: Record<number, PlayerTournamentStats>, morale?: number, playerFitness?: Record<number, number>): TeamStrength {
  const starters = lineup.starters.filter(Boolean) as Player[];
  if (starters.length < 11) {
    return { overall: 10, attack: 10, midfield: 10, defense: 10, goalkeeping: 10, fitness: 0.1, chemistry: 0.1 };
  }

  let totalRating = 0;
  let totalFit = 0;
  let attackRating = 0, attackCount = 0;
  let midfieldRating = 0, midfieldCount = 0;
  let defenseRating = 0, defenseCount = 0;
  let gkRating = 0;

  for (let i = 0; i < 11; i++) {
    const player = starters[i];
    const slot = slots[i];
    const fit = getPositionFit(player, slot.position);

    // Apply player form bonus
    let formBonus = 1.0;
    if (playerStats && playerStats[player.id]) {
      const form = playerStats[player.id].form;
      formBonus = 1.0 + form * 0.03; // -6% to +6%
    }

    // Apply fitness modifier: 100% fitness = 1.0, 0% fitness = 0.7
    const fitness_val = playerFitness?.[player.id] ?? 100;
    const fitnessMod = 0.7 + (fitness_val / 100) * 0.3;

    const effectiveRating = player.rating * fit * formBonus * fitnessMod;

    totalRating += effectiveRating;
    totalFit += fit;

    const group = POSITION_GROUPS[slot.position];
    switch (group) {
      case 'GK': gkRating = effectiveRating; break;
      case 'DEF': defenseRating += effectiveRating; defenseCount++; break;
      case 'MID': midfieldRating += effectiveRating; midfieldCount++; break;
      case 'FWD': attackRating += effectiveRating; attackCount++; break;
    }
  }

  const fitness = totalFit / 11;
  const goodFits = starters.filter((p, i) => getPositionFit(p, slots[i].position) >= 0.75).length;
  const chemistry = Math.min(1, goodFits / 9);

  // Morale modifier: 50 = neutral, 0 = -10%, 100 = +10%
  const moraleMod = morale !== undefined ? 1.0 + (morale - 50) / 500 : 1.0;

  return {
    overall: (totalRating / 11) * (0.7 + 0.3 * chemistry) * moraleMod,
    attack: (attackCount > 0 ? attackRating / attackCount : 30) * moraleMod,
    midfield: (midfieldCount > 0 ? midfieldRating / midfieldCount : 30) * moraleMod,
    defense: (defenseCount > 0 ? defenseRating / defenseCount : 30) * moraleMod,
    goalkeeping: gkRating * moraleMod,
    fitness,
    chemistry,
  };
}

// ============ MATCH SIMULATION ============

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function weightedRandom(weight: number): boolean {
  return Math.random() < weight;
}

interface SimContext {
  homeStrength: TeamStrength;
  awayStrength: TeamStrength;
  homeLineup: Lineup;
  awayLineup: Lineup;
  homeSlots: FormationSlot[];
  awaySlots: FormationSlot[];
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  homeCards: Map<number, number>;
  awayCards: Map<number, number>;
  homeRedCards: Set<number>;
  awayRedCards: Set<number>;
  isExtraTime: boolean;
  homeTactic: Tactic;
  awayTactic: Tactic;
}

function getAttackers(lineup: Lineup, slots: FormationSlot[]): Player[] {
  return lineup.starters
    .filter((p, i) => p && ['FWD', 'MID'].includes(POSITION_GROUPS[slots[i].position]))
    .filter(Boolean) as Player[];
}

function getDefenders(lineup: Lineup, slots: FormationSlot[]): Player[] {
  return lineup.starters
    .filter((p, i) => p && ['DEF', 'GK'].includes(POSITION_GROUPS[slots[i].position]))
    .filter(Boolean) as Player[];
}

function getMidfielders(lineup: Lineup, slots: FormationSlot[]): Player[] {
  return lineup.starters
    .filter((p, i) => p && POSITION_GROUPS[slots[i].position] === 'MID')
    .filter(Boolean) as Player[];
}

function getGoalkeeper(lineup: Lineup): Player | undefined {
  return lineup.starters.find(p => p && p.position === 'GK') as Player | undefined;
}

function generateEvent(ctx: SimContext, minute: number): MatchEvent | null {
  const { homeStrength, awayStrength } = ctx;

  const homeTacMod = TACTIC_SETTINGS[ctx.homeTactic];
  const awayTacMod = TACTIC_SETTINGS[ctx.awayTactic];

  // Who attacks? Weighted by midfield + attack strength, modified by tactic
  const homeAttackPower = (homeStrength.attack * homeTacMod.attackBonus) * 0.6 + (homeStrength.midfield * homeTacMod.midfieldBonus) * 0.4;
  const awayAttackPower = (awayStrength.attack * awayTacMod.attackBonus) * 0.6 + (awayStrength.midfield * awayTacMod.midfieldBonus) * 0.4;
  const homeChance = homeAttackPower / (homeAttackPower + awayAttackPower);
  const isHomeAttacking = weightedRandom(homeChance);

  const attackTeam = isHomeAttacking ? 'home' : 'away';
  const defendTeam = isHomeAttacking ? 'away' : 'home';
  const attLineup = isHomeAttacking ? ctx.homeLineup : ctx.awayLineup;
  const defLineup = isHomeAttacking ? ctx.awayLineup : ctx.homeLineup;
  const attSlots = isHomeAttacking ? ctx.homeSlots : ctx.awaySlots;
  const defSlots = isHomeAttacking ? ctx.awaySlots : ctx.homeSlots;
  const attStrength = isHomeAttacking ? homeStrength : awayStrength;
  const defStrength = isHomeAttacking ? awayStrength : homeStrength;
  const attTactic = isHomeAttacking ? homeTacMod : awayTacMod;
  const defTactic = isHomeAttacking ? awayTacMod : homeTacMod;

  const attackers = getAttackers(attLineup, attSlots);
  const defenders = getDefenders(defLineup, defSlots);
  const midfielders = getMidfielders(attLineup, attSlots);
  const defGK = getGoalkeeper(defLineup);

  if (attackers.length === 0) return null;

  const eventRoll = Math.random();

  // Foul / Card (10%)
  if (eventRoll < 0.10) {
    const fouler = pick([...getDefenders(defLineup, defSlots), ...getMidfielders(defLineup, defSlots)].filter(p => p));
    if (!fouler) return null;

    const cardRoll = Math.random();
    const cards = isHomeAttacking ? ctx.awayCards : ctx.homeCards;
    const reds = isHomeAttacking ? ctx.awayRedCards : ctx.homeRedCards;

    if (reds.has(fouler.id)) return null;

    if (cardRoll < 0.03) {
      reds.add(fouler.id);
      return { minute, type: 'red_card', team: defendTeam, player: fouler.name, description: `🟥 Rote Karte! ${fouler.name} fliegt vom Platz!` };
    } else if (cardRoll < 0.18) {
      const currentYellows = cards.get(fouler.id) ?? 0;
      cards.set(fouler.id, currentYellows + 1);
      if (currentYellows >= 1) {
        reds.add(fouler.id);
        return { minute, type: 'second_yellow', team: defendTeam, player: fouler.name, description: `🟨🟥 Gelb-Rot! ${fouler.name} sieht die zweite Gelbe und muss runter!` };
      }
      return { minute, type: 'yellow_card', team: defendTeam, player: fouler.name, description: `🟨 Gelbe Karte für ${fouler.name}` };
    } else {
      const fouledPlayer = pick(attackers);
      return { minute, type: 'foul', team: defendTeam, player: fouler.name, description: `Foul von ${fouler.name} an ${fouledPlayer.name}` };
    }
  }

  // Corner (7%)
  if (eventRoll < 0.17) {
    const taker = pick(attackers);
    return { minute, type: 'corner', team: attackTeam, player: taker.name, description: `Ecke für ${attackTeam === 'home' ? 'das Heimteam' : 'die Gäste'}, getreten von ${taker.name}` };
  }

  // Offside (3%)
  if (eventRoll < 0.20) {
    const offsidePlayer = pick(attackers.filter(p => POSITION_GROUPS[p.position] === 'FWD' || p.position === 'CAM'));
    if (offsidePlayer) {
      return { minute, type: 'offside', team: attackTeam, player: offsidePlayer.name, description: `Abseits! ${offsidePlayer.name} steht im Abseits` };
    }
  }

  // Chance / Shot / Goal (65% of events)
  if (eventRoll < 0.85) {
    const shooter = pick(attackers);
    const assist = pick([...attackers, ...midfielders].filter(p => p && p.id !== shooter.id));

    const attackQuality = (shooter.rating * 0.7 + attStrength.attack * 0.3) / 100;
    const defenseQuality = (defStrength.defense * defTactic.defenseBonus * 0.5 + defStrength.goalkeeping * 0.5) / 100;
    const qualityGap = attackQuality - defenseQuality;
    // Tactic modifies goal chance
    const goalChance = Math.max(0.02, (0.08 + qualityGap * 0.5) * attTactic.goalChanceMod);

    const shotRoll = Math.random();

    if (shotRoll < goalChance) {
      if (attackTeam === 'home') ctx.homeGoals++;
      else ctx.awayGoals++;

      const descriptions = [
        `⚽ TOOOOR! ${shooter.name} trifft!${assist ? ` Vorlage von ${assist.name}!` : ''}`,
        `⚽ TOOOOR! ${shooter.name} netzt ein!${assist ? ` Perfekter Pass von ${assist.name}!` : ''}`,
        `⚽ TOOOOR! Traumtor von ${shooter.name}!${assist ? ` Eingeleitet von ${assist.name}!` : ''}`,
        `⚽ TOOOOR! ${shooter.name} lässt ${defGK?.name ?? 'dem Torwart'} keine Chance!`,
      ];
      return {
        minute, type: 'goal', team: attackTeam, player: shooter.name,
        assistPlayer: assist?.name,
        description: pick(descriptions),
      };
    } else if (shotRoll < goalChance + 0.15) {
      return {
        minute, type: 'shot_saved', team: attackTeam, player: shooter.name,
        description: `${shooter.name} zieht ab — ${defGK?.name ?? 'der Torwart'} pariert!`,
      };
    } else if (shotRoll < goalChance + 0.30) {
      return {
        minute, type: 'shot', team: attackTeam, player: shooter.name,
        description: `${shooter.name} schießt — knapp vorbei!`,
      };
    } else {
      return {
        minute, type: 'chance', team: attackTeam, player: shooter.name,
        description: `Gute Chance! ${shooter.name} kommt zum Abschluss, aber die Abwehr klärt`,
      };
    }
  }

  // Free kick (remaining ~15%)
  const fkTaker = [...attackers, ...midfielders].sort((a, b) => b.freeKick - a.freeKick)[0];
  if (fkTaker) {
    const fkGoalChance = Math.max(0, (fkTaker.freeKick - 70) / 100) * 0.07 * 0.15;
    if (Math.random() < fkGoalChance) {
      if (attackTeam === 'home') ctx.homeGoals++;
      else ctx.awayGoals++;
      return {
        minute, type: 'goal', team: attackTeam, player: fkTaker.name,
        description: `⚽ TOOOOR! ${fkTaker.name} verwandelt den Freistoß direkt! Was für ein Schuss!`,
      };
    }
    return {
      minute, type: 'free_kick', team: attackTeam, player: fkTaker.name,
      description: `Freistoß ${fkTaker.name} — ${defGK?.name ?? 'der Torwart'} ist zur Stelle`,
    };
  }

  return null;
}

function simulatePenaltyShootout(
  homePenaltyOrder: Player[],
  awayPenaltyOrder: Player[],
  homeGK: Player | undefined,
  awayGK: Player | undefined
): { home: boolean[]; away: boolean[]; events: MatchEvent[] } {
  const homeResults: boolean[] = [];
  const awayResults: boolean[] = [];
  const events: MatchEvent[] = [];

  events.push({ minute: 120, type: 'penalties_start', team: 'home', description: '🏆 ELFMETERSCHIESSEN!' });

  const maxRounds = 10;
  for (let round = 0; round < maxRounds; round++) {
    const homeShooter = homePenaltyOrder[round % homePenaltyOrder.length];
    const awayShooter = awayPenaltyOrder[round % awayPenaltyOrder.length];

    const homeScore = Math.random() < (homeShooter.penalty / 100) * 0.85 - (awayGK?.penalty ?? 50) / 100 * 0.15 + 0.15;
    homeResults.push(homeScore);
    events.push({
      minute: 120,
      type: homeScore ? 'penalty_goal' : 'penalty_miss',
      team: 'home',
      player: homeShooter.name,
      description: homeScore
        ? `⚽ ${homeShooter.name} verwandelt! ${homeResults.filter(Boolean).length}:${awayResults.filter(Boolean).length}`
        : `❌ ${homeShooter.name} verschießt! ${awayGK?.name ?? 'Der Torwart'} hält!`,
    });

    if (round >= 4) {
      const homeLeft = maxRounds - round;
      const homeScored = homeResults.filter(Boolean).length;
      const awayScored = awayResults.filter(Boolean).length;
      if (awayScored > homeScored + homeLeft) break;
    }

    const awayScore = Math.random() < (awayShooter.penalty / 100) * 0.85 - (homeGK?.penalty ?? 50) / 100 * 0.15 + 0.15;
    awayResults.push(awayScore);
    events.push({
      minute: 120,
      type: awayScore ? 'penalty_goal' : 'penalty_miss',
      team: 'away',
      player: awayShooter.name,
      description: awayScore
        ? `⚽ ${awayShooter.name} verwandelt! ${homeResults.filter(Boolean).length}:${awayResults.filter(Boolean).length}`
        : `❌ ${awayShooter.name} verschießt! ${homeGK?.name ?? 'Der Torwart'} hält!`,
    });

    const homeScoredTotal = homeResults.filter(Boolean).length;
    const awayScoredTotal = awayResults.filter(Boolean).length;
    if (round >= 4 && homeScoredTotal !== awayScoredTotal) break;
  }

  return { home: homeResults, away: awayResults, events };
}

export interface SimulateMatchOptions {
  difficulty?: Difficulty;
  playerIsHome?: boolean;
  playerTactic?: Tactic;
  aiTactic?: Tactic;
  morale?: number;
  playerStats?: Record<number, PlayerTournamentStats>;
  playerFitness?: Record<number, number>;
}

export function simulateMatch(
  homeLineup: Lineup,
  awayLineup: Lineup,
  isKnockout: boolean = false,
  options: SimulateMatchOptions = {}
): MatchResult {
  const {
    difficulty = 'normal',
    playerIsHome = true,
    playerTactic = 'balanced',
    aiTactic = 'balanced',
    morale,
    playerStats,
    playerFitness,
  } = options;

  const homeSlots = FORMATIONS[homeLineup.formation];
  const awaySlots = FORMATIONS[awayLineup.formation];

  const rawHome = calculateTeamStrength(
    homeLineup, homeSlots,
    playerIsHome ? playerStats : undefined,
    playerIsHome ? morale : undefined,
    playerIsHome ? playerFitness : undefined
  );
  const rawAway = calculateTeamStrength(
    awayLineup, awaySlots,
    !playerIsHome ? playerStats : undefined,
    !playerIsHome ? morale : undefined,
    !playerIsHome ? playerFitness : undefined
  );

  // Apply difficulty modifiers
  const diff = DIFFICULTY_SETTINGS[difficulty];
  const homeAtkMod = playerIsHome ? diff.playerAttackBonus : diff.aiAttackBonus;
  const homeDefMod = playerIsHome ? diff.playerDefenseBonus : diff.aiDefenseBonus;
  const awayAtkMod = playerIsHome ? diff.aiAttackBonus : diff.playerAttackBonus;
  const awayDefMod = playerIsHome ? diff.aiDefenseBonus : diff.playerDefenseBonus;

  const homeStrength: TeamStrength = {
    ...rawHome,
    attack: rawHome.attack * homeAtkMod,
    midfield: rawHome.midfield * ((homeAtkMod + homeDefMod) / 2),
    defense: rawHome.defense * homeDefMod,
    goalkeeping: rawHome.goalkeeping * homeDefMod,
    overall: rawHome.overall * ((homeAtkMod + homeDefMod) / 2),
  };
  const awayStrength: TeamStrength = {
    ...rawAway,
    attack: rawAway.attack * awayAtkMod,
    midfield: rawAway.midfield * ((awayAtkMod + awayDefMod) / 2),
    defense: rawAway.defense * awayDefMod,
    goalkeeping: rawAway.goalkeeping * awayDefMod,
    overall: rawAway.overall * ((awayAtkMod + awayDefMod) / 2),
  };

  const ctx: SimContext = {
    homeStrength,
    awayStrength,
    homeLineup,
    awayLineup,
    homeSlots,
    awaySlots,
    homeGoals: 0,
    awayGoals: 0,
    events: [],
    homeCards: new Map(),
    awayCards: new Map(),
    homeRedCards: new Set(),
    awayRedCards: new Set(),
    isExtraTime: false,
    homeTactic: playerIsHome ? playerTactic : aiTactic,
    awayTactic: playerIsHome ? aiTactic : playerTactic,
  };

  // Kickoff
  ctx.events.push({ minute: 1, type: 'kickoff', team: 'home', description: '🏟️ Anpfiff! Das Spiel beginnt!' });

  // First half
  const eventsFirstHalf = 7 + Math.floor(Math.random() * 4);
  for (let i = 0; i < eventsFirstHalf; i++) {
    const minute = Math.floor(1 + (i / eventsFirstHalf) * 44) + Math.floor(Math.random() * 3);
    const event = generateEvent(ctx, Math.min(minute, 45));
    if (event) ctx.events.push(event);
  }

  const injuryTime1 = Math.floor(Math.random() * 3) + 1;
  const etEvent1 = generateEvent(ctx, 45);
  if (etEvent1) {
    etEvent1.description = `(45+${injuryTime1}') ${etEvent1.description}`;
    ctx.events.push(etEvent1);
  }

  ctx.events.push({ minute: 45, type: 'half_time', team: 'home', description: `⏱️ Halbzeit! ${ctx.homeGoals}:${ctx.awayGoals}` });

  // Second half
  const eventsSecondHalf = 7 + Math.floor(Math.random() * 4);
  for (let i = 0; i < eventsSecondHalf; i++) {
    const minute = Math.floor(46 + (i / eventsSecondHalf) * 44) + Math.floor(Math.random() * 3);
    const event = generateEvent(ctx, Math.min(minute, 90));
    if (event) ctx.events.push(event);
  }

  const injuryTime2 = Math.floor(Math.random() * 4) + 1;
  const etEvent2 = generateEvent(ctx, 90);
  if (etEvent2) {
    etEvent2.description = `(90+${injuryTime2}') ${etEvent2.description}`;
    ctx.events.push(etEvent2);
  }

  let extraTime = false;
  let penalties: { home: boolean[]; away: boolean[] } | undefined;

  if (isKnockout && ctx.homeGoals === ctx.awayGoals) {
    extraTime = true;
    ctx.isExtraTime = true;
    ctx.events.push({ minute: 90, type: 'extra_time_start', team: 'home', description: '⏱️ Verlängerung! 2x 15 Minuten!' });

    const etFirstHalf = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < etFirstHalf; i++) {
      const minute = 91 + Math.floor((i / etFirstHalf) * 14);
      const event = generateEvent(ctx, minute);
      if (event) ctx.events.push(event);
    }
    ctx.events.push({ minute: 105, type: 'extra_time_half', team: 'home', description: `⏱️ Halbzeit der Verlängerung. ${ctx.homeGoals}:${ctx.awayGoals}` });

    const etSecondHalf = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < etSecondHalf; i++) {
      const minute = 106 + Math.floor((i / etSecondHalf) * 14);
      const event = generateEvent(ctx, minute);
      if (event) ctx.events.push(event);
    }

    if (ctx.homeGoals === ctx.awayGoals) {
      const homeGK = getGoalkeeper(homeLineup);
      const awayGK = getGoalkeeper(awayLineup);

      const homePenaltyOrder = homeLineup.penaltyOrder.length >= 5
        ? homeLineup.penaltyOrder
        : (homeLineup.starters.filter(Boolean) as Player[]).sort((a, b) => b.penalty - a.penalty).slice(0, 5);
      const awayPenaltyOrder = awayLineup.penaltyOrder.length >= 5
        ? awayLineup.penaltyOrder
        : (awayLineup.starters.filter(Boolean) as Player[]).sort((a, b) => b.penalty - a.penalty).slice(0, 5);

      const penaltyResult = simulatePenaltyShootout(homePenaltyOrder, awayPenaltyOrder, homeGK, awayGK);
      ctx.events.push(...penaltyResult.events);
      penalties = { home: penaltyResult.home, away: penaltyResult.away };
    }
  }

  let finalDesc = `🏁 Abpfiff! Endstand: ${ctx.homeGoals}:${ctx.awayGoals}`;
  if (penalties) {
    const homePenGoals = penalties.home.filter(Boolean).length;
    const awayPenGoals = penalties.away.filter(Boolean).length;
    finalDesc = `🏁 Ende! ${ctx.homeGoals}:${ctx.awayGoals} (${homePenGoals}:${awayPenGoals} i.E.)`;
  }
  ctx.events.push({ minute: extraTime ? 120 : 90, type: 'final_whistle', team: 'home', description: finalDesc });

  return {
    homeGoals: ctx.homeGoals,
    awayGoals: ctx.awayGoals,
    events: ctx.events,
    homeLineup,
    awayLineup,
    penalties,
    extraTime,
  };
}

// AI lineup generator
export function generateAILineup(players: Player[], preferredFormation?: string): Lineup {
  const formation = (preferredFormation as any) ?? '4-4-2';
  const slots = FORMATIONS[formation as keyof typeof FORMATIONS] ?? FORMATIONS['4-4-2'];

  const available = [...players];
  const starters: (Player | null)[] = new Array(11).fill(null);

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    let bestPlayer: Player | null = null;
    let bestFit = -1;

    for (const player of available) {
      if (starters.includes(player)) continue;
      const fit = getPositionFit(player, slot.position);
      const score = fit * player.rating;
      if (score > bestFit) {
        bestFit = score;
        bestPlayer = player;
      }
    }

    if (bestPlayer) {
      starters[i] = bestPlayer;
    }
  }

  const subs = available.filter(p => !starters.includes(p));
  const captain = starters.find(p => p?.captain) ?? starters.filter(Boolean).sort((a, b) => (b?.rating ?? 0) - (a?.rating ?? 0))[0];
  const penaltyOrder = (starters.filter(Boolean) as Player[])
    .sort((a, b) => b.penalty - a.penalty)
    .slice(0, 5);

  return {
    formation: formation as any,
    starters,
    subs,
    penaltyOrder,
    captain: captain ?? null,
  };
}
