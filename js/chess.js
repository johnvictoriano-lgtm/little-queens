/** Original chess rules engine for Little Queens. No third-party chess library. */

export const WHITE = "w";
export const BLACK = "b";

export const PIECE_VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const FILES = "abcdefgh";
const KNIGHT_DELTAS = [
  [1, 2], [1, -2], [-1, 2], [-1, -2],
  [2, 1], [2, -1], [-2, 1], [-2, -1],
];
const KING_DELTAS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
];
const BISHOP_DELTAS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ROOK_DELTAS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const QUEEN_DELTAS = [...BISHOP_DELTAS, ...ROOK_DELTAS];

export function opponent(color) {
  return color === WHITE ? BLACK : WHITE;
}

export function squareName(file, rank) {
  return FILES[file] + (rank + 1);
}

export function parseSquare(name) {
  if (!name || name.length < 2) return null;
  const file = FILES.indexOf(name[0]);
  const rank = Number(name[1]) - 1;
  if (file < 0 || rank < 0 || rank > 7) return null;
  return { file, rank, name: squareName(file, rank) };
}

export function algebraic(file, rank) {
  return squareName(file, rank);
}

function cloneBoard(board) {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function cloneCastling(castling) {
  return { w: { ...castling.w }, b: { ...castling.b } };
}

export function cloneState(state) {
  return {
    board: cloneBoard(state.board),
    turn: state.turn,
    castling: cloneCastling(state.castling),
    ep: state.ep ? { ...state.ep } : null,
    halfmove: state.halfmove,
    fullmove: state.fullmove,
  };
}

export function emptyBoard() {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}

export function parseFen(fen) {
  const parts = fen.trim().split(/\s+/);
  const board = emptyBoard();
  const ranks = parts[0].split("/");
  if (ranks.length !== 8) throw new Error("Bad FEN board");
  for (let r = 0; r < 8; r++) {
    let file = 0;
    const rank = 7 - r;
    for (const ch of ranks[r]) {
      if (/\d/.test(ch)) {
        file += Number(ch);
      } else {
        const color = ch === ch.toUpperCase() ? WHITE : BLACK;
        board[rank][file] = { type: ch.toLowerCase(), color };
        file += 1;
      }
    }
    if (file !== 8) throw new Error("Bad FEN rank");
  }
  const turn = parts[1] === "b" ? BLACK : WHITE;
  const castle = parts[2] || "-";
  const castling = {
    w: { k: castle.includes("K"), q: castle.includes("Q") },
    b: { k: castle.includes("k"), q: castle.includes("q") },
  };
  const ep = parts[3] && parts[3] !== "-" ? parseSquare(parts[3]) : null;
  const halfmove = parts[4] ? Number(parts[4]) : 0;
  const fullmove = parts[5] ? Number(parts[5]) : 1;
  return { board, turn, castling, ep, halfmove, fullmove };
}

export function toFen(state) {
  let board = "";
  for (let rank = 7; rank >= 0; rank--) {
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const piece = state.board[rank][file];
      if (!piece) {
        empty += 1;
      } else {
        if (empty) {
          board += empty;
          empty = 0;
        }
        board += piece.color === WHITE ? piece.type.toUpperCase() : piece.type;
      }
    }
    if (empty) board += empty;
    if (rank > 0) board += "/";
  }
  let castle = "";
  if (state.castling.w.k) castle += "K";
  if (state.castling.w.q) castle += "Q";
  if (state.castling.b.k) castle += "k";
  if (state.castling.b.q) castle += "q";
  if (!castle) castle = "-";
  const ep = state.ep ? state.ep.name : "-";
  return `${board} ${state.turn} ${castle} ${ep} ${state.halfmove} ${state.fullmove}`;
}

export function startState() {
  return parseFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
}

export function findKing(state, color) {
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = state.board[rank][file];
      if (piece && piece.type === "k" && piece.color === color) {
        return { file, rank, name: squareName(file, rank) };
      }
    }
  }
  return null;
}

function onBoard(file, rank) {
  return file >= 0 && file < 8 && rank >= 0 && rank < 8;
}

function pieceAt(state, file, rank) {
  return onBoard(file, rank) ? state.board[rank][file] : null;
}

