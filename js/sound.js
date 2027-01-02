let ctx = null;
let enabled = true;
let musicOn = true;
let musicTimer = null;
let musicStep = 0;
let musicMood = "menu";
let unlocked = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function unlockAudio() {
  unlocked = true;
  audio();
  if (musicOn) startMusic();
}

export function setSoundEnabled(on) {
  enabled = Boolean(on);
}

export function isSoundEnabled() {
  return enabled;
}

export function setMusicEnabled(on) {
  musicOn = Boolean(on);
  if (musicOn && unlocked) startMusic();
  else stopMusic();
}

export function isMusicEnabled() {
  return musicOn;
}

function tone(freq, duration, type = "sine", gain = 0.05, delay = 0) {
  if (!enabled) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

const MENU_MELODY = [523, 659, 784, 880, 784, 659, 587, 740, 880, 988, 880, 740];
const GAME_MELODY = [392, 523, 659, 784, 880, 784, 659, 523, 587, 740, 880, 1046];
const MENU_BASS = [131, 165, 196, 165, 147, 175, 196, 220];
const GAME_BASS = [98, 123, 147, 165, 175, 147, 123, 110];

export function setMusicMood(mood) {
  const next = mood === "game" ? "game" : "menu";
  if (next === musicMood) return;
  musicMood = next;
  if (musicTimer) {
    stopMusic();
    startMusic();
  }
}

function playToneAt(freq, duration, type, gain, when) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gain, when + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(when);
  osc.stop(when + duration + 0.02);
}

function playMusicNote() {
  if (!musicOn || !unlocked) return;
  const ac = audio();
  if (!ac) return;
  const melody = musicMood === "game" ? GAME_MELODY : MENU_MELODY;
  const bass = musicMood === "game" ? GAME_BASS : MENU_BASS;
  const freq = melody[musicStep % melody.length];
  const t = ac.currentTime;
  const game = musicMood === "game";
  playToneAt(freq, game ? 0.2 : 0.26, "triangle", game ? 0.034 : 0.028, t);
  playToneAt(freq * 1.5, game ? 0.14 : 0.18, "sine", 0.012, t);
  if (musicStep % 2 === 0) playToneAt(bass[Math.floor(musicStep / 2) % bass.length], 0.32, "sine", 0.022, t);
  if (game && musicStep % 2 === 0) playToneAt(110, 0.07, "sine", 0.028, t);
  musicStep += 1;
}

export function startMusic() {
  if (!musicOn || musicTimer) return;
  playMusicNote();
  musicTimer = setInterval(playMusicNote, musicMood === "game" ? 220 : 300);
}

export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export const sounds = {
  tap() {
    tone(520, 0.08, "triangle", 0.03);
  },
  move() {
    tone(392, 0.1, "sine", 0.04);
    tone(523, 0.12, "sine", 0.03, 0.06);
  },
  capture() {
    tone(330, 0.1, "triangle", 0.05);
    tone(494, 0.14, "triangle", 0.04, 0.07);
  },
  star() {
    tone(660, 0.1, "sine", 0.04);
    tone(880, 0.16, "sine", 0.04, 0.08);
  },
  win() {
    tone(523, 0.12, "sine", 0.05);
    tone(659, 0.12, "sine", 0.05, 0.1);
    tone(784, 0.2, "sine", 0.05, 0.2);
  },
  checkmate() {
    tone(523, 0.12, "sine", 0.05);
    tone(659, 0.12, "sine", 0.05, 0.1);
    tone(784, 0.14, "sine", 0.05, 0.2);
    tone(1046, 0.22, "sine", 0.04, 0.32);
  },
  gentle() {
    tone(300, 0.12, "sine", 0.03);
  },
  check() {
    tone(440, 0.1, "triangle", 0.04);
    tone(349, 0.14, "triangle", 0.04, 0.08);
  },
  correct() {
    tone(587, 0.1, "sine", 0.04);
    tone(784, 0.16, "sine", 0.04, 0.08);
  },
  wrong() {
    tone(349, 0.14, "sine", 0.03);
  },
  flip() {
    tone(480, 0.07, "triangle", 0.03);
  },
  badge() {
    tone(659, 0.1, "sine", 0.04);
    tone(784, 0.1, "sine", 0.04, 0.08);
    tone(988, 0.18, "sine", 0.04, 0.16);
  },
  tick() {
    tone(880, 0.05, "triangle", 0.025);
  },
};
