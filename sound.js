let audioCtx = null, soundEnabled = true, musicEnabled = true, bgmTimer = null;
let currentVoiceAudio = null, pendingStartVoice = null, isSpeaking = false;
let volMusic = 0.45, volSfx = 0.85, volVoice = 1.0;

const BOARD_MATERIALS = Array.of("fabric", "wood", "stone", "leather", "stone");
const PIECE_MATERIALS = { 1: "leather", 2: "fabric", 3: "button", 4: "porcelain", 5: "wood" };

window.addEventListener("DOMContentLoaded", () => {
  const topBar = document.querySelector(".top-bar");
  if (topBar && !document.getElementById("mixerBar")) {
    const mixer = document.createElement("div");
    mixer.id = "mixerBar";
    mixer.style.cssText = "display:flex;gap:14px;flex-wrap:wrap;justify-content:center;background:#1c1612;border:1px solid #4f3d2c;padding:6px 16px;border-radius:20px;margin-bottom:10px;font-size:12px;color:#d8c3a5;";
    mixer.innerHTML = `
      <label style="display:flex;align-items:center;gap:5px;">🎵 Музыка <input type="range" min="0" max="1" step="0.05" value="${volMusic}" oninput="volMusic=parseFloat(this.value)" style="width:75px;accent-color:#e2b878;"></label>
      <label style="display:flex;align-items:center;gap:5px;">🔘 Фишки <input type="range" min="0" max="1" step="0.05" value="${volSfx}" oninput="volSfx=parseFloat(this.value)" style="width:75px;accent-color:#e2b878;"></label>
      <label style="display:flex;align-items:center;gap:5px;">🗣️ Реплики <input type="range" min="0" max="1" step="0.05" value="${volVoice}" oninput="setVoiceVol(this.value)" style="width:75px;accent-color:#e2b878;"></label>
    `;
    topBar.insertAdjacentElement("afterend", mixer);
  }
});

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
  document.getElementById("soundBtn").textContent = soundEnabled ? "Звуки: ВКЛ" : "Звуки: ВЫКЛ";
}