export function isSquareAttacked(state, file, rank, byColor) {
  const pawnDir = byColor === WHITE ? 1 : -1;
  for (const df of [-1, 1]) {
    const p = pieceAt(state, file + df, rank - pawnDir);
    if (p && p.color === byColor && p.type === "p") return true;
  }
  for (const [df, dr] of KNIGHT_DELTAS) {
    const p = pieceAt(state, file + df, rank + dr);
    if (p && p.color === byColor && p.type === "n") return true;
  }
  for (const [df, dr] of KING_DELTAS) {
    const p = pieceAt(state, file + df, rank + dr);
    if (p && p.color === byColor && p.type === "k") return true;
  }
  for (const [df, dr] of BISHOP_DELTAS) {
    let f = file + df;
    let r = rank + dr;
    while (onBoard(f, r)) {
      const p = state.board[r][f];
      if (p) {
        if (p.color === byColor && (p.type === "b" || p.type === "q")) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }
  for (const [df, dr] of ROOK_DELTAS) {
    let f = file + df;
    let r = rank + dr;
    while (onBoard(f, r)) {
      const p = state.board[r][f];
      if (p) {
        if (p.color === byColor && (p.type === "r" || p.type === "q")) return true;
        break;
      }
      f += df;
      r += dr;
    }
  }
  return false;
}

export function inCheck(state, color = state.turn) {
  const king = findKing(state, color);
  if (!king) return false;
  return isSquareAttacked(state, king.file, king.rank, opponent(color));
}

function addMove(moves, fromFile, fromRank, toFile, toRank, extra = {}) {
  moves.push({
    from: squareName(fromFile, fromRank),
    to: squareName(toFile, toRank),
    fromFile,
    fromRank,
    toFile,
    toRank,
    ...extra,
  });
}

function genPawnMoves(state, file, rank, piece, moves) {
  const dir = piece.color === WHITE ? 1 : -1;
  const startRank = piece.color === WHITE ? 1 : 6;
  const promoRank = piece.color === WHITE ? 7 : 0;
  const one = rank + dir;
  if (onBoard(file, one) && !state.board[one][file]) {
    if (one === promoRank) {
      for (const promo of ["q", "r", "b", "n"]) {
        addMove(moves, file, rank, file, one, { promotion: promo, capture: false });
      }
    } else {
      addMove(moves, file, rank, file, one, { capture: false });
      const two = rank + dir * 2;
      if (rank === startRank && !state.board[two][file]) {
        addMove(moves, file, rank, file, two, { capture: false, double: true });
      }
    }
  }
  for (const df of [-1, 1]) {
    const tf = file + df;
    const tr = rank + dir;
    if (!onBoard(tf, tr)) continue;
    const target = state.board[tr][tf];
    if (target && target.color !== piece.color) {
      if (tr === promoRank) {
        for (const promo of ["q", "r", "b", "n"]) {
          addMove(moves, file, rank, tf, tr, { promotion: promo, capture: true });
        }
      } else {
        addMove(moves, file, rank, tf, tr, { capture: true });
      }
    } else if (state.ep && state.ep.file === tf && state.ep.rank === tr) {
      addMove(moves, file, rank, tf, tr, { capture: true, ep: true });
    }
  }
}

function genSlideMoves(state, file, rank, piece, deltas, moves) {
  for (const [df, dr] of deltas) {
    let f = file + df;
    let r = rank + dr;
    while (onBoard(f, r)) {
      const target = state.board[r][f];
      if (!target) {
        addMove(moves, file, rank, f, r, { capture: false });
      } else {
        if (target.color !== piece.color) {
          addMove(moves, file, rank, f, r, { capture: true });
        }
        break;
      }
      f += df;
      r += dr;
    }
  }
}

function genStepMoves(state, file, rank, piece, deltas, moves) {
  for (const [df, dr] of deltas) {
    const f = file + df;
    const r = rank + dr;
    if (!onBoard(f, r)) continue;
    const target = state.board[r][f];
    if (!target) addMove(moves, file, rank, f, r, { capture: false });
    else if (target.color !== piece.color) addMove(moves, file, rank, f, r, { capture: true });
  }
}

function genCastling(state, color, moves) {
  const rank = color === WHITE ? 0 : 7;
  const king = state.board[rank][4];
  if (!king || king.type !== "k" || king.color !== color) return;
  if (inCheck(state, color)) return;
  const rights = state.castling[color];
  const enemy = opponent(color);
  if (rights.k) {
    const rook = state.board[rank][7];
    if (
      rook && rook.type === "r" && rook.color === color &&
      !state.board[rank][5] && !state.board[rank][6] &&
      !isSquareAttacked(state, 5, rank, enemy) &&
      !isSquareAttacked(state, 6, rank, enemy)
    ) {
      addMove(moves, 4, rank, 6, rank, { castle: "k", capture: false });
    }
  }
  if (rights.q) {
    const rook = state.board[rank][0];
    if (
      rook && rook.type === "r" && rook.color === color &&
      !state.board[rank][1] && !state.board[rank][2] && !state.board[rank][3] &&
      !isSquareAttacked(state, 3, rank, enemy) &&
      !isSquareAttacked(state, 2, rank, enemy)
    ) {
      addMove(moves, 4, rank, 2, rank, { castle: "q", capture: false });
    }
  }
}

export function pseudoMoves(state, color = state.turn) {
  const moves = [];
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = state.board[rank][file];
      if (!piece || piece.color !== color) continue;
      if (piece.type === "p") genPawnMoves(state, file, rank, piece, moves);
      else if (piece.type === "n") genStepMoves(state, file, rank, piece, KNIGHT_DELTAS, moves);
      else if (piece.type === "b") genSlideMoves(state, file, rank, piece, BISHOP_DELTAS, moves);
      else if (piece.type === "r") genSlideMoves(state, file, rank, piece, ROOK_DELTAS, moves);
      else if (piece.type === "q") genSlideMoves(state, file, rank, piece, QUEEN_DELTAS, moves);
      else if (piece.type === "k") genStepMoves(state, file, rank, piece, KING_DELTAS, moves);
    }
  }
  genCastling(state, color, moves);
  return moves;
}

