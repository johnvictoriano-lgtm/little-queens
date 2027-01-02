import {
  startState,
  parseFen,
  toFen,
  legalMoves,
  legalMovesFrom,
  makeMove,
  findLegalMove,
  gameStatus,
  inCheck,
  findKing,
  goalAchieved,
  algebraic,
  capturedSquare,
} from "./chess.js";
import { chooseMove, hintMove } from "./ai.js";
import { LESSONS, PUZZLES } from "./content.js";
import {
  QUESTS,
  BADGES,
  questProgress,
  badgeEarned,
  newlyEarnedBadges,
  markBadgesEarned,
  syncLegacyBadges,
} from "./quests.js";
import { pieceSvg, PIECE_NAMES } from "./pieces.js";
import { loadProgress, saveProgress } from "./storage.js";
import { sounds, setSoundEnabled, setMusicEnabled, setMusicMood, unlockAudio } from "./sound.js";
import { COUNTRIES, CONTINENTS, flagSrc } from "./countries.js";
import {
  makeQuizRound,
  makeTriviaRound,
  makeMemoryDeck,
  cardsMatch,
  markFlagLearned,
  learnedCount,
  LEVELS,
  timerSeconds,
  timerProgress,
  flagChoiceIsCorrect,
  flagFeedbackMessage,
} from "./flags-game.js";
import {
  STRATEGY_LESSONS,
  coachTipForGame,
  reviewPlayerMove,
  moveRecord,
  openingChecklist,
  materialScore,
  selectReviewMoments,
  lessonById,
  lessonGoalMet,
  PIECE_POINTS,
} from "./coach.js";

const CHEERS = ["Nice!", "You did it!", "Sparkly move!", "Great job!", "Yes!"];
const RETRY = ["Try a star square.", "Almost! Try again.", "You can do it.", "Look for a safe square."];

const app = document.getElementById("app");
const progress = loadProgress();
syncLegacyBadges(progress, PUZZLES.length);
saveProgress(progress);
setSoundEnabled(progress.sound !== false);
setMusicEnabled(progress.music !== false);

const ui = {
  screen: "home",
  lessonId: null,
  stepIndex: 0,
  puzzleId: null,
  mode: null,
  level: "easy",
  playerColor: "w",
  game: startState(),
  history: [],
  selected: null,
  legal: [],
  lastMove: null,
  flipped: false,
  starsLeft: [],
  collected: 0,
  message: "",
  locked: false,
  pendingPromo: null,
  hint: null,
  overlay: null,
  celebration: null,
  lessonFen: null,
  cpuTimer: null,
  opponentName: "Pip",
  flag: null,
  queenMood: "idle",
  flagPick: null,
  timerHandle: null,
  coachTip: null,
  coachWait: false,
  coachHistory: [],
  coachMoments: [],
  coachStars: {},
  hintArmed: false,
  strategyId: null,
  reviewMoments: [],
  reviewIndex: 0,
};

function cheer() {
  return CHEERS[Math.floor(Math.random() * CHEERS.length)];
}
function retry() {
  return RETRY[Math.floor(Math.random() * RETRY.length)];
}

function persist() {
  saveProgress(progress);
}

function celebrateNewBadges() {
  const fresh = newlyEarnedBadges(progress, PUZZLES.length);
  if (!fresh.length) return;
  markBadgesEarned(progress, fresh);
  persist();
  ui.celebration = fresh;
  sounds.badge();
}

function saveUnfinishedGame() {
  if (ui.screen !== "game" || ui.overlay) return;
  if (gameStatus(ui.game).over) return;
  progress.savedGame = {
    mode: ui.mode,
    level: ui.level,
    playerColor: ui.playerColor,
    fen: toFen(ui.game),
    lastMove: ui.lastMove,
    history: ui.history.map((entry) => ({
      fen: toFen(entry.state),
      lastMove: entry.lastMove,
    })),
  };
  persist();
}

function clearSavedGame() {
  progress.savedGame = null;
  persist();
}

function stopComputer() {
  if (ui.cpuTimer) {
    clearTimeout(ui.cpuTimer);
    ui.cpuTimer = null;
  }
  ui.locked = false;
}

function setMessage(text) {
  ui.message = text;
  const el = document.querySelector(".speech");
  if (el) el.textContent = text;
}

function currentLesson() {
  return LESSONS.find((l) => l.id === ui.lessonId);
}
function currentStep() {
  return currentLesson()?.steps[ui.stepIndex];
}
function currentPuzzle() {
  return PUZZLES.find((p) => p.id === ui.puzzleId);
}

function resetBoardInteraction() {
  ui.selected = null;
  ui.legal = [];
  ui.hint = null;
  ui.pendingPromo = null;
}

function loadFen(fen) {
  ui.game = parseFen(fen);
  ui.history = [];
  ui.lastMove = null;
  resetBoardInteraction();
}

function go(screen) {
  if (ui.screen === "game") saveUnfinishedGame();
  stopComputer();
  stopFlagTimer();
  setMusicMood(screen === "game" || screen === "flag-play" ? "game" : "menu");
  ui.screen = screen;
  ui.overlay = null;
  ui.celebration = null;
  render();
}

function startLesson(id) {
  ui.lessonId = id;
  ui.stepIndex = 0;
  beginLessonStep();
  ui.screen = "lesson-play";
  render();
}

function beginLessonStep() {
  const step = currentStep();
  ui.lessonFen = step.fen;
  loadFen(step.fen);
  ui.starsLeft = [...step.stars];
  ui.collected = 0;
  ui.message = step.text;
}

function startPuzzle(id) {
  const puzzle = PUZZLES.find((p) => p.id === id);
  ui.puzzleId = id;
  loadFen(puzzle.fen);
  ui.starsLeft = [];
  ui.collected = 0;
  ui.message = puzzle.prompt;
  ui.screen = "puzzle-play";
  render();
}

function coachActive() {
  return ui.screen === "game" && ui.mode === "cpu" && progress.coachMode !== false;
}

function resetCoach() {
  ui.coachTip = null;
  ui.coachWait = false;
  ui.coachHistory = [];
  ui.coachMoments = [];
  ui.coachStars = {};
  ui.hintArmed = false;
  ui.reviewMoments = [];
  ui.reviewIndex = 0;
}

function refreshCoachTip() {
  if (!coachActive() || ui.game.turn !== ui.playerColor || ui.coachWait) {
    ui.coachTip = null;
    return;
  }
  ui.coachTip = coachTipForGame(ui.game, ui.playerColor, ui.coachHistory);
}

function awardCoachStar(key) {
  if (ui.coachStars[key]) return;
  ui.coachStars[key] = true;
  progress.stars += 1;
  persist();
  sounds.star();
}

