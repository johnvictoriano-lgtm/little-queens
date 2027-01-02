/** Strategy coach for Little Queens. Simple checks a 7-year-old can use during a real game. */

import {
  PIECE_VALUE,
  algebraic,
  findKing,
  gameStatus,
  isSquareAttacked,
  legalMoves,
  makeMove,
  opponent,
  parseFen,
  parseSquare,
} from "./chess.js";

export const PIECE_POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE_WORDS = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

const CENTER = new Set(["d4", "e4", "d5", "e5"]);

function eachPiece(state, color, visit) {
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = state.board[rank][file];
      if (piece && (!color || piece.color === color)) visit(piece, file, rank, algebraic(file, rank));
    }
  }
}

export function attackersOf(state, square, byColor) {
  const target = typeof square === "string" ? parseSquare(square) : square;
  const found = [];
  eachPiece(state, byColor, (piece, file, rank, name) => {
    if (pieceAttacks(state, file, rank, target.file, target.rank)) found.push({ piece, square: name });
  });
  return found;
}

function pieceAttacks(state, fromFile, fromRank, toFile, toRank) {
  const piece = state.board[fromRank][fromFile];
  if (!piece) return false;
  const df = toFile - fromFile;
  const dr = toRank - fromRank;
  if (piece.type === "p") {
    const dir = piece.color === "w" ? 1 : -1;
    return dr === dir && Math.abs(df) === 1;
  }
  if (piece.type === "n") return (Math.abs(df) === 1 && Math.abs(dr) === 2) || (Math.abs(df) === 2 && Math.abs(dr) === 1);
  if (piece.type === "k") return Math.max(Math.abs(df), Math.abs(dr)) === 1;
  const bishop = piece.type === "b" || piece.type === "q";
  const rook = piece.type === "r" || piece.type === "q";
  const diagonal = Math.abs(df) === Math.abs(dr) && df !== 0;
  const straight = (df === 0) !== (dr === 0);
  if (!(bishop && diagonal) && !(rook && straight)) return false;
  const stepF = Math.sign(df);
  const stepR = Math.sign(dr);
  let file = fromFile + stepF;
  let rank = fromRank + stepR;
  while (file !== toFile || rank !== toRank) {
    if (state.board[rank][file]) return false;
    file += stepF;
    rank += stepR;
  }
  return true;
}

export function hangingPieces(state, color) {
  const hanging = [];
  eachPiece(state, color, (piece, file, rank, square) => {
    if (piece.type === "k") return;
    const attacked = isSquareAttacked(state, file, rank, opponent(color));
    const defended = isSquareAttacked(state, file, rank, color);
    if (attacked && !defended) hanging.push({ square, piece, value: PIECE_VALUE[piece.type] });
  });
  return hanging.sort((a, b) => b.value - a.value);
}

export function freeCaptures(state, color = state.turn) {
  return legalMoves(state, color).filter((move) => {
    if (!move.capture) return false;
    const rank = move.ep ? (color === "w" ? move.toRank - 1 : move.toRank + 1) : move.toRank;
    const target = state.board[rank][move.toFile];
    if (!target) return false;
    return !isSquareAttacked(state, move.toFile, rank, target.color);
  });
}

export function mateInOne(state, color = state.turn) {
  if (state.turn !== color) return [];
  return legalMoves(state, color).filter((move) => gameStatus(makeMove(state, move)).result === "checkmate");
}

function attackedValuables(state, fromSquare, color) {
  const from = parseSquare(fromSquare);
  const hits = [];
  eachPiece(state, opponent(color), (piece, file, rank, square) => {
    if (piece.type === "p") return;
    if (pieceAttacks(state, from.file, from.rank, file, rank)) hits.push({ square, piece, value: PIECE_VALUE[piece.type] });
  });
  return hits;
}

export function forkMoves(state, color = state.turn) {
  if (state.turn !== color) return [];
  const forks = [];
  for (const move of legalMoves(state, color)) {
    const next = makeMove(state, move);
    const hits = attackedValuables(next, move.to, color);
    const hitsKing = hits.some((hit) => hit.piece.type === "k");
    if (hits.length >= 2 && (hitsKing || hits.some((hit) => hit.value >= 3))) {
      forks.push({ move, hits });
    }
  }
  return forks;
}

export function isForkMove(state, move, color = state.turn) {
  return forkMoves(state, color).some((fork) => fork.move.from === move.from && fork.move.to === move.to);
}

function sideToMove(state, color) {
  return state.turn === color ? state : { ...state, turn: color };
}

