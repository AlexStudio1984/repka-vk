let tutorialStep = 0;

function setTutorialBannerVisible(visible) {
  const banner = document.getElementById("tutorialBanner");
  if (!banner) return;
  banner.classList.toggle("tut-hidden", !visible);
}

function initTutorialIfNeeded() {
  const u = String.fromCharCode(95);
  const done = localStorage.getItem("repka" + u + "tut" + u + "all") === "1";

  if (!done && gameMode === "story" && currentCharIdx === 0 && playerSide === "white") {
    tutorialStep = 1;
    updateTutorialUI();
  } else {
    tutorialStep = 0;
    clearUiTutorialHighlights();
    setTutorialBannerVisible(false);
  }
}

function setupComboAndKingEtude() {
  const botSide = (playerSide === "white") ? "black" : "white";
  boardEl.querySelectorAll(".piece").forEach(e => e.remove());
  pieces = Array.of();
  selectedId = null;
  validMoves = Array.of();
  mustContinueId = null;
  turn = playerSide;
  tutorialStep = 5;

  addPiece(playerSide, 4, 3, "bottom");
  addPiece(botSide, 3, 2, "top");
  addPiece(botSide, 1, 2, "top");
  addPiece(botSide, 3, 6, "top");
  addPiece(botSide, 0, 7, "top");

  updateTutorialUI();
  if (typeof updateTurnUI === "function") updateTurnUI();
  if (typeof renderBoard === "function") renderBoard();
}

function replayTutorial() {
  const u = String.fromCharCode(95);
  localStorage.removeItem("repka" + u + "tut" + u + "all");
  playerSide = "white";
  gameMode = "story";
  if (typeof unlockAudio === "function") {
    unlockAudio();
    if (typeof startBGM === "function") startBGM();
  }
  document.getElementById("screen-menu").classList.remove("active");
  document.getElementById("screen-game").classList.add("active");
  document.getElementById("freeSelectBar").style.display = "none";
  startMatch(0);
}

function resetAllProgress() {
  const u = String.fromCharCode(95);
  if (!confirm("Вы уверены, что хотите полностью сбросить прогресс прохождения и снова закрыть персонажей в бестиарии?")) return;
  unlockedLevel = 0;
  currentCharIdx = 0;
  localStorage.setItem("repka" + u + "unlocked", "0");
  localStorage.removeItem("repka" + u + "tut" + u + "all");
  alert("Прогресс прохождения сброшен. При следующем запуске игра начнётся с первого этапа.");
}

function clearUiTutorialHighlights() {
  document.querySelectorAll(".ui-tut-focus").forEach(el => el.classList.remove("ui-tut-focus"));
  const nextBtn = document.getElementById("tutorialNextBtn");
  if (nextBtn) nextBtn.style.display = "none";
}

function advanceUiTutorialStep() {
  if (tutorialStep === 10) {
    tutorialStep = 11;
    updateTutorialUI();
    if (typeof renderBoard === "function") renderBoard();
  } else if (tutorialStep === 11) {
    finishTutorial(true, true);
  }
}

function finishTutorial(showToast = false, restartMatch = true) {
  const u = String.fromCharCode(95);
  const wasActive = (tutorialStep > 0);
  if (typeof stopAllVoice === "function") stopAllVoice();
  localStorage.setItem("repka" + u + "tut" + u + "all", "1");
  tutorialStep = 0;
  clearUiTutorialHighlights();

  if (wasActive && restartMatch && typeof startMatch === "function") {
    startMatch(currentCharIdx);
  }

  const banner = document.getElementById("tutorialBanner");
  const textEl = document.getElementById("tutorialText");
  const badgeEl = banner ? banner.querySelector(".tutorial-badge") : null;

  if (showToast && banner && textEl) {
    if (badgeEl) badgeEl.textContent = "В бой!";
    textEl.textContent = "Обучение завершено! Сразитесь с Мышкой-Швеёй в полной партии.";
    setTutorialBannerVisible(true);
    setTimeout(() => {
      if (tutorialStep === 0) {
        setTutorialBannerVisible(false);
        if (badgeEl) badgeEl.textContent = "Обучение";
      }
    }, 4500);
  } else {
    setTutorialBannerVisible(false);
  }
  if (typeof renderBoard === "function") renderBoard();
}

