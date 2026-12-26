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

/** Return a shuffled mapping from displayed option positions to original positions. */
export function shuffleOptionOrder(optionCount, random = Math.random) {
  if (!Number.isInteger(optionCount) || optionCount < 2 || optionCount > 4) {
    throw new RangeError("optionCount must be between 2 and 4");
  }
  const order = Array.from({ length: optionCount }, (_, index) => index);
  for (let index = order.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [order[index], order[target]] = [order[target], order[index]];
  }
  return order;
}

export function reorderOptions(options, order) {
  if (!Array.isArray(options) || !Array.isArray(order) || order.length !== options.length ||
      new Set(order).size !== options.length ||
      order.some((index) => !Number.isInteger(index) || index < 0 || index >= options.length)) {
    return null;
  }
  return order.map((index) => options[index]);
}

export function getOriginalOptionIndex(displayedIndex, order) {
  if (!Array.isArray(order) || !Number.isInteger(displayedIndex) ||
      displayedIndex < 0 || displayedIndex >= order.length) return null;
  return order[displayedIndex];
}

export function getDisplayedOptionIndex(originalIndex, order) {
  if (!Array.isArray(order) || !Number.isInteger(originalIndex)) return null;
  const displayedIndex = order.indexOf(originalIndex);
  return displayedIndex < 0 ? null : displayedIndex;
}
