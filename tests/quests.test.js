import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  QUESTS,
  BADGES,
  questProgress,
  badgeEarned,
  newlyEarnedBadges,
  markBadgesEarned,
  syncLegacyBadges,
} from "../js/quests.js";

function emptyProgress() {
  return {
    lessons: {},
    puzzles: {},
    badges: {},
    wins: 0,
    gamesFinished: 0,
    beginnerGames: 0,
    hotseat: 0,
    capturedQueen: false,
  };
}

describe("quests", () => {
  it("starts every quest unfinished", () => {
    const progress = emptyProgress();
    for (const quest of QUESTS) {
      const state = questProgress(quest, progress);
      assert.equal(state.done, false);
      assert.equal(state.current, 0);
    }
  });

  it("tracks puzzle and lesson progress", () => {
    const progress = emptyProgress();
    progress.puzzles = { a: true, b: true, c: true, d: true, e: true };
    progress.lessons = { pawn: true, rook: true, bishop: true, knight: true, queen: true, king: true };
    const puzzles = questProgress(QUESTS.find((q) => q.id === "puzzle-five"), progress);
    const pieces = questProgress(QUESTS.find((q) => q.id === "learn-pieces"), progress);
    assert.equal(puzzles.done, true);
    assert.equal(pieces.done, true);
    assert.equal(pieces.current, 6);
  });

  it("marks a finished beginner game and a queen capture", () => {
    const progress = emptyProgress();
    progress.gamesFinished = 1;
    progress.beginnerGames = 1;
    progress.capturedQueen = true;
    progress.wins = 1;
    assert.equal(questProgress(QUESTS.find((q) => q.id === "first-game"), progress).done, true);
    assert.equal(questProgress(QUESTS.find((q) => q.id === "play-pip"), progress).done, true);
    assert.equal(questProgress(QUESTS.find((q) => q.id === "capture-queen"), progress).done, true);
    assert.equal(questProgress(QUESTS.find((q) => q.id === "first-win"), progress).done, true);
  });
});

describe("badges", () => {
  it("keeps old sticker progress as earned badges", () => {
    const progress = emptyProgress();
    progress.lessons.pawn = true;
    progress.puzzles = { a: true, b: true, c: true };
    progress.wins = 1;
    const earned = syncLegacyBadges(progress, 15);
    const ids = earned.map((b) => b.id);
    assert.ok(ids.includes("pawn"));
    assert.ok(ids.includes("puzzle3"));
    assert.ok(ids.includes("win"));
    assert.equal(progress.badges.pawn, true);
    assert.equal(badgeEarned(BADGES.find((b) => b.id === "puzzle5"), progress, 15), false);
  });

  it("celebrates only badges that were not already saved", () => {
    const progress = emptyProgress();
    progress.lessons.pawn = true;
    markBadgesEarned(progress, [{ id: "pawn" }]);
    progress.wins = 1;
    const fresh = newlyEarnedBadges(progress, 15);
    assert.deepEqual(fresh.map((b) => b.id), ["win"]);
  });

  it("does not use streaks or daily resets", () => {
    const text = JSON.stringify({ QUESTS, BADGES });
    assert.equal(/daily|yesterday|miss a day/i.test(text), false);
  });
});
