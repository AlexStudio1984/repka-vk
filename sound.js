let audioCtx = null, soundEnabled = true, musicEnabled = true, bgmTimer = null;
let currentVoiceAudio = null, pendingStartVoice = null, isSpeaking = false;
let volMusic = 0.45, volSfx = 0.85, volVoice = 1.0;

const BOARD_MATERIALS = Array.of("fabric", "wood", "stone", "leather", "stone");
const PIECE_MATERIALS = { 1: "leather", 2: "fabric", 3: "button", 4: "porcelain", 5: "wood" };

function setVoiceVol(v) { volVoice = parseFloat(v); if (currentVoiceAudio) currentVoiceAudio.volume = volVoice; }

function unlockAudio() {
  if (!audioCtx) { const AC = window.AudioContext || window.webkitAudioContext; audioCtx = new AC(); }
  if (audioCtx.state === "suspended") audioCtx.resume();
  if (pendingStartVoice) {
    const { charId, quoteType } = pendingStartVoice;
    pendingStartVoice = null;
    if (charId === currentCharIdx) playCharacterMP3(charId, quoteType, true);
  }
}

function toggleSound() {
  unlockAudio(); soundEnabled = !soundEnabled;
  if (!soundEnabled && currentVoiceAudio) { currentVoiceAudio.pause(); isSpeaking = false; }
  const btn = document.getElementById("soundBtn");
  if (btn) btn.textContent = soundEnabled ? "Звуки: ВКЛ" : "Звуки: ВЫКЛ";
}

function toggleMusic() {
  unlockAudio(); musicEnabled = !musicEnabled;
  const btn = document.getElementById("musicBtn");
  if (btn) btn.textContent = musicEnabled ? "Музыка: ВКЛ" : "Музыка: ВЫКЛ";
  if (musicEnabled) startBGM(); else stopBGM();
}

function startBGM() {
  if (bgmTimer || !musicEnabled || !audioCtx) return;
  const notes = Array.of(587, 698, 880, 932, 880, 698, 523, 659, 784, 880, 784, 659);
  let step = 0;
  bgmTimer = setInterval(() => {
    if (!musicEnabled || !audioCtx || audioCtx.state !== "running" || volMusic <= 0.01) return;
    const freq = notes.at(step++ % notes.length);
    if (freq > 0) playRawTone(freq, freq, 0.45, "sine", 0.07 * volMusic, 0);
  }, 440);
}

function stopBGM() { if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; } }

function stopAllVoice() {
  if (currentVoiceAudio) {
    currentVoiceAudio.pause();
    currentVoiceAudio.currentTime = 0;
  }
  isSpeaking = false;
}

function playRawTone(f1, f2, dur, type, vol, delay) {
  if (!audioCtx || audioCtx.state !== "running" || vol <= 0.001) return;
  const t = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator(), g = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(f1, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.01);
  osc.connect(g); g.connect(audioCtx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function playMaterialSound(pieceMat, boardMat, mult) {
  if (!soundEnabled || volSfx <= 0.01 || !audioCtx || audioCtx.state !== "running") return;
  const now = audioCtx.currentTime;
  const v = volSfx * mult;
  if (pieceMat === "porcelain" || pieceMat === "button" || pieceMat === "wood") {
    const f = pieceMat === "porcelain" ? 2900 : (pieceMat === "button" ? 1650 : 520);
    const damp = boardMat === "fabric" ? 0.3 : (boardMat === "leather" ? 0.55 : 1.0);
    playRawTone(f * damp, f * 0.35 * damp, 0.045, pieceMat === "porcelain" ? "sine" : "triangle", 0.32 * damp * v, 0);
  } else {
    playRawTone(160, 55, 0.06, "sine", 0.35 * v, 0);
  }
  const dur = (boardMat === "fabric" || pieceMat === "fabric") ? 0.08 : 0.03;
  const bufSize = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    const env = (boardMat === "fabric" || pieceMat === "fabric") ? Math.sin((i / bufSize) * Math.PI) : Math.exp(-i / (bufSize * 0.25));
    data[i] = (Math.random() * 2 - 1) * env;
  }
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const flt = audioCtx.createBiquadFilter();
  flt.type = (boardMat === "fabric") ? "lowpass" : "bandpass";
  flt.frequency.value = boardMat === "stone" ? 2500 : (boardMat === "wood" ? 1200 : 480);
  const ng = audioCtx.createGain();
  ng.gain.setValueAtTime(0.45 * v, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(flt); flt.connect(ng); ng.connect(audioCtx.destination);
  src.start(now);
}

function playFallbackVoice(charId) {
  if (!soundEnabled || volVoice <= 0.01 || !audioCtx || audioCtx.state !== "running") return;
  const pitches = Array.of(680, 320, 190, 520, 260, 145, 85);
  const base = pitches.at(charId) || 300;
  for (let i = 0; i < 6; i++) {
    const f = base + (Math.random() - 0.5) * (base * 0.2);
    playRawTone(f, f * 0.85, 0.055, "triangle", 0.14 * volVoice, i * 0.08);
  }
}

function playCharacterMP3(charId, quoteType, forceInterrupt = false) {
  const u = String.fromCharCode(95);
  if (!soundEnabled || volVoice <= 0.01) return;
  if (isSpeaking && !forceInterrupt && (quoteType === "capture" || quoteType === "lost")) return;

  if (currentVoiceAudio) { currentVoiceAudio.pause(); currentVoiceAudio.currentTime = 0; }
  const audio = new Audio("voices/char" + u + charId + u + quoteType + ".mp3?v=3");
  audio.volume = volVoice;
  currentVoiceAudio = audio;
  isSpeaking = true;

  audio.onended = () => { isSpeaking = false; };
  audio.onerror = () => { isSpeaking = false; playFallbackVoice(charId); };
  audio.play().catch(() => {
    isSpeaking = false;
    pendingStartVoice = { charId, quoteType };
  });
}

const SoundFX = {
  select: () => playMaterialSound(PIECE_MATERIALS[currentSet], BOARD_MATERIALS.at(currentBoardIdx % 5), 0.45),
  move: () => playMaterialSound(PIECE_MATERIALS[currentSet], BOARD_MATERIALS.at(currentBoardIdx % 5), 1.0),
  capture: () => { playMaterialSound("button", "stone", 0.8); setTimeout(() => SoundFX.move(), 65); },
  king: () => Array.of(587, 880, 1175).forEach((f, i) => playRawTone(f, f, 0.28, "sine", 0.25 * volSfx, i * 0.09)),
  victory: () => Array.of(440, 554, 659, 880).forEach((f, i) => playRawTone(f, f, 0.35, "triangle", 0.28 * volSfx, i * 0.12)),
  defeat: () => Array.of(330, 311, 293, 220).forEach((f, i) => playRawTone(f, f * 0.9, 0.4, "sawtooth", 0.22 * volSfx, i * 0.2))
};

document.addEventListener("visibilitychange", function() {
  if (document.hidden) {
    stopAllVoice();
    if (audioCtx && audioCtx.state === "running") audioCtx.suspend();
  } else {
    if (musicEnabled && audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
});
