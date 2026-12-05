// Browser glue for the Snake game: canvas rendering, touch/keyboard input,
// HUD, overlay and the game loop. Game rules live in snake.js.
const CREDIT = "Made by m · built with Claude";
const DEATH_LINES = [
  "The snake needed a break.",
  "Even m's grandma scores more.",
  "That wall came out of nowhere.",
  "Tasty… but not your own tail.",
  "Short nap, long snake.",
  "The board was smaller than it looked.",
  "Bold move. Wrong direction.",
  "Snakes are not known for their brakes.",
  "A bit of a plot twist there.",
  "The apple was worth it, probably.",
  "Gravity is not your friend today.",
  "Nice try, pixel explorer.",
  "Turns out walls are firm.",
  "Your tail said no.",
  "Ssssorry about that."
];

(function () {
  'use strict';

  var COLS = 20;
  var ROWS = 26;
  var BEST_KEY = 'snake.best';
  var SWIPE_PX = 24;
  var MAX_CSS_WIDTH = 480;

  var COLORS = {
    bg: '#0f1420',
    grid: 'rgba(255, 255, 255, 0.035)',
    snakeHead: '#86efac',
    snakeBody: '#22c55e',
    food: '#f87171',
    foodGlow: 'rgba(248, 113, 113, 0.25)'
  };

  var canvas = document.getElementById('board');
  var ctx = canvas.getContext('2d');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var overlay = document.getElementById('overlay');
  var overlayTitle = document.getElementById('overlay-title');
  var overlayText = document.getElementById('overlay-text');
  var actionBtn = document.getElementById('action');
  var restartBtn = document.getElementById('restart');
  var pauseBtn = document.getElementById('pause');
  document.getElementById('credit').textContent = CREDIT;

  // 'ready' (before first start), 'running', 'paused', 'over'
  var mode = 'ready';
  var game = null;
  var timer = null;
  var cell = 20;
  var pointer = null;
  var best = loadBest();

  function loadBest() {
    try {
      return parseInt(window.localStorage.getItem(BEST_KEY), 10) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch (e) {
      // storage may be blocked (private mode); the best score then lasts for this page only
    }
  }

  function resize() {
    var avail = Math.min(window.innerWidth - 24, MAX_CSS_WIDTH);
    cell = Math.max(8, Math.floor(avail / COLS));
    var cssW = cell * COLS;
    var cssH = cell * ROWS;
    var dpr = window.devicePixelRatio || 1;
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function draw() {
    var w = cell * COLS;
    var h = cell * ROWS;
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = COLORS.grid;
    for (var gx = 1; gx < COLS; gx++) ctx.fillRect(gx * cell, 0, 1, h);
    for (var gy = 1; gy < ROWS; gy++) ctx.fillRect(0, gy * cell, w, 1);

    if (!game) return;

    if (game.food) {
      var fx = (game.food.x + 0.5) * cell;
      var fy = (game.food.y + 0.5) * cell;
      ctx.fillStyle = COLORS.foodGlow;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.food;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }

    var pad = Math.max(1, Math.round(cell * 0.08));
    var radius = Math.max(2, Math.round(cell * 0.25));
    game.snake.forEach(function (s, i) {
      ctx.fillStyle = i === 0 ? COLORS.snakeHead : COLORS.snakeBody;
      roundRect(s.x * cell + pad, s.y * cell + pad, cell - pad * 2, cell - pad * 2, radius);
    });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function updateHud() {
    scoreEl.textContent = game ? String(game.score) : '0';
    bestEl.textContent = String(best);
  }

  function showOverlay(title, text, buttonLabel, showRestart) {
    restartBtn.hidden = !showRestart;
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    actionBtn.textContent = buttonLabel;
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
  }

  function newGame() {
    game = Snake.createGame({ cols: COLS, rows: ROWS });
    updateHud();
    draw();
  }

  function schedule() {
    clearTimeout(timer);
    if (mode !== 'running') return;
    timer = setTimeout(tick, Snake.tickMs(game.score));
  }

  function tick() {
    Snake.step(game);
    updateHud();
    draw();
    if (!game.alive) {
      endGame();
      return;
    }
    schedule();
  }

  function startRunning() {
    mode = 'running';
    hideOverlay();
    schedule();
  }

  function start() {
    clearTimeout(timer);
    newGame();
    startRunning();
  }

  function pause() {
    if (mode !== 'running') return;
    mode = 'paused';
    clearTimeout(timer);
    showOverlay('Paused', 'Paused \u2014 tap to continue', 'Resume', true);
  }

  function resume() {
    if (mode !== 'paused') return;
    startRunning();
  }

  var lastDeathIndex = -1;

  // Random death line, never the same one twice in a row.
  function pickDeathLine() {
    var i = Math.floor(Math.random() * DEATH_LINES.length);
    if (i === lastDeathIndex) i = (i + 1) % DEATH_LINES.length;
    lastDeathIndex = i;
    return DEATH_LINES[i];
  }

  function endGame() {
    mode = 'over';
    clearTimeout(timer);
    var isNewBest = game.score > best;
    if (isNewBest) {
      best = game.score;
      saveBest(best);
    }
    updateHud();
    var title = game.won ? 'You filled the board!' : 'Game over';
    var text = 'Score ' + game.score + (isNewBest && game.score > 0 ? ' · New best!' : '');
    if (!game.won) text = pickDeathLine() + ' ' + text;
    showOverlay(title, text, 'Restart');
  }

  // Tap on the canvas or the button: start or resume. After game over only
  // the Restart button starts a new game, so a stray tap cannot reset it.
  function tapAction() {
    if (mode === 'ready' || mode === 'over') start();
    else if (mode === 'paused') resume();
  }

  function togglePause() {
    if (mode === 'running') pause();
    else if (mode === 'paused') resume();
  }

  // Direction input from swipe, arrow keys or WASD.
  function turn(dir) {
    if (mode === 'over') return;
    if (mode === 'ready') {
      if (!Snake.setDirection(game, dir)) return;
      startRunning();
      return;
    }
    if (mode === 'paused') {
      Snake.setDirection(game, dir);
      resume();
      return;
    }
    Snake.setDirection(game, dir);
  }

  var KEY_DIRS = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right'
  };

  document.addEventListener('keydown', function (e) {
    var dir = KEY_DIRS[e.key];
    if (dir) {
      e.preventDefault();
      turn(dir);
      return;
    }
    if (e.key === 'p' || e.key === 'P' || e.key === ' ') {
      e.preventDefault();
      if (mode === 'ready') start();
      else togglePause();
    }
  });

  // Pointer events cover touch, pen and mouse. touch-action: none on the
  // canvas stops the browser from scrolling or zooming while swiping.
  canvas.addEventListener('pointerdown', function (e) {
    pointer = { x: e.clientX, y: e.clientY, moved: false };
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!pointer) return;
    var dx = e.clientX - pointer.x;
    var dy = e.clientY - pointer.y;
    if (Math.hypot(dx, dy) < SWIPE_PX) return;
    var dir;
    if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left';
    else dir = dy > 0 ? 'down' : 'up';
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.moved = true;
    turn(dir);
  });

  function endPointer(e) {
    if (!pointer) return;
    var wasTap = !pointer.moved;
    pointer = null;
    if (wasTap && e.type === 'pointerup') {
      if (mode === 'running' || mode === 'over') return;
      tapAction();
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // Older iOS Safari ignores touch-action, so block scrolling and pinch here too.
  canvas.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  actionBtn.addEventListener('click', tapAction);
  overlay.addEventListener('click', function (e) {
    if (e.target !== overlay && e.target !== overlayTitle && e.target !== overlayText) return;
    if (mode === 'paused' || mode === 'ready') tapAction();
  });
  restartBtn.addEventListener('click', start);
  pauseBtn.addEventListener('click', togglePause);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause();
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);

  newGame();
  mode = 'ready';
  showOverlay('Snake', 'Tap to start. Swipe to turn.', 'Start');
  resize();
})();
