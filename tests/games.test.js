import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { startState, legalMoves, makeMove, gameStatus, findLegalMove } from "../js/chess.js";
import { chooseMove } from "../js/ai.js";

function playUntilEnd(playerPick, maxPlies = 400) {
  let state = startState();
  let plies = 0;
  while (!gameStatus(state).over && plies < maxPlies) {
    const moves = legalMoves(state);
    assert.ok(moves.length > 0, "a side with no moves should already be game over");
    const move = state.turn === "w" ? playerPick(state, moves) : chooseMove(state, "easy");
    assert.ok(move, "beginner computer must always choose a move");
    assert.ok(findLegalMove(state, move.from, move.to, move.promotion), "computer move must be legal");
    state = makeMove(state, move);
    plies += 1;
  }
  return { state, status: gameStatus(state), plies };
}

describe("full beginner games", () => {
  it("always lets the beginner answer and can reach a real ending", () => {
    let finished = null;
    for (let attempt = 0; attempt < 8 && !finished; attempt++) {
      const result = playUntilEnd((state, moves) => moves[Math.floor(Math.random() * moves.length)], 500);
      if (result.status.over) finished = result;
    }
    assert.ok(finished, "a beginner game should be able to reach a real ending");
    assert.ok(["checkmate", "stalemate", "draw"].includes(finished.status.result));
    assert.ok(finished.plies > 2);
  });

  it("can finish several complete games", () => {
    for (let i = 0; i < 3; i++) {
      const result = playUntilEnd((state, moves) => {
        const captures = moves.filter((m) => m.capture);
        return (captures[0] || moves[0]);
      });
      assert.equal(result.status.over, true);
    }
  });
});