function noteCoachProgress(before, move, review) {
  const record = moveRecord(before, move);
  ui.coachHistory.push(record);
  if (review.fork) {
    progress.forks = (progress.forks || 0) + 1;
    awardCoachStar("fork");
  }
  if (review.castle && ui.coachHistory.filter((item) => item.color === ui.playerColor).length <= 10) {
    progress.castledEarly = (progress.castledEarly || 0) + 1;
    awardCoachStar("castle");
  }
  if (review.material) {
    progress.materialWins = (progress.materialWins || 0) + 1;
    awardCoachStar("material");
  }
  if (ui.hintArmed && ui.hint && ui.hint.from === move.from && ui.hint.to === move.to) {
    progress.hintFound = (progress.hintFound || 0) + 1;
  }
  ui.hintArmed = false;
  const opening = openingChecklist(ui.game, ui.playerColor, ui.coachHistory);
  if (opening.moveCount <= 10) {
    if (opening.center) awardCoachStar("center");
    if (opening.knights) awardCoachStar("knights");
    if (opening.bishops) awardCoachStar("bishops");
  }
  const fen = toFen(before);
  if (review.kind === "blunder" || review.kind === "great") {
    ui.coachMoments.push({ kind: review.kind, text: review.text, fen, move });
  }
  if (review.missed) ui.coachMoments.push({ kind: "missed", text: review.text, fen, move });
  persist();
  celebrateNewBadges();
}

function startGame(mode, level = "easy") {
  stopComputer();
  resetCoach();
  ui.strategyId = null;
  ui.mode = mode;
  ui.level = level;
  ui.playerColor = "w";
  ui.game = startState();
  ui.history = [];
  ui.lastMove = null;
  ui.flipped = false;
  ui.starsLeft = [];
  ui.collected = 0;
  ui.overlay = null;
  ui.celebration = null;
  resetBoardInteraction();
  ui.message =
    mode === "hotseat"
      ? "White goes first. Pass the device after each move."
      : level === "easy"
        ? "1v1 vs Pip. Your turn. Tap a piece."
        : "Your turn. Tap a piece.";
  ui.screen = "game";
  progress.games += 1;
  clearSavedGame();
  persist();
  refreshCoachTip();
  if (ui.coachTip) ui.message = ui.coachTip.text;
  render();
  if (mode === "cpu" && ui.game.turn !== ui.playerColor) queueComputer();
}

function resumeGame() {
  const saved = progress.savedGame;
  if (!saved) return;
  stopComputer();
  ui.mode = saved.mode;
  ui.level = saved.level || "easy";
  ui.playerColor = saved.playerColor || "w";
  ui.game = parseFen(saved.fen);
  ui.history = (saved.history || []).map((entry) => ({
    state: parseFen(entry.fen),
    lastMove: entry.lastMove,
    starsLeft: [],
    collected: 0,
  }));
  ui.lastMove = saved.lastMove || null;
  ui.flipped = false;
  ui.starsLeft = [];
  ui.collected = 0;
  ui.overlay = null;
  ui.celebration = null;
  resetBoardInteraction();
  ui.screen = "game";
  resetCoach();
  const status = gameStatus(ui.game);
  if (status.over) {
    finishGame(status);
    return;
  }
  if (ui.mode === "cpu" && ui.game.turn !== ui.playerColor) {
    ui.message = `${ui.opponentName} is thinking...`;
    render();
    queueComputer();
    return;
  }
  refreshCoachTip();
  ui.message = ui.coachTip ? ui.coachTip.text : (ui.mode === "hotseat" ? (ui.game.turn === "w" ? "White's turn." : "Black's turn.") : "Your turn. The game is still going.");
  render();
}

function squareList() {
  const squares = [];
  const ranks = ui.flipped ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const files = ui.flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  for (const rank of ranks) {
    for (const file of files) squares.push({ file, rank, name: algebraic(file, rank) });
  }
  return squares;
}

function canControl(color) {
  if (ui.locked) return false;
  if (ui.screen === "game" && ui.mode === "cpu") return color === ui.playerColor && ui.game.turn === ui.playerColor;
  if (ui.screen === "lesson-play" || ui.screen === "puzzle-play") return ui.game.turn === color;
  return ui.game.turn === color;
}

function onSquareTap(name) {
  if (ui.locked || ui.pendingPromo) return;
  sounds.tap();
  const file = name.charCodeAt(0) - 97;
  const rank = Number(name[1]) - 1;
  const piece = ui.game.board[rank][file];

  if (ui.selected) {
    const move = ui.legal.find((m) => m.to === name);
    if (move) {
      if (move.promotion) {
        ui.pendingPromo = move;
        render();
        return;
      }
      playMove(move);
      return;
    }
  }

  if (piece && canControl(piece.color)) {
    ui.selected = name;
    ui.legal = legalMovesFrom(ui.game, name);
    ui.hint = null;
    render();
    return;
  }

  ui.selected = null;
  ui.legal = [];
  render();
}

function playMove(move) {
  const before = ui.game;
  ui.history.push({ state: before, lastMove: ui.lastMove, starsLeft: [...ui.starsLeft], collected: ui.collected });
  ui.game = makeMove(before, move);
  ui.lastMove = move;
  resetBoardInteraction();
  if (move.capture) sounds.capture();
  else sounds.move();
  if (ui.screen === "game" && move.capture) {
    const cap = capturedSquare(before, move);
    const taken = cap ? before.board[cap.rank][cap.file] : null;
    if (taken && taken.type === "q" && before.turn === ui.playerColor) {
      progress.capturedQueen = true;
      persist();
      celebrateNewBadges();
    }
  }

  if (ui.screen === "lesson-play") {
    handleLessonMove(move);
    return;
  }
  if (ui.screen === "puzzle-play") {
    handlePuzzleMove(before, move);
    return;
  }
  handleGameMove();
}

function handleLessonMove(move) {
  const step = currentStep();
  const landed = move.to;
  let success = false;
  if (step.mode === "mate") success = goalAchieved(ui.history.at(-1).state, move, "mate");
  else if (step.mode === "escape-check") success = goalAchieved(ui.history.at(-1).state, move, "escape-check");
  else success = ui.starsLeft.includes(landed);

  if (!success) {
    sounds.gentle();
    ui.game = ui.history.pop().state;
    ui.lastMove = ui.history.at(-1)?.lastMove || null;
    setMessage(retry());
    render();
    return;
  }

  sounds.star();
  ui.starsLeft = ui.starsLeft.filter((s) => s !== landed);
  ui.collected += 1;
  const needed = step.need || 1;
  if (ui.collected >= needed || ui.starsLeft.length === 0 || step.mode) {
    finishLessonStep();
    return;
  }
  const keep = ui.starsLeft;
  loadFen(ui.lessonFen);
  ui.starsLeft = keep;
  ui.message = `${cheer()} Collect the next star.`;
  render();
}

function finishLessonStep() {
  const lesson = currentLesson();
  if (ui.stepIndex < lesson.steps.length - 1) {
    ui.stepIndex += 1;
    beginLessonStep();
    ui.message = `${cheer()} ${currentStep().text}`;
    render();
    return;
  }
  if (!progress.lessons[lesson.id]) {
    progress.lessons[lesson.id] = true;
    progress.stars += 3;
    persist();
  }
  celebrateNewBadges();
  sounds.win();
  ui.message = "Lesson done!";
  ui.overlay = {
    title: "Lesson done!",
    text: `You earned a badge for ${lesson.title}.`,
    action: "learn",
    label: "More lessons",
  };
  render();
}

function handlePuzzleMove(before, move) {
  const puzzle = currentPuzzle();
  if (goalAchieved(before, move, puzzle.goal)) {
    if (!progress.puzzles[puzzle.id]) {
      progress.puzzles[puzzle.id] = true;
      progress.stars += 1;
      persist();
    }
    celebrateNewBadges();
    sounds.win();
    ui.message = "Solved!";
    ui.overlay = {
      title: "Solved!",
      text: "You found a winning idea.",
      action: "puzzles",
      label: "More puzzles",
    };
    render();
    return;
  }
  sounds.gentle();
  const popped = ui.history.pop();
  ui.game = popped.state;
  ui.lastMove = popped.lastMove;
  setMessage("Not yet. Try another move.");
  render();
}

