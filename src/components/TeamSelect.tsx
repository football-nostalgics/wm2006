import { useState } from 'react';
import { TEAMS } from '../data/teams';
import { GROUPS } from '../data/groups';
import { GroupLetter } from '../types';

interface Props {
  onSelect: (teamId: string) => void;
}

export default function TeamSelect({ onSelect }: Props) {
  const [selectedGroup, setSelectedGroup] = useState<GroupLetter | null>(null);
  const [hoveredTeam, setHoveredTeam] = useState<string | null>(null);

  const groups = Object.entries(GROUPS) as [GroupLetter, typeof GROUPS['A']][];

  return (
    <div className="team-select-screen">
      <h1>Wähle deine Nation</h1>
      <p className="hint">32 Nationen. Eine WM. Dein Team.</p>

      <div className="groups-grid">
        {groups.map(([letter, group]) => (
          <div
            key={letter}
            className={`group-card ${selectedGroup === letter ? 'selected' : ''}`}
            onClick={() => setSelectedGroup(selectedGroup === letter ? null : letter)}
          >
            <h3>Gruppe {letter}</h3>
            <div className="group-teams">
              {group.teams.map(teamId => {
                const team = TEAMS.find(t => t.id === teamId)!;
                return (
                  <div
                    key={teamId}
                    className={`team-option ${hoveredTeam === teamId ? 'hovered' : ''}`}
                    onMouseEnter={() => setHoveredTeam(teamId)}
                    onMouseLeave={() => setHoveredTeam(null)}
                    onClick={(e) => { e.stopPropagation(); onSelect(teamId); }}
                  >
                    <span className="team-flag">{team.flag}</span>
                    <span className="team-name">{team.name}</span>
                    <span className="team-rating">★ {Math.round(team.players.reduce((s, p) => s + p.rating, 0) / team.players.length)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
