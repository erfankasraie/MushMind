export const PATH_RULES = Object.freeze({
  startingCoins: 100,
  stageEntryCoins: 50,
  stageCompletionCoins: 100,
  dailyRefillCoins: 50,
  dailyRefillSeconds: 24 * 60 * 60,
  livesPerStage: 3,
  correctAnswersPerStage: 5,
  maxWrongAnswersPerStage: 3,
  maxQuestionsPerStage: 8,
});

export function evaluatePathProgress({ correct_answers = 0, wrong_answers = 0 } = {}) {
  if (Number(wrong_answers) >= PATH_RULES.maxWrongAnswersPerStage) return "failed";
  if (Number(correct_answers) >= PATH_RULES.correctAnswersPerStage) return "completed";
  return "active";
}

export function nextStageNumber(highestCompletedStage = 0) {
  return Math.max(0, Number(highestCompletedStage) || 0) + 1;
}
