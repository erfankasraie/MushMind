export function xpRequiredForLevel(level) {
  if (!Number.isInteger(level) || level < 1) throw new RangeError("level must be a positive integer");
  return 50 * level * (level - 1);
}

export function getLevelProgress(totalXp) {
  const xp = Math.max(0, Math.floor(Number(totalXp) || 0));
  let level = 1;
  while (xp >= xpRequiredForLevel(level + 1)) level += 1;
  const currentLevelXp = xpRequiredForLevel(level);
  const nextLevelXp = xpRequiredForLevel(level + 1);
  return {
    level,
    xp,
    current_level_xp: currentLevelXp,
    next_level_xp: nextLevelXp,
    progress_xp: xp - currentLevelXp,
    required_xp: nextLevelXp - currentLevelXp,
  };
}

export function utcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export const XP_REWARDS = Object.freeze({
  answer: 5,
  correctAnswerBonus: 5,
});
