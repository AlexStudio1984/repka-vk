let currentBoardIdx = 0, currentSet = 1, gameMode = "story";
let playerSide = "white";
const uKey = String.fromCharCode(95);
let unlockedLevel = parseInt(localStorage.getItem("repka" + uKey + "unlocked") || "0", 10);
if (isNaN(unlockedLevel)) unlockedLevel = 0;

let currentCharIdx = 0;
let pieces = Array.of(), turn = "white", selectedId = null;
let validMoves = Array.of(), mustContinueId = null, isGameOver = false;
const boardEl = document.getElementById("board");

const BOARD_LABELS = Array.of("Ткань", "Дерево", "Камень", "Кожа", "Камень");
const SET_LABELS   = Array.of("", "Кожа", "Ткань", "Пуговицы", "Фарфор", "Дерево");

window.addEventListener("DOMContentLoaded", () => {
  updateSkinButtons();
  setTimeout(syncSoundButtonsUI, 50);
});

function syncSoundButtonsUI() {
  const m1 = document.getElementById("musicBtn");
  const m2 = document.getElementById("menuMusicLabel");
  const s1 = document.getElementById("soundBtn");
  const s2 = document.getElementById("menuSoundLabel");

  const isMusicOn = (typeof musicEnabled !== "undefined")
    ? musicEnabled
    : (typeof isMusicPlaying !== "undefined" ? isMusicPlaying : true);
  const isSoundOn = (typeof soundEnabled !== "undefined")
    ? soundEnabled
    : (typeof isSoundEnabled !== "undefined" ? isSoundEnabled : true);

  if (m1) m1.textContent = isMusicOn ? "Музыка: ВКЛ" : "Музыка: ВЫКЛ";
  if (m2) m2.textContent = isMusicOn ? "Музыка: ВКЛ" : "Музыка: ВЫКЛ";
  if (s1) s1.textContent = isSoundOn ? "Звуки: ВКЛ" : "Звуки: ВЫКЛ";
  if (s2) s2.textContent = isSoundOn ? "Звуки: ВКЛ" : "Звуки: ВЫКЛ";
}

function handleToggleMusic() {
  if (typeof toggleMusic === "function") toggleMusic();
  const m1 = document.getElementById("musicBtn");
  const m2 = document.getElementById("menuMusicLabel");
  if (m1 && m2) m2.textContent = m1.textContent;
}

function handleToggleSound() {
  if (typeof toggleSound === "function") toggleSound();
  const s1 = document.getElementById("soundBtn");
  const s2 = document.getElementById("menuSoundLabel");
  if (s1 && s2) s2.textContent = s1.textContent;
}

function enterGame(mode) {
  if (typeof unlockAudio === "function") {
    unlockAudio();
    if (typeof startBGM === "function") startBGM();
  }
  document.getElementById("screen-menu").classList.remove("active");
  document.getElementById("screen-game").classList.add("active");
  setGameMode(mode);
}

function backToMenu() {
  const hasProgress = (typeof moveHistory !== "undefined" && moveHistory.length > 0) || pieces.length < 24;
  if (!isGameOver && hasProgress && !confirm("Выйти в главное меню? Текущая партия не будет сохранена.")) return;
  if (typeof stopAllVoice === "function") stopAllVoice();
  if (typeof tutorialStep !== "undefined" && tutorialStep > 0 && typeof finishTutorial === "function") {
    finishTutorial(false, false);
  }
  document.getElementById("screen-game").classList.remove("active");
  document.getElementById("screen-menu").classList.add("active");
}

function updateSkinButtons() {
  const bBtn = document.getElementById("boardSwitchBtn");
  const sBtn = document.getElementById("setSwitchBtn");
  const sideBtn = document.getElementById("sideToggleBtn");
  if (bBtn) bBtn.textContent = "Доска: " + BOARD_LABELS.at(currentBoardIdx % 5);
  if (sBtn) sBtn.textContent = "Фишки: " + SET_LABELS.at(currentSet);
  if (sideBtn) sideBtn.textContent = (playerSide === "white") ? "Сторона: Белые" : "Сторона: Черные";
}

function cycleBoardSkin() {
  if (typeof unlockAudio === "function") unlockAudio();
  if (!BOARDS.length) return;
  currentBoardIdx = (currentBoardIdx + 1) % BOARDS.length;
  boardEl.style.backgroundImage = "url('" + BOARDS.at(currentBoardIdx) + "')";
  updateSkinButtons();
  if (typeof SoundFX !== "undefined") SoundFX.select();
}

function cyclePieceSkin() {
  if (typeof unlockAudio === "function") unlockAudio();
  currentSet = (currentSet % 5) + 1;
  updateSkinButtons();
  if (typeof SoundFX !== "undefined") SoundFX.select();
  if (typeof renderBoard === "function") renderBoard();
}

function confirmRestartMatch() {
  if (typeof unlockAudio === "function") unlockAudio();
  const hasProgress = (typeof moveHistory !== "undefined" && moveHistory.length > 0) || pieces.length < 24;
  if (!isGameOver && hasProgress && !confirm("Начать партию заново? Текущий прогресс в этой игре будет потерян.")) return;
  if (typeof stopAllVoice === "function") stopAllVoice();
  startMatch(currentCharIdx);
}

function togglePlayerSide() {
  if (typeof unlockAudio === "function") unlockAudio();
  if (typeof tutorialStep !== "undefined" && tutorialStep > 0) return;
  const hasProgress = (typeof moveHistory !== "undefined" && moveHistory.length > 0) || pieces.length < 24;
  if (!isGameOver && hasProgress && !confirm("Сменить цвет фишек? Текущая партия будет потеряна и начнется заново.")) return;
  playerSide = (playerSide === "white") ? "black" : "white";
  updateSkinButtons();
  startMatch(currentCharIdx);
}

function confirmSwitchChar(idx) {
  if (typeof unlockAudio === "function") unlockAudio();
  const hasProgress = (typeof moveHistory !== "undefined" && moveHistory.length > 0) || pieces.length < 24;
  if (idx !== currentCharIdx && (isGameOver || !hasProgress || confirm("Сменить соперника? Текущая партия будет потеряна."))) {
    startMatch(idx);
    renderFreeBarActive();
  }
}

function renderFreeBarActive() {
  document.querySelectorAll("#freeSelectBar button").forEach((btn, i) => {
    btn.classList.toggle("active-char", i === currentCharIdx);
  });
}

function setGameMode(mode) {
  if (typeof unlockAudio === "function") unlockAudio();
  gameMode = mode;
  const freeBar = document.getElementById("freeSelectBar");
  if (mode === "free") {
    freeBar.style.display = "flex";
    freeBar.innerHTML = "";
    CHARACTERS.forEach((c, idx) => {
      const btn = document.createElement("button");
      btn.textContent = c.name;
      btn.onclick = () => confirmSwitchChar(idx);
      freeBar.appendChild(btn);
    });
    startMatch(currentCharIdx);
    renderFreeBarActive();
  } else {
    freeBar.style.display = "none";
    startMatch(Math.min(unlockedLevel, CHARACTERS.length - 1));
  }
}

function sayQuote(type) {
  if (typeof CHARACTERS === "undefined" || !CHARACTERS.at(currentCharIdx)) return;
  const char = CHARACTERS.at(currentCharIdx);
  const text = char.quotes[type] || "";
  document.getElementById("bossSpeech").textContent = "«" + text + "»";
  const force = (type === "start" || type === "win" || type === "lose");
  if (typeof playCharacterMP3 === "function") playCharacterMP3(currentCharIdx, type, force);
}
