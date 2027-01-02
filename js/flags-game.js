import { COUNTRIES, countriesIn, easyCountries } from "./countries.js";

export function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const LEVELS = {
  easy: { id: "easy", label: "Easy", blurb: "Well-known flags and lots of time.", choices: 3, timer: 20, pairs: 4, pool: "easy" },
  medium: { id: "medium", label: "Medium", blurb: "More flags and a comfy timer.", choices: 3, timer: 14, pairs: 6, pool: "medium" },
  hard: { id: "hard", label: "Hard", blurb: "World flags and four choices.", choices: 4, timer: 10, pairs: 8, pool: "world" },
  queen: { id: "queen", label: "Queen level", blurb: "A speedy royal challenge.", choices: 4, timer: 7, pairs: 8, pool: "world" },
};

const MEDIUM_CODES = new Set([
  "pt", "nl", "se", "ie", "pl", "at", "be", "dk", "fi", "no", "th", "vn", "ph", "pk",
  "ma", "co", "cl", "pe", "cu", "nz", "tr", "ua", "sg", "my", "id", "ae", "qa", "il",
  "cz", "hu", "ro", "hr", "is", "lu", "mt", "cy", "jm", "bs", "bb", "cr", "pa", "uy",
  "ec", "ve", "bo", "py", "gh", "sn", "et", "tz", "ug", "cm", "ci", "tn", "dz", "ly",
]);

export function levelConfig(level) {
  return LEVELS[level] || LEVELS.easy;
}

export function mediumCountries() {
  return COUNTRIES.filter((country) => country.easy || MEDIUM_CODES.has(country.code));
}

export function poolForLevel(level, continent) {
  const config = levelConfig(level);
  let pool = COUNTRIES;
  if (config.pool === "easy") pool = easyCountries();
  else if (config.pool === "medium") pool = mediumCountries();
  if (continent && continent !== "World") {
    const local = pool.filter((country) => country.continent === continent);
    if (local.length >= config.choices) return local;
    return countriesIn(continent);
  }
  return pool;
}

export function choiceCount(level) {
  return levelConfig(level).choices;
}

export function timerSeconds(level, timerOn = true) {
  if (!timerOn) return 0;
  return levelConfig(level).timer;
}

export function timerProgress(startedAt, seconds, now = Date.now()) {
  if (!seconds) return 1;
  const left = Math.max(0, seconds * 1000 - (now - startedAt));
  return left / (seconds * 1000);
}

export function timerExpired(startedAt, seconds, now = Date.now()) {
  return seconds > 0 && now - startedAt >= seconds * 1000;
}

export function pickChoices(answer, pool, count = 3, random = Math.random) {
  const others = shuffle(pool.filter((country) => country.code !== answer.code), random);
  const choices = shuffle([answer, ...others.slice(0, Math.max(0, count - 1))], random);
  return choices;
}

export function makeQuizRound(options = {}) {
  const {
    level = "easy",
    continent = "World",
    reverse = false,
    random = Math.random,
  } = options;
  const pool = poolForLevel(level, continent);
  const answer = pool[Math.floor(random() * pool.length)];
  const count = choiceCount(level);
  const choices = pickChoices(answer, pool.length >= count ? pool : COUNTRIES, count, random);
  return {
    kind: reverse ? "name-to-flag" : "flag-to-name",
    answer,
    choices,
    prompt: reverse ? `Find the flag of ${answer.name}.` : "Which country is this?",
  };
}

export function makeTriviaRound(options = {}) {
  const { level = "easy", continent = "World", random = Math.random } = options;
  const pool = poolForLevel(level, continent);
  const answer = pool[Math.floor(random() * pool.length)];
  const count = choiceCount(level);
  const kinds = ["continent", "capital", "look"];
  const kind = kinds[Math.floor(random() * kinds.length)];
  if (kind === "continent") {
    const continents = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];
    const wrong = shuffle(continents.filter((name) => name !== answer.continent), random).slice(0, Math.max(2, count - 1));
    return {
      kind,
      answer,
      prompt: `${answer.name} is in which continent?`,
      choices: shuffle([answer.continent, ...wrong], random).map((label) => ({ label, correct: label === answer.continent })),
      fact: `${answer.name} is in ${answer.continent}.`,
    };
  }
  if (kind === "capital") {
    const choices = pickChoices(answer, pool.length >= count ? pool : COUNTRIES, count, random);
    return {
      kind,
      answer,
      prompt: `What is the capital of ${answer.name}?`,
      choices: choices.map((country) => ({ label: country.capital, correct: country.code === answer.code, code: country.code })),
      fact: `The capital of ${answer.name} is ${answer.capital}.`,
    };
  }
  const choices = pickChoices(answer, pool.length >= count ? pool : COUNTRIES, count, random);
  return {
    kind: "look",
    answer,
    prompt: `Which flag is ${answer.look}?`,
    choices: choices.map((country) => ({ label: country.name, correct: country.code === answer.code, code: country.code })),
    fact: `The flag of ${answer.name} is ${answer.look}. It has ${answer.colors}.`,
  };
}

export function makeMemoryDeck(options = {}) {
  const { level = "easy", continent = "World", pairs = levelConfig(level).pairs, random = Math.random } = options;
  const pool = shuffle(poolForLevel(level, continent), random).slice(0, pairs);
  const cards = [];
  for (const country of pool) {
    cards.push({ id: `${country.code}-flag`, code: country.code, face: "flag", name: country.name });
    cards.push({ id: `${country.code}-name`, code: country.code, face: "name", name: country.name });
  }
  return shuffle(cards, random);
}

export function cardsMatch(a, b) {
  return Boolean(a && b && a.code === b.code && a.id !== b.id);
}

export function markFlagLearned(progress, code) {
  progress.flagsLearned = { ...(progress.flagsLearned || {}) };
  const first = !progress.flagsLearned[code];
  progress.flagsLearned[code] = true;
  return first;
}

export function learnedCount(progress) {
  return Object.keys(progress.flagsLearned || {}).length;
}

export function continentLearned(progress, continent) {
  const list = countriesIn(continent);
  return list.length > 0 && list.every((country) => progress.flagsLearned?.[country.code]);
}

export function flagChoiceIsCorrect(question, choice) {
  if (!question || !choice) return false;
  if (question.kind === "flag-to-name" || question.kind === "name-to-flag") {
    return choice.code === question.answer.code;
  }
  return Boolean(choice.correct);
}

export function correctFlagLabel(question) {
  if (!question) return "";
  if (question.kind === "continent" || question.kind === "capital" || question.kind === "look") {
    return question.choices.find((choice) => choice.correct)?.label || question.answer.name;
  }
  return question.answer.name;
}

export function flagFeedbackMessage(outcome, question, cheerLine = "You did it!") {
  if (outcome === "correct") {
    return `${cheerLine} ${question?.fact || "That is right!"}`.trim();
  }
  const label = correctFlagLabel(question);
  if (outcome === "timeout") {
    return `Nice try! Time is up. The answer is ${label}.`;
  }
  const fact = question?.fact ? ` ${question.fact}` : "";
  return `Nice try! The answer is ${label}.${fact}`.trim();
}
