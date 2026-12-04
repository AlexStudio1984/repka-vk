if (window.vkBridge) {
  vkBridge.send("VKWebAppInit").catch(() => {});
}
let moveHistory = Array.of(), hintMove = null, ysdk = null;

// Усиливаем интеллект всех 7 персонажей (глубина просчета от 2 до 6 полуходов)
window.addEventListener("DOMContentLoaded", () => {
  const aiTuning = Array.of(
    { depth: 2, mistake: 0.25 }, // 0: Мышка (теперь думает на 2 шага, но иногда ошибается)
    { depth: 3, mistake: 0.12 }, // 1: Кот
    { depth: 4, mistake: 0.05 }, // 2: Пёс
    { depth: 4, mistake: 0.00 }, // 3: Внучка (без случайных зевок)
    { depth: 5, mistake: 0.00 }, // 4: Бабка
    { depth: 6, mistake: 0.00 }, // 5: Дед
    { depth: 6, mistake: 0.00 }  // 6: Великая Репка (максимальная глубина + строгая стратегия)
  );
  CHARACTERS.forEach((c, i) => {
    if (aiTuning.at(i)) {
      c.depth = aiTuning.at(i).depth;
      c.mistakeChance = aiTuning.at(i).mistake;
    }
  });

  const topBar = document.querySelector(".top-bar");
  if (topBar && !document.getElementById("undoBtn")) {
    const uBtn = document.createElement("button");
    uBtn.id = "undoBtn"; uBtn.textContent = "↩️ Отменить ход (📺)";
    uBtn.onclick = requestUndoMove;
    const hBtn = document.createElement("button");
    hBtn.id = "hintBtn"; hBtn.textContent = "💡 Подсказка (📺)";
    hBtn.onclick = requestHintMove;
    topBar.appendChild(uBtn); topBar.appendChild(hBtn);
  }
});

if (window.YaGames) {
  YaGames.init().then(sdk => { ysdk = sdk; sdk.features.LoadingAPI?.ready(); });
}

function showRewardedAd(onReward) {
  if (ysdk && ysdk.adv) {
    ysdk.adv.showRewardedVideo({ callbacks: { onRewarded: onReward } });
  } else {
    if (confirm("📺 Просмотр рекламы для бонуса (тест). Получить награду?")) onReward();
  }
}

function showInterstitialAd(onClose) {
  if (ysdk && ysdk.adv) {
    ysdk.adv.showFullscreenAdv({ callbacks: { onClose: onClose } });
  } else {
    onClose();
  }
}

function requestUndoMove() {
  if (isGameOver || turn !== playerSide || moveHistory.length === 0) return;
  showRewardedAd(() => {
    pieces = JSON.parse(moveHistory.pop());
    mustContinueId = null; selectedId = null; validMoves = Array.of(); hintMove = null;
    rebuildPiecesDOM(); renderBoard(); updateTurnUI();
  });
}

