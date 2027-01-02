/** Quests and badges for Little Queens. Progress stays on the device. */

import { countriesIn } from "./countries.js";

export const PIECE_LESSONS = ["pawn", "rook", "bishop", "knight", "queen", "king"];

export const QUESTS = [
  {
    id: "first-game",
    title: "First full game",
    blurb: "Finish one whole game.",
    goal: 1,
    progress: (p) => p.gamesFinished || 0,
  },
  {
    id: "puzzle-five",
    title: "Puzzle pal",
    blurb: "Solve 5 puzzles.",
    goal: 5,
    progress: (p) => Object.keys(p.puzzles || {}).length,
  },
  {
    id: "learn-pieces",
    title: "Piece school",
    blurb: "Learn all six pieces.",
    goal: 6,
    progress: (p) => PIECE_LESSONS.filter((id) => p.lessons?.[id]).length,
  },
  {
    id: "first-win",
    title: "Royal win",
    blurb: "Win a game.",
    goal: 1,
    progress: (p) => p.wins || 0,
  },
  {
    id: "capture-queen",
    title: "Queen catcher",
    blurb: "Capture a queen.",
    goal: 1,
    progress: (p) => (p.capturedQueen ? 1 : 0),
  },
  {
    id: "check-mate-lessons",
    title: "King safety",
    blurb: "Finish Check and Checkmate.",
    goal: 2,
    progress: (p) => ["check", "checkmate"].filter((id) => p.lessons?.[id]).length,
  },
  {
    id: "puzzle-eight",
    title: "Puzzle hero",
    blurb: "Solve 8 puzzles.",
    goal: 8,
    progress: (p) => Object.keys(p.puzzles || {}).length,
  },
  {
    id: "play-pip",
    title: "Play with Pip",
    blurb: "Finish a 1v1 game with Pip.",
    goal: 1,
    progress: (p) => p.beginnerGames || 0,
  },
  {
    id: "flag-quiz",
    title: "Flag quiz",
    blurb: "Finish a flag quiz.",
    goal: 1,
    progress: (p) => p.flagQuizzes || 0,
  },
  {
    id: "flags-ten",
    title: "Ten flags",
    blurb: "Learn 10 flags.",
    goal: 10,
    progress: (p) => Object.keys(p.flagsLearned || {}).length,
  },
  {
    id: "memory-win",
    title: "Memory match",
    blurb: "Win a flag memory game.",
    goal: 1,
    progress: (p) => p.memoryWins || 0,
  },
  {
    id: "strategy-lesson",
    title: "Strategy star",
    blurb: "Finish a strategy lesson.",
    goal: 1,
    progress: (p) => Object.keys(p.strategyLessons || {}).length,
  },
  {
    id: "coach-game",
    title: "Coach game",
    blurb: "Finish a game with Coach Mode.",
    goal: 1,
    progress: (p) => p.coachGames || 0,
  },
];

