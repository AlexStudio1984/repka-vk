let moveHistory = Array.of(), hintMove = null, isVkEnv = false, lastInterstitialTime = 0;
let musicWasPlayingBeforeHide = false;

window.addEventListener("DOMContentLoaded", () => {
  const aiTuning = Array.of(
    { depth: 2, mistake: 0.25 },
    { depth: 3, mistake: 0.12 },
    { depth: 4, mistake: 0.05 },
    { depth: 4, mistake: 0.00 },
    { depth: 5, mistake: 0.00 },
    { depth: 6, mistake: 0.00 },
    { depth: 6, mistake: 0.00 }
  );
  if (typeof CHARACTERS !== "undefined") {
    CHARACTERS.forEach((c, i) => {
      if (aiTuning.at(i)) {
        c.depth = aiTuning.at(i).depth;
        c.mistakeChance = aiTuning.at(i).mistake;
      }
    });
  }

  // Инициализация VK Bridge и обработка сворачивания приложения (п. 2.2.1 и п. 2.2.5 правил ВК)
  if (typeof vkBridge !== "undefined") {
    vkBridge.send("VKWebAppInit")
      .then(() => { isVkEnv = true; })
      .catch(() => { isVkEnv = false; });

    vkBridge.subscribe((e) => {
      if (!e || !e.detail) return;
      if (e.detail.type === "VKWebAppViewHide") {
        if (typeof musicEnabled !== "undefined" && musicEnabled) {
          musicWasPlayingBeforeHide = true;
          if (typeof toggleMusic === "function") toggleMusic();
        } else {
          musicWasPlayingBeforeHide = false;
        }
        if (typeof stopAllVoice === "function") stopAllVoice();
      } else if (e.detail.type === "VKWebAppViewRestore") {
        if (musicWasPlayingBeforeHide && typeof musicEnabled !== "undefined" && !musicEnabled) {
          if (typeof toggleMusic === "function") toggleMusic();
        }
        musicWasPlayingBeforeHide = false;
      }
    });
  }
});

function showRewardedAd(onReward) {
  const u = String.fromCharCode(95);
  const payload = {};
  payload["ad" + u + "format"] = "reward";

  if (typeof vkBridge !== "undefined" && isVkEnv) {
    vkBridge.send("VKWebAppShowNativeAds", payload)
      .then((data) => {
        if (data && data.result) onReward();
      })
      .catch(() => {
        alert("Рекламный ролик сейчас недоступен. Попробуйте чуть позже.");
      });
  } else {
    if (confirm("Тестовый режим (вне ВК): засчитать просмотр рекламы и выдать бонус?")) onReward();
  }
}

function showInterstitialAd(onClose) {
  const u = String.fromCharCode(95);
  const now = Date.now();
  const payload = {};
  payload["ad" + u + "format"] = "interstitial";

  if (typeof vkBridge !== "undefined" && isVkEnv && (now - lastInterstitialTime > 32000)) {
    lastInterstitialTime = now;
    vkBridge.send("VKWebAppShowNativeAds", payload)
      .then(() => onClose())
      .catch(() => onClose());
  } else {
    onClose();
  }
}

function requestUndoMove() {
  if (typeof tutorialStep !== "undefined" && tutorialStep > 0) return;
  if (isGameOver || turn !== playerSide || moveHistory.length === 0) return;
  showRewardedAd(() => {
    pieces = JSON.parse(moveHistory.pop());
    mustContinueId = null; selectedId = null; validMoves = Array.of(); hintMove = null;
    rebuildPiecesDOM(); renderBoard(); updateTurnUI();
  });
}

function requestHintMove() {
  if (typeof tutorialStep !== "undefined" && tutorialStep > 0) return;
  if (isGameOver || turn !== playerSide) return;
  showRewardedAd(() => {
    hintMove = getBestMoveMinimax(pieces, playerSide, 7, true);
    if (hintMove) {
      selectedId = hintMove.pieceId;
      validMoves = getAllLegalMoves(pieces, playerSide, mustContinueId).filter(m => m.pieceId === hintMove.pieceId);
    }
    renderBoard();
  });
}

function rebuildPiecesDOM() {
  document.querySelectorAll(".piece").forEach(e => e.remove());
  pieces.forEach(p => {
    const el = document.createElement("div");
    el.className = "piece"; el.id = p.id;
    boardEl.appendChild(el);
  });
}