function updateTutorialUI() {
  const banner = document.getElementById("tutorialBanner");
  const textEl = document.getElementById("tutorialText");
  const badgeEl = banner ? banner.querySelector(".tutorial-badge") : null;
  const nextBtn = document.getElementById("tutorialNextBtn");
  if (!banner || !textEl) return;

  clearUiTutorialHighlights();

  if (tutorialStep === 0) {
    setTutorialBannerVisible(false);
    return;
  }

  setTutorialBannerVisible(true);

  if (tutorialStep === 1) {
    if (badgeEl) badgeEl.textContent = "1/5 • Ход";
    textEl.textContent = "Нажмите на подсвеченную белую шашку, чтобы выбрать её.";
  } else if (tutorialStep === 2) {
    if (badgeEl) badgeEl.textContent = "1/5 • Ход";
    textEl.textContent = "Нажмите на подсвеченную клетку по диагонали, чтобы сделать ход.";
  } else if (tutorialStep === 3) {
    if (badgeEl) badgeEl.textContent = "2/5 • Взятие";
    textEl.textContent = "Враг подставил шашку! Бой обязателен — выберите вашу шашку.";
  } else if (tutorialStep === 4) {
    if (badgeEl) badgeEl.textContent = "2/5 • Взятие";
    textEl.textContent = "Перепрыгните через шашку соперника, чтобы срубить её!";
  } else if (tutorialStep === 5) {
    if (badgeEl) badgeEl.textContent = "3/5 • Серия";
    textEl.textContent = "Серийный удар! Выберите подсвеченную шашку для двойного боя.";
  } else if (tutorialStep === 6) {
    if (badgeEl) badgeEl.textContent = "3/5 • Серия";
    textEl.textContent = "Срубите первую шашку соперника — удар продолжится сам!";
  } else if (tutorialStep === 7) {
    if (badgeEl) badgeEl.textContent = "3/5 • Дамка";
    textEl.textContent = "Срубите вторую шашку и дойдите до края, чтобы стать Дамкой!";
  } else if (tutorialStep === 8) {
    if (badgeEl) badgeEl.textContent = "4/5 • Дамка";
    textEl.textContent = "Вы стали Дамкой! Она ходит и рубит на любое расстояние. Нажмите на неё.";
  } else if (tutorialStep === 9) {
    if (badgeEl) badgeEl.textContent = "4/5 • Дамка";
    textEl.textContent = "Нажмите на дальнюю клетку, чтобы срубить шашку через всю доску!";
  } else if (tutorialStep === 10 || tutorialStep === 11) {
    if (nextBtn) {
      nextBtn.style.display = "inline-block";
      nextBtn.textContent = (tutorialStep === 10) ? "Далее" : "В бой";
    }
    if (tutorialStep === 10) {
      if (badgeEl) badgeEl.textContent = "5/5 • Вид";
      textEl.textContent = "Меняйте стиль доски и фишек кнопками сверху.";
      const bBtn = document.getElementById("boardSwitchBtn");
      const sBtn = document.getElementById("setSwitchBtn");
      if (bBtn) bBtn.classList.add("ui-tut-focus");
      if (sBtn) sBtn.classList.add("ui-tut-focus");
    } else {
      if (badgeEl) badgeEl.textContent = "5/5 • Помощь";
      textEl.textContent = "«Отмена» вернёт ход, «Подсказка» покажет лучший ход (за рекламу).";
      const uBtn = document.getElementById("undoBtn");
      const hBtn = document.getElementById("hintBtn");
      if (uBtn) uBtn.classList.add("ui-tut-focus");
      if (hBtn) hBtn.classList.add("ui-tut-focus");
    }
  }
}