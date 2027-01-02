const KEY = "little-queens-progress-v1";

const DEFAULT = {
  lessons: {},
  puzzles: {},
  badges: {},
  stars: 0,
  wins: 0,
  games: 0,
  gamesFinished: 0,
  beginnerGames: 0,
  hotseat: 0,
  capturedQueen: false,
  savedGame: null,
  sound: true,
  music: true,
  flagsLearned: {},
  flagQuizzes: 0,
  flagReverse: 0,
  memoryWins: 0,
  triviaRounds: 0,
  bestFlagStreak: 0,
  flagLevels: {},
  flagTimer: true,
  seenHome: false,
  coachMode: true,
  forks: 0,
  castledEarly: 0,
  materialWins: 0,
  hintFound: 0,
  coachGames: 0,
  strategyLessons: {},
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT, lessons: {}, puzzles: {}, badges: {} };
    const data = JSON.parse(raw);
    return {
      ...DEFAULT,
      ...data,
      lessons: { ...(data.lessons || {}) },
      puzzles: { ...(data.puzzles || {}) },
      badges: { ...(data.badges || {}) },
      flagsLearned: { ...(data.flagsLearned || {}) },
      flagLevels: { ...(data.flagLevels || {}) },
      strategyLessons: { ...(data.strategyLessons || {}) },
      savedGame: data.savedGame || null,
    };
  } catch {
    return { ...DEFAULT, lessons: {}, puzzles: {}, badges: {} };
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
