import { Group, GroupLetter, Stadium } from '../types';

export const GROUPS: Record<GroupLetter, Group> = {
  A: { letter: 'A', teams: ['ger', 'crc', 'pol', 'ecu'] },
  B: { letter: 'B', teams: ['eng', 'par', 'tri', 'swe'] },
  C: { letter: 'C', teams: ['arg', 'civ', 'srb', 'ned'] },
  D: { letter: 'D', teams: ['mex', 'ira', 'ang', 'por'] },
  E: { letter: 'E', teams: ['ita', 'gha', 'usa', 'cze'] },
  F: { letter: 'F', teams: ['bra', 'cro', 'aus', 'jpn'] },
  G: { letter: 'G', teams: ['fra', 'swi', 'kor', 'tog'] },
  H: { letter: 'H', teams: ['esp', 'ukr', 'tun', 'sau'] },
};

export const GROUP_MATCH_SCHEDULE: { home: number; away: number }[][] = [
  // Matchday 1
  [{ home: 0, away: 1 }, { home: 2, away: 3 }],
  // Matchday 2
  [{ home: 0, away: 2 }, { home: 1, away: 3 }],
  // Matchday 3
  [{ home: 0, away: 3 }, { home: 1, away: 2 }],
];

export const STADIUMS: Stadium[] = [
  { name: 'Olympiastadion', city: 'Berlin', capacity: 72000 },
  { name: 'FIFA WM-Stadion München', city: 'München', capacity: 66000 },
  { name: 'Westfalenstadion', city: 'Dortmund', capacity: 65000 },
  { name: 'Arena AufSchalke', city: 'Gelsenkirchen', capacity: 53000 },
  { name: 'FIFA WM-Stadion Hamburg', city: 'Hamburg', capacity: 50000 },
  { name: 'Waldstadion', city: 'Frankfurt', capacity: 48000 },
  { name: 'FIFA WM-Stadion Stuttgart', city: 'Stuttgart', capacity: 54000 },
  { name: 'FIFA WM-Stadion Hannover', city: 'Hannover', capacity: 44000 },
  { name: 'Zentralstadion', city: 'Leipzig', capacity: 44000 },
  { name: 'Fritz-Walter-Stadion', city: 'Kaiserslautern', capacity: 46000 },
  { name: 'FIFA WM-Stadion Köln', city: 'Köln', capacity: 46000 },
  { name: 'FIFA WM-Stadion Nürnberg', city: 'Nürnberg', capacity: 41000 },
];
