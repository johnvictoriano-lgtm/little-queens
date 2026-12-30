import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  startState,
  parseFen,
  toFen,
  legalMoves,
  makeMove,
  perft,
  inCheck,
  isCheckmate,
  isStalemate,
  findLegalMove,
  gameStatus,
  insufficientMaterial,
  solvingMoves,
  goalAchieved,
  isFreePiece,
} from "../js/chess.js";
import { PUZZLES, LESSONS } from "../js/content.js";
import { chooseMove } from "../js/ai.js";

describe("starting position", () => {
  it("round-trips FEN", () => {
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    assert.equal(toFen(parseFen(fen)), fen);
  });

  it("has 20 legal moves", () => {
    assert.equal(legalMoves(startState()).length, 20);
  });
});

describe("perft", () => {
  it("matches known node counts from the start", () => {
    const state = startState();
    assert.equal(perft(state, 1), 20);
    assert.equal(perft(state, 2), 400);
    assert.equal(perft(state, 3), 8902);
    assert.equal(perft(state, 4), 197281);
  });

  it("matches Kiwipete", () => {
    const state = parseFen("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1");
    assert.equal(perft(state, 1), 48);
    assert.equal(perft(state, 2), 2039);
    assert.equal(perft(state, 3), 97862);
  });

  it("matches endgame perft with checks and ep", () => {
    const state = parseFen("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1");
    assert.equal(perft(state, 1), 14);
    assert.equal(perft(state, 2), 191);
    assert.equal(perft(state, 3), 2812);
    assert.equal(perft(state, 4), 43238);
  });
});

describe("special rules", () => {
  it("allows kingside and queenside castling", () => {
    const state = parseFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
    const moves = legalMoves(state).map((m) => m.from + m.to);
    assert.ok(moves.includes("e1g1"));
    assert.ok(moves.includes("e1c1"));
  });

  it("blocks castling through check", () => {
    const state = parseFen("4k3/8/8/8/8/8/5r2/R3K2R w KQ - 0 1");
    const moves = legalMoves(state).map((m) => m.from + m.to);
    assert.equal(moves.includes("e1g1"), false);
  });

  it("captures en passant", () => {
    let state = parseFen("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1");
    const move = findLegalMove(state, "e5", "d6");
    assert.ok(move);
    assert.equal(move.ep, true);
    state = makeMove(state, move);
    assert.equal(state.board[4][3], null);
    assert.equal(state.board[5][3].type, "p");
  });

  it("promotes a pawn", () => {
    const state = parseFen("4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
    const move = findLegalMove(state, "a7", "a8", "q");
    assert.ok(move);
    const next = makeMove(state, move);
    assert.equal(next.board[7][0].type, "q");
  });

  it("detects fool's mate", () => {
    let state = startState();
    for (const uci of ["f2f3", "e7e5", "g2g4", "d8h4"]) {
      const move = findLegalMove(state, uci.slice(0, 2), uci.slice(2, 4));
      state = makeMove(state, move);
    }
    assert.equal(isCheckmate(state), true);
    assert.equal(gameStatus(state).winner, "b");
  });

  it("detects stalemate", () => {
    const state = parseFen("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
    assert.equal(inCheck(state), false);
    assert.equal(isStalemate(state), true);
  });

  it("detects insufficient material", () => {
    assert.equal(insufficientMaterial(parseFen("4k3/8/8/8/8/8/8/4K3 w - - 0 1")), true);
    assert.equal(insufficientMaterial(parseFen("4k3/8/8/8/8/8/8/4KB2 w - - 0 1")), true);
  });
});

describe("puzzles", () => {
  for (const puzzle of PUZZLES) {
    it(`${puzzle.id} is legal and has a verified solution`, () => {
      const state = parseFen(puzzle.fen);
      assert.equal(toFen(state).split(" ")[0], puzzle.fen.split(" ")[0]);
      const moves = legalMoves(state);
      assert.ok(moves.length > 0, "side to move must have a legal move");
      if (puzzle.goal === "escape-check") {
        assert.equal(inCheck(state), true, "escape puzzles must start in check");
      } else {
        assert.equal(inCheck(state), false, "non-escape puzzles should not start in check");
      }
      const solutions = solvingMoves(state, puzzle.goal);
      assert.ok(solutions.length > 0, "must have at least one move that achieves the goal");
      for (const move of solutions) {
        assert.equal(goalAchieved(state, move, puzzle.goal), true);
        const next = makeMove(state, move);
        assert.equal(inCheck(next, state.turn), false);
      }
      if (puzzle.goal === "capture-free") {
        for (const move of solutions) {
          const rank = move.ep ? (state.turn === "w" ? move.toRank - 1 : move.toRank + 1) : move.toRank;
          assert.equal(isFreePiece(state, { file: move.toFile, rank }), true);
        }
      }
      if (puzzle.goal === "mate") {
        for (const move of solutions) {
          assert.equal(isCheckmate(makeMove(state, move)), true);
        }
      }
    });
  }
});

describe("lessons", () => {
  it("each lesson step has a reachable star", () => {
    for (const lesson of LESSONS) {
      for (const [index, step] of lesson.steps.entries()) {
        const state = parseFen(step.fen);
        const moves = legalMoves(state);
        assert.ok(moves.length > 0, `${lesson.id} step ${index} has moves`);
        const starHits = moves.filter((m) => step.stars.includes(m.to));
        assert.ok(starHits.length > 0, `${lesson.id} step ${index} can land on a star`);
        if (step.mode === "mate") {
          assert.ok(starHits.some((m) => isCheckmate(makeMove(state, m))), `${lesson.id} mate star`);
        }
        if (step.mode === "escape-check") {
          assert.equal(inCheck(state), true);
          assert.ok(
            starHits.some((m) => !inCheck(makeMove(state, m), state.turn)),
            `${lesson.id} escape star is safe`
          );
        }
      }
    }
  });
});

describe("computer opponent", () => {
  it("returns a legal move on every level", () => {
    const state = startState();
    for (const level of ["easy", "clever", "brave"]) {
      const move = chooseMove(state, level);
      assert.ok(move);
      assert.ok(findLegalMove(state, move.from, move.to, move.promotion));
    }
  });
});
