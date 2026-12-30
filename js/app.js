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
import { sounds, setSoundEnabled } from "./sound.js";

const CHEERS = ["Nice!", "You did it!", "Sparkly move!", "Great job!", "Yes!"];
const RETRY = ["Try a star square.", "Almost! Try again.", "You can do it.", "Look for a safe square."];

const app = document.getElementById("app");
const progress = loadProgress();
syncLegacyBadges(progress, PUZZLES.length);
saveProgress(progress);
setSoundEnabled(progress.sound !== false);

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
  sounds.win();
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

function startGame(mode, level = "easy") {
  stopComputer();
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
  ui.message = ui.mode === "hotseat" ? (ui.game.turn === "w" ? "White's turn." : "Black's turn.") : "Your turn. The game is still going.";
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
    finishGame(status);
    return;
  }
  if (ui.mode === "cpu" && ui.game.turn !== ui.playerColor) {
    ui.message = `${ui.level === "easy" ? ui.opponentName : "The computer"} is thinking...`;
    saveUnfinishedGame();
    render();
    queueComputer();
    return;
  }
  if (status.check) ui.message = "Check! The king is in danger.";
  else if (ui.mode === "hotseat") ui.message = ui.game.turn === "w" ? "White's turn." : "Black's turn.";
  else ui.message = "Your turn.";
  saveUnfinishedGame();
  render();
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
  clearSavedGame();
  persist();
  celebrateNewBadges();
  sounds.win();
  ui.message = title;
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
      move = chooseMove(ui.game, ui.level);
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
  ui.message = ui.screen === "game" ? "Move taken back. Your turn." : "Move taken back.";
  if (ui.screen === "game") saveUnfinishedGame();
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
  } else move = hintMove(ui.game);
  if (!move) return;
  ui.hint = move;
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
      const star = ui.starsLeft.includes(name);
      const showFile = ui.flipped ? rank === 7 : rank === 0;
      const showRank = ui.flipped ? file === 7 : file === 0;
      return `<button class="sq ${dark ? "dark" : "light"} ${selected ? "selected" : ""} ${last ? "last" : ""} ${check ? "check" : ""} ${hint ? "selected" : ""}" data-square="${name}" aria-label="${name}${piece ? " " + PIECE_NAMES[piece.type] : ""}">
        ${showRank ? `<span class="coords coord-rank">${rank + 1}</span>` : ""}
        ${showFile ? `<span class="coords coord-file">${name[0]}</span>` : ""}
        ${piece ? pieceSvg(piece.type, piece.color) : ""}
        ${star ? `<span class="star-mark">⭐</span>` : ""}
        ${legal && !piece && !star ? `<span class="dot"></span>` : ""}
        ${legal && piece ? `<span class="capture-ring"></span>` : ""}
      </button>`;
    })
    .join("")}</div></div>`;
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
      <img src="./assets/queen.webp" alt="" width="120" />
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
    <img src="./assets/queen.webp" alt="" width="120" />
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
      <img src="./assets/queen.webp" alt="Little Queen" />
      <div>
        <h2>Hello, friend!</h2>
        <p>Learn the pieces, solve tiny puzzles, and play a friendly game.</p>
        <div class="star-pill">⭐ ${progress.stars} stars</div>
      </div>
    </section>
    <section class="menu">
      <button class="card-btn featured" data-start="cpu" data-level="easy"><span class="emoji">♟️</span><span><strong>1v1 vs Beginner</strong><span>Play a full game with Pip.</span></span></button>
      ${progress.savedGame ? `<button class="card-btn" data-resume><span class="emoji">⏸️</span><span><strong>Resume game</strong><span>Keep playing where you stopped.</span></span></button>` : ""}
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
        <p class="speech">${ui.message}</p>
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
  app.innerHTML = html + overlayHtml();
  bind();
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
  app.querySelector("[data-undo]")?.addEventListener("click", undo);
  app.querySelector("[data-sound]")?.addEventListener("click", () => {
    progress.sound = progress.sound === false;
    setSoundEnabled(progress.sound !== false);
    persist();
    render();
  });
  app.querySelectorAll("[data-promo]").forEach((el) => {
    el.addEventListener("click", () => choosePromotion(el.getAttribute("data-promo")));
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

render();
