import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseFen, legalMoves, makeMove, startState } from "../js/chess.js";
import {
  hangingPieces,
  mateInOne,
  forkMoves,
  openingChecklist,
  reviewPlayerMove,
  selectReviewMoments,
  coachTip,
  lessonGoalMet,
  lessonById,
  isSkewerMove,
  pinnedPieces,
} from "../js/coach.js";

describe("coach detection", () => {
  it("finds a hanging knight", () => {
    const state = parseFen("4k3/8/3p4/4N3/8/8/8/4K3 w - - 0 1");
    const hanging = hangingPieces(state, "w");
    assert.equal(hanging.length, 1);
    assert.equal(hanging[0].square, "e5");
    assert.equal(hanging[0].piece.type, "n");
    assert.match(coachTip(state, "w").text, /knight is in danger/i);
  });

  it("finds mate in one", () => {
    const state = parseFen("6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1");
    const mates = mateInOne(state, "w");
    assert.ok(mates.some((move) => move.from === "e1" && move.to === "e8"));
    assert.equal(coachTip(state, "w").kind, "mate");
  });

  it("finds a knight fork", () => {
    const state = parseFen("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1");
    const forks = forkMoves(state, "w");
    assert.ok(forks.some((fork) => fork.move.from === "b5" && fork.move.to === "c7"));
    const hitSquares = forks.find((fork) => fork.move.to === "c7").hits.map((hit) => hit.square).sort();
    assert.deepEqual(hitSquares, ["a8", "e8"]);
  });

  it("checks opening principles", () => {
    const start = startState();
    const empty = openingChecklist(start, "w", []);
    assert.equal(empty.center, false);
    assert.equal(empty.castle, false);
    assert.equal(empty.queenSafe, true);

    const e4 = legalMoves(start).find((move) => move.from === "e2" && move.to === "e4");
    const after = makeMove(start, e4);
    const history = [{ color: "w", piece: "p", from: "e2", to: "e4", capture: false, castle: false }];
    const opened = openingChecklist(after, "w", history);
    assert.equal(opened.center, true);
    assert.equal(opened.onceEach, true);

    const queenOut = openingChecklist(after, "w", [
      { color: "w", piece: "q", from: "d1", to: "h5", capture: false, castle: false },
    ]);
    assert.equal(queenOut.queenSafe, false);

    const twice = openingChecklist(after, "w", [
      { color: "w", piece: "n", from: "g1", to: "f3", capture: false, castle: false },
      { color: "w", piece: "n", from: "f3", to: "g5", capture: false, castle: false },
    ]);
    assert.equal(twice.onceEach, false);

    const castled = openingChecklist(after, "w", [
      { color: "w", piece: "k", from: "e1", to: "g1", capture: false, castle: true },
    ]);
    assert.equal(castled.castle, true);
  });

  it("flags a blunder and a missed mate", () => {
    const hang = parseFen("4k3/8/4p3/8/2B5/8/8/4K3 w - - 0 1");
    const risky = legalMoves(hang).find((move) => move.from === "c4" && move.to === "d5");
    assert.ok(risky);
    const review = reviewPlayerMove(hang, risky, "w");
    assert.equal(review.kind, "blunder");
    assert.match(review.text, /try a different move/i);

    const mate = parseFen("6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1");
    const quiet = legalMoves(mate).find((move) => move.from === "g1" && move.to === "f1");
    const missed = reviewPlayerMove(mate, quiet, "w");
    assert.equal(missed.kind, "blunder");
    assert.match(missed.text, /checkmate/i);
  });
});

describe("after-game review", () => {
  it("picks a mistake, a great move, and a missed chance", () => {
    const moments = [
      { kind: "ok", text: "fine" },
      { kind: "great", text: "You castled!" },
      { kind: "blunder", text: "A piece was left hanging." },
      { kind: "missed", text: "You missed a free rook." },
      { kind: "great", text: "Another good move." },
    ];
    const picked = selectReviewMoments(moments);
    assert.equal(picked.length, 3);
    assert.deepEqual(picked.map((moment) => moment.kind), ["blunder", "great", "missed"]);
  });

  it("returns fewer moments when the game was quiet", () => {
    assert.deepEqual(selectReviewMoments([{ kind: "ok", text: "fine" }]), []);
    assert.equal(selectReviewMoments([{ kind: "great", text: "Castle!" }]).length, 1);
  });
});

describe("strategy lessons", () => {
  it("accepts the fork, pin, and skewer goals", () => {
    const fork = lessonById("fork");
    const forkState = parseFen(fork.fen);
    const forkMove = legalMoves(forkState).find((move) => move.from === "b5" && move.to === "c7");
    assert.equal(lessonGoalMet(fork, forkState, forkMove, makeMove(forkState, forkMove)), true);

    const pin = lessonById("pin");
    const pinState = parseFen(pin.fen);
    const pinMove = legalMoves(pinState).find((move) => move.to === "b5");
    const pinned = makeMove(pinState, pinMove);
    assert.equal(pinnedPieces(pinned, "b").some((item) => item.square === "c6"), true);
    assert.equal(lessonGoalMet(pin, pinState, pinMove, pinned), true);

    const skewer = lessonById("skewer");
    const skewerState = parseFen(skewer.fen);
    const skewerMove = legalMoves(skewerState).find((move) => move.from === "a1" && move.to === "a8");
    assert.equal(isSkewerMove(skewerState, skewerMove), true);
    assert.equal(lessonGoalMet(skewer, skewerState, skewerMove, makeMove(skewerState, skewerMove)), true);
  });
});