function applyMoveOnBoard(state, move) {
  const piece = state.board[move.fromRank][move.fromFile];
  let captured = state.board[move.toRank][move.toFile];
  state.board[move.fromRank][move.fromFile] = null;
  if (move.ep) {
    const capRank = piece.color === WHITE ? move.toRank - 1 : move.toRank + 1;
    captured = state.board[capRank][move.toFile];
    state.board[capRank][move.toFile] = null;
  }
  const placed = move.promotion ? { type: move.promotion, color: piece.color } : piece;
  state.board[move.toRank][move.toFile] = placed;
  if (move.castle === "k") {
    state.board[move.fromRank][5] = state.board[move.fromRank][7];
    state.board[move.fromRank][7] = null;
  } else if (move.castle === "q") {
    state.board[move.fromRank][3] = state.board[move.fromRank][0];
    state.board[move.fromRank][0] = null;
  }
  return { piece, captured };
}

function updateCastlingRights(state, move, piece, captured) {
  if (piece.type === "k") {
    state.castling[piece.color].k = false;
    state.castling[piece.color].q = false;
  }
  if (piece.type === "r") {
    if (piece.color === WHITE && move.fromRank === 0 && move.fromFile === 0) state.castling.w.q = false;
    if (piece.color === WHITE && move.fromRank === 0 && move.fromFile === 7) state.castling.w.k = false;
    if (piece.color === BLACK && move.fromRank === 7 && move.fromFile === 0) state.castling.b.q = false;
    if (piece.color === BLACK && move.fromRank === 7 && move.fromFile === 7) state.castling.b.k = false;
  }
  if (captured && captured.type === "r") {
    if (move.toRank === 0 && move.toFile === 0) state.castling.w.q = false;
    if (move.toRank === 0 && move.toFile === 7) state.castling.w.k = false;
    if (move.toRank === 7 && move.toFile === 0) state.castling.b.q = false;
    if (move.toRank === 7 && move.toFile === 7) state.castling.b.k = false;
  }
}

export function makeMove(state, move) {
  const next = cloneState(state);
  const moving = next.board[move.fromRank][move.fromFile];
  if (!moving) throw new Error("No piece on from-square");
  const { piece, captured } = applyMoveOnBoard(next, move);
  updateCastlingRights(next, move, piece, captured);
  if (piece.type === "p" && move.double) {
    const epRank = (move.fromRank + move.toRank) / 2;
    next.ep = { file: move.fromFile, rank: epRank, name: squareName(move.fromFile, epRank) };
  } else {
    next.ep = null;
  }
  if (piece.type === "p" || captured) next.halfmove = 0;
  else next.halfmove += 1;
  if (piece.color === BLACK) next.fullmove += 1;
  next.turn = opponent(piece.color);
  return next;
}

