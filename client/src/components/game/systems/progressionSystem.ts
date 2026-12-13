interface LevelTransition {
  toLevel: number;
  minScroll: number;
}

const LEVEL_LENGTH = 59;

// Del 1 al 6 se pasa de ciudad con la minifase en vehículo (ver Blockade y RideStage)
const LEVEL_TRANSITIONS: Record<number, LevelTransition> = {
  8: { toLevel: 9, minScroll: LEVEL_LENGTH * 8 },
  9: { toLevel: 10, minScroll: LEVEL_LENGTH * 9 },
  10: { toLevel: 11, minScroll: LEVEL_LENGTH * 10 },
  11: { toLevel: 12, minScroll: LEVEL_LENGTH * 11 },
  12: { toLevel: 13, minScroll: LEVEL_LENGTH * 12 },
  13: { toLevel: 14, minScroll: LEVEL_LENGTH * 13 },
};

export function getNextLevel(currentLevel: number, scrollPosition: number): number | null {
  const transition = LEVEL_TRANSITIONS[currentLevel];
  if (!transition) return null;

  return scrollPosition > transition.minScroll ? transition.toLevel : null;
}