export function opponentThreats(state, color) {
  const them = opponent(color);
  const view = sideToMove(state, them);
  const mates = mateInOne(view, them);
  if (mates.length) {
    return { kind: "mate", move: mates[0], text: "Pip can checkmate next. Stop that!" };
  }
  const hanging = hangingPieces(state, color);
  if (hanging.length) {
    const target = hanging[0];
    return {
      kind: "hanging",
      square: target.square,
      text: `Your ${PIECE_WORDS[target.piece.type]} is in danger!`,
    };
  }
  const forks = forkMoves(view, them);
  if (forks.length) {
    return { kind: "fork", move: forks[0].move, text: "Watch out! A fork is coming." };
  }
  const captures = freeCaptures(view, them).sort((a, b) => {
    const av = PIECE_VALUE[state.board[a.toRank][a.toFile]?.type] || 0;
    const bv = PIECE_VALUE[state.board[b.toRank][b.toFile]?.type] || 0;
    return bv - av;
  });
  if (captures.length) {
    const move = captures[0];
    const piece = state.board[move.toRank][move.toFile];
    return {
      kind: "threat",
      move,
      square: move.to,
      text: `Your ${PIECE_WORDS[piece?.type] || "piece"} can be taken.`,
    };
  }
  return null;
}

export function coachTip(state, color = state.turn) {
  if (state.turn !== color || gameStatus(state).over) return null;
  const mates = mateInOne(state, color);
  if (mates.length) {
    return {
      kind: "mate",
      text: "You can checkmate in one move!",
      from: mates[0].from,
      to: mates[0].to,
      squares: [mates[0].from, mates[0].to],
      move: mates[0],
    };
  }
  const hanging = hangingPieces(state, color);
  if (hanging.length) {
    const target = hanging[0];
    const saver = legalMoves(state, color).find((move) => {
      const next = makeMove(state, move);
      return !hangingPieces(next, color).some((item) => item.piece.type === target.piece.type && item.square === move.to)
        && !hangingPieces(next, color).some((item) => item.square === target.square);
    });
    return {
      kind: "hanging",
      text: `Your ${PIECE_WORDS[target.piece.type]} is in danger!`,
      squares: [target.square],
      from: saver?.from || target.square,
      to: saver?.to || target.square,
      move: saver || null,
    };
  }
  const free = freeCaptures(state, color).sort((a, b) => {
    const av = PIECE_VALUE[state.board[a.toRank]?.[a.toFile]?.type] || 0;
    const bv = PIECE_VALUE[state.board[b.toRank]?.[b.toFile]?.type] || 0;
    return bv - av;
  });
  if (free.length) {
    const move = free[0];
    const piece = state.board[move.toRank][move.toFile];
    return {
      kind: "free",
      text: `A ${PIECE_WORDS[piece.type]} is free!`,
      from: move.from,
      to: move.to,
      squares: [move.to],
      move,
    };
  }
  const forks = forkMoves(state, color);
  if (forks.length) {
    const fork = forks[0];
    return {
      kind: "fork",
      text: "You can make a fork!",
      from: fork.move.from,
      to: fork.move.to,
      squares: [fork.move.to, ...fork.hits.map((hit) => hit.square)],
      move: fork.move,
    };
  }
  const threat = opponentThreats(state, color);
  if (threat) {
    return {
      kind: threat.kind,
      text: threat.text,
      from: threat.move?.from || threat.square,
      to: threat.move?.to || threat.square,
      squares: [threat.square || threat.move?.to].filter(Boolean),
      move: null,
    };
  }
  return openingTip(state, color);
}

export function materialScore(state, color) {
  let mine = 0;
  let theirs = 0;
  eachPiece(state, null, (piece) => {
    const value = PIECE_POINTS[piece.type];
    if (piece.color === color) mine += value;
    else theirs += value;
  });
  return { mine, theirs, lead: mine - theirs };
}

export function tradeAdvice(before, move, color) {
  if (!move.capture) return null;
  const captured = before.board[move.toRank][move.toFile];
  const mover = before.board[move.fromRank][move.fromFile];
  if (!captured || !mover) return null;
  const after = makeMove(before, move);
  const landedSafe = !isSquareAttacked(after, move.toFile, move.toRank, opponent(color))
    || isSquareAttacked(after, move.toFile, move.toRank, color);
  const gain = PIECE_POINTS[captured.type] - (landedSafe ? 0 : PIECE_POINTS[mover.type]);
  if (gain > 0) return { good: true, text: `Good trade! You won ${PIECE_POINTS[captured.type]} for ${landedSafe ? "free" : PIECE_POINTS[mover.type]}.` };
  if (gain === 0) return { good: true, text: "Fair trade. The pieces are worth the same." };
  return { good: false, text: "Careful. That trade gives away more than it wins." };
}