function handleGameMove() {
  const status = gameStatus(ui.game);
  if (status.check) sounds.check();
  if (status.over) {
    const before = ui.history.at(-1)?.state;
    if (coachActive() && before && before.turn === ui.playerColor && ui.lastMove) {
      const review = reviewPlayerMove(before, ui.lastMove, ui.playerColor, ui.coachHistory);
      noteCoachProgress(before, ui.lastMove, review);
      if (ui.strategyId) maybeFinishStrategy(before, ui.lastMove, ui.game);
    }
    finishGame(status);
    return;
  }
  if (ui.mode === "cpu" && ui.game.turn !== ui.playerColor) {
    const before = ui.history.at(-1)?.state;
    if (coachActive() && before && before.turn === ui.playerColor) {
      const review = reviewPlayerMove(before, ui.lastMove, ui.playerColor, ui.coachHistory);
      noteCoachProgress(before, ui.lastMove, review);
      if (ui.strategyId) maybeFinishStrategy(before, ui.lastMove, ui.game);
      if (review.kind === "blunder") {
        ui.coachWait = true;
        ui.queenMood = "encourage";
        ui.message = review.text;
        ui.coachTip = { kind: "blunder", text: review.text, squares: review.squares || [], from: review.move?.from, to: review.move?.to };
        saveUnfinishedGame();
        render();
        return;
      }
      if (review.kind === "great" || review.kind === "good") {
        ui.queenMood = "cheer";
        ui.message = review.text;
      }
    }
    if (!(coachActive() && ui.message && ui.queenMood === "cheer")) {
      ui.message = `${ui.level === "easy" || coachActive() ? ui.opponentName : "The computer"} is thinking...`;
    }
    saveUnfinishedGame();
    render();
    queueComputer();
    return;
  }
  if (status.check) ui.message = "Check! The king is in danger.";
  else if (ui.mode === "hotseat") ui.message = ui.game.turn === "w" ? "White's turn." : "Black's turn.";
  else {
    refreshCoachTip();
    ui.queenMood = ui.coachTip ? "think" : "idle";
    ui.message = ui.coachTip ? ui.coachTip.text : "Your turn.";
  }
  saveUnfinishedGame();
  render();
}

function takeBackCoachMove() {
  if (!ui.coachWait || !ui.history.length) return;
  const prev = ui.history.pop();
  ui.game = prev.state;
  ui.lastMove = prev.lastMove;
  if (ui.coachHistory.length) ui.coachHistory.pop();
  ui.coachWait = false;
  resetBoardInteraction();
  refreshCoachTip();
  ui.message = "Move taken back. Your turn.";
  if (ui.coachTip) ui.message = ui.coachTip.text;
  saveUnfinishedGame();
  render();
}

function keepCoachMove() {
  if (!ui.coachWait) return;
  ui.coachWait = false;
  ui.coachTip = null;
  ui.message = `${ui.opponentName} is thinking...`;
  render();
  queueComputer();
}

function maybeFinishStrategy(before, move, after) {
  const lesson = lessonById(ui.strategyId);
  if (!lesson || progress.strategyLessons?.[lesson.id]) return;
  if (!lessonGoalMet(lesson, before, move, after)) return;
  progress.strategyLessons = { ...(progress.strategyLessons || {}), [lesson.id]: true };
  progress.stars += 2;
  persist();
  celebrateNewBadges();
  sounds.win();
}

function finishGame(status) {
  let title = "Game over";
  let text = "Want to play again?";
  progress.gamesFinished = (progress.gamesFinished || 0) + 1;
  if (ui.mode === "cpu" && ui.level === "easy") {
    progress.beginnerGames = (progress.beginnerGames || 0) + 1;
  }
  if (status.result === "checkmate") {
    const playerWon = ui.mode === "hotseat" || status.winner === ui.playerColor;
    if (ui.mode === "hotseat") {
      title = "Checkmate!";
      text = status.winner === "w" ? "White wins. The game is over." : "Black wins. The game is over.";
      progress.hotseat += 1;
    } else if (playerWon) {
      title = "You won!";
      text = `Checkmate! You beat ${ui.level === "easy" ? ui.opponentName : "the computer"}.`;
      progress.wins += 1;
      progress.stars += 2;
    } else {
      title = "Good game!";
      text = `${ui.level === "easy" ? ui.opponentName : "The computer"} won by checkmate. You can try again.`;
    }
  } else if (status.result === "stalemate") {
    title = "Stalemate";
    text = "No legal moves, and the king is safe. It is a draw.";
  } else {
    title = "Draw";
    text = "Nobody wins this one. Nice playing.";
  }
  if (coachActive() || ui.coachMoments.length) {
    progress.coachGames = (progress.coachGames || 0) + 1;
  }
  clearSavedGame();
  persist();
  celebrateNewBadges();
  if (status.result === "checkmate") sounds.checkmate();
  else sounds.win();
  ui.message = title;
  ui.reviewMoments = coachActive() || ui.coachMoments.length ? selectReviewMoments(ui.coachMoments) : [];
  ui.reviewIndex = 0;
  if (ui.reviewMoments.length) {
    ui.overlay = null;
    ui.screen = "review";
    ui.reviewTitle = title;
    ui.reviewText = text;
    render();
    return;
  }
  ui.overlay = { title, text, action: "again", label: "Play Again" };
  render();
}

function queueComputer() {
  ui.locked = true;
  render();
  ui.cpuTimer = window.setTimeout(() => {
    ui.cpuTimer = null;
    let move = null;
    try {
      move = chooseMove(ui.game, coachActive() ? "easy" : ui.level);
    } catch {
      move = null;
    }
    if (!move) move = legalMoves(ui.game)[0] || null;
    ui.locked = false;
    if (!move) {
      handleGameMove();
      return;
    }
    ui.history.push({ state: ui.game, lastMove: ui.lastMove, starsLeft: [...ui.starsLeft], collected: ui.collected });
    ui.game = makeMove(ui.game, move);
    ui.lastMove = move;
    if (move.capture) sounds.capture();
    else sounds.move();
    handleGameMove();
  }, 420);
}

function undo() {
  if (!ui.history.length || ui.locked) return;
  if (ui.screen === "game" && ui.mode === "cpu") {
    const prev = ui.history.pop();
    ui.game = prev.state;
    ui.lastMove = prev.lastMove;
    if (ui.game.turn !== ui.playerColor && ui.history.length) {
      const playerPrev = ui.history.pop();
      ui.game = playerPrev.state;
      ui.lastMove = playerPrev.lastMove;
    }
  } else {
    const prev = ui.history.pop();
    ui.game = prev.state;
    ui.lastMove = prev.lastMove;
    ui.starsLeft = prev.starsLeft || ui.starsLeft;
    ui.collected = prev.collected ?? ui.collected;
  }
  resetBoardInteraction();
  ui.coachWait = false;
  ui.message = ui.screen === "game" ? "Move taken back. Your turn." : "Move taken back.";
  if (ui.screen === "game") {
    refreshCoachTip();
    if (ui.coachTip) ui.message = ui.coachTip.text;
    saveUnfinishedGame();
  }
  render();
}

