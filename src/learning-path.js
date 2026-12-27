export const LEARNING_RULES = Object.freeze({
  stagesPerChapter: 10,
  questionsPerStage: 8,
  firstChapter: 1,
});

export function getChapterNumberForStage(stageNumber) {
  const stage = Math.max(1, Math.floor(Number(stageNumber) || 1));
  return Math.ceil(stage / LEARNING_RULES.stagesPerChapter);
}

export function isChapterUnlocked(chapterNumber, highestCompletedStage = 0) {
  const chapter = Math.max(1, Math.floor(Number(chapterNumber) || 1));
  if (chapter === 1) return true;
  return Number(highestCompletedStage) >= (chapter - 1) * LEARNING_RULES.stagesPerChapter;
}

export function getStageState(stageNumber, highestCompletedStage = 0) {
  const stage = Math.max(1, Math.floor(Number(stageNumber) || 1));
  const completed = Math.max(0, Math.floor(Number(highestCompletedStage) || 0));
  if (stage <= completed) return "completed";
  if (stage === completed + 1) return "current";
  return "locked";
}

export function buildChapterStageStates(chapterNumber, highestCompletedStage = 0, isRead = false) {
  const chapter = Math.max(1, Math.floor(Number(chapterNumber) || 1));
  const firstStage = (chapter - 1) * LEARNING_RULES.stagesPerChapter + 1;
  return Array.from({ length: LEARNING_RULES.stagesPerChapter }, (_, index) => {
    const stageNumber = firstStage + index;
    const state = getStageState(stageNumber, highestCompletedStage);
    return {
      stage_number: stageNumber,
      is_boss: stageNumber % LEARNING_RULES.stagesPerChapter === 0,
      state,
      playable: state === "current" && isRead,
    };
  });
}
