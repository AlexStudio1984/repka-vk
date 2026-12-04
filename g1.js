let currentBoardIdx = 0, currentSet = 1, gameMode = "story";
let playerSide = "white";
let unlockedLevel = 0;
localStorage.setItem("repka_unlocked", "0");
let currentCharIdx = 0;
let pieces = Array.of(), turn = "white", selectedId = null;
let validMoves = Array.of(), mustContinueId = null, isGameOver = false;
const boardEl = document.getElementById("board");

const BOARD_LABELS = Array.of("Ткань", "Дерево", "Камень", "Кожа", "Камень");
const SET_LABELS   = Array.of("", "Кожа", "Ткань", "Пуговицы", "Фарфор", "Дерево");

window.addEventListener("DOMContentLoaded", () => {
  const topBar = document.querySelector(".top-bar");
  if (topBar && !document.getElementById("sideToggleBtn")) {
    const sideBtn = document.createElement("button");
    sideBtn.id = "sideToggleBtn"; sideBtn.textContent = "Сторона: Белые ⚪";
    sideBtn.onclick = togglePlayerSide;

    const boardBtn = document.createElement("button");
    boardBtn.id = "boardSwitchBtn"; boardBtn.textContent = "🎨 Доска: Ткань";
    boardBtn.onclick = cycleBoardSkin;

    const setBtn = document.createElement("button");
    setBtn.id = "setSwitchBtn"; setBtn.textContent = "🔘 Фишки: Ткань";
    setBtn.onclick = cyclePieceSkin;

    topBar.appendChild(sideBtn);
    topBar.appendChild(boardBtn);
    topBar.appendChild(setBtn);
  }
  const style = document.createElement("style");
  style.textContent = ".piece.must-capture { box-shadow: 0 0 18px 5px rgba(255,65,65,0.95); border-radius: 50%; } .piece { pointer-events: none; }";
  document.head.appendChild(style);
  updateSkinButtons();
});

function updateSkinButtons() {
  const bBtn = document.getElementById("boardSwitchBtn");
  const sBtn = document.getElementById("setSwitchBtn");
  if (bBtn) bBtn.textContent = `🎨 Доска: ${BOARD_LABELS.at(currentBoardIdx % 5)}`;
  if (sBtn) sBtn.textContent = `🔘 Фишки: ${SET_LABELS.at(currentSet)}`;
}

function cycleBoardSkin() {
  unlockAudio();
  if (!BOARDS.length) return;
  currentBoardIdx = (currentBoardIdx + 1) % BOARDS.length;
  boardEl.style.backgroundImage = `url('${BOARDS.at(currentBoardIdx)}')`;
  updateSkinButtons();
  if (typeof SoundFX !== "undefined") SoundFX.select();
}

function cyclePieceSkin() {
  unlockAudio();
  currentSet = (currentSet % 5) + 1;
  updateSkinButtons();
  if (typeof SoundFX !== "undefined") SoundFX.select();
  if (typeof renderBoard === "function") renderBoard();
}

function togglePlayerSide() {
  unlockAudio();
  if (!isGameOver && pieces.length < 24 && !confirm("Сменить цвет фишек? Партия начнется заново.")) return;
  playerSide = (playerSide === "white") ? "black" : "white";
  document.getElementById("sideToggleBtn").textContent = (playerSide === "white") ? "Сторона: Белые ⚪" : "Сторона: Черные ⚫";
  startMatch(currentCharIdx);
}

function confirmSwitchChar(idx) {
  unlockAudio();
  if (idx !== currentCharIdx && (isGameOver || confirm("Сменить соперника?"))) startMatch(idx);
}

function setGameMode(mode) {
  unlockAudio();
  if (mode !== gameMode && !isGameOver && pieces.length < 24 && !confirm("Переключить режим игры?")) return;
  gameMode = mode;
  document.getElementById("modeStoryBtn").classList.toggle("active-mode", mode === "story");
  document.getElementById("modeFreeBtn").classList.toggle("active-mode", mode === "free");
  const freeBar = document.getElementById("freeSelectBar");
  if (mode === "free") {
    freeBar.style.display = "flex";
    freeBar.innerHTML = CHARACTERS.map((c, idx) => `<button onclick="confirmSwitchChar(${idx})">${c.name}</button>`).join("");
  } else {
    freeBar.style.display = "none";
    startMatch(Math.min(unlockedLevel, CHARACTERS.length - 1));
  }
}

function sayQuote(type) {
  const char = CHARACTERS.at(currentCharIdx);
  const text = char.quotes[type] || "";
  document.getElementById("bossSpeech").textContent = `«${text}»`;
  // Для стартовой, победной и проигрышной реплик всегда разрешаем перебить предыдущую фразу
  const force = (type === "start" || type === "win" || type === "lose");
  if (typeof playCharacterMP3 === "function") playCharacterMP3(currentCharIdx, type, force);
}
//