function showHint() {
  if (ui.locked) return;
  let move = null;
  if (ui.screen === "puzzle-play") move = hintMove(ui.game, currentPuzzle().goal);
  else if (ui.screen === "lesson-play") {
    const step = currentStep();
    const moves = legalMoves(ui.game);
    move = moves.find((m) => ui.starsLeft.includes(m.to) || (step.mode && goalAchieved(ui.game, m, step.mode)));
  } else if (coachActive() && ui.coachTip?.move) move = ui.coachTip.move;
  else move = hintMove(ui.game);
  if (!move) return;
  ui.hint = move;
  ui.hintArmed = coachActive();
  ui.selected = move.from;
  ui.legal = legalMovesFrom(ui.game, move.from);
  ui.message = "Try the glowing squares.";
  render();
}

function choosePromotion(piece) {
  if (!ui.pendingPromo) return;
  const move = findLegalMove(ui.game, ui.pendingPromo.from, ui.pendingPromo.to, piece);
  ui.pendingPromo = null;
  if (move) playMove(move);
}

function boardHtml() {
  const status = gameStatus(ui.game);
  const king = status.check ? findKing(ui.game, ui.game.turn) : null;
  return `<div class="board-wrap"><div class="board" role="grid" aria-label="Chess board">${squareList()
    .map(({ file, rank, name }) => {
      const piece = ui.game.board[rank][file];
      const dark = (file + rank) % 2 === 0;
      const selected = ui.selected === name;
      const last = ui.lastMove && (ui.lastMove.from === name || ui.lastMove.to === name);
      const check = king && king.name === name;
      const legal = ui.legal.find((m) => m.to === name);
      const hint = ui.hint && (ui.hint.from === name || ui.hint.to === name);
      const coachMark = ui.coachTip?.squares?.includes(name);
      const star = ui.starsLeft.includes(name);
      const showFile = ui.flipped ? rank === 7 : rank === 0;
      const showRank = ui.flipped ? file === 7 : file === 0;
      return `<button class="sq ${dark ? "dark" : "light"} ${selected ? "selected" : ""} ${last ? "last" : ""} ${check ? "check" : ""} ${hint ? "selected" : ""} ${coachMark ? "coach-mark" : ""}" data-square="${name}" aria-label="${name}${piece ? " " + PIECE_NAMES[piece.type] : ""}">
        ${showRank ? `<span class="coords coord-rank">${rank + 1}</span>` : ""}
        ${showFile ? `<span class="coords coord-file">${name[0]}</span>` : ""}
        ${piece ? pieceSvg(piece.type, piece.color) : ""}
        ${star ? `<span class="star-mark">⭐</span>` : ""}
        ${legal && !piece && !star ? `<span class="dot"></span>` : ""}
        ${legal && piece ? `<span class="capture-ring"></span>` : ""}
      </button>`;
    })
    .join("")}</div>${coachArrowHtml()}</div>`;
}

function squarePoint(name) {
  const file = name.charCodeAt(0) - 97;
  const rank = Number(name[1]) - 1;
  const col = ui.flipped ? 7 - file : file;
  const row = ui.flipped ? rank : 7 - rank;
  return { x: col + 0.5, y: row + 0.5 };
}

function coachArrowHtml() {
  const tip = ui.coachTip;
  if (!tip?.from || !tip?.to || tip.from === tip.to) return "";
  const from = squarePoint(tip.from);
  const to = squarePoint(tip.to);
  return `<svg class="coach-arrow" viewBox="0 0 8 8" aria-hidden="true"><defs><marker id="coach-head" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto"><path d="M0,0 L4,2 L0,4 Z" fill="#c76b8a"></path></marker></defs><line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="#c76b8a" stroke-width="0.18" marker-end="url(#coach-head)"></line></svg>`;
}

function coachPanelHtml() {
  if (ui.mode !== "cpu") return "";
  const score = materialScore(ui.game, ui.playerColor);
  const total = Math.max(1, score.mine + score.theirs);
  const pct = Math.round((score.mine / total) * 100);
  const opening = openingChecklist(ui.game, ui.playerColor, ui.coachHistory);
  const items = [
    ["center", "Center pawn", opening.center],
    ["knights", "Knights out", opening.knights],
    ["bishops", "Bishop out", opening.bishops],
    ["castle", "Castle early", opening.castle],
    ["queen", "Queen stays home", opening.queenSafe],
    ["once", "Each piece once", opening.onceEach],
  ];
  return `<div class="coach-panel">
    <div class="coach-toggle-row">
      <button class="btn secondary" data-coach-toggle>${progress.coachMode === false ? "Coach off" : "Coach on"}</button>
      ${ui.coachWait ? `<button class="btn gold" data-coach-back>Try a different move</button><button class="btn secondary" data-coach-keep>Keep going</button>` : `<button class="btn gold" data-coach-hint>Show me a hint</button>`}
    </div>
    <div class="material-bar" aria-label="Material score"><span style="width:${pct}%"></span></div>
    <p class="lead">You ${score.mine} · Them ${score.theirs}. Pawn ${PIECE_POINTS.p}, knight or bishop ${PIECE_POINTS.n}, rook ${PIECE_POINTS.r}, queen ${PIECE_POINTS.q}.</p>
    ${opening.moveCount <= 10 ? `<ul class="opening-list">${items.map(([id, label, done]) => `<li class="${done ? "done" : ""}">${done ? "⭐" : "☆"} ${label}</li>`).join("")}</ul>` : ""}
  </div>`;
}

function topbar() {
  const soundLabel = progress.sound === false ? "🔇 Sound off" : "🔊 Sound on";
  return `<div class="topbar">
    <button class="brand" data-go="home" aria-label="Home">
      <img src="./assets/queen-logo.webp" alt="" />
      <h1>Little Queens</h1>
    </button>
    <div class="top-actions">
      <button class="icon-btn sticker-btn" data-go="badges" aria-label="Badges"><span aria-hidden="true">🏅</span><span class="btn-label"> Badges</span></button>
      <button class="icon-btn sound-btn" data-sound aria-label="Sound"><span aria-hidden="true">${progress.sound === false ? "🔇" : "🔊"}</span><span class="btn-label"> ${progress.sound === false ? "Sound off" : "Sound on"}</span></button>
      <button class="icon-btn sound-btn" data-music aria-label="Music"><span aria-hidden="true">${progress.music === false ? "🔈" : "🎵"}</span><span class="btn-label"> ${progress.music === false ? "Music off" : "Music on"}</span></button>
    </div>
  </div>`;
}

function overlayHtml() {
  if (ui.pendingPromo) {
    const color = ui.game.turn;
    return `<div class="overlay"><div class="dialog">
      <h3>Pick a new piece</h3>
      <p>The pawn reached the end!</p>
      <div class="promo-row">
        ${["q", "r", "b", "n"].map((t) => `<button data-promo="${t}" aria-label="${PIECE_NAMES[t]}">${pieceSvg(t, color)}</button>`).join("")}
      </div>
    </div></div>`;
  }
  if (ui.celebration?.length) {
    const badge = ui.celebration[0];
    return `<div class="overlay"><div class="dialog">
      ${queenHtml("cheer", "queen-bounce")}
      <div class="badge-burst">${badge.icon}</div>
      <h3>New badge!</h3>
      <p>${badge.label}</p>
      <p>${badge.how}</p>
      <div class="dialog-actions">
        <button class="btn" data-dismiss-badge>Yay!</button>
      </div>
    </div></div>`;
  }
  if (!ui.overlay) return "";
  const again = ui.overlay.action === "again";
  return `<div class="overlay"><div class="dialog">
    ${queenHtml(ui.overlay.title === "Good game!" ? "encourage" : "cheer", "queen-bounce")}
    <h3>${ui.overlay.title}</h3>
    <p>${ui.overlay.text}</p>
    <div class="dialog-actions">
      <button class="btn" ${again ? "data-again" : `data-go="${ui.overlay.action}"`}>${ui.overlay.label}</button>
      <button class="btn secondary" data-go="home">Home</button>
    </div>
  </div></div>`;
}

