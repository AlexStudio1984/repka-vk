function getPieceAt(state, r, c) { return state.find(p => p.r === r && p.c === c); }

function getPieceMoves(state, piece) {
  const captures = Array.of(), steps = Array.of();
  const dirs = Array.of(Array.of(-1,-1), Array.of(-1,1), Array.of(1,-1), Array.of(1,1));
  if (!piece.isKing) {
    dirs.forEach(d => {
      const dr = d.at(0), dc = d.at(1);
      const mr = piece.r + dr, mc = piece.c + dc, lr = piece.r + dr * 2, lc = piece.c + dc * 2;
      if (lr >= 0 && lr < 8 && lc >= 0 && lc < 8) {
        const mid = getPieceAt(state, mr, mc);
        if (mid && mid.color !== piece.color && !getPieceAt(state, lr, lc)) captures.push({ r: lr, c: lc, capturedId: mid.id });
      }
    });
    const fDr = (piece.sidePos === "bottom") ? -1 : 1;
    Array.of(-1, 1).forEach(dc => {
      const nr = piece.r + fDr, nc = piece.c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && !getPieceAt(state, nr, nc)) steps.push({ r: nr, c: nc, capturedId: null });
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
  if (typeof unlockAudio === "function") { unlockAudio(); startBGM(); }
  if (isGameOver || turn !== playerSide) return;
  const clickedPiece = getPieceAt(pieces, r, c);
  if (clickedPiece && clickedPiece.color === playerSide) {
    if (mustContinueId && clickedPiece.id !== mustContinueId) return;
    selectedId = clickedPiece.id;
    validMoves = getAllLegalMoves(pieces, playerSide, mustContinueId).filter(m => m.pieceId === clickedPiece.id);
    if (typeof SoundFX !== "undefined") SoundFX.select();
    renderBoard();
    return;
  }
  if (!clickedPiece && selectedId) {
    const move = validMoves.find(m => m.r === r && m.c === c);
    if (move) executeMove(move);
  }
}
//
