import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { COUNTRIES, CONTINENTS, countriesIn, easyCountries, flagSrc } from "../js/countries.js";
import {
  makeQuizRound,
  makeTriviaRound,
  makeMemoryDeck,
  cardsMatch,
  pickChoices,
  markFlagLearned,
  learnedCount,
  continentLearned,
  LEVELS,
  choiceCount,
  timerSeconds,
  timerExpired,
  timerProgress,
  poolForLevel,
  flagChoiceIsCorrect,
  flagFeedbackMessage,
} from "../js/flags-game.js";
import { badgeEarned, BADGES } from "../js/quests.js";
import { existsSync } from "node:fs";

describe("flag data", () => {
  it("covers 195 countries with local flag files", () => {
    assert.equal(COUNTRIES.length, 195);
    assert.equal(new Set(COUNTRIES.map((c) => c.code)).size, 195);
    for (const country of COUNTRIES) {
      assert.ok(country.name && country.capital && country.continent && country.look);
      assert.ok(CONTINENTS.includes(country.continent));
      assert.equal(flagSrc(country.code), `./assets/flags/${country.code}.svg`);
      assert.equal(existsSync(new URL(`../assets/flags/${country.code}.svg`, import.meta.url)), true);
    }
  });

  it("starts easy with well-known flags", () => {
    assert.ok(easyCountries().length >= 12);
    assert.ok(easyCountries().every((country) => country.easy));
  });
});

describe("flag games", () => {
  it("builds a quiz with the answer among three choices", () => {
    const round = makeQuizRound({ level: "easy", random: () => 0.2 });
    assert.equal(round.choices.length, 3);
    assert.ok(round.choices.some((choice) => choice.code === round.answer.code));
    assert.equal(round.kind, "flag-to-name");
  });

  it("builds the reverse quiz", () => {
    const round = makeQuizRound({ level: "easy", reverse: true, random: () => 0.4 });
    assert.equal(round.kind, "name-to-flag");
    assert.match(round.prompt, new RegExp(round.answer.name));
  });

  it("builds trivia with a correct choice", () => {
    const round = makeTriviaRound({ level: "continent", continent: "Oceania", random: () => 0.1 });
    assert.ok(round.choices.some((choice) => choice.correct));
    assert.ok(round.fact.length > 0);
    assert.ok(countriesIn("Oceania").some((country) => country.code === round.answer.code));
  });

  it("builds a memory deck of matching pairs", () => {
    const deck = makeMemoryDeck({ level: "easy", pairs: 4, random: () => 0.3 });
    assert.equal(deck.length, 8);
    const flag = deck.find((card) => card.face === "flag");
    const name = deck.find((card) => card.code === flag.code && card.face === "name");
    assert.equal(cardsMatch(flag, name), true);
    assert.equal(cardsMatch(flag, flag), false);
  });

  it("tracks learned flags and continent completion", () => {
    const progress = { flagsLearned: {} };
    markFlagLearned(progress, "jp");
    assert.equal(learnedCount(progress), 1);
    for (const country of countriesIn("Oceania")) markFlagLearned(progress, country.code);
    assert.equal(continentLearned(progress, "Oceania"), true);
    assert.equal(continentLearned(progress, "Africa"), false);
  });

  it("never offers the same country twice in choices", () => {
    const answer = COUNTRIES[0];
    const choices = pickChoices(answer, COUNTRIES, 3, () => 0.5);
    assert.equal(new Set(choices.map((c) => c.code)).size, 3);
  });
});

describe("flag badges", () => {
  it("awards flag badges from progress", () => {
    const progress = {
      flagQuizzes: 1,
      flagReverse: 1,
      flagsLearned: Object.fromEntries(COUNTRIES.slice(0, 10).map((c) => [c.code, true])),
      memoryWins: 1,
      triviaRounds: 1,
      bestFlagStreak: 5,
    };
    for (const id of ["flagQuiz", "flagReverse", "flags10", "memory1", "trivia1", "streak5"]) {
      assert.equal(badgeEarned(BADGES.find((badge) => badge.id === id), progress), true);
    }
    assert.equal(badgeEarned(BADGES.find((badge) => badge.id === "flags25"), progress), false);
  });

  it("awards a badge for each finished flag level", () => {
    const progress = { flagLevels: { easy: true, queen: true } };
    assert.equal(badgeEarned(BADGES.find((badge) => badge.id === "flagEasy"), progress), true);
    assert.equal(badgeEarned(BADGES.find((badge) => badge.id === "flagQueen"), progress), true);
    assert.equal(badgeEarned(BADGES.find((badge) => badge.id === "flagHard"), progress), false);
  });
});

describe("flag difficulty and timer", () => {
  it("changes choices, timer, and memory size by level", () => {
    assert.equal(choiceCount("easy"), 3);
    assert.equal(choiceCount("hard"), 4);
    assert.ok(timerSeconds("easy") > timerSeconds("queen"));
    assert.equal(timerSeconds("easy", false), 0);
    assert.equal(LEVELS.easy.pairs, 4);
    assert.ok(LEVELS.hard.pairs > LEVELS.easy.pairs);
    assert.ok(poolForLevel("easy").length < poolForLevel("queen").length);
  });

  it("builds hard quizzes with four choices", () => {
    const round = makeQuizRound({ level: "hard", random: () => 0.25 });
    assert.equal(round.choices.length, 4);
  });

  it("expires only after the level time", () => {
    const start = 1_000_000;
    assert.equal(timerExpired(start, 20, start + 19_000), false);
    assert.equal(timerExpired(start, 20, start + 20_000), true);
    assert.equal(timerExpired(start, 0, start + 60_000), false);
    assert.ok(timerProgress(start, 10, start + 5_000) < 0.6);
  });
});

describe("flag feedback messages", () => {
  it("celebrates a correct answer without nice-try wording", () => {
    const round = makeQuizRound({ level: "easy", random: () => 0.2 });
    const message = flagFeedbackMessage("correct", round, "You did it!");
    assert.match(message, /You did it!/);
    assert.doesNotMatch(message, /nice try/i);
    assert.equal(flagChoiceIsCorrect(round, round.choices.find((choice) => choice.code === round.answer.code)), true);
  });

  it("uses nice-try wording only after a wrong answer or a time-out", () => {
    const quiz = makeQuizRound({ level: "easy", random: () => 0.35 });
    const wrong = flagFeedbackMessage("wrong", quiz);
    const timeout = flagFeedbackMessage("timeout", quiz);
    assert.match(wrong, /^Nice try!/);
    assert.equal(wrong.includes(quiz.answer.name), true);
    assert.match(timeout, /^Nice try!/);
    assert.match(timeout, /Time is up/);
    assert.equal(timeout.includes(quiz.answer.name), true);
    assert.doesNotMatch(flagFeedbackMessage("correct", quiz, "Great job!"), /nice try/i);
  });

  it("names the trivia answer on a miss", () => {
    const round = makeTriviaRound({ level: "easy", random: () => 0.1 });
    const label = round.choices.find((choice) => choice.correct).label;
    assert.equal(flagFeedbackMessage("wrong", round).includes(label), true);
    assert.equal(flagFeedbackMessage("timeout", round).includes(label), true);
  });
});
