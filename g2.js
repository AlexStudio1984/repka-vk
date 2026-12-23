let tutorialStep = 0;
// Единое пошаговое обучение на доске (11 шагов):
// 1-2: Простой ход (5,2 -> 4,3)
// 3-4: Обязательное взятие (4,3 -> 2,5)
// 5-7: Двойное взятие подряд и превращение в Дамку (4,3 -> 2,1 -> 0,3)
// 8-9: Дальний ход и бой Дамкой через всю диагональ (0,3 -> 4,7)
// 10-11: Обзор кнопок доски/фишек и Отмены/Подсказки -> затем старт полноценной партии против Мышки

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

  addPiece(playerSide, 4, 3, "bottom"); // Ваша шашка
  addPiece(botSide, 3, 2, "top");       // 1-я жертва -> прыжок на (2, 1)
  addPiece(botSide, 1, 2, "top");       // 2-я жертва -> прыжок на (0, 3) и превращение в Дамку!
  addPiece(botSide, 3, 6, "top");       // 3-я жертва -> дальний удар Дамкой с (0, 3) на (4, 7)
  addPiece(botSide, 0, 7, "top");       // Резервная шашка в углу, чтобы этюд не завершал матч авто-победой!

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
    finishTutorial(true);
  }
}

function finishTutorial(showToast = false) {
  const u = String.fromCharCode(95);
  const wasActive = (tutorialStep > 0);
  localStorage.setItem("repka" + u + "tut" + u + "all", "1");
  tutorialStep = 0;
  clearUiTutorialHighlights();

  // Восстанавливаем полную стартовую расстановку 12x12 для начала боя с Мышкой
  if (wasActive && typeof startMatch === "function") {
    startMatch(currentCharIdx);
  }

  const banner = document.getElementById("tutorialBanner");
  const textEl = document.getElementById("tutorialText");
  const badgeEl = banner ? banner.querySelector(".tutorial-badge") : null;

  if (showToast && banner && textEl) {
    if (badgeEl) badgeEl.textContent = "В бой!";
    textEl.textContent = "Обучение завершено! Теперь сразитесь с Мышкой-Швеёй в полноценной партии.";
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
    if (badgeEl) badgeEl.textContent = "3/5 • Серия и Дамка";
    textEl.textContent = "Серийный удар! Выберите подсвеченную шашку, чтобы срубить двух врагов подряд.";
  } else if (tutorialStep === 6) {
    if (badgeEl) badgeEl.textContent = "3/5 • Серия и Дамка";
    textEl.textContent = "Срубите первую шашку соперника — удар продолжится автоматически!";
  } else if (tutorialStep === 7) {
    if (badgeEl) badgeEl.textContent = "3/5 • Серия и Дамка";
    textEl.textContent = "Срубите вторую шашку подряд и дойдите до края доски, чтобы стать Дамкой!";
  } else if (tutorialStep === 8) {
    if (badgeEl) badgeEl.textContent = "4/5 • Бой Дамкой";
    textEl.textContent = "Вы стали Дамкой! Дамка ходит и рубит на любое расстояние по диагонали. Нажмите на неё.";
  } else if (tutorialStep === 9) {
    if (badgeEl) badgeEl.textContent = "4/5 • Бой Дамкой";
    textEl.textContent = "Нажмите на дальнюю подсвеченную клетку, чтобы срубить шашку через всю доску!";
  } else if (tutorialStep === 10 || tutorialStep === 11) {
    if (nextBtn) {
      nextBtn.style.display = "inline-block";
      nextBtn.textContent = (tutorialStep === 10) ? "Далее" : "Начать партию";
    }
    if (tutorialStep === 10) {
      if (badgeEl) badgeEl.textContent = "5/5 • Оформление";
      textEl.textContent = "Вы можете в любой момент сменить вид доски и набор кукольных фишек кнопками сверху.";
      const bBtn = document.getElementById("boardSwitchBtn");
      const sBtn = document.getElementById("setSwitchBtn");
      if (bBtn) bBtn.classList.add("ui-tut-focus");
      if (sBtn) sBtn.classList.add("ui-tut-focus");
    } else {
      if (badgeEl) badgeEl.textContent = "5/5 • Помощь";
      textEl.textContent = "Если ошиблись или нужен лучший ход — используйте «Отмену» или «Подсказку» (за просмотр рекламы).";
      const uBtn = document.getElementById("undoBtn");
      const hBtn = document.getElementById("hintBtn");
      if (uBtn) uBtn.classList.add("ui-tut-focus");
      if (hBtn) hBtn.classList.add("ui-tut-focus");
    }
  }
}

function getPieceAt(state, r, c) {
  return state.find(p => p.r === r && p.c === c);
}

