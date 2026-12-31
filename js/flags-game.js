import { COUNTRIES, countriesIn, easyCountries } from "./countries.js";

export function shuffle(list, random = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function poolForLevel(level, continent) {
  if (level === "easy") return easyCountries();
  if (level === "continent") return countriesIn(continent);
  return COUNTRIES;
}

export function choiceCount(level) {
  return level === "easy" ? 3 : 3;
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
  const choices = pickChoices(answer, pool.length >= 3 ? pool : COUNTRIES, 3, random);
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
  const kinds = ["continent", "capital", "look"];
  const kind = kinds[Math.floor(random() * kinds.length)];
  if (kind === "continent") {
    const continents = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];
    const wrong = shuffle(continents.filter((name) => name !== answer.continent), random).slice(0, 2);
    return {
      kind,
      answer,
      prompt: `${answer.name} is in which continent?`,
      choices: shuffle([answer.continent, ...wrong], random).map((label) => ({ label, correct: label === answer.continent })),
      fact: `${answer.name} is in ${answer.continent}.`,
    };
  }
  if (kind === "capital") {
    const choices = pickChoices(answer, pool.length >= 3 ? pool : COUNTRIES, 3, random);
    return {
      kind,
      answer,
      prompt: `What is the capital of ${answer.name}?`,
      choices: choices.map((country) => ({ label: country.capital, correct: country.code === answer.code, code: country.code })),
      fact: `The capital of ${answer.name} is ${answer.capital}.`,
    };
  }
  const choices = pickChoices(answer, pool.length >= 3 ? pool : COUNTRIES, 3, random);
  return {
    kind: "look",
    answer,
    prompt: `Which flag is ${answer.look}?`,
    choices: choices.map((country) => ({ label: country.name, correct: country.code === answer.code, code: country.code })),
    fact: `The flag of ${answer.name} is ${answer.look}. It has ${answer.colors}.`,
  };
}

export function makeMemoryDeck(options = {}) {
  const { level = "easy", continent = "World", pairs = level === "easy" ? 4 : 6, random = Math.random } = options;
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
