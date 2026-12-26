export function evaluateSequenceAnswer(items, correctOrder, submittedItems) {
  if (!Array.isArray(items) || !Array.isArray(correctOrder) || !Array.isArray(submittedItems)) {
    return { valid: false, correct: false, submittedOrder: [] };
  }
  if (items.length < 2 || correctOrder.length !== items.length || submittedItems.length !== items.length) {
    return { valid: false, correct: false, submittedOrder: [] };
  }
  if (!items.every((item) => typeof item === "string" && item.length > 0) ||
      new Set(items).size !== items.length ||
      !correctOrder.every((index) => Number.isInteger(index) && index >= 0 && index < items.length) ||
      new Set(correctOrder).size !== items.length ||
      !submittedItems.every((item) => typeof item === "string") ||
      new Set(submittedItems).size !== items.length) {
    return { valid: false, correct: false, submittedOrder: [] };
  }
  const submittedOrder = submittedItems.map((item) => items.indexOf(item));
  if (submittedOrder.some((index) => index < 0)) {
    return { valid: false, correct: false, submittedOrder };
  }
  return {
    valid: true,
    correct: submittedOrder.every((index, position) => index === correctOrder[position]),
    submittedOrder,
  };
}
