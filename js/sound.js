let ctx = null;
let enabled = true;
let musicOn = true;
let musicTimer = null;
let musicStep = 0;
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

const MELODY = [392, 440, 494, 523, 494, 440, 392, 330, 349, 392, 440, 392];

function playMusicNote() {
  if (!musicOn || !unlocked) return;
  const ac = audio();
  if (!ac) return;
  const freq = MELODY[musicStep % MELODY.length];
  musicStep += 1;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.018, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.58);
}

export function startMusic() {
  if (!musicOn || musicTimer) return;
  playMusicNote();
  musicTimer = setInterval(playMusicNote, 620);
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
};
