// Emberfall Tactics — status effects. Poison and burn tick at the start of
// the victim's phase, stun steals a phase, slow cuts movement. Every effect
// has a coloured chip over the unit's head, so the board state reads at a
// glance and combos (bash-stun, then burn; poison, then focus fire) are plans
// the player can see forming.
export const STATUS_DEFS = {
  poison: { label: 'PSN', name: 'Poison', color: '#58c94e', tickDamage: 3, blurb: 'Takes 3 damage at the start of its phase.' },
  burn:   { label: 'BRN', name: 'Burning', color: '#ff7a2e', tickDamage: 4, blurb: 'Takes 4 damage at the start of its phase.' },
  stun:   { label: 'STN', name: 'Stunned', color: '#f2c14e', tickDamage: 0, blurb: 'Skips its next phase entirely.' },
  slow:   { label: 'SLW', name: 'Slowed', color: '#5ec8e8', tickDamage: 0, blurb: 'Movement reduced by 2.' },
};
export const hasStatus = (unit, key) => (unit.statuses?.[key] ?? 0) > 0;
export function applyStatus(unit, key, turns) {
  const fresh = !hasStatus(unit, key); unit.statuses[key] = Math.max(unit.statuses[key] ?? 0, turns); return fresh;
}
export function clearStatuses(unit) {
  const had = Object.keys(unit.statuses).filter((key) => unit.statuses[key] > 0); unit.statuses = {}; return had;
}
export function activeStatuses(unit) {
  return Object.keys(STATUS_DEFS)
    .filter((key) => hasStatus(unit, key))
    .map((key) => ({ key, turns: unit.statuses[key], ...STATUS_DEFS[key] }));
}
export function tickDamageStatuses(state, side) {
  const events = [];
  for (const unit of state.units) {
    if (unit.side !== side || unit.hp <= 0) continue;
    for (const key of ['poison', 'burn']) {
      if (!hasStatus(unit, key) || unit.hp <= 0) continue; const damage = STATUS_DEFS[key].tickDamage;
      unit.hp = Math.max(0, unit.hp - damage); unit.flash = 1; unit.statuses[key] -= 1;
      if (unit.statuses[key] <= 0) delete unit.statuses[key]; events.push({ unit, key, damage, died: unit.hp <= 0 });
    }
  }
  return events;
}
export function expirePhaseStatuses(state, side) {
  for (const unit of state.units) {
    if (unit.side !== side) continue;
    for (const key of ['stun', 'slow']) {
      if (!hasStatus(unit, key)) continue; unit.statuses[key] -= 1; if (unit.statuses[key] <= 0) delete unit.statuses[key];
    }
  }
}

