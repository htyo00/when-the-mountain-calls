// Boot for When the Mountain Calls: the canvas, the keyboard, the game loop.
// ?seed= picks a run; ?shot=cover|encounter|return|end stages one screenshot
// scene from the real rules and draws it once.

import { Game } from './game.js';
import { draw, W, H } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const shot = params.get('shot');

const seed = seedParam === null || seedParam === ''
  ? Math.floor(Math.random() * 1000000)
  : Number(seedParam);
let game = new Game(Number.isFinite(seed) ? seed : 1);

const status = document.getElementById('status');
function announce() {
  if (status) status.textContent = `Seed ${game.seed}. Region ${game.region + 1}. HP ${game.hp}. ${game.log[game.log.length - 1] ?? ''}`;
}

function render() {
  draw(ctx, game);
  announce();
}

if (shot) {
  // A screenshot scene: stage it, draw it once, and stop. No input, no loop.
  stageShot(shot, game);
  render();
} else {
  const MOVES = {
    ArrowUp: [-0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
    W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
    k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
    K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
    y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
    Y: [-1, -1], U: [1, -1], B: [-1, 1], N: [1, 1],
    7: [-1, -1], 8: [0, -1], 9: [1, -1], 4: [-1, 0],
    6: [1, 0], 1: [-1, 1], 2: [0, 1], 3: [1, 1],
  };
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && game.screen === 'title') {
      game.start();
      render();
      return;
    }
    if (game.screen === 'over') {
      if (event.key === 'r' || event.key === 'R') {
        game = new Game(Math.floor(Math.random() * 1000000));
        render();
      }
      return;
    }
    if (game.screen !== 'play') return;
    if (game.encounter) {
      const key = event.key.toUpperCase();
      if (['F', 'S', 'U', 'R'].includes(key)) {
        const choice = game.encounter.choices.find((c) => c.key === key);
        if (choice && choice.usable) {
          game.choose(key);
          render();
        }
      }
      return;
    }
    const move = MOVES[event.key];
    if (move) {
      event.preventDefault();
      game.move(move[0], move[1]);
      render();
      return;
    }
    if (event.key === 'e' || event.key === 'E') {
      game.interact();
      render();
      return;
    }
    if (event.key === 'x' || event.key === 'X') {
      game.heal();
      render();
      return;
    }
    if (event.key === '.' || event.key === '5') {
      game.wait();
      render();
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      game = new Game(Math.floor(Math.random() * 1000000));
      render();
    }
  });
  render();
}
