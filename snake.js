// Snake game logic. No DOM access: works in the browser (window.Snake)
// and in node (module.exports).
(function (global) {
  'use strict';

  var DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  var OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  function samePoint(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  // Creates a game state. The snake starts in the middle, 3 long, moving right.
  // options: cols, rows, rng (function returning 0..1, default Math.random)
  function createGame(options) {
    var opts = options || {};
    var cols = opts.cols || 20;
    var rows = opts.rows || 26;
    var midX = Math.floor(cols / 2);
    var midY = Math.floor(rows / 2);
    var state = {
      cols: cols,
      rows: rows,
      rng: opts.rng || Math.random,
      snake: [
        { x: midX, y: midY },
        { x: midX - 1, y: midY },
        { x: midX - 2, y: midY }
      ],
      dir: 'right',
      nextDir: 'right',
      food: null,
      score: 0,
      alive: true,
      won: false
    };
    state.food = placeFood(state);
    return state;
  }

  // Queues a direction for the next step. Reversing (straight back into the
  // snake) is ignored. Returns true if the direction was accepted.
  function setDirection(state, dir) {
    if (!DIRS[dir] || !state.alive) return false;
    if (dir === OPPOSITE[state.dir]) return false;
    state.nextDir = dir;
    return true;
  }

  // Picks a random free cell for the food. Returns null if the board is full.
  function placeFood(state) {
    var occupied = {};
    state.snake.forEach(function (s) {
      occupied[s.x + ',' + s.y] = true;
    });
    var free = [];
    for (var y = 0; y < state.rows; y++) {
      for (var x = 0; x < state.cols; x++) {
        if (!occupied[x + ',' + y]) free.push({ x: x, y: y });
      }
    }
    if (free.length === 0) return null;
    var idx = Math.floor(state.rng() * free.length);
    if (idx >= free.length) idx = free.length - 1;
    return free[idx];
  }

  // Advances the snake by one cell. Eating food grows the snake and adds a
  // point. Hitting a wall or the body ends the game (state.alive = false).
  // Mutates and returns the state.
  function step(state) {
    if (!state.alive) return state;

    state.dir = state.nextDir;
    var head = state.snake[0];
    var d = DIRS[state.dir];
    var next = { x: head.x + d.x, y: head.y + d.y };

    if (next.x < 0 || next.y < 0 || next.x >= state.cols || next.y >= state.rows) {
      state.alive = false;
      return state;
    }

    var ate = !!state.food && samePoint(next, state.food);
    // The tail moves away on a normal step, so it is not a collision.
    // When eating, the tail stays, so the whole body counts.
    var body = ate ? state.snake : state.snake.slice(0, -1);
    for (var i = 0; i < body.length; i++) {
      if (samePoint(body[i], next)) {
        state.alive = false;
        return state;
      }
    }

    state.snake.unshift(next);
    if (ate) {
      state.score += 1;
      state.food = placeFood(state);
      if (!state.food) {
        state.won = true;
        state.alive = false;
      }
    } else {
      state.snake.pop();
    }
    return state;
  }

  // Delay between steps in ms. Starts at 160 and gets a little faster with
  // each point, never below 70.
  function tickMs(score) {
    return Math.max(70, 160 - 2 * (score || 0));
  }

  var api = {
    DIRS: DIRS,
    OPPOSITE: OPPOSITE,
    createGame: createGame,
    setDirection: setDirection,
    placeFood: placeFood,
    step: step,
    tickMs: tickMs
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global && typeof global.document !== 'undefined') {
    global.Snake = api;
  }
})(typeof window !== 'undefined' ? window : undefined);