function homeScreen() {
  return `${topbar()}
    <section class="hero">
      ${queenHtml("idle", progress.seenHome ? "queen-welcome" : "queen-idle")}
      <div>
        <h2>${progress.seenHome ? "Welcome back, Little Queen!" : "Hello, friend!"}</h2>
        <p>${progress.seenHome ? "I missed you. Ready to play?" : "Learn the pieces, solve tiny puzzles, and play a friendly game."}</p>
        <div class="star-pill">⭐ ${progress.stars} stars</div>
      </div>
    </section>
    <section class="menu">
      <button class="card-btn featured" data-start="cpu" data-level="easy"><span class="emoji">♟️</span><span><strong>1v1 vs Beginner</strong><span>Play a full game with Pip.</span></span></button>
      <button class="card-btn" data-go="strategy"><span class="emoji">🧠</span><span><strong>Strategy</strong><span>Coach tips and short practice games.</span></span></button>
      ${progress.savedGame ? `<button class="card-btn" data-resume><span class="emoji">⏸️</span><span><strong>Resume game</strong><span>Keep playing where you stopped.</span></span></button>` : ""}
      <button class="card-btn" data-go="flags"><span class="emoji">🏳️</span><span><strong>World Flags</strong><span>Quiz, memory, and trivia.</span></span></button>
      <button class="card-btn" data-go="learn"><span class="emoji">📖</span><span><strong>Learn</strong><span>See how each piece moves.</span></span></button>
      <button class="card-btn" data-go="puzzles"><span class="emoji">🧩</span><span><strong>Puzzles</strong><span>Tiny chess riddles.</span></span></button>
      <button class="card-btn" data-go="play"><span class="emoji">👑</span><span><strong>More games</strong><span>Clever, brave, or two players.</span></span></button>
      <button class="card-btn" data-go="quests"><span class="emoji">🗺️</span><span><strong>Quests</strong><span>See what to try next.</span></span></button>
      <button class="card-btn" data-go="badges"><span class="emoji">🏅</span><span><strong>Badges</strong><span>Your cute badge collection.</span></span></button>
    </section>
    <p class="footer-note">No ads. Progress stays on this device.</p>`;
}

function learnScreen() {
  return `${topbar()}
    <section class="panel">
      <h2>Learn</h2>
      <p class="lead">Tap a lesson. Move the piece onto the stars.</p>
      <div class="grid-2" style="margin-top:12px">
        ${LESSONS.map((lesson) => `<button class="lesson-tile ${progress.lessons[lesson.id] ? "done" : ""}" data-lesson="${lesson.id}">
          <div class="tile-piece">${pieceSvg(lesson.piece, "w")}</div>
          <strong>${lesson.title}</strong>
          <div>${lesson.blurb}</div>
        </button>`).join("")}
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="home">Home</button></div>
    </section>`;
}

function puzzlesScreen() {
  return `${topbar()}
    <section class="panel">
      <h2>Puzzles</h2>
      <p class="lead">Find a good move. Any move that works is okay.</p>
      <div class="grid-2" style="margin-top:12px">
        ${PUZZLES.map((puzzle, i) => `<button class="puzzle-tile ${progress.puzzles[puzzle.id] ? "done" : ""}" data-puzzle="${puzzle.id}">
          <strong>${i + 1}. ${puzzle.title}</strong>
          <div>${puzzle.goal === "mate" ? "Checkmate in one" : puzzle.goal === "escape-check" ? "Get out of check" : "Take a free piece"}</div>
        </button>`).join("")}
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="home">Home</button></div>
    </section>`;
}

function playScreen() {
  return `${topbar()}
    <section class="panel">
      <h2>Play</h2>
      <p class="lead">Play a whole game until checkmate or a draw.</p>
      <div class="menu" style="margin-top:12px">
        ${progress.savedGame ? `<button class="choice" data-resume><strong>Resume game</strong><div>Keep playing the unfinished game.</div></button>` : ""}
        <button class="choice featured" data-start="cpu" data-level="easy"><strong>1v1 vs Beginner</strong><div>Pip is a friendly beginner. The game goes to the end.</div></button>
        <button class="choice" data-start="cpu" data-level="clever"><strong>Clever computer</strong><div>A little more tricky.</div></button>
        <button class="choice" data-start="cpu" data-level="brave"><strong>Brave computer</strong><div>Thinks two moves ahead.</div></button>
        <button class="choice" data-start="hotseat"><strong>Two players</strong><div>Pass the device and take turns.</div></button>
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="home">Home</button></div>
    </section>`;
}

function playSurface(title, back) {
  return `${topbar()}
    <section class="play-layout">
      <div>
        <div class="play-head"><h2>${title}</h2></div>
        ${boardHtml()}
      </div>
      <div>
        <div class="coach-speech">${coachActive() || ui.screen === "game" && ui.mode === "cpu" ? queenHtml(ui.queenMood, "queen-idle") : ""}${""}<p class="speech">${ui.message}</p></div>
        ${ui.screen === "game" ? coachPanelHtml() : ""}
        <div class="controls" style="margin-top:12px">
          <button class="btn gold" data-hint>Hint</button>
          <button class="btn secondary" data-undo ${ui.history.length ? "" : "disabled"}>Undo</button>
          <button class="btn secondary" data-go="${back}">Back</button>
        </div>
      </div>
    </section>`;
}

function gameTitle() {
  if (ui.mode === "hotseat") return "Two players";
  if (ui.level === "easy") return "1v1 vs Pip";
  if (ui.level === "clever") return "Clever computer";
  return "Brave computer";
}

function questsScreen() {
  return `${topbar()}
    <section class="panel">
      <h2>Quests</h2>
      <p class="lead">Finish quests at your own pace. No rush.</p>
      <div class="quest-list">
        ${QUESTS.map((quest) => {
          const state = questProgress(quest, progress);
          const pct = Math.round((state.current / state.goal) * 100);
          return `<div class="quest ${state.done ? "done" : ""}">
            <strong>${quest.title}</strong>
            <div>${quest.blurb}</div>
            <div class="quest-bar"><span style="width:${pct}%"></span></div>
            <div class="quest-count">${state.done ? "Done!" : `${state.current} / ${state.goal}`}</div>
          </div>`;
        }).join("")}
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="home">Home</button></div>
    </section>`;
}

function badgesScreen() {
  const earned = BADGES.filter((badge) => badgeEarned(badge, progress, PUZZLES.length)).length;
  return `${topbar()}
    <section class="panel">
      <h2>Badges</h2>
      <p class="lead">${earned} of ${BADGES.length} badges. Locked badges show how to earn them.</p>
      <div class="stickers" style="margin-top:12px">
        ${BADGES.map((badge) => {
          const open = badgeEarned(badge, progress, PUZZLES.length);
          return `<div class="sticker ${open ? "" : "locked"}"><div class="badge-icon">${open ? badge.icon : "🔒"}</div><strong>${badge.label}</strong><div class="badge-how">${badge.how}</div></div>`;
        }).join("")}
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="home">Home</button></div>
    </section>`;
}