export const BADGES = [
  { id: "pawn", icon: "♙", label: "Pawn pal", how: "Finish the Pawn lesson.", need: { type: "lesson", id: "pawn" } },
  { id: "rook", icon: "♖", label: "Rook tower", how: "Finish the Rook lesson.", need: { type: "lesson", id: "rook" } },
  { id: "bishop", icon: "♗", label: "Bishop hat", how: "Finish the Bishop lesson.", need: { type: "lesson", id: "bishop" } },
  { id: "knight", icon: "♘", label: "Knight hop", how: "Finish the Knight lesson.", need: { type: "lesson", id: "knight" } },
  { id: "queen", icon: "♕", label: "Queen sparkle", how: "Finish the Queen lesson.", need: { type: "lesson", id: "queen" } },
  { id: "king", icon: "♔", label: "King crown", how: "Finish the King lesson.", need: { type: "lesson", id: "king" } },
  { id: "check", icon: "🛡️", label: "Safe king", how: "Finish the Check lesson.", need: { type: "lesson", id: "check" } },
  { id: "mate", icon: "🏁", label: "Checkmate", how: "Finish the Checkmate lesson.", need: { type: "lesson", id: "checkmate" } },
  { id: "puzzle1", icon: "🧩", label: "First puzzle", how: "Solve 1 puzzle.", need: { type: "puzzles", count: 1 } },
  { id: "puzzle3", icon: "⭐", label: "Puzzle star", how: "Solve 3 puzzles.", need: { type: "puzzles", count: 3 } },
  { id: "puzzle5", icon: "🌟", label: "Puzzle pal", how: "Solve 5 puzzles.", need: { type: "puzzles", count: 5 } },
  { id: "puzzle8", icon: "🏅", label: "Puzzle hero", how: "Solve 8 puzzles.", need: { type: "puzzles", count: 8 } },
  { id: "puzzleAll", icon: "👑", label: "Puzzle queen", how: "Solve every puzzle.", need: { type: "puzzles", count: "all" } },
  { id: "game1", icon: "🎲", label: "Game finisher", how: "Finish one full game.", need: { type: "gamesFinished", count: 1 } },
  { id: "pip", icon: "🤝", label: "Pip's friend", how: "Finish a 1v1 game with Pip.", need: { type: "beginnerGames", count: 1 } },
  { id: "win", icon: "🏆", label: "First win", how: "Win a game.", need: { type: "wins", count: 1 } },
  { id: "win3", icon: "💫", label: "Three wins", how: "Win 3 games.", need: { type: "wins", count: 3 } },
  { id: "queenCatch", icon: "👸", label: "Queen catcher", how: "Capture a queen.", need: { type: "capturedQueen" } },
  { id: "friend", icon: "🧸", label: "Two players", how: "Finish a two-player game.", need: { type: "hotseat", count: 1 } },
  { id: "school", icon: "📚", label: "Piece scholar", how: "Learn all six pieces.", need: { type: "allPieces" } },
  { id: "flagQuiz", icon: "🚩", label: "Flag finder", how: "Finish a flag quiz.", need: { type: "flagQuizzes", count: 1 } },
  { id: "flagReverse", icon: "🔎", label: "Name matcher", how: "Finish a country-to-flag quiz.", need: { type: "flagReverse", count: 1 } },
  { id: "flags10", icon: "🗺️", label: "Ten flags", how: "Learn 10 flags.", need: { type: "flagsLearned", count: 10 } },
  { id: "flags25", icon: "🌍", label: "Flag collector", how: "Learn 25 flags.", need: { type: "flagsLearned", count: 25 } },
  { id: "africa", icon: "🦁", label: "Africa explorer", how: "Learn every Africa flag.", need: { type: "continent", name: "Africa" } },
  { id: "asia", icon: "🐼", label: "Asia explorer", how: "Learn every Asia flag.", need: { type: "continent", name: "Asia" } },
  { id: "europe", icon: "🏰", label: "Europe explorer", how: "Learn every Europe flag.", need: { type: "continent", name: "Europe" } },
  { id: "northAmerica", icon: "🦅", label: "North America explorer", how: "Learn every North America flag.", need: { type: "continent", name: "North America" } },
  { id: "southAmerica", icon: "🦜", label: "South America explorer", how: "Learn every South America flag.", need: { type: "continent", name: "South America" } },
  { id: "oceania", icon: "🐚", label: "Oceania explorer", how: "Learn every Oceania flag.", need: { type: "continent", name: "Oceania" } },
  { id: "memory1", icon: "🃏", label: "Memory match", how: "Win a flag memory game.", need: { type: "memoryWins", count: 1 } },
  { id: "memory5", icon: "🧠", label: "Memory star", how: "Win 5 flag memory games.", need: { type: "memoryWins", count: 5 } },
  { id: "trivia1", icon: "💡", label: "Flag trivia", how: "Finish a flag trivia round.", need: { type: "triviaRounds", count: 1 } },
  { id: "streak5", icon: "✨", label: "Five in a row", how: "Get 5 right in a row in one flag game.", need: { type: "flagStreak", count: 5 } },
  { id: "flagEasy", icon: "🌱", label: "Easy flags", how: "Finish a flag game on Easy.", need: { type: "flagLevel", level: "easy" } },
  { id: "flagMedium", icon: "🌼", label: "Medium flags", how: "Finish a flag game on Medium.", need: { type: "flagLevel", level: "medium" } },
  { id: "flagHard", icon: "🔥", label: "Hard flags", how: "Finish a flag game on Hard.", need: { type: "flagLevel", level: "hard" } },
  { id: "flagQueen", icon: "👑", label: "Queen level", how: "Finish a flag game on Queen level.", need: { type: "flagLevel", level: "queen" } },
  { id: "fork1", icon: "🍴", label: "First fork", how: "Make a fork in a coach game.", need: { type: "forks", count: 1 } },
  { id: "castleEarly", icon: "🏰", label: "Safe king", how: "Castle in the opening.", need: { type: "castledEarly", count: 1 } },
  { id: "material1", icon: "💎", label: "Won material", how: "Win a piece with a good capture.", need: { type: "materialWins", count: 1 } },
  { id: "hintFound", icon: "💡", label: "Hint helper", how: "Use a hint and find the move.", need: { type: "hintFound", count: 1 } },
  { id: "strategy1", icon: "📘", label: "Strategy star", how: "Finish a strategy lesson.", need: { type: "strategyLessons", count: 1 } },
  { id: "strategyAll", icon: "🌟", label: "Strategy queen", how: "Finish every strategy lesson.", need: { type: "strategyLessons", count: "all" } },
];