function toggleMusic() {
  unlockAudio(); musicEnabled = !musicEnabled;
  document.getElementById("musicBtn").textContent = musicEnabled ? "Музыка: ВКЛ" : "Музыка: ВЫКЛ";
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
  if (!soundEnabled || volVoice <= 0.01) return;
  if (isSpeaking && !forceInterrupt && (quoteType === "capture" || quoteType === "lost")) return;

  if (currentVoiceAudio) { currentVoiceAudio.pause(); currentVoiceAudio.currentTime = 0; }
  // ?v=3 принудительно сбрасывает кэш старых записей (чтобы Кот заговорил мужским голосом)
  const audio = new Audio(`voices/char_${charId}_${quoteType}.mp3?v=3`);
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
//



// === ANDROID MENU & AUDIO ADDON ===
window.onAndroidRewardEarned = null;
function showRewardedAd(onReward) {
  if (window.AndroidAds && window.AndroidAds.showRewarded) {
    window.onAndroidRewardEarned = onReward;
    window.AndroidAds.showRewarded();
  } else {
    if (confirm("Реклама Android. Получить бонус?")) onReward();
  }
}
function showInterstitialAd(onClose) {
  if (window.AndroidAds && window.AndroidAds.showInterstitial) {
    window.AndroidAds.showInterstitial();
  }
  onClose();
}

window.addEventListener("DOMContentLoaded", function() {
  var oldMixer = document.getElementById("mixerBar");
  if (oldMixer) oldMixer.style.display = "none";

  var hdr = document.createElement("div");
  hdr.id = "mobileHeader";
  hdr.innerHTML = '<span class="app-title">🪡 РЕПКА: ШАШКИ</span><button id="openMenuBtn">⚙️ Меню</button>';
  document.body.insertBefore(hdr, document.body.firstChild);

  var modal = document.createElement("div");
  modal.id = "settingsModal";
  modal.className = "modal-overlay";
  modal.innerHTML = '<div class="modal-box" style="max-width:350px;display:flex;flex-direction:column;gap:10px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;"><h2 style="margin:0;font-size:18px;color:#e2b878;">⚙️ Меню</h2><button id="closeMenuBtn">✖</button></div>' +
    '<button id="mStory" style="padding:10px;font-size:14px;">📖 Путь по сказке</button>' +
    '<button id="mFree" style="padding:10px;font-size:14px;">🎭 Свободный выбор</button>' +
    '<button id="mLore" style="padding:10px;font-size:14px;">📚 Книга персонажей</button>' +
    '<button id="mSide" style="padding:10px;font-size:14px;">Сторона: Белые ⚪</button>' +
    '<div style="display:flex;gap:8px;"><button id="mBoard" style="flex:1;padding:10px;font-size:13px;">🎨 Доска</button><button id="mSet" style="flex:1;padding:10px;font-size:13px;">🔘 Фишки</button></div>' +
    '<div style="display:flex;gap:8px;"><button id="mMusic" style="flex:1;padding:10px;font-size:14px;">Музыка: ВКЛ</button><button id="mSound" style="flex:1;padding:10px;font-size:14px;">Звуки: ВКЛ</button></div>' +
  '</div>';
  document.body.appendChild(modal);

  document.getElementById("openMenuBtn").onclick = function() {
    var s = document.getElementById("sideToggleBtn");
    var b = document.getElementById("boardSwitchBtn");
    var p = document.getElementById("setSwitchBtn");
    if (s) document.getElementById("mSide").textContent = s.textContent;
    if (b) document.getElementById("mBoard").textContent = b.textContent;
    if (p) document.getElementById("mSet").textContent = p.textContent;
    modal.style.display = "flex";
  };
  document.getElementById("closeMenuBtn").onclick = function() { modal.style.display = "none"; };
  modal.onclick = function(e) { if (e.target === modal) modal.style.display = "none"; };

  document.getElementById("mStory").onclick = function() { setGameMode("story"); modal.style.display = "none"; };
  document.getElementById("mFree").onclick = function() { setGameMode("free"); modal.style.display = "none"; };
  document.getElementById("mLore").onclick = function() { modal.style.display = "none"; openLoreModal(); };
  document.getElementById("mSide").onclick = function() { togglePlayerSide(); var s = document.getElementById("sideToggleBtn"); if (s) this.textContent = s.textContent; };
  document.getElementById("mBoard").onclick = function() { cycleBoardSkin(); var b = document.getElementById("boardSwitchBtn"); if (b) this.textContent = b.textContent; };
  document.getElementById("mSet").onclick = function() { cyclePieceSkin(); var p = document.getElementById("setSwitchBtn"); if (p) this.textContent = p.textContent; };
  document.getElementById("mMusic").onclick = function() { toggleMusic(); this.textContent = musicEnabled ? "Музыка: ВКЛ" : "Музыка: ВЫКЛ"; };
  document.getElementById("mSound").onclick = function() { toggleSound(); this.textContent = soundEnabled ? "Звуки: ВКЛ" : "Звуки: ВЫКЛ"; };
});

document.addEventListener("touchstart", function() {
  if (typeof unlockAudio === "function") unlockAudio();
  if (typeof startBGM === "function" && typeof musicEnabled !== "undefined" && musicEnabled) startBGM();
}, { passive: true });

document.addEventListener("visibilitychange", function() {
  if (document.hidden) {
    if (typeof currentVoiceAudio !== "undefined" && currentVoiceAudio && !currentVoiceAudio.paused) { currentVoiceAudio.pause(); isSpeaking = false; }
    if (typeof audioCtx !== "undefined" && audioCtx && audioCtx.state === "running") audioCtx.suspend();
  } else {
    if (typeof musicEnabled !== "undefined" && musicEnabled && typeof audioCtx !== "undefined" && audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  }
});


// === VK BRIDGE SDK OVERRIDE (ПЕРЕОПРЕДЕЛЕНИЕ РЕКЛАМЫ ДЛЯ ВКОНТАКТЕ) ===
if (window.vkBridge) {
  vkBridge.send("VKWebAppInit").then(function() {
    vkBridge.send("VKWebAppCheckNativeAds", { ad_format: "reward" }).catch(function(){});
    vkBridge.send("VKWebAppCheckNativeAds", { ad_format: "interstitial" }).catch(function(){});
  }).catch(function(){});
}

window.showRewardedAd = function(onReward) {
  if (window.vkBridge) {
    vkBridge.send("VKWebAppShowNativeAds", { ad_format: "reward" })
      .then(function(data) {
        if (data && data.result && typeof onReward === "function") onReward();
      })
      .catch(function() {
        if (typeof onReward === "function") onReward();
      });
  } else {
    if (typeof onReward === "function") onReward();
  }
};

window.showInterstitialAd = function(onClose) {
  if (window.vkBridge) {
    vkBridge.send("VKWebAppShowNativeAds", { ad_format: "interstitial" })
      .then(function() { if (typeof onClose === "function") onClose(); })
      .catch(function() { if (typeof onClose === "function") onClose(); });
  } else {
    if (typeof onClose === "function") onClose();
  }
};