export function openingChecklist(state, color, history = []) {
  const mine = history.filter((item) => item.color === color);
  const developed = { n: 0, b: 0 };
  eachPiece(state, color, (piece, file, rank) => {
    const home = color === "w" ? 0 : 7;
    if ((piece.type === "n" || piece.type === "b") && rank !== home) developed[piece.type] += 1;
  });
  const center = mine.some((item) => CENTER.has(item.to)) || [...CENTER].some((square) => {
    const parsed = parseSquare(square);
    const piece = state.board[parsed.rank][parsed.file];
    return Boolean(piece && piece.color === color);
  });
  const queenEarly = mine.slice(0, 4).some((item) => item.piece === "q" && !item.capture);
  const homes = new Map();
  let movedTwice = false;
  for (const item of mine) {
    if (item.piece === "p" || item.piece === "k") continue;
    const id = [...homes.entries()].find(([, square]) => square === item.from)?.[0] || `${item.piece}:${item.from}`;
    const countKey = `count:${id}`;
    const count = (homes.get(countKey) || 0) + 1;
    homes.set(countKey, count);
    homes.set(id, item.to);
    if (count > 1) movedTwice = true;
  }
  return {
    center: Boolean(center),
    knights: developed.n >= 2,
    bishops: developed.b >= 1,
    castle: mine.some((item) => item.castle),
    queenSafe: !queenEarly,
    onceEach: !movedTwice,
    moveCount: mine.length,
  };
}

export function openingTip(state, color, history = []) {
  const check = openingChecklist(state, color, history);
  if (check.moveCount >= 10) return null;
  if (!check.center) return { kind: "opening", text: "Put a pawn in the center.", squares: color === "w" ? ["e4", "d4"] : ["e5", "d5"] };
  if (!check.knights) return { kind: "opening", text: "Bring a knight out.", squares: [] };
  if (!check.bishops) return { kind: "opening", text: "Bring a bishop out.", squares: [] };
  if (!check.castle && check.moveCount >= 3) return { kind: "opening", text: "Castle to keep your king safe.", squares: [] };
  if (!check.queenSafe) return { kind: "opening", text: "Keep your queen home for now.", squares: [] };
  return null;
}

export function coachTipForGame(state, color, history = []) {
  const tip = coachTip(state, color);
  if (tip) return tip;
  return openingTip(state, color, history);
}

export function reviewPlayerMove(before, move, color, history = []) {
  const after = makeMove(before, move);
  const missedMate = mateInOne(before, color);
  const playedMate = gameStatus(after).result === "checkmate";
  if (playedMate) return { kind: "great", text: "Checkmate! What a finish!", star: true };
  if (missedMate.length && !playedMate) {
    return { kind: "blunder", missed: true, text: "Want to try a different move? You had checkmate!", takeBack: true, move: missedMate[0] };
  }
  const freeBefore = freeCaptures(before, color);
  const tookFree = freeBefore.some((item) => item.from === move.from && item.to === move.to);
  if (freeBefore.length && !tookFree && !move.capture) {
    return { kind: "blunder", missed: true, text: "Want to try a different move? A free piece was waiting.", takeBack: true, move: freeBefore[0] };
  }
  const hung = hangingPieces(after, color).filter((item) => item.value >= 3 || item.square === move.to);
  const hungBefore = new Set(hangingPieces(before, color).map((item) => item.square));
  const newlyHung = hung.filter((item) => item.square === move.to || !hungBefore.has(item.square));
  if (newlyHung.length) {
    const piece = newlyHung[0];
    return {
      kind: "blunder",
      text: `Want to try a different move? Your ${PIECE_WORDS[piece.piece.type]} is not safe.`,
      takeBack: true,
      squares: [piece.square],
    };
  }
  if (isForkMove(before, move, color)) return { kind: "great", text: "A fork! You attacked two pieces.", star: true, fork: true };
  if (move.castle) return { kind: "great", text: "You castled! The king is safer.", star: true, castle: true };
  if (tookFree) return { kind: "great", text: "You took a free piece!", star: true, material: true };
  const trade = tradeAdvice(before, move, color);
  if (trade) return { kind: trade.good ? "great" : "blunder", text: trade.good ? trade.text : `Want to try a different move? ${trade.text}`, takeBack: !trade.good, material: trade.good };
  const opening = openingChecklist(after, color, [...history, moveRecord(before, move)]);
  if (history.filter((item) => item.color === color).length < 10 && opening.center && move.piece === "p" && CENTER.has(move.to)) {
    return { kind: "good", text: "Nice! That pawn helps control the center.", star: true };
  }
  return { kind: "ok", text: "" };
}

export function moveRecord(state, move) {
  const piece = state.board[move.fromRank][move.fromFile];
  return {
    color: state.turn,
    piece: piece?.type,
    from: move.from,
    to: move.to,
    capture: Boolean(move.capture),
    castle: Boolean(move.castle),
  };
}