function getPieceMoves(state, piece) {
  const captures = Array.of(), steps = Array.of();
  const dirs = Array.of(
    Array.of(-1, -1),
    Array.of(-1, 1),
    Array.of(1, -1),
    Array.of(1, 1)
  );
  if (!piece.isKing) {
    dirs.forEach(d => {
      const dr = d.at(0), dc = d.at(1);
      const mr = piece.r + dr, mc = piece.c + dc, lr = piece.r + dr * 2, lc = piece.c + dc * 2;
      if (lr >= 0 && lr < 8 && lc >= 0 && lc < 8) {
        const mid = getPieceAt(state, mr, mc);
        if (mid && mid.color !== piece.color && !getPieceAt(state, lr, lc)) {
          captures.push({ r: lr, c: lc, capturedId: mid.id });
        }
      }
    });
    const fDr = (piece.sidePos === "bottom") ? -1 : 1;
    Array.of(-1, 1).forEach(dc => {
      const nr = piece.r + fDr, nc = piece.c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && !getPieceAt(state, nr, nc)) {
        steps.push({ r: nr, c: nc, capturedId: null });
      }
    });
  } else {
    dirs.forEach(d => {
      const dr = d.at(0), dc = d.at(1);
      let nr = piece.r + dr, nc = piece.c + dc, enemy = null;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const occ = getPieceAt(state, nr, nc);
        if (!occ) {
          if (!enemy) steps.push({ r: nr, c: nc, capturedId: null });
          else captures.push({ r: nr, c: nc, capturedId: enemy.id });
        } else {
          if (occ.color === piece.color || enemy) break;
          enemy = occ;
        }
        nr += dr; nc += dc;
      }
    });
  }
  return { captures, steps };
}

function getAllLegalMoves(state, side, forcedId = null) {
  let caps = Array.of(), steps = Array.of();
  state.filter(p => p.color === side && (!forcedId || p.id === forcedId)).forEach(p => {
    const m = getPieceMoves(state, p);
    m.captures.forEach(x => caps.push({ pieceId: p.id, ...x }));
    m.steps.forEach(x => steps.push({ pieceId: p.id, ...x }));
  });
  return caps.length > 0 ? caps : steps;
}

function onSquareClick(r, c) {
  if (typeof unlockAudio === "function") {
    unlockAudio();
    if (typeof startBGM === "function") startBGM();
  }
if (isGameOver || turn !== playerSide) return;
if (tutorialStep === 10 || tutorialStep === 11) return;
if (tutorialStep === 1 && !(r === 5 && c === 2)) return;
if (tutorialStep === 2 && !(r === 4 && c === 3)) return;
if (tutorialStep === 3 && !(r === 4 && c === 3)) return;
if (tutorialStep === 4 && !(r === 2 && c === 5)) return;
if (tutorialStep === 5 && !(r === 4 && c === 3)) return;
if (tutorialStep === 6 && !(r === 2 && c === 1)) return;
if (tutorialStep === 7 && !(r === 0 && c === 3)) return;
if (tutorialStep === 8 && !(r === 0 && c === 3)) return;
if (tutorialStep === 9 && !(r === 4 && c === 7)) return;
const clickedPiece = getPieceAt(pieces, r, c);
if (clickedPiece && clickedPiece.color === playerSide) {
if (mustContinueId && clickedPiece.id !== mustContinueId) return;
selectedId = clickedPiece.id;
validMoves = getAllLegalMoves(pieces, playerSide, mustContinueId).filter(m => m.pieceId === clickedPiece.id);
if (tutorialStep === 1) {
validMoves = validMoves.filter(m => m.r === 4 && m.c === 3);
tutorialStep = 2;
updateTutorialUI();
} else if (tutorialStep === 3) {
validMoves = validMoves.filter(m => m.r === 2 && m.c === 5);
tutorialStep = 4;
updateTutorialUI();
} else if (tutorialStep === 5) {
validMoves = validMoves.filter(m => m.r === 2 && m.c === 1);
tutorialStep = 6;
updateTutorialUI();
} else if (tutorialStep === 8) {
validMoves = validMoves.filter(m => m.r === 4 && m.c === 7);
tutorialStep = 9;
updateTutorialUI();
}
if (typeof SoundFX !== "undefined") SoundFX.select();
renderBoard();
return;
}
if (!clickedPiece && selectedId) {
const move = validMoves.find(m => m.r === r && m.c === c);
if (move) {
if (tutorialStep === 2) {
tutorialStep = 3;
updateTutorialUI();
executeMove(move);
} else if (tutorialStep === 4) {
executeMove(move);
turn = playerSide;
setTimeout(() => {
setupComboAndKingEtude();
tutorialStep = 5;
updateTutorialUI();
}, 550);
} else if (tutorialStep === 6) {
tutorialStep = 7;
updateTutorialUI();
executeMove(move);
} else if (tutorialStep === 7) {
executeMove(move);
turn = playerSide;
selectedId = null;
validMoves = Array.of();
tutorialStep = 8;
updateTutorialUI();
updateTurnUI();
renderBoard();
} else if (tutorialStep === 9) {
// Ставим шаг 10 ДО executeMove, чтобы checkEndGame не засчитал победу и включился обзор кнопок!
tutorialStep = 10;
executeMove(move);
turn = playerSide;
selectedId = null;
validMoves = Array.of();
updateTutorialUI();
updateTurnUI();
renderBoard();
} else {
executeMove(move);
}
}
}
}