'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Snake = require('./snake.js');

// rng that always returns the same value (0 picks the first free cell)
const zeroRng = () => 0;

test('createGame starts in the middle, length 3, moving right', () => {
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  assert.deepEqual(g.snake, [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }]);
  assert.equal(g.dir, 'right');
  assert.equal(g.score, 0);
  assert.equal(g.alive, true);
});

test('food is never placed on the snake', () => {
  const g = Snake.createGame({ cols: 4, rows: 1, rng: zeroRng });
  // snake occupies x=2,1,0, so the only free cell is x=3
  assert.deepEqual(g.food, { x: 3, y: 0 });
});

test('placeFood returns null when the board is full', () => {
  const g = Snake.createGame({ cols: 3, rows: 1, rng: zeroRng });
  g.snake = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }];
  assert.equal(Snake.placeFood(g), null);
});

test('step moves the snake one cell and keeps its length', () => {
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  g.food = { x: 0, y: 0 };
  Snake.step(g);
  assert.deepEqual(g.snake[0], { x: 6, y: 5 });
  assert.equal(g.snake.length, 3);
  assert.equal(g.alive, true);
});

test('eating food grows the snake, adds a point and places new food', () => {
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  g.food = { x: 6, y: 5 };
  Snake.step(g);
  assert.equal(g.score, 1);
  assert.equal(g.snake.length, 4);
  assert.equal(g.alive, true);
  assert.ok(g.food, 'new food exists');
  assert.ok(!g.snake.some((s) => s.x === g.food.x && s.y === g.food.y));
});

test('hitting the right wall ends the game', () => {
  const g = Snake.createGame({ cols: 6, rows: 6, rng: zeroRng });
  g.food = { x: 0, y: 0 };
  Snake.step(g); // x=4
  Snake.step(g); // x=5
  assert.equal(g.alive, true);
  Snake.step(g); // x=6 (out of bounds)
  assert.equal(g.alive, false);
});

test('hitting the top, bottom and left walls ends the game', () => {
  const up = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  up.food = { x: 9, y: 9 };
  Snake.setDirection(up, 'up');
  for (let i = 0; i < 6; i++) Snake.step(up);
  assert.equal(up.alive, false);

  const down = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  down.food = { x: 0, y: 0 };
  Snake.setDirection(down, 'down');
  for (let i = 0; i < 6; i++) Snake.step(down);
  assert.equal(down.alive, false);

  const left = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  left.food = { x: 9, y: 9 };
  Snake.setDirection(left, 'left');
  for (let i = 0; i < 6; i++) Snake.step(left);
  assert.equal(left.alive, false);
});

test('running into its own body ends the game', () => {
  // head (5,5) heads up into (5,4), which is body; the tail (4,4) is not involved
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  g.snake = [
    { x: 5, y: 5 },
    { x: 6, y: 5 },
    { x: 6, y: 4 },
    { x: 5, y: 4 },
    { x: 4, y: 4 }
  ];
  g.dir = 'up';
  g.nextDir = 'up';
  g.food = { x: 0, y: 0 };
  Snake.step(g);
  assert.equal(g.alive, false);
});

test('moving into the tail cell is safe when not eating', () => {
  // 2x2 loop: head at (1,1) moves onto tail (0,1)... build a loop that closes
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  g.snake = [
    { x: 2, y: 2 },
    { x: 3, y: 2 },
    { x: 3, y: 3 },
    { x: 2, y: 3 }
  ];
  g.dir = 'down';
  g.nextDir = 'down';
  g.food = { x: 0, y: 0 };
  Snake.step(g); // head moves to (2,3), which is the tail; tail moves away
  assert.equal(g.alive, true);
  assert.deepEqual(g.snake[0], { x: 2, y: 3 });
});

test('setDirection ignores a direct reversal', () => {
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  assert.equal(Snake.setDirection(g, 'left'), false);
  assert.equal(g.nextDir, 'right');
});

test('setDirection accepts a perpendicular turn', () => {
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  assert.equal(Snake.setDirection(g, 'up'), true);
  g.food = { x: 0, y: 0 };
  Snake.step(g);
  assert.equal(g.dir, 'up');
  assert.deepEqual(g.snake[0], { x: 5, y: 4 });
});

test('setDirection rejects unknown directions and does nothing after death', () => {
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  assert.equal(Snake.setDirection(g, 'sideways'), false);
  g.alive = false;
  assert.equal(Snake.setDirection(g, 'up'), false);
});

test('step does nothing once the game is over', () => {
  const g = Snake.createGame({ cols: 10, rows: 10, rng: zeroRng });
  g.alive = false;
  const before = JSON.stringify(g.snake);
  Snake.step(g);
  assert.equal(JSON.stringify(g.snake), before);
});

test('filling the whole board wins the game', () => {
  // 4x1 board: snake at x=2,1,0; the only free cell is x=3 and it is the food
  const g = Snake.createGame({ cols: 4, rows: 1, rng: zeroRng });
  Snake.step(g);
  assert.equal(g.score, 1);
  assert.equal(g.food, null);
  assert.equal(g.won, true);
  assert.equal(g.alive, false);
});

test('tickMs gets faster with score but never below 70', () => {
  assert.equal(Snake.tickMs(0), 160);
  assert.ok(Snake.tickMs(5) < Snake.tickMs(0));
  assert.ok(Snake.tickMs(10) < Snake.tickMs(5));
  assert.equal(Snake.tickMs(1000), 70);
});