function flagImg(code, alt) {
  return `<img class="flag-img" src="${flagSrc(code)}" alt="${alt}" width="640" height="480" />`;
}

function queenSrc(mood = ui.queenMood) {
  if (mood === "cheer") return "./assets/queen-cheer.webp";
  if (mood === "think") return "./assets/queen-think.webp";
  if (mood === "encourage") return "./assets/queen-encourage.webp";
  return "./assets/queen.webp";
}

function queenHtml(mood = ui.queenMood, motion = "queen-idle") {
  return `<span class="queen-motion ${motion}"><img class="queen-mascot queen-swap" src="${queenSrc(mood)}" alt="Little Queen" /></span>`;
}

function stopFlagTimer() {
  if (ui.timerHandle) {
    clearInterval(ui.timerHandle);
    ui.timerHandle = null;
  }
}

function startFlagTimer() {
  stopFlagTimer();
  const flag = ui.flag;
  if (!flag || flag.mode === "memory" || !flag.question || flag.feedback) return;
  const seconds = timerSeconds(flag.level, progress.flagTimer !== false);
  flag.timerSeconds = seconds;
  flag.timerStarted = Date.now();
  if (!seconds) return;
  ui.timerHandle = setInterval(() => {
    if (!ui.flag?.question || ui.screen !== "flag-play") {
      stopFlagTimer();
      return;
    }
    const ratio = timerProgress(ui.flag.timerStarted, ui.flag.timerSeconds);
    const bar = document.querySelector(".timer-bar span");
    const wrap = document.querySelector(".timer-bar");
    if (bar) bar.style.transform = `scaleX(${ratio})`;
    if (wrap) wrap.classList.toggle("soon", ratio <= 0.28);
    const tickSecond = Math.ceil(ratio * ui.flag.timerSeconds);
    if (ratio <= 0.28 && ratio > 0 && ui.flag.lastTick !== tickSecond) {
      ui.flag.lastTick = tickSecond;
      sounds.tick();
    }
    if (ratio <= 0) {
      stopFlagTimer();
      timeUpFlag();
    }
  }, 250);
}

function timeUpFlag() {
  const flag = ui.flag;
  if (!flag?.question || flag.feedback) return;
  flag.asked += 1;
  flag.streak = 0;
  flag.picked = null;
  flag.feedback = "timeout";
  sounds.gentle();
  ui.queenMood = "encourage";
  flag.message = flagFeedbackMessage("timeout", flag.question);
  markFlagLearned(progress, flag.question.answer.code);
  persist();
  render();
  window.setTimeout(() => advanceFlagQuestion(), 1800);
}

function advanceFlagQuestion() {
  if (!ui.flag || ui.screen !== "flag-play") return;
  if (ui.flag.asked >= ui.flag.total) finishFlagGame();
  else {
    ui.queenMood = "think";
    ui.flag.feedback = null;
    ui.flag.picked = null;
    nextFlagQuestion();
    render();
    startFlagTimer();
  }
}

function flagsMenuScreen() {
  const learned = learnedCount(progress);
  return `${topbar()}
    <section class="panel">
      <h2>World Flags</h2>
      <p class="lead">Learn flags from around the world. You know ${learned} of ${COUNTRIES.length}.</p>
      <div class="menu" style="margin-top:12px">
        <button class="choice featured" data-flag-pick="quiz"><strong>Flag quiz</strong><div>See a flag. Pick the country.</div></button>
        <button class="choice" data-flag-pick="reverse"><strong>Find the flag</strong><div>See a country. Pick its flag.</div></button>
        <button class="choice" data-flag-pick="memory"><strong>Memory match</strong><div>Match flags with country names.</div></button>
        <button class="choice" data-flag-pick="trivia"><strong>Flag trivia</strong><div>Capitals, continents, and colors.</div></button>
        <button class="choice" data-go="flag-collection"><strong>My flag collection</strong><div>${learned} flags learned.</div></button>
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="home">Home</button></div>
    </section>`;
}

function flagLevelScreen() {
  const mode = ui.flagPick || "quiz";
  const titles = { quiz: "Flag quiz", reverse: "Find the flag", memory: "Memory match", trivia: "Flag trivia" };
  return `${topbar()}
    <section class="panel">
      <h2>${titles[mode]}</h2>
      <p class="lead">Pick a level. Easy has lots of time.</p>
      <div class="menu" style="margin-top:12px">
        ${Object.values(LEVELS).map((level) => `<button class="choice ${level.id === "easy" ? "featured" : ""}" data-flag-start="${mode}" data-level="${level.id}"><strong>${level.label}</strong><div>${level.blurb}</div></button>`).join("")}
      </div>
      <div class="controls" style="margin-top:12px">
        <button class="btn secondary" data-timer-toggle>${progress.flagTimer === false ? "Timer off" : "Timer on"}</button>
        <button class="btn secondary" data-go="flags">Back</button>
      </div>
    </section>`;
}

function flagCollectionScreen() {
  return `${topbar()}
    <section class="panel">
      <h2>My flags</h2>
      <p class="lead">${learnedCount(progress)} of ${COUNTRIES.length} flags learned.</p>
      <div class="flag-grid">
        ${COUNTRIES.map((country) => {
          const open = Boolean(progress.flagsLearned?.[country.code]);
          return `<div class="flag-card ${open ? "" : "locked"}">${open ? flagImg(country.code, country.name) : `<div class="flag-locked">?</div>`}<span>${open ? country.name : "Not yet"}</span></div>`;
        }).join("")}
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="flags">Back</button></div>
    </section>`;
}

function startFlagGame(mode, level, continent = "World") {
  unlockAudio();
  stopFlagTimer();
  ui.queenMood = mode === "memory" ? "idle" : "think";
  setMusicMood("game");
  ui.flag = {
    mode,
    level,
    continent,
    score: 0,
    asked: 0,
    streak: 0,
    total: mode === "memory" ? 0 : 8,
    message: "You can do it!",
    question: null,
    feedback: null,
    picked: null,
    deck: [],
    open: [],
    matched: [],
    lock: false,
  };
  if (mode === "memory") {
    ui.flag.deck = makeMemoryDeck({ level, continent });
    ui.flag.message = "Find the matching pairs.";
  } else {
    nextFlagQuestion();
  }
  ui.screen = "flag-play";
  render();
  startFlagTimer();
}

function nextFlagQuestion() {
  const flag = ui.flag;
  if (flag.mode === "trivia") flag.question = makeTriviaRound({ level: flag.level, continent: flag.continent });
  else flag.question = makeQuizRound({ level: flag.level, continent: flag.continent, reverse: flag.mode === "reverse" });
  flag.message = flag.question.prompt;
}

function noteFlagStreak() {
  progress.bestFlagStreak = Math.max(progress.bestFlagStreak || 0, ui.flag.streak);
}

