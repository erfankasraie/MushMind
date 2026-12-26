export function getQuizConfig(level, availableQuestions) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  const available = Math.max(0, Math.floor(Number(availableQuestions) || 0));
  const base = safeLevel <= 2
    ? { question_limit: 5, time_limit_seconds: 20, difficulties: ["easy"] }
    : safeLevel <= 5
      ? { question_limit: 7, time_limit_seconds: 18, difficulties: ["easy", "normal"] }
      : { question_limit: 10, time_limit_seconds: 15, difficulties: ["normal", "hard"] };
  return { level: safeLevel, ...base, question_limit: Math.min(base.question_limit, available) };
}