function startMatch(charIdx) {
  const u = String.fromCharCode(95);
  currentCharIdx = charIdx;
  const char = CHARACTERS.at(charIdx);
  currentBoardIdx = char.boardIdx % Math.max(1, BOARDS.length);
  currentSet = char.setIdx;
  if (typeof updateSkinButtons === "function") updateSkinButtons();

  document.getElementById("bossImg").src = char.avatar;
  document.getElementById("bossName").textContent = char.name;
  document.getElementById("bossTitle").textContent = char.title;
  document.getElementById("progressInfo").textContent = (gameMode === "story")
    ? ("Путь по сказке: " + (charIdx + 1) + " из " + CHARACTERS.length)
    : ("Свободная партия • Хитрость: " + char.stats.cunning);

  document.getElementById("endModal").style.display = "none";
  boardEl.innerHTML = "";
  if (BOARDS.length) boardEl.style.backgroundImage = "url('" + BOARDS.at(currentBoardIdx) + "')";
  pieces = Array.of(); moveHistory = Array.of(); turn = "white";
  selectedId = null; validMoves = Array.of(); hintMove = null;
  mustContinueId = null; isGameOver = false;

  const botSide = (playerSide === "white") ? "black" : "white";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.id = "cell" + u + r + u + c;
      cell.style.left = (c * 12.5) + "%";
      cell.style.top = (r * 12.5) + "%";
      cell.style.cursor = "pointer";
      cell.onclick = () => onSquareClick(r, c);
      boardEl.appendChild(cell);
      if ((r + c) % 2 === 1) {
        if (r < 3) addPiece(botSide, r, c, "top");
        if (r > 4) addPiece(playerSide, r, c, "bottom");
      }
    }
  }
  if (typeof initTutorialIfNeeded === "function") initTutorialIfNeeded();
  updateTurnUI(); renderBoard(); sayQuote("start");
  if (turn !== playerSide) setTimeout(() => botThink(), 750);
}

function addPiece(color, r, c, sidePos) {
  const u = String.fromCharCode(95);
  const id = "p" + u + Math.random().toString(36).slice(2, 8);
  const el = document.createElement("div");
  el.className = "piece"; el.id = id;
  boardEl.appendChild(el);
  pieces.push({ id, color, r, c, isKing: false, sidePos });
}

function executeMove(move) {
  if (turn === playerSide && !mustContinueId) moveHistory.push(JSON.stringify(pieces));
  hintMove = null;
  const p = pieces.find(x => x.id === move.pieceId);
  if (!p) return;
  p.r = move.r; p.c = move.c;
  let becameKing = false;
  if (!p.isKing && p.r === ((p.sidePos === "bottom") ? 0 : 7)) { p.isKing = true; becameKing = true; }
  if (move.capturedId) {
    const capEl = document.getElementById(move.capturedId);
    if (capEl) capEl.remove();
    pieces = pieces.filter(x => x.id !== move.capturedId);
    setTimeout(() => { if (typeof SoundFX !== "undefined") SoundFX.capture(); }, 160);
    if (p.color === playerSide && Math.random() < 0.45) sayQuote("lost");
    if (p.color !== playerSide && Math.random() < 0.45) sayQuote("capture");
    const nextCaps = getPieceMoves(pieces, p).captures;
    if (nextCaps.length > 0) {
      mustContinueId = p.id; selectedId = p.id;
      validMoves = nextCaps.map(m => ({ pieceId: p.id, ...m }));
      renderBoard();
      if (turn !== playerSide) setTimeout(() => botThink(), 450);
      return;
    }
  } else {
    setTimeout(() => { if (typeof SoundFX !== "undefined") becameKing ? SoundFX.king() : SoundFX.move(); }, 160);
  }
  mustContinueId = null; selectedId = null; validMoves = Array.of();
  turn = (turn === "white") ? "black" : "white";
  renderBoard();
  if (checkEndGame()) return;
  updateTurnUI();
  if (turn !== playerSide) setTimeout(() => botThink(), 500);
}

