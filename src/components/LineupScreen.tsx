import { useState, useCallback, useRef } from 'react';
import { Team, TournamentState, Lineup, Formation, Player, POSITION_GROUPS } from '../types';
import { FORMATIONS } from '../data/formations';
import { calculateTeamStrength } from '../engine/matchEngine';

interface Props {
  team: Team;
  tournament: TournamentState;
  existingLineup: Lineup | null;
  onConfirm: (lineup: Lineup) => void;
  onBack: () => void;
}

export default function LineupScreen({ team, tournament, existingLineup, onConfirm, onBack }: Props) {
  const [formation, setFormation] = useState<Formation>(existingLineup?.formation ?? '4-4-2');
  const [starters, setStarters] = useState<(Player | null)[]>(
    existingLineup?.starters ?? new Array(11).fill(null)
  );
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [penaltyOrder, setPenaltyOrder] = useState<Player[]>(existingLineup?.penaltyOrder ?? []);
  const [showPenalties, setShowPenalties] = useState(false);
  const [draggedPlayer, setDraggedPlayer] = useState<Player | null>(null);
  const pitchRef = useRef<HTMLDivElement>(null);

  const slots = FORMATIONS[formation];

  const availablePlayers = team.players.filter(p => {
    const isSuspended = tournament.playerCards[p.id]?.suspended;
    const isInjured = tournament.playerInjuries[p.id] > 0;
    return !isSuspended && !isInjured;
  });

  const benchPlayers = availablePlayers.filter(p => !starters.includes(p));

  const handleFormationChange = useCallback((f: Formation) => {
    setFormation(f);
    setStarters(new Array(11).fill(null));
    setSelectedSlot(null);
  }, []);

  const handleSlotClick = useCallback((index: number) => {
    if (draggedPlayer) return;
    setSelectedSlot(selectedSlot === index ? null : index);
  }, [selectedSlot, draggedPlayer]);

  const handlePlayerAssign = useCallback((player: Player, slotIndex?: number) => {
    const targetSlot = slotIndex ?? selectedSlot;
    if (targetSlot === null) return;

    const newStarters = [...starters];
    const existingIndex = newStarters.findIndex(p => p?.id === player.id);
    if (existingIndex >= 0) {
      newStarters[existingIndex] = null;
    }
    newStarters[targetSlot] = player;
    setStarters(newStarters);
    setSelectedSlot(null);
  }, [selectedSlot, starters]);

  const handleRemoveFromSlot = useCallback((index: number) => {
    const newStarters = [...starters];
    newStarters[index] = null;
    setStarters(newStarters);
  }, [starters]);

  const handleAutoFill = useCallback(() => {
    const newStarters: (Player | null)[] = new Array(11).fill(null);
    const used = new Set<number>();

    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      let bestPlayer: Player | null = null;
      let bestScore = -1;

      for (const player of availablePlayers) {
        if (used.has(player.id)) continue;
        const posGroup = POSITION_GROUPS[player.position];
        const slotGroup = POSITION_GROUPS[slot.position];

        let fit = 0;
        if (player.position === slot.position) fit = 1;
        else if (player.altPositions?.includes(slot.position)) fit = 0.9;
        else if (posGroup === slotGroup) fit = 0.7;
        else if (slot.position === 'GK' && player.position !== 'GK') fit = 0.05;
        else if (player.position === 'GK' && slot.position !== 'GK') fit = 0.05;
        else fit = 0.3;

        const score = player.rating * fit;
        if (score > bestScore) {
          bestScore = score;
          bestPlayer = player;
        }
      }

      if (bestPlayer) {
        newStarters[i] = bestPlayer;
        used.add(bestPlayer.id);
      }
    }

    setStarters(newStarters);
    setSelectedSlot(null);
  }, [slots, availablePlayers]);

  const handleAddPenaltyShooter = useCallback((player: Player) => {
    if (penaltyOrder.includes(player) || penaltyOrder.length >= 5) return;
    setPenaltyOrder([...penaltyOrder, player]);
  }, [penaltyOrder]);

  const handleRemovePenaltyShooter = useCallback((index: number) => {
    setPenaltyOrder(penaltyOrder.filter((_, i) => i !== index));
  }, [penaltyOrder]);

  const handleConfirm = useCallback(() => {
    const filledStarters = starters.filter(Boolean) as Player[];
    if (filledStarters.length < 11) return;

    const captain = filledStarters.find(p => p.captain) ?? filledStarters[0];
    const subs = availablePlayers.filter(p => !starters.includes(p));

    const finalPenaltyOrder = penaltyOrder.length >= 5
      ? penaltyOrder
      : [...filledStarters].sort((a, b) => b.penalty - a.penalty).slice(0, 5);

    onConfirm({
      formation,
      starters,
      subs,
      penaltyOrder: finalPenaltyOrder,
      captain,
    });
  }, [formation, starters, penaltyOrder, availablePlayers, onConfirm]);

  // Drag & Drop handlers
  const handleDragStart = useCallback((player: Player) => {
    setDraggedPlayer(player);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  const handleDropOnSlot = useCallback((index: number) => {
    if (draggedPlayer) {
      handlePlayerAssign(draggedPlayer, index);
      setDraggedPlayer(null);
    }
  }, [draggedPlayer, handlePlayerAssign]);

  const handleDragEnd = useCallback(() => {
    setDraggedPlayer(null);
  }, []);

  const strength = starters.every(Boolean)
    ? calculateTeamStrength({ formation, starters, subs: [], penaltyOrder: [], captain: null }, slots)
    : null;

  const filledCount = starters.filter(Boolean).length;

  // Group bench players by position
  const benchByGroup = [
    { key: 'GK', label: 'TW', players: benchPlayers.filter(p => POSITION_GROUPS[p.position] === 'GK') },
    { key: 'DEF', label: 'AW', players: benchPlayers.filter(p => POSITION_GROUPS[p.position] === 'DEF') },
    { key: 'MID', label: 'MF', players: benchPlayers.filter(p => POSITION_GROUPS[p.position] === 'MID') },
    { key: 'FWD', label: 'ST', players: benchPlayers.filter(p => POSITION_GROUPS[p.position] === 'FWD') },
  ];

  return (
    <div className="lineup-screen">
      <div className="lineup-header">
        <button className="btn-back" onClick={onBack}>← Zurück</button>
        <h1>{team.flag} Aufstellung</h1>
        <div className="lineup-actions-top">
          <button className="btn-secondary btn-small" onClick={handleAutoFill}>Auto</button>
        </div>
      </div>

      <div className="formation-selector">
        {(Object.keys(FORMATIONS) as Formation[]).map(f => (
          <button
            key={f}
            className={`formation-btn ${formation === f ? 'active' : ''}`}
            onClick={() => handleFormationChange(f)}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="lineup-content-v2">
        <div className="lineup-left">
          <div className="pitch-compact" ref={pitchRef}>
            <div className="pitch-field-compact">
              <div className="pitch-lines">
                <div className="center-circle" />
                <div className="center-line" />
                <div className="penalty-area top" />
                <div className="penalty-area bottom" />
              </div>
              {slots.map((slot, i) => {
                const player = starters[i];
                return (
                  <div
                    key={i}
                    className={`pitch-slot ${selectedSlot === i ? 'selected' : ''} ${player ? 'filled' : 'empty'} ${draggedPlayer ? 'drop-target' : ''}`}
                    style={{ left: `${slot.x}%`, bottom: `${slot.y}%` }}
                    onClick={() => handleSlotClick(i)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDropOnSlot(i)}
                  >
                    {player ? (
                      <>
                        <div className="slot-shirt">{player.number}</div>
                        <div className="slot-name">{player.name.split(' ').pop()}</div>
                        <div className="slot-fitness" style={{
                          color: (tournament.playerFitness[player.id] ?? 100) > 70 ? '#4CAF50' :
                            (tournament.playerFitness[player.id] ?? 100) > 40 ? '#FFC107' : '#f44336'
                        }}>
                          {tournament.playerFitness[player.id] ?? 100}%
                        </div>
                        <button className="slot-remove" onClick={(e) => { e.stopPropagation(); handleRemoveFromSlot(i); }}>×</button>
                      </>
                    ) : (
                      <div className="slot-position">{slot.position}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {strength && (
            <div className="team-strength-compact">
              <div className="strength-bars-inline">
                <div className="strength-item">
                  <span className="strength-label">GES</span>
                  <div className="bar-mini"><div className="bar-fill" style={{ width: `${strength.overall}%` }} /></div>
                  <span className="strength-val">{Math.round(strength.overall)}</span>
                </div>
                <div className="strength-item">
                  <span className="strength-label">ANG</span>
                  <div className="bar-mini"><div className="bar-fill attack" style={{ width: `${strength.attack}%` }} /></div>
                  <span className="strength-val">{Math.round(strength.attack)}</span>
                </div>
                <div className="strength-item">
                  <span className="strength-label">MF</span>
                  <div className="bar-mini"><div className="bar-fill midfield" style={{ width: `${strength.midfield}%` }} /></div>
                  <span className="strength-val">{Math.round(strength.midfield)}</span>
                </div>
                <div className="strength-item">
                  <span className="strength-label">DEF</span>
                  <div className="bar-mini"><div className="bar-fill defense" style={{ width: `${strength.defense}%` }} /></div>
                  <span className="strength-val">{Math.round(strength.defense)}</span>
                </div>
                <div className="strength-item">
                  <span className="strength-label">CHE</span>
                  <div className="bar-mini"><div className="bar-fill chemistry" style={{ width: `${strength.chemistry * 100}%` }} /></div>
                  <span className="strength-val">{Math.round(strength.chemistry * 100)}%</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="bench-panel-v2">
          <h3>{selectedSlot !== null ? `${slots[selectedSlot].position} wählen:` : 'Kader'}</h3>
          <p className="drag-hint">Spieler auf Position ziehen oder klicken</p>

          <div className="bench-groups">
            {(selectedSlot !== null
              ? [{ key: 'all', label: 'Verfügbar', players: availablePlayers.filter(p => !starters.includes(p) || starters[selectedSlot]?.id === p.id) }]
              : benchByGroup.filter(g => g.players.length > 0)
            ).map(group => (
              <div key={group.key} className="bench-group">
                {selectedSlot === null && <div className="bench-group-label">{group.label}</div>}
                {group.players.map(player => (
                  <div
                    key={player.id}
                    className={`bench-player-v2 ${selectedSlot !== null ? 'selectable' : ''} ${draggedPlayer?.id === player.id ? 'dragging' : ''}`}
                    onClick={() => selectedSlot !== null && handlePlayerAssign(player)}
                    draggable
                    onDragStart={() => handleDragStart(player)}
                    onDragEnd={handleDragEnd}
                  >
                    <span className="bp-number">{player.number}</span>
                    <span className="bp-name">
                      {player.name}
                      {tournament.playerCards[player.id]?.yellow === 1 && !tournament.playerCards[player.id]?.suspended && (
                        <span className="card-icon-small" title="Verwarnt">🟨</span>
                      )}
                    </span>
                    <span className="bp-pos">{player.position}</span>
                    <span className="bp-fitness" style={{
                      color: (tournament.playerFitness[player.id] ?? 100) > 70 ? '#4CAF50' :
                        (tournament.playerFitness[player.id] ?? 100) > 40 ? '#FFC107' : '#f44336'
                    }}>
                      {tournament.playerFitness[player.id] ?? 100}%
                    </span>
                    <span className="bp-rating">{player.rating}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="penalty-section">
            <button className="btn-secondary btn-small" onClick={() => setShowPenalties(!showPenalties)}>
              {showPenalties ? 'Elfmeter ▲' : 'Elfmeterschützen ▼'}
            </button>
            {showPenalties && (
              <div className="penalty-order">
                <div className="penalty-slots">
                  {[0, 1, 2, 3, 4].map(i => (
                    <div key={i} className="penalty-slot">
                      <span className="penalty-num">{i + 1}.</span>
                      {penaltyOrder[i] ? (
                        <span className="penalty-player" onClick={() => handleRemovePenaltyShooter(i)}>
                          {penaltyOrder[i].name} ({penaltyOrder[i].penalty}) ×
                        </span>
                      ) : (
                        <span className="penalty-empty">—</span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="penalty-available">
                  {(starters.filter(Boolean) as Player[])
                    .filter(p => !penaltyOrder.includes(p) && p.position !== 'GK')
                    .sort((a, b) => b.penalty - a.penalty)
                    .map(p => (
                      <button key={p.id} className="btn-tiny" onClick={() => handleAddPenaltyShooter(p)}>
                        {p.name} ({p.penalty})
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="lineup-footer">
        <span className="filled-count">{filledCount}/11</span>
        <button
          className="btn-primary"
          disabled={filledCount < 11}
          onClick={handleConfirm}
        >
          Aufstellung bestätigen →
        </button>
      </div>
    </div>
  );
}