function requestHintMove() {
  if (isGameOver || turn !== playerSide) return;
  showRewardedAd(() => {
    hintMove = getBestMoveMinimax(pieces, playerSide, 5);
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
  currentCharIdx = charIdx;
  const char = CHARACTERS.at(charIdx);
  currentBoardIdx = char.boardIdx % Math.max(1, BOARDS.length);
  currentSet = char.setIdx;
  if (typeof updateSkinButtons === "function") updateSkinButtons();

  document.getElementById("bossImg").src = char.avatar;
  document.getElementById("bossName").textContent = char.name;
  document.getElementById("bossTitle").textContent = char.title;
  document.getElementById("progressInfo").textContent = gameMode === "story"
    ? `Путь по сказке: ${charIdx + 1} из ${CHARACTERS.length}`
    : `Свободная партия • Хитрость: ${char.stats.cunning}`;

  document.getElementById("endModal").style.display = "none";
  boardEl.innerHTML = "";
  if (BOARDS.length) boardEl.style.backgroundImage = `url('${BOARDS.at(currentBoardIdx)}')`;
  pieces = Array.of(); moveHistory = Array.of(); turn = "white";
  selectedId = null; validMoves = Array.of(); hintMove = null;
  mustContinueId = null; isGameOver = false;

  const botSide = (playerSide === "white") ? "black" : "white";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = document.createElement("div");
      cell.className = "cell"; cell.id = `cell_${r}_${c}`;
      cell.style.left = (c * 12.5) + "%"; cell.style.top = (r * 12.5) + "%";
      cell.style.cursor = "pointer"; cell.onclick = () => onSquareClick(r, c);
      boardEl.appendChild(cell);
      if ((r + c) % 2 === 1) {
        if (r < 3) addPiece(botSide, r, c, "top");
        if (r > 4) addPiece(playerSide, r, c, "bottom");
      }
    }
  }
  updateTurnUI(); renderBoard(); sayQuote("start");
  if (turn !== playerSide) setTimeout(() => botThink(), 750);
}
function addPiece(color, r, c, sidePos) {
  const id = "p_" + Math.random().toString(36).slice(2, 8);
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

// --- ПРОДВИНУТАЯ ШАШЕЧНАЯ ОЦЕНКА ПОЗИЦИИ ---
function evaluateState(state, maxSide) {
  let score = 0;
  let maxPieces = 0, minPieces = 0;

  state.forEach(p => {
    const isMax = (p.color === maxSide);
    if (isMax) maxPieces++; else minPieces++;

    let val = p.isKing ? 48 : 14;
    if (!p.isKing) {
      const dist = (p.sidePos === "top") ? p.r : (7 - p.r);
      val += dist * 1.6;
      // Бонус за защиту последнего (тылового) ряда от прорыва врага в дамки
      if (dist === 0) val += 4.5;
      // Бонус за преддамочную линию
      if (dist === 6) val += 7.0;
    } else {
      // Дамка на большой диагонали ценится выше
      if (p.r === p.c || (p.r + p.c) === 7) val += 5.0;
    }
    // Контроль центра доски
    if (p.c >= 2 && p.c <= 5 && p.r >= 2 && p.r <= 5) val += 3.0;

    score += isMax ? val : -val;
  });

  if (minPieces === 0) return 9000;
  if (maxPieces === 0) return -9000;
  return score;
}

// Симуляция хода с учетом возможной цепочки повторных взятий той же шашкой
function cloneAndApplyFull(state, move) {
  const sim = state.map(x => ({ ...x }));
  const sp = sim.find(x => x.id === move.pieceId);
  sp.r = move.r; sp.c = move.c;
  if (move.capturedId) {
    const idx = sim.findIndex(x => x.id === move.capturedId);
    if (idx !== -1) sim.splice(idx, 1);
  }
  if (!sp.isKing && sp.r === ((sp.sidePos === "bottom") ? 0 : 7)) sp.isKing = true;

  // Если был бой, проверяем цепочку продолжения удара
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
    if (moves.length === 0) return isMax ? (-8000 - depth * 100) : (8000 + depth * 100);
    return evaluateState(state, maxSide);
  }

  // Сортируем ходы: сначала взятия (ускоряет альфа-бета отсечение в 3 раза)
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

function getBestMoveMinimax(state, side, depth) {
  const legal = getAllLegalMoves(state, side, mustContinueId);
  if (!legal.length) return null;
  const opp = (side === "white") ? "black" : "white";
  let bestVal = -99999, bestMove = legal.at(0);
  legal.forEach(m => {
    const val = minimax(cloneAndApplyFull(state, m), depth - 1, -99999, 99999, false, side, opp) + Math.random() * 0.25;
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
  const chosen = (Math.random() < char.mistakeChance)
    ? legal.at(Math.floor(Math.random() * legal.length))
    : getBestMoveMinimax(pieces, botSide, char.depth);
  if (chosen) executeMove(chosen);
}

function checkEndGame() {
  const botSide = (playerSide === "white") ? "black" : "white";
  if (!pieces.filter(p => p.color === playerSide).length || (turn === playerSide && !getAllLegalMoves(pieces, playerSide).length)) { finishMatch(false); return true; }
  if (!pieces.filter(p => p.color === botSide).length || (turn === botSide && !getAllLegalMoves(pieces, botSide).length)) { finishMatch(true); return true; }
  return false;
}

function finishMatch(won) {
  isGameOver = true;
  const char = CHARACTERS.at(currentCharIdx), modal = document.getElementById("endModal"), actions = document.getElementById("endActions");
  modal.style.display = "flex";
  if (won) {
    if (typeof SoundFX !== "undefined") SoundFX.victory();
    sayQuote("lose");
    document.getElementById("endTitle").textContent = `🎉 Победа над: ${char.name}!`;
    document.getElementById("endQuote").textContent = `«${char.quotes.lose}»`;
    if (gameMode === "story" && currentCharIdx === unlockedLevel && unlockedLevel < CHARACTERS.length - 1) { unlockedLevel++; localStorage.setItem("repka_unlocked", unlockedLevel); }
    actions.innerHTML = currentCharIdx < CHARACTERS.length - 1
      ? `<button onclick="showInterstitialAd(() => startMatch(${currentCharIdx + 1}))">Следующий соперник ➡️</button><button onclick="startMatch(${currentCharIdx})">Еще раз</button>`
      : `<button onclick="startMatch(0)">🏆 Пройти сказку заново</button>`;
  } else {
    if (typeof SoundFX !== "undefined") SoundFX.defeat();
    sayQuote("win");
    document.getElementById("endTitle").textContent = "💀 Поражение...";
    document.getElementById("endQuote").textContent = `«${char.quotes.win}»`;
    actions.innerHTML = `<button onclick="startMatch(${currentCharIdx})">🔄 Попробовать снова</button>`;
  }
}

function updateTurnUI() {
  const box = document.getElementById("turnBox");
  box.textContent = (turn === playerSide) ? `Ваш ход (${playerSide === "white" ? "Белые" : "Черные"})` : `Думает: ${CHARACTERS.at(currentCharIdx).name}...`;
  box.style.color = (turn === playerSide) ? "#9be09b" : "#e2b878";
}

function renderBoard() {
  document.querySelectorAll(".cell").forEach(c => { c.classList.remove("valid-move"); c.style.outline = "none"; });
  validMoves.forEach(m => { const cell = document.getElementById(`cell_${m.r}_${m.c}`); if (cell) cell.classList.add("valid-move"); });
  if (hintMove) {
    const hp = pieces.find(x => x.id === hintMove.pieceId);
    if (hp) document.getElementById(`cell_${hp.r}_${hp.c}`).style.outline = "3px solid #4cff4c";
    document.getElementById(`cell_${hintMove.r}_${hintMove.c}`).style.outline = "3px dashed #4cff4c";
  }
  const forcedIds = new Set(((turn === playerSide) ? getAllLegalMoves(pieces, playerSide, mustContinueId).filter(m => m.capturedId) : Array.of()).map(m => m.pieceId));
  pieces.forEach(p => {
    const el = document.getElementById(p.id);
    if (!el) return;
    const sel = (p.id === selectedId);
    let suf = p.isKing ? (sel ? "_king_selected.webp" : "_king.webp") : (sel ? "_selected.webp" : "_normal.webp");
    el.style.left = (p.c * 12.5) + "%"; el.style.top = (p.r * 12.5) + "%";
    el.style.backgroundImage = `url('sorted_fishki/${p.color}/set_${currentSet}${suf}')`;
    el.classList.toggle("selected", sel); el.classList.toggle("must-capture", forcedIds.has(p.id));
  });
}

function openLoreModal() {
  document.getElementById("loreList").innerHTML = CHARACTERS.map((c, idx) => {
    const locked = (gameMode === "story" && idx > unlockedLevel);
    return `<div class="char-card ${locked ? 'locked' : ''}"><img src="${c.avatar}" style="${locked ? 'filter: brightness(0);' : ''}"><div><div style="font-weight:bold;color:#e2b878;font-size:16px;">${idx + 1}. ${locked ? '???' : c.name} — <span style="font-size:13px;color:#a8957e;">${c.title}</span></div><div style="font-size:12px;color:#c4a77d;margin:4px 0;">Хитрость: ${c.stats.cunning} • Скорость: ${c.stats.speed} • Стиль: ${c.stats.style}</div><div style="font-size:13px;line-height:1.4;">${locked ? 'Победите предыдущего персонажа в режиме «Путь по сказке», чтобы открыть историю.' : c.bio}</div></div></div>`;
  }).join("");
  document.getElementById("loreModal").style.display = "flex";
}

startMatch(currentCharIdx);
//


if (window.vkBridge) {
  vkBridge.send("VKWebAppInit").catch(() => {});
}
function showRewardedAd(onReward) {
  if (window.vkBridge) {
    vkBridge.send("VKWebAppShowNativeAds", { ad_format: "reward" })
      .then(data => { if (data.result) onReward(); })
      .catch(() => { if (confirm("Реклама временно недоступна. Выдать бонус в тесте?")) onReward(); });
  } else {
    if (confirm("Просмотр рекламы ВК (тест). Получить бонус?")) onReward();
  }
}
function showInterstitialAd(onClose) {
  if (window.vkBridge) {
    vkBridge.send("VKWebAppShowNativeAds", { ad_format: "interstitial" })
      .then(() => onClose()).catch(() => onClose());
  } else { onClose(); }
}
