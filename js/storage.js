const KEY = "little-queens-progress-v1";

const DEFAULT = {
  lessons: {},
  puzzles: {},
  stars: 0,
  wins: 0,
  games: 0,
  hotseat: 0,
  sound: true,
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, lessons: {}, puzzles: {} };
    const data = JSON.parse(raw);
    return {
      ...DEFAULT,
      ...data,
      lessons: { ...(data.lessons || {}) },
      puzzles: { ...(data.puzzles || {}) },
    };
  } catch {
    return { ...DEFAULT, lessons: {}, puzzles: {} };
  }
}

export function saveProgress(progress) {
  localStorage.setItem(KEY, JSON.stringify(progress));
}

export function addStar(progress, amount = 1) {
  progress.stars += amount;
  saveProgress(progress);
  return progress;
}