export function legalMoves(state, color = state.turn) {
  const moves = [];
  for (const move of pseudoMoves(state, color)) {
    const next = makeMove(state, move);
    if (!inCheck(next, color)) moves.push(move);
  }
  return moves;
}

export function legalMovesFrom(state, square) {
  const parsed = typeof square === "string" ? parseSquare(square) : square;
  return legalMoves(state).filter((m) => m.fromFile === parsed.file && m.fromRank === parsed.rank);
}

export function findLegalMove(state, from, to, promotion) {
  const matches = legalMoves(state).filter((m) => m.from === from && m.to === to);
  if (!matches.length) return null;
  if (matches.length === 1 && !matches[0].promotion) return matches[0];
  if (promotion) return matches.find((m) => m.promotion === promotion) || null;
  return matches.find((m) => m.promotion === "q") || matches[0];
}

export function isCheckmate(state) {
  return inCheck(state) && legalMoves(state).length === 0;
}

export function isStalemate(state) {
  return !inCheck(state) && legalMoves(state).length === 0;
}

export function insufficientMaterial(state) {
  const pieces = [];
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = state.board[rank][file];
      if (piece && piece.type !== "k") pieces.push({ ...piece, file, rank });
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0].type === "b" || pieces[0].type === "n")) return true;
  if (pieces.length === 2 && pieces.every((p) => p.type === "b") && pieces[0].color !== pieces[1].color) {
    const c1 = (pieces[0].file + pieces[0].rank) % 2;
    const c2 = (pieces[1].file + pieces[1].rank) % 2;
    return c1 === c2;
  }
  return false;
}

export function gameStatus(state) {
  if (isCheckmate(state)) {
    return { over: true, result: "checkmate", winner: opponent(state.turn), check: true };
  }
  if (isStalemate(state)) {
    return { over: true, result: "stalemate", winner: null, check: false };
  }
  if (insufficientMaterial(state)) {
    return { over: true, result: "draw", winner: null, check: false };
  }
  if (state.halfmove >= 100) {
    return { over: true, result: "draw", winner: null, check: inCheck(state) };
  }
  return { over: false, result: null, winner: null, check: inCheck(state) };
}

export function perft(state, depth) {
  if (depth === 0) return 1;
  const moves = legalMoves(state);
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (const move of moves) nodes += perft(makeMove(state, move), depth - 1);
  return nodes;
}

export function pieceAtSquare(state, square) {
  const parsed = typeof square === "string" ? parseSquare(square) : square;
  return state.board[parsed.rank][parsed.file];
}

export function isFreePiece(state, square) {
  const parsed = typeof square === "string" ? parseSquare(square) : square;
  const piece = state.board[parsed.rank][parsed.file];
  if (!piece) return false;
  return !isSquareAttacked(state, parsed.file, parsed.rank, piece.color);
}

export function capturedSquare(state, move) {
  if (move.ep) {
    const rank = state.board[move.fromRank][move.fromFile].color === WHITE ? move.toRank - 1 : move.toRank + 1;
    return { file: move.toFile, rank, name: squareName(move.toFile, rank) };
  }
  if (state.board[move.toRank][move.toFile]) {
    return { file: move.toFile, rank: move.toRank, name: move.to };
  }
  return null;
}

export function goalAchieved(state, move, goal) {
  const mover = state.turn;
  if (goal === "escape-check") {
    if (!inCheck(state, mover)) return false;
    const next = makeMove(state, move);
    return !inCheck(next, mover);
  }
  if (goal === "mate") {
    const next = makeMove(state, move);
    return isCheckmate(next);
  }
  if (goal === "capture-free") {
    const cap = capturedSquare(state, move);
    if (!cap) return false;
    return isFreePiece(state, cap);
  }
  if (goal === "capture") {
    return Boolean(capturedSquare(state, move));
  }
  return false;
}

export function solvingMoves(state, goal) {
  return legalMoves(state).filter((move) => goalAchieved(state, move, goal));
}

export function materialScore(state, color) {
  let score = 0;
  for (let rank = 0; rank < 8; rank++) {
    for (let file = 0; file < 8; file++) {
      const piece = state.board[rank][file];
      if (!piece) continue;
      const value = PIECE_VALUE[piece.type] * 100;
      score += piece.color === color ? value : -value;
    }
  }
  return score;
}

export function moveToUci(move) {
  return move.from + move.to + (move.promotion || "");
}

export function parseUci(state, uci) {
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci[4] || undefined;
  return findLegalMove(state, from, to, promotion);
}