function evaluateState(state, maxSide) {
  let score = 0;
  let maxPieces = 0, minPieces = 0;

  const grid = Array.of();
  for (let i = 0; i < 64; i++) grid.push(null);
  state.forEach(p => { grid[p.r * 8 + p.c] = p; });

  state.forEach(p => {
    const isMax = (p.color === maxSide);
    if (isMax) maxPieces++; else minPieces++;

    let val = p.isKing ? 55 : 15;
    if (!p.isKing) {
      const dist = (p.sidePos === "top") ? p.r : (7 - p.r);
      val += dist * 1.8;

      if (dist === 0) val += 5.5;
      if (dist === 6) val += 8.5;
      if (p.c === 0 || p.c === 7) val += 2.5;

      const backR = (p.sidePos === "bottom") ? (p.r + 1) : (p.r - 1);
      if (backR >= 0 && backR < 8) {
        const leftAlly = (p.c > 0) ? grid[backR * 8 + (p.c - 1)] : null;
        const rightAlly = (p.c < 7) ? grid[backR * 8 + (p.c + 1)] : null;
        if (leftAlly && leftAlly.color === p.color) val += 2.2;
        if (rightAlly && rightAlly.color === p.color) val += 2.2;
      }
    } else {
      if (p.r === p.c || (p.r + p.c) === 7) val += 6.5;
    }

    if (p.c >= 2 && p.c <= 5 && p.r >= 2 && p.r <= 5) val += 3.2;

    score += isMax ? val : -val;
  });

  if (minPieces === 0) return 9500;
  if (maxPieces === 0) return -9500;
  return score;
}

function cloneAndApplyFull(state, move) {
  const sim = state.map(x => ({ ...x }));
  const sp = sim.find(x => x.id === move.pieceId);
  sp.r = move.r; sp.c = move.c;
  if (move.capturedId) {
    const idx = sim.findIndex(x => x.id === move.capturedId);
    if (idx !== -1) sim.splice(idx, 1);
  }
  if (!sp.isKing && sp.r === ((sp.sidePos === "bottom") ? 0 : 7)) sp.isKing = true;

  if (move.capturedId) {
    let chain = getPieceMoves(sim, sp).captures;
    while (chain.length > 0) {
      const next = chain.at(0);
      sp.r = next.r; sp.c = next.c;
      const cIdx = sim.findIndex(x => x.id === next.capturedId);
      if (cIdx !== -1) sim.splice(cIdx, 1);
      if (!sp.isKing && sp.r === ((sp.sidePos === "bottom") ? 0 : 7)) sp.isKing = true;
      chain = getPieceMoves(sim, sp).captures;
    }
  }
  return sim;
}