function finishFlagGame() {
  const flag = ui.flag;
  if (flag.mode === "quiz") progress.flagQuizzes = (progress.flagQuizzes || 0) + 1;
  if (flag.mode === "reverse") progress.flagReverse = (progress.flagReverse || 0) + 1;
  if (flag.mode === "trivia") progress.triviaRounds = (progress.triviaRounds || 0) + 1;
  if (flag.mode === "memory") progress.memoryWins = (progress.memoryWins || 0) + 1;
  progress.flagLevels = { ...(progress.flagLevels || {}), [flag.level]: true };
  persist();
  celebrateNewBadges();
  sounds.win();
  ui.queenMood = "cheer";
  ui.overlay = {
    title: "Great job!",
    text: flag.mode === "memory" ? "You found every pair!" : `You got ${flag.score} right. Want another round?`,
    action: "flags",
    label: "More flags",
  };
  render();
}

function answerFlag(index) {
  const flag = ui.flag;
  if (!flag?.question || flag.feedback || ui.overlay) return;
  stopFlagTimer();
  const choice = flag.question.choices[index];
  const correct = flagChoiceIsCorrect(flag.question, choice);
  flag.asked += 1;
  flag.picked = index;
  if (correct) {
    flag.score += 1;
    flag.streak += 1;
    flag.feedback = "correct";
    noteFlagStreak();
    markFlagLearned(progress, flag.question.answer.code);
    persist();
    celebrateNewBadges();
    sounds.correct();
    ui.queenMood = "cheer";
    flag.message = flagFeedbackMessage("correct", flag.question, cheer());
  } else {
    flag.streak = 0;
    flag.feedback = "wrong";
    sounds.wrong();
    ui.queenMood = "encourage";
    flag.message = flagFeedbackMessage("wrong", flag.question);
    markFlagLearned(progress, flag.question.answer.code);
    persist();
  }
  render();
  window.setTimeout(() => advanceFlagQuestion(), 1800);
}

function flipMemory(id) {
  const flag = ui.flag;
  if (!flag || flag.lock || flag.matched.includes(id) || flag.open.includes(id)) return;
  sounds.flip();
  flag.open.push(id);
  if (flag.open.length < 2) {
    render();
    return;
  }
  const [aId, bId] = flag.open;
  const a = flag.deck.find((card) => card.id === aId);
  const b = flag.deck.find((card) => card.id === bId);
  if (cardsMatch(a, b)) {
    flag.matched.push(aId, bId);
    flag.open = [];
    flag.streak += 1;
    noteFlagStreak();
    markFlagLearned(progress, a.code);
    persist();
    celebrateNewBadges();
    sounds.correct();
    ui.queenMood = "cheer";
    flag.message = `${cheer()} ${a.name}!`;
    if (flag.matched.length === flag.deck.length) {
      render();
      window.setTimeout(() => finishFlagGame(), 700);
      return;
    }
    render();
    return;
  }
  flag.lock = true;
  flag.streak = 0;
  sounds.wrong();
  ui.queenMood = "encourage";
  flag.message = "Try another pair.";
  render();
  window.setTimeout(() => {
    if (!ui.flag) return;
    ui.flag.open = [];
    ui.flag.lock = false;
    ui.flag.message = "Find the matching pairs.";
    render();
  }, 800);
}

function flagPlayScreen() {
  const flag = ui.flag;
  if (!flag) return flagsMenuScreen();
  if (flag.mode === "memory") {
    return `${topbar()}
      <section class="panel">
        <h2>Memory match</h2>
        <div class="timer-wrap">${queenHtml(ui.queenMood, ui.queenMood === "idle" ? "queen-idle" : "queen-bounce")}<p class="speech">${flag.message}</p></div>
        <div class="memory-grid">
          ${flag.deck.map((card) => {
            const show = flag.open.includes(card.id) || flag.matched.includes(card.id);
            const face = card.face === "flag" ? flagImg(card.code, card.name) : `<strong>${card.name}</strong>`;
            return `<button class="memory-card ${show ? "open" : ""}" data-memory="${card.id}" ${flag.matched.includes(card.id) ? "disabled" : ""}>${show ? face : "★"}</button>`;
          }).join("")}
        </div>
        <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="flags">Back</button></div>
      </section>`;
  }
  const q = flag.question;
  const feedback = Boolean(flag.feedback);
  const questionNumber = Math.min(feedback ? flag.asked : flag.asked + 1, flag.total);
  return `${topbar()}
    <section class="panel">
      <h2>${flag.mode === "trivia" ? "Flag trivia" : flag.mode === "reverse" ? "Find the flag" : "Flag quiz"}</h2>
      <p class="speech">${flag.message}</p>
      ${feedback
        ? `<div class="timer-wrap feedback">${queenHtml(ui.queenMood, "queen-bounce")}</div>`
        : q && progress.flagTimer !== false
          ? `<div class="timer-wrap">${queenHtml("think")}<div class="timer-bar"><span></span></div></div>`
          : `<div class="timer-wrap">${queenHtml(ui.queenMood)}<span></span></div>`}
      ${q && flag.mode !== "reverse" && q.kind !== "look" ? `<div class="flag-hero">${flagImg(q.answer.code, "Flag")}</div>` : ""}
      <div class="flag-choices">
        ${q ? q.choices.map((choice, index) => {
          const right = feedback && flagChoiceIsCorrect(q, choice);
          const pickedWrong = feedback && flag.picked === index && !right;
          const state = `${right ? " correct" : ""}${pickedWrong ? " picked-wrong" : ""}`;
          const face = flag.mode === "reverse" || q.kind === "look"
            ? flagImg(choice.code, choice.name || choice.label)
            : (choice.name || choice.label);
          return `<button class="flag-choice${state}" data-flag-answer="${index}" ${feedback ? "disabled" : ""}>${face}</button>`;
        }).join("") : ""}
      </div>
      <p class="lead">Score: ${flag.score} · Question ${questionNumber} of ${flag.total}</p>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="flags">Back</button></div>
    </section>`;
}

function bindFlagControls() {
  app.querySelectorAll("[data-flag-pick]").forEach((el) => {
    el.addEventListener("click", () => {
      ui.flagPick = el.getAttribute("data-flag-pick");
      ui.screen = "flag-level";
      render();
    });
  });
  app.querySelector("[data-timer-toggle]")?.addEventListener("click", () => {
    progress.flagTimer = progress.flagTimer === false;
    persist();
    render();
  });
  app.querySelectorAll("[data-flag-start]").forEach((el) => {
    el.addEventListener("click", () => startFlagGame(el.getAttribute("data-flag-start"), el.getAttribute("data-level") || "easy", el.getAttribute("data-continent") || "World"));
  });
  app.querySelectorAll("[data-flag-answer]").forEach((el) => {
    el.addEventListener("click", () => answerFlag(Number(el.getAttribute("data-flag-answer"))));
  });
  app.querySelectorAll("[data-memory]").forEach((el) => {
    el.addEventListener("click", () => flipMemory(el.getAttribute("data-memory")));
  });
}

function strategyScreen() {
  return `${topbar()}
    <section class="panel">
      <h2>Strategy</h2>
      <p class="lead">The queen coaches one idea, then you practice it in a game.</p>
      <div class="menu" style="margin-top:12px">
        ${STRATEGY_LESSONS.map((lesson) => {
          const done = Boolean(progress.strategyLessons?.[lesson.id]);
          return `<button class="choice ${done ? "" : ""}" data-strategy="${lesson.id}"><strong>${done ? "⭐ " : ""}${lesson.title}</strong><div>${lesson.idea}</div></button>`;
        }).join("")}
      </div>
      <div class="controls" style="margin-top:14px"><button class="btn secondary" data-go="home">Home</button></div>
    </section>`;
}

