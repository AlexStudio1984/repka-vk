
// === ТРОФЕИ (СРУБЛЕННЫЕ ШАШКИ) И РЕЙТИНГ ИГРОКА ===
(function() {
  let playerRating = parseInt(localStorage.getItem("repka_rating") || "1000", 10);
  if (isNaN(playerRating)) playerRating = 1000;
  let cachedImgByColor = { white: "", black: "" };

  function getRankTitle(r) {
    if (r >= 1600) return "Гроссмейстер Сказки";
    if (r >= 1350) return "Мастер Кукол";
    if (r >= 1150) return "Знаток Шашек";
    if (r >= 1020) return "Подмастерье";
    return "Ученик Мастера";
  }

  function updateRatingBadge() {
    const el = document.getElementById("ratingBadge");
    if (el) el.textContent = "🏆 " + playerRating + " (" + getRankTitle(playerRating) + ")";
  }

  function getRealPieceImg(sideColor) {
    if (typeof pieces !== "undefined") {
      const sample = pieces.find(p => p.color === sideColor && !p.isKing) || pieces.find(p => p.color === sideColor);
      if (sample) {
        const domEl = document.getElementById(sample.id);
        if (domEl && domEl.style.backgroundImage) {
          const cleanUrl = domEl.style.backgroundImage.replace(/^url\(["']?/, '').replace(/["']?\)$/, '');
          if (cleanUrl) cachedImgByColor[sideColor] = cleanUrl;
        }
      }
    }
    return cachedImgByColor[sideColor] || "";
  }

  function renderCapturedTrays() {
    if (typeof pieces === "undefined" || typeof playerSide === "undefined") return;
    const botSide = (playerSide === "white") ? "black" : "white";
    const myLeft = pieces.filter(p => p.color === playerSide).length;
    const botLeft = pieces.filter(p => p.color === botSide).length;

    const botCapturedMine = Math.max(0, 12 - myLeft);
    const myCapturedHis   = Math.max(0, 12 - botLeft);

    const myImg  = getRealPieceImg(playerSide);
    const botImg = getRealPieceImg(botSide);

    const topTray = document.getElementById("botCapturedTray");
    const botTray = document.getElementById("myCapturedTray");

    if (topTray) {
      let icons = "";
      for (let i = 0; i < botCapturedMine; i++) {
        if (myImg) {
          icons += '<img src="' + myImg + '" style="width:18px;height:18px;object-fit:contain;margin-right:-4px;">';
        } else {
          const dotColor = (playerSide === "white") ? "#f0e4d0" : "#3a2e25";
          icons += '<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:' + dotColor + ';border:1px solid #8c6d46;margin-right:2px;"></span>';
        }
      }
      topTray.innerHTML = '<span style="color:#a8957e;font-size:11px;margin-right:6px;">Потери: ' + botCapturedMine + '</span>' + icons;
    }

    if (botTray) {
      let icons = "";
      for (let i = 0; i < myCapturedHis; i++) {
        if (botImg) {
          icons += '<img src="' + botImg + '" style="width:18px;height:18px;object-fit:contain;margin-right:-4px;">';
        } else {
          const dotColor = (botSide === "white") ? "#f0e4d0" : "#3a2e25";
          icons += '<span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:' + dotColor + ';border:1px solid #8c6d46;margin-right:2px;"></span>';
        }
      }
      botTray.innerHTML = '<span style="color:#e2b878;font-size:11px;margin-right:6px;">Трофеи: ' + myCapturedHis + '</span>' + icons;
    }
  }

  window.addEventListener("DOMContentLoaded", function() {
    const hdr = document.getElementById("mobileHeader");
    if (hdr && !document.getElementById("ratingBadge")) {
      const badge = document.createElement("div");
      badge.id = "ratingBadge";
      badge.style.cssText = "font-size:11.5px;color:#e2b878;background:#261e18;border:1px solid #594532;padding:4px 8px;border-radius:12px;white-space:nowrap;";
      hdr.insertBefore(badge, hdr.lastElementChild);
      updateRatingBadge();
    }

    const boardFrame = document.querySelector(".board-frame");
    if (boardFrame && !document.getElementById("myCapturedTray")) {
      const topTray = document.createElement("div");
      topTray.id = "botCapturedTray";
      topTray.style.cssText = "width:94vw;max-width:430px;min-height:22px;display:flex;align-items:center;padding:2px 6px;background:#18130f;border-radius:6px;border:1px solid #3a2d21;";
      boardFrame.parentNode.insertBefore(topTray, boardFrame);

      const botTray = document.createElement("div");
      botTray.id = "myCapturedTray";
      botTray.style.cssText = "width:94vw;max-width:430px;min-height:22px;display:flex;align-items:center;padding:2px 6px;background:#18130f;border-radius:6px;border:1px solid #3a2d21;";
      boardFrame.parentNode.insertBefore(botTray, boardFrame.nextSibling);
    }

    if (typeof renderBoard === "function") {
      const origRender = renderBoard;
      window.renderBoard = function() {
        origRender.apply(this, arguments);
        renderCapturedTrays();
      };
    }

    if (typeof checkEndGame === "function") {
      const origCheckEnd = checkEndGame;
      window.checkEndGame = function() {
        const wasOver = (typeof isGameOver !== "undefined") ? isGameOver : false;
        const ended = origCheckEnd.apply(this, arguments);
        if (ended && !wasOver) {
          const botSide = (playerSide === "white") ? "black" : "white";
          const myLeft = pieces.filter(p => p.color === playerSide).length;
          const botLeft = pieces.filter(p => p.color === botSide).length;
          const charLevel = (typeof currentCharIdx !== "undefined") ? currentCharIdx : 0;

          let delta = 0;
          if (botLeft === 0 || (turn === botSide && myLeft > 0)) {
            delta = 15 + charLevel * 8;
          } else {
            delta = -Math.max(5, 18 - charLevel * 2);
          }
          const oldR = playerRating;
          playerRating = Math.max(800, playerRating + delta);
          localStorage.setItem("repka_rating", String(playerRating));
          updateRatingBadge();

          const endQuote = document.getElementById("endQuote");
          if (endQuote) {
            const sign = delta >= 0 ? "+" : "";
            endQuote.innerHTML += '<br><br><strong style="color:#e2b878;font-style:normal;">🏆 Рейтинг: ' + oldR + ' → ' + playerRating + ' (' + sign + delta + ') • ' + getRankTitle(playerRating) + '</strong>';
          }
        }
        return ended;
      };
    }

    setTimeout(renderCapturedTrays, 300);
  });
})();
