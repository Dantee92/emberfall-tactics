// Emberfall Tactics — hero growth across the six-mission campaign. Heroes
// earn XP for striking, finishing, and mending; levels raise their stats for
// the rest of the campaign, and at level 3 each hero is promoted to a new
// title (Knight to Paladin, Mage to Pyromancer, and so on).
export const PROMOTIONS = {
  knight: 'Paladin', archer: 'Ranger', mage: 'Pyromancer', cleric: 'High Cleric', cavalry: 'Lancer',
};
export const HERO_CLASSES = ['knight', 'archer', 'mage', 'cleric', 'cavalry'];
export function freshCampaign() {
  const campaign = {};
  for (const classKey of HERO_CLASSES) {
    campaign[classKey] = { level: 1, xp: 0, bonusHp: 0, bonusAtk: 0, bonusDef: 0 };
  }
  return campaign;
}
export const xpForNextLevel = (level) => 30 + (level - 1) * 20;
export function applyCampaignRecord(unit, record) {
  if (!record) return unit; unit.level = record.level; unit.xp = record.xp; unit.maxHp += record.bonusHp;
  unit.hp = unit.maxHp; unit.atk += record.bonusAtk; unit.def += record.bonusDef; return unit;
}
export const isPromoted = (unit) => unit.level >= 3 && PROMOTIONS[unit.classKey];
export function displayClassName(unit, baseName) {
  return isPromoted(unit) ? PROMOTIONS[unit.classKey] : baseName;
}
export function gainXp(state, unit, amount) {
  const levelUps = []; if (unit.side !== 'player' || !state.campaign[unit.classKey] || unit.hp <= 0) return levelUps;
  const record = state.campaign[unit.classKey]; record.xp += amount; unit.xp = record.xp;
  while (record.xp >= xpForNextLevel(record.level)) {
    record.xp -= xpForNextLevel(record.level); record.level += 1; const promoted = record.level === 3;
    const hpGain = promoted ? 6 : 3; const atkGain = promoted ? 2 : 1;
    const defGain = promoted || record.level % 2 === 0 ? 1 : 0; record.bonusHp += hpGain; record.bonusAtk += atkGain;
    record.bonusDef += defGain; unit.level = record.level; unit.xp = record.xp; unit.maxHp += hpGain;
    unit.hp = Math.min(unit.maxHp, unit.hp + hpGain); unit.atk += atkGain; unit.def += defGain;
    levelUps.push({ unit, level: record.level, promoted, hpGain, atkGain, defGain });
  }
  return levelUps;
}

