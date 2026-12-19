/* Chess engine for the "play the computer" mode.
   Runs in a Web Worker so the page never freezes while it thinks.
   Method: negamax with alpha-beta pruning, move ordering, piece-square tables,
   and iterative deepening against a time limit on the hardest level. */
var window = self;
importScripts('js/chess.js');

var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
var MATE = 100000;

// Piece-square tables (from white's point of view, rank 8 first). Simplified evaluation function.
var PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
};

function evaluate(game) {
  var b = game.board(), score = 0;
  for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
    var s = b[r][c]; if (!s) continue;
    var idx = s.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
    var v = VAL[s.type] + PST[s.type][idx];
    score += s.color === 'w' ? v : -v;
  }
  return game.turn() === 'w' ? score : -score; // from the side to move
}

function ordered(game) {
  var ms = game.moves({ verbose: true });
  for (var i = 0; i < ms.length; i++) {
    var m = ms[i], s = 0;
    if (m.captured) s += 10 * VAL[m.captured] - VAL[m.piece] / 10 + 1000;
    if (m.promotion) s += VAL[m.promotion] + 800;
    if (m.san.indexOf('+') > -1) s += 50;
    m.score = s;
  }
  ms.sort(function (a, b) { return b.score - a.score; });
  return ms;
}

var deadline = 0, timedOut = false, nodes = 0;

function search(game, depth, alpha, beta, ply) {
  if ((++nodes & 255) === 0 && Date.now() > deadline) timedOut = true;
  if (timedOut) return 0;
  var ms = ordered(game);
  if (ms.length === 0) return game.in_check() ? -MATE + ply : 0;
  if (depth === 0) return quiesce(game, alpha, beta, ply, 0);
  for (var i = 0; i < ms.length; i++) {
    game.move(ms[i]);
    var sc = -search(game, depth - 1, -beta, -alpha, ply + 1);
    game.undo();
    if (timedOut) return 0;
    if (sc >= beta) return beta;
    if (sc > alpha) alpha = sc;
  }
  return alpha;
}

// Look at captures only, so the engine does not stop in the middle of an exchange.
function quiesce(game, alpha, beta, ply, qd) {
  var stand = evaluate(game);
  if (qd >= 4) return stand;
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  var ms = ordered(game);
  for (var i = 0; i < ms.length; i++) {
    if (!ms[i].captured) continue;
    game.move(ms[i]);
    var sc = -quiesce(game, -beta, -alpha, ply + 1, qd + 1);
    game.undo();
    if (sc >= beta) return beta;
    if (sc > alpha) alpha = sc;
  }
  return alpha;
}

function rootSearch(game, depth) {
  var ms = ordered(game), best = null, bestScore = -Infinity, scored = [];
  for (var i = 0; i < ms.length; i++) {
    game.move(ms[i]);
    var sc = game.in_draw() ? 0 : -search(game, depth - 1, -Infinity, Infinity, 1);
    game.undo();
    if (timedOut) return null;
    scored.push({ m: ms[i], s: sc });
    if (sc > bestScore) { bestScore = sc; best = ms[i]; }
  }
  return { best: best, score: bestScore, scored: scored };
}

function choose(fen, level) {
  var game = new Chess(fen);
  var ms = game.moves({ verbose: true });
  if (!ms.length) return null;
  timedOut = false; nodes = 0;

  if (level === 'easy') {
    // Plays sensibly one move ahead, but picks among its few best moves at random.
    deadline = Date.now() + 3000;
    var r = rootSearch(game, 1);
    r.scored.sort(function (a, b) { return b.s - a.s; });
    var pool = r.scored.slice(0, 4).filter(function (x) { return x.s > r.scored[0].s - 150; });
    return pool[Math.floor(Math.random() * pool.length)].m;
  }
  if (level === 'medium') {
    deadline = Date.now() + 5000;
    var r2 = rootSearch(game, 2);
    return r2 ? r2.best : ms[0];
  }
  // hard: iterative deepening up to depth 5 within about 3 seconds
  deadline = Date.now() + 3000;
  var best = null;
  for (var d = 1; d <= 5; d++) {
    var res = rootSearch(game, d);
    if (!res) break;
    best = res.best;
    if (res.score > MATE - 100) break; // found a forced mate
  }
  return best || ms[0];
}

onmessage = function (e) {
  var m = choose(e.data.fen, e.data.level);
  postMessage(m ? { from: m.from, to: m.to, promotion: m.promotion || null } : null);
};
