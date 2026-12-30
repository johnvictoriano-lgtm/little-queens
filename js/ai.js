import {
  WHITE,
  legalMoves,
  makeMove,
  gameStatus,
  inCheck,
  PIECE_VALUE,
  opponent,
  isSquareAttacked,
} from "./chess.js";

const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 5, 5, 5, 5, 5, 5, 5],
  [1, 1, 2, 3, 3, 2, 1, 1],
  [0, 0, 1, 2, 2, 1, 0, 0],
  [0, 0, 0, 2, 2, 0, 0, 0],
  [1, 0, 0, -1, -1, 0, 0, 1],
  [1, 1, 1, -2, -2, 1, 1, 1],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

function pstValue(piece, file, rank) {
  const r = piece.color === WHITE ? rank : 7 - rank;
  if (piece.type === "p") return PST_PAWN[7 - r][file];
  if (piece.type === "n" || piece.type === "b") {
    const center = 3.5;
    return 4 - (Math.abs(file - center) + Math.abs(rank - center));
  }
  return 0;
}

function evaluate(state, color) {
  const status = gameStatus(state);
  if (status.over) {
    if (status.result === "checkmate") return status.winner === color ? 100000 : -100000;
    return 0;
  }
  let score = 0;
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = state.board[rank][file];
      if (!piece) continue;
      const value = PIECE_VALUE[piece.type] * 100 + pstValue(piece, file, rank);
      score += piece.color === color ? value : -value;
    }
  }
  if (inCheck(state, opponent(color))) score += 12;
  if (inCheck(state, color)) score -= 12;
  return score;
}

function orderMoves(state, moves) {
  return [...moves].sort((a, b) => scoreMove(state, b) - scoreMove(state, a));
}

function scoreMove(state, move) {
  let score = 0;
  const target = state.board[move.toRank][move.toFile];
  const mover = state.board[move.fromRank][move.fromFile];
  if (target) score += 10 * PIECE_VALUE[target.type] - PIECE_VALUE[mover.type];
  if (move.promotion) score += 80;
  if (move.castle) score += 8;
  return score;
}

function minimax(state, depth, alpha, beta, color, maximizing) {
  const status = gameStatus(state);
  if (depth === 0 || status.over) return evaluate(state, color);
  const moves = orderMoves(state, legalMoves(state));
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      best = Math.max(best, minimax(makeMove(state, move), depth - 1, alpha, beta, color, false));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const move of moves) {
    best = Math.min(best, minimax(makeMove(state, move), depth - 1, alpha, beta, color, true));
    beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function pickBest(state, depth) {
  const color = state.turn;
  const moves = orderMoves(state, legalMoves(state));
  let bestScore = -Infinity;
  let best = [];
  for (const move of moves) {
    const score = minimax(makeMove(state, move), depth - 1, -Infinity, Infinity, color, false);
    if (score > bestScore) {
      bestScore = score;
      best = [move];
    } else if (score === bestScore) {
      best.push(move);
    }
  }
  return best[Math.floor(Math.random() * best.length)] || moves[0] || null;
}

function hangingAfter(state, move) {
  const next = makeMove(state, move);
  const piece = next.board[move.toRank][move.toFile];
  if (!piece) return false;
  const attacked = isSquareAttacked(next, move.toFile, move.toRank, opponent(piece.color));
  const defended = isSquareAttacked(next, move.toFile, move.toRank, piece.color);
  return attacked && !defended;
}

function pickEasy(state) {
  const moves = legalMoves(state);
  if (!moves.length) return null;
  const roll = Math.random();
  if (roll < 0.72) {
    return moves[Math.floor(Math.random() * moves.length)];
  }
  const captures = moves.filter((m) => m.capture);
  if (captures.length && roll < 0.9) {
    return captures[Math.floor(Math.random() * captures.length)];
  }
  const safe = moves.filter((m) => !hangingAfter(state, m));
  const pool = safe.length ? safe : moves;
  return pool[Math.floor(Math.random() * pool.length)];
}

function pickMedium(state) {
  const color = state.turn;
  const moves = legalMoves(state);
  if (!moves.length) return null;
  if (Math.random() < 0.22) {
    return moves[Math.floor(Math.random() * moves.length)];
  }
  let bestScore = -Infinity;
  let best = [];
  for (const move of moves) {
    const next = makeMove(state, move);
    let score = evaluate(next, color);
    if (hangingAfter(state, move)) score -= 80;
    if (score > bestScore) {
      bestScore = score;
      best = [move];
    } else if (score === bestScore) {
      best.push(move);
    }
  }
  return best[Math.floor(Math.random() * best.length)];
}

export function chooseMove(state, level = "easy") {
  if (level === "brave") return pickBest(state, 2);
  if (level === "clever") return pickMedium(state);
  return pickEasy(state);
}

export function hintMove(state, goal) {
  const moves = legalMoves(state);
  if (!moves.length) return null;
  if (goal) {
    const solving = moves.filter((move) => {
      const next = makeMove(state, move);
      if (goal === "mate") return gameStatus(next).result === "checkmate";
      if (goal === "escape-check") return inCheck(state) && !inCheck(next, state.turn);
      if (goal === "capture-free") {
        if (!move.capture) return false;
        const capFile = move.toFile;
        const capRank = move.ep
          ? (state.turn === WHITE ? move.toRank - 1 : move.toRank + 1)
          : move.toRank;
        return !isSquareAttacked(state, capFile, capRank, state.board[capRank][capFile].color);
      }
      return false;
    });
    if (solving.length) return solving[0];
  }
  return pickBest(state, 2);
}