function minimax(state, depth, alpha, beta, isMax, maxSide, minSide) {
  const side = isMax ? maxSide : minSide;
  const moves = getAllLegalMoves(state, side);
  if (depth === 0 || moves.length === 0) {
    if (moves.length === 0) return isMax ? (-8500 - depth * 120) : (8500 + depth * 120);
    return evaluateState(state, maxSide);
  }

  moves.sort((a, b) => (b.capturedId ? 1 : 0) - (a.capturedId ? 1 : 0));

  if (isMax) {
    let best = -99999;
    for (const m of moves) {
const val = minimax(cloneAndApplyFull(state, m), depth - 1, alpha, beta, false, maxSide, minSide);
best = Math.max(best, val); alpha = Math.max(alpha, best);
if (beta <= alpha) break;
}
return best;
} else {
let best = 99999;
for (const m of moves) {
const val = minimax(cloneAndApplyFull(state, m), depth - 1, alpha, beta, true, maxSide, minSide);
best = Math.min(best, val); beta = Math.min(beta, best);
if (beta <= alpha) break;
}
return best;
}
}
function getBestMoveMinimax(state, side, depth, strictBest = false) {
const legal = getAllLegalMoves(state, side, mustContinueId);
if (!legal.length) return null;
if (legal.length === 1) return legal.at(0);
const opp = (side === "white") ? "black" : "white";
let bestVal = -99999, bestMove = legal.at(0);
legal.forEach(m => {
const jitter = strictBest ? 0 : (Math.random() * 0.25);
const val = minimax(cloneAndApplyFull(state, m), depth - 1, -99999, 99999, false, side, opp) + jitter;
if (val > bestVal) { bestVal = val; bestMove = m; }
});
return bestMove;
}
function botThink() {
const botSide = (playerSide === "white") ? "black" : "white";
if (isGameOver || turn !== botSide) return;
const legal = getAllLegalMoves(pieces, botSide, mustContinueId);
if (!legal.length) { checkEndGame(); return; }
const char = CHARACTERS.at(currentCharIdx);
let chosen = null;
if (typeof tutorialStep !== "undefined" && tutorialStep === 3) {
const tutPiece = getPieceAt(pieces, 2, 5);
chosen = (tutPiece && legal.find(m => m.pieceId === tutPiece.id && m.r === 3 && m.c === 4))
|| legal.find(m => m.r === 3 && m.c === 4)
|| legal.at(0);
} else {
chosen = (Math.random() < char.mistakeChance)
? legal.at(Math.floor(Math.random() * legal.length))
: getBestMoveMinimax(pieces, botSide, char.depth, false);
}
if (chosen) executeMove(chosen);
}
function checkEndGame() {
const botSide = (playerSide === "white") ? "black" : "white";
if (!pieces.filter(p => p.color === playerSide).length || (turn === playerSide && !getAllLegalMoves(pieces, playerSide).length)) { finishMatch(false); return true; }
if (!pieces.filter(p => p.color === botSide).length || (turn === botSide && !getAllLegalMoves(pieces, botSide).length)) { finishMatch(true); return true; }
return false;
}
function finishMatch(won) {
const u = String.fromCharCode(95);
isGameOver = true;
if (typeof finishTutorial === "function" && typeof tutorialStep !== "undefined" && tutorialStep > 0) finishTutorial(false);
const char = CHARACTERS.at(currentCharIdx);
const modal = document.getElementById("endModal");
const actions = document.getElementById("endActions");
modal.style.display = "flex";
actions.innerHTML = "";
if (won) {
if (typeof SoundFX !== "undefined") SoundFX.victory();
sayQuote("lose");
document.getElementById("endTitle").textContent = "Победа над: " + char.name + "!";
document.getElementById("endQuote").textContent = "«" + char.quotes.lose + "»";
if (gameMode === "story" && currentCharIdx === unlockedLevel && unlockedLevel < CHARACTERS.length - 1) {
unlockedLevel++;
localStorage.setItem("repka" + u + "unlocked", unlockedLevel);
}
if (currentCharIdx < CHARACTERS.length - 1) {
const nextIdx = currentCharIdx + 1;
const nextBtn = document.createElement("button");
nextBtn.textContent = "Следующий соперник";
nextBtn.onclick = () => showInterstitialAd(() => startMatch(nextIdx));
const retryBtn = document.createElement("button");
retryBtn.textContent = "Еще раз";
retryBtn.onclick = () => startMatch(currentCharIdx);
actions.appendChild(nextBtn);
actions.appendChild(retryBtn);
} else {
const restartAllBtn = document.createElement("button");
restartAllBtn.textContent = "Пройти сказку заново";
restartAllBtn.onclick = () => startMatch(0);
actions.appendChild(restartAllBtn);
}
} else {
if (typeof SoundFX !== "undefined") SoundFX.defeat();
sayQuote("win");
document.getElementById("endTitle").textContent = "Поражение...";
document.getElementById("endQuote").textContent = "«" + char.quotes.win + "»";
const tryAgainBtn = document.createElement("button");
tryAgainBtn.textContent = "Попробовать снова";
tryAgainBtn.onclick = () => startMatch(currentCharIdx);
actions.appendChild(tryAgainBtn);
}
}
function updateTurnUI() {
const box = document.getElementById("turnBox");
box.textContent = (turn === playerSide)
? ("Ваш ход (" + (playerSide === "white" ? "Белые" : "Черные") + ")")
: ("Думает: " + CHARACTERS.at(currentCharIdx).name + "...");
box.style.color = (turn === playerSide) ? "#9be09b" : "#e2b878";
}
function renderBoard() {
const u = String.fromCharCode(95);
const tutActive = (typeof tutorialStep !== "undefined" && tutorialStep > 0 && tutorialStep < 10 && turn === playerSide);
boardEl.classList.toggle("tutorial-dim", tutActive);
document.querySelectorAll(".tut-pointer").forEach(el => el.remove());
document.querySelectorAll(".cell").forEach(c => {
c.classList.remove("valid-move", "tut-focus");
c.style.outline = "none";
});
validMoves.forEach(m => {
const cell = document.getElementById("cell" + u + m.r + u + m.c);
if (cell) cell.classList.add("valid-move");
});
// Подсветка целевой клетки для шагов 2, 4, 6, 7 и 9
let focusCellId = null;
if (tutActive) {
if (tutorialStep === 2) focusCellId = "cell" + u + "4" + u + "3";
else if (tutorialStep === 4) focusCellId = "cell" + u + "2" + u + "5";
else if (tutorialStep === 6) focusCellId = "cell" + u + "2" + u + "1";
else if (tutorialStep === 7) focusCellId = "cell" + u + "0" + u + "3";
else if (tutorialStep === 9) focusCellId = "cell" + u + "4" + u + "7";
}
if (focusCellId) {
const targetCell = document.getElementById(focusCellId);
if (targetCell) {
targetCell.classList.add("tut-focus");
attachTutorialPointer(targetCell);
}
}
if (hintMove) {
const hp = pieces.find(x => x.id === hintMove.pieceId);
if (hp) document.getElementById("cell" + u + hp.r + u + hp.c).style.outline = "3px solid #4cff4c";
document.getElementById("cell" + u + hintMove.r + u + hintMove.c).style.outline = "3px dashed #4cff4c";
}
const legalPlayerMoves = (turn === playerSide)
? getAllLegalMoves(pieces, playerSide, mustContinueId).filter(m => m.capturedId)
: Array.of();
const forcedIds = new Set(legalPlayerMoves.map(m => m.pieceId));
pieces.forEach(p => {
const el = document.getElementById(p.id);
if (!el) return;
const sel = (p.id === selectedId);
const suf = p.isKing
? (sel ? (u + "king" + u + "selected.png") : (u + "king.png"))
: (sel ? (u + "selected.png") : (u + "normal.png"));
el.style.left = (p.c * 12.5) + "%";
el.style.top = (p.r * 12.5) + "%";
el.style.backgroundImage = "url('sorted" + u + "fishki/" + p.color + "/set" + u + currentSet + suf + "')";
el.classList.toggle("selected", sel);
el.classList.toggle("must-capture", forcedIds.has(p.id));
el.classList.remove("tut-focus");
const isTutPiece = tutActive && (
(tutorialStep === 1 && p.r === 5 && p.c === 2) ||
(tutorialStep === 3 && p.r === 4 && p.c === 3) ||
(tutorialStep === 5 && p.r === 4 && p.c === 3) ||
(tutorialStep === 8 && p.r === 0 && p.c === 3)
);
if (isTutPiece) {
el.classList.add("tut-focus");
attachTutorialPointer(el);
}
});
}
function attachTutorialPointer(parentEl) {
const ns = "http://" + "www.w3.org/2000/svg";
const svg = document.createElementNS(ns, "svg");
svg.setAttribute("viewBox", "0 0 24 24");
svg.setAttribute("class", "tut-pointer");
const path = document.createElementNS(ns, "path");
path.setAttribute("fill", "currentColor");
path.setAttribute("stroke", "#1c1208");
path.setAttribute("stroke-width", "1.5");
path.setAttribute("d", "M9 11V4a1.5 1.5 0 0 1 3 0v5h1.5a1.5 1.5 0 0 1 1.5 1.5v.5h1a1.5 1.5 0 0 1 1.5 1.5v3.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-4.5-2.8l-1.8-3.6a1.4 1.4 0 0 1 2.4-1.4L9 15v-4z");
svg.appendChild(path);
parentEl.appendChild(svg);
}
function openLoreModal() {
if (typeof CHARACTERS === "undefined") return;
const listEl = document.getElementById("loreList");
listEl.innerHTML = "";
CHARACTERS.forEach((c, idx) => {
const locked = (idx > unlockedLevel);
const card = document.createElement("div");
card.className = "char-card" + (locked ? " locked" : "");
const img = document.createElement("img");
img.src = c.avatar;
if (locked) img.style.filter = "brightness(0)";
const info = document.createElement("div");
const titleRow = document.createElement("div");
titleRow.style.cssText = "font-weight:bold;color:#e2b878;font-size:16px;";
const titleSpan = document.createElement("span");
titleSpan.style.cssText = "font-size:13px;color:#a8957e;";
titleSpan.textContent = c.title;
titleRow.textContent = (idx + 1) + ". " + (locked ? "???" : c.name) + " — ";
titleRow.appendChild(titleSpan);
const statsRow = document.createElement("div");
statsRow.style.cssText = "font-size:12px;color:#c4a77d;margin:4px 0;";
statsRow.textContent = "Хитрость: " + c.stats.cunning + " • Скорость: " + c.stats.speed + " • Стиль: " + c.stats.style;
const bioRow = document.createElement("div");
bioRow.style.cssText = "font-size:13px;line-height:1.4;";
bioRow.textContent = locked
? "Победите предыдущего персонажа в режиме «Путь по сказке», чтобы открыть историю."
: c.bio;
info.appendChild(titleRow);
info.appendChild(statsRow);
info.appendChild(bioRow);
card.appendChild(img);
card.appendChild(info);
listEl.appendChild(card);
});
document.getElementById("loreModal").style.display = "flex";
}