export function questProgress(quest, progress) {
  const current = Math.min(quest.goal, quest.progress(progress));
  return { current, goal: quest.goal, done: current >= quest.goal };
}

export function badgeEarned(badge, progress, puzzleCount = 15) {
  const need = badge.need;
  if (need.type === "lesson") return Boolean(progress.lessons?.[need.id]);
  if (need.type === "puzzles") {
    const solved = Object.keys(progress.puzzles || {}).length;
    const target = need.count === "all" ? puzzleCount : need.count;
    return solved >= target;
  }
  if (need.type === "gamesFinished") return (progress.gamesFinished || 0) >= need.count;
  if (need.type === "beginnerGames") return (progress.beginnerGames || 0) >= need.count;
  if (need.type === "wins") return (progress.wins || 0) >= need.count;
  if (need.type === "capturedQueen") return Boolean(progress.capturedQueen);
  if (need.type === "hotseat") return (progress.hotseat || 0) >= need.count;
  if (need.type === "allPieces") return PIECE_LESSONS.every((id) => progress.lessons?.[id]);
  if (need.type === "flagQuizzes") return (progress.flagQuizzes || 0) >= need.count;
  if (need.type === "flagReverse") return (progress.flagReverse || 0) >= need.count;
  if (need.type === "flagsLearned") return Object.keys(progress.flagsLearned || {}).length >= need.count;
  if (need.type === "continent") {
    const list = countriesIn(need.name);
    return list.length > 0 && list.every((country) => progress.flagsLearned?.[country.code]);
  }
  if (need.type === "memoryWins") return (progress.memoryWins || 0) >= need.count;
  if (need.type === "triviaRounds") return (progress.triviaRounds || 0) >= need.count;
  if (need.type === "flagStreak") return (progress.bestFlagStreak || 0) >= need.count;
  if (need.type === "flagLevel") return Boolean(progress.flagLevels?.[need.level]);
  if (need.type === "forks") return (progress.forks || 0) >= need.count;
  if (need.type === "castledEarly") return (progress.castledEarly || 0) >= need.count;
  if (need.type === "materialWins") return (progress.materialWins || 0) >= need.count;
  if (need.type === "hintFound") return (progress.hintFound || 0) >= need.count;
  if (need.type === "strategyLessons") {
    const done = Object.keys(progress.strategyLessons || {}).length;
    const target = need.count === "all" ? 9 : need.count;
    return done >= target;
  }
  return false;
}

export function earnedBadgeIds(progress, puzzleCount = 15) {
  return BADGES.filter((badge) => badgeEarned(badge, progress, puzzleCount)).map((badge) => badge.id);
}

export function newlyEarnedBadges(progress, puzzleCount = 15) {
  const known = progress.badges || {};
  return BADGES.filter((badge) => badgeEarned(badge, progress, puzzleCount) && !known[badge.id]);
}

export function markBadgesEarned(progress, badges) {
  progress.badges = { ...(progress.badges || {}) };
  for (const badge of badges) progress.badges[badge.id] = true;
  return progress;
}

export function syncLegacyBadges(progress, puzzleCount = 15) {
  const earned = newlyEarnedBadges(progress, puzzleCount);
  markBadgesEarned(progress, earned);
  return earned;
}