function startStrategyLesson(id) {
  const lesson = lessonById(id);
  if (!lesson) return;
  startGame("cpu", "easy");
  ui.strategyId = id;
  ui.game = parseFen(lesson.fen);
  ui.history = [];
  ui.lastMove = null;
  resetCoach();
  ui.message = lesson.idea;
  refreshCoachTip();
  if (ui.coachTip) ui.message = `${lesson.idea} ${ui.coachTip.text}`;
  render();
}

function miniBoardHtml(fen) {
  const state = parseFen(fen);
  const ranks = [7, 6, 5, 4, 3, 2, 1, 0];
  const files = [0, 1, 2, 3, 4, 5, 6, 7];
  let squares = "";
  for (const rank of ranks) {
    for (const file of files) {
      const piece = state.board[rank][file];
      const dark = (file + rank) % 2 === 0;
      squares += `<div class="sq ${dark ? "dark" : "light"}">${piece ? pieceSvg(piece.type, piece.color) : ""}</div>`;
    }
  }
  return `<div class="board-wrap mini-board"><div class="board">${squares}</div></div>`;
}

function reviewScreen() {
  const moment = ui.reviewMoments[ui.reviewIndex];
  return `${topbar()}
    <section class="panel">
      <h2>${ui.reviewTitle || "Game review"}</h2>
      <div class="coach-speech">${queenHtml(moment?.kind === "great" ? "cheer" : "encourage", "queen-idle")}<p class="speech">${ui.reviewText || ""}</p></div>
      ${moment ? `<p class="lead">Moment ${ui.reviewIndex + 1} of ${ui.reviewMoments.length}</p><p class="speech">${moment.text}</p>${miniBoardHtml(moment.fen)}` : `<p class="lead">You played a calm game.</p>`}
      <div class="controls" style="margin-top:12px">
        ${moment ? `<button class="btn gold" data-review-retry>Try it again</button>` : ""}
        ${ui.reviewIndex < ui.reviewMoments.length - 1 ? `<button class="btn secondary" data-review-next>Next moment</button>` : ""}
        <button class="btn" data-again>Play Again</button>
        <button class="btn secondary" data-go="home">Home</button>
      </div>
    </section>`;
}

function retryReviewMoment() {
  const moment = ui.reviewMoments[ui.reviewIndex];
  if (!moment) return;
  stopComputer();
  resetCoach();
  ui.game = parseFen(moment.fen);
  ui.history = [];
  ui.lastMove = null;
  ui.overlay = null;
  ui.screen = "game";
  ui.mode = "cpu";
  ui.playerColor = ui.game.turn;
  refreshCoachTip();
  ui.message = "Try this moment again.";
  render();
}

function render() {
  let html = "";
  if (ui.screen === "home") html = homeScreen();
  else if (ui.screen === "learn") html = learnScreen();
  else if (ui.screen === "puzzles") html = puzzlesScreen();
  else if (ui.screen === "play") html = playScreen();
  else if (ui.screen === "lesson-play") html = playSurface(currentLesson().title, "learn");
  else if (ui.screen === "puzzle-play") html = playSurface(currentPuzzle().title, "puzzles");
  else if (ui.screen === "quests") html = questsScreen();
  else if (ui.screen === "badges" || ui.screen === "stickers") html = badgesScreen();
  else if (ui.screen === "game") html = playSurface(gameTitle(), "play");
  else if (ui.screen === "flags") html = flagsMenuScreen();
  else if (ui.screen === "flag-level") html = flagLevelScreen();
  else if (ui.screen === "flag-collection") html = flagCollectionScreen();
  else if (ui.screen === "flag-play") html = flagPlayScreen();
  else if (ui.screen === "strategy") html = strategyScreen();
  else if (ui.screen === "review") html = reviewScreen();
  app.innerHTML = html + overlayHtml();
  bind();
  if (ui.screen === "flag-play" && ui.flag?.question && !ui.flag.feedback && ui.flag.timerStarted) {
    const bar = document.querySelector(".timer-bar span");
    if (bar) bar.style.transform = `scaleX(${timerProgress(ui.flag.timerStarted, ui.flag.timerSeconds)})`;
  }
}

function bind() {
  app.querySelectorAll("[data-go]").forEach((el) => {
    el.addEventListener("click", () => go(el.getAttribute("data-go")));
  });
  app.querySelectorAll("[data-lesson]").forEach((el) => {
    el.addEventListener("click", () => startLesson(el.getAttribute("data-lesson")));
  });
  app.querySelectorAll("[data-puzzle]").forEach((el) => {
    el.addEventListener("click", () => startPuzzle(el.getAttribute("data-puzzle")));
  });
  app.querySelectorAll("[data-start]").forEach((el) => {
    el.addEventListener("click", () => startGame(el.getAttribute("data-start"), el.getAttribute("data-level") || "easy"));
  });
  app.querySelector("[data-resume]")?.addEventListener("click", resumeGame);
  app.querySelector("[data-again]")?.addEventListener("click", () => startGame(ui.mode, ui.level));
  app.querySelector("[data-dismiss-badge]")?.addEventListener("click", () => {
    ui.celebration = ui.celebration.slice(1);
    if (!ui.celebration.length) ui.celebration = null;
    render();
  });
  app.querySelectorAll("[data-square]").forEach((el) => {
    el.addEventListener("click", () => onSquareTap(el.getAttribute("data-square")));
  });
  app.querySelector("[data-hint]")?.addEventListener("click", showHint);
  app.querySelector("[data-coach-hint]")?.addEventListener("click", showHint);
  app.querySelector("[data-coach-back]")?.addEventListener("click", takeBackCoachMove);
  app.querySelector("[data-coach-keep]")?.addEventListener("click", keepCoachMove);
  app.querySelector("[data-coach-toggle]")?.addEventListener("click", () => {
    progress.coachMode = progress.coachMode === false;
    persist();
    refreshCoachTip();
    render();
  });
  app.querySelectorAll("[data-strategy]").forEach((el) => {
    el.addEventListener("click", () => startStrategyLesson(el.getAttribute("data-strategy")));
  });
  app.querySelector("[data-review-next]")?.addEventListener("click", () => {
    ui.reviewIndex = Math.min(ui.reviewMoments.length - 1, ui.reviewIndex + 1);
    render();
  });
  app.querySelector("[data-review-retry]")?.addEventListener("click", retryReviewMoment);
  app.querySelector("[data-undo]")?.addEventListener("click", undo);
  app.querySelector("[data-sound]")?.addEventListener("click", () => {
    unlockAudio();
    progress.sound = progress.sound === false;
    setSoundEnabled(progress.sound !== false);
    persist();
    render();
  });
  app.querySelector("[data-music]")?.addEventListener("click", () => {
    unlockAudio();
    progress.music = progress.music === false;
    setMusicEnabled(progress.music !== false);
    persist();
    render();
  });
  bindFlagControls();
  app.querySelectorAll("[data-promo]").forEach((el) => {
    el.addEventListener("click", () => choosePromotion(el.getAttribute("data-promo")));
  });
}

document.addEventListener("pointerdown", () => unlockAudio(), { once: true });

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

render();
if (!progress.seenHome) {
  progress.seenHome = true;
  saveProgress(progress);
}