export function selectReviewMoments(moments) {
  const picked = [];
  const take = (kind) => {
    const found = moments.find((moment) => moment.kind === kind && !picked.includes(moment));
    if (found) picked.push(found);
  };
  take("blunder");
  take("great");
  take("missed");
  for (const moment of moments) {
    if (picked.length >= 3) break;
    if (!picked.includes(moment) && moment.kind !== "ok") picked.push(moment);
  }
  return picked.slice(0, 3);
}

export function pinnedPieces(state, color) {
  const king = findKing(state, color);
  if (!king) return [];
  const pinned = [];
  eachPiece(state, color, (piece, file, rank, square) => {
    if (piece.type === "k") return;
    const copy = {
      ...state,
      board: state.board.map((row) => row.map((cell) => (cell ? { ...cell } : null))),
    };
    copy.board[rank][file] = null;
    if (isSquareAttacked(copy, king.file, king.rank, opponent(color)) && !isSquareAttacked(state, king.file, king.rank, opponent(color))) {
      pinned.push({ square, piece });
    }
  });
  return pinned;
}

export const STRATEGY_LESSONS = [
  {
    id: "protect",
    title: "Protect your pieces",
    idea: "If a piece is attacked and nobody helps it, move it or defend it.",
    fen: "4k3/8/3p4/4N3/8/8/8/4K3 w - - 0 1",
    goal: "safe",
  },
  {
    id: "free",
    title: "Free pieces",
    idea: "A free piece is not defended. Take it!",
    fen: "4k3/8/8/3n4/8/8/8/3QK3 w - - 0 1",
    goal: "capture-free",
  },
  {
    id: "fork",
    title: "Forks",
    idea: "A fork attacks two pieces at once.",
    fen: "r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
    goal: "fork",
  },
  {
    id: "pin",
    title: "Pins",
    idea: "A pinned piece cannot move, or the king would be in check.",
    fen: "4k3/8/2n5/8/2B5/8/8/4K3 w - - 0 1",
    goal: "pin",
  },
  {
    id: "skewer",
    title: "Skewers",
    idea: "A skewer attacks a king, and a prize sits behind it.",
    fen: "5k1q/8/8/8/8/8/8/R3K3 w - - 0 1",
    goal: "skewer",
  },
  {
    id: "back-rank",
    title: "Back-rank mate",
    idea: "A rook can trap a king behind its own pawns.",
    fen: "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1",
    goal: "mate",
  },
  {
    id: "queen-king",
    title: "Queen and king",
    idea: "Your queen and king can trap the other king.",
    fen: "7k/8/5K2/8/8/8/8/6Q1 w - - 0 1",
    goal: "mate",
  },
  {
    id: "ladder",
    title: "Two rook ladder",
    idea: "Two rooks take turns cutting off the king.",
    fen: "6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1",
    goal: "mate",
  },
  {
    id: "extra-queen",
    title: "Extra queen",
    idea: "When you are ahead a queen, keep pieces safe and finish the game.",
    fen: "4k3/8/8/8/8/8/8/3QK3 w - - 0 1",
    goal: "mate",
  },
];

export function lessonGoalMet(lesson, before, move, after) {
  if (!lesson) return false;
  if (lesson.goal === "mate") return gameStatus(after).result === "checkmate";
  if (lesson.goal === "capture-free") return Boolean(move.capture) && freeCaptures(before, before.turn).some((item) => item.to === move.to);
  if (lesson.goal === "fork") return isForkMove(before, move, before.turn);
  if (lesson.goal === "safe") return hangingPieces(after, before.turn).length === 0;
  if (lesson.goal === "pin") return pinnedPieces(after, opponent(before.turn)).length > 0;
  if (lesson.goal === "skewer") return isSkewerMove(before, move);
  return false;
}

export function isSkewerMove(state, move) {
  const after = makeMove(state, move);
  const them = opponent(state.turn);
  const king = findKing(after, them);
  if (!king || !isSquareAttacked(after, king.file, king.rank, state.turn)) return false;
  const from = parseSquare(move.to);
  const df = Math.sign(king.file - from.file);
  const dr = Math.sign(king.rank - from.rank);
  if (df === 0 && dr === 0) return false;
  let file = king.file + df;
  let rank = king.rank + dr;
  while (file >= 0 && file < 8 && rank >= 0 && rank < 8) {
    const piece = after.board[rank][file];
    if (piece) return piece.color === them && (piece.type === "q" || piece.type === "r");
    file += df;
    rank += dr;
  }
  return false;
}

export function lessonById(id) {
  return STRATEGY_LESSONS.find((lesson) => lesson.id === id) || null;
}

export function startLessonState(id) {
  const lesson = lessonById(id);
  return lesson ? parseFen(lesson.fen) : null;
}
