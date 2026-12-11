// The seeded mountain pass: nine connected regions, the gates between them, the
// gear and foes scattered through them, and the one quest site. A changed region
// is regenerated when the adventurer walks back through it after the quest is
// done: its old gates are blocked by rockfall and new ones open elsewhere.

import { ENEMIES, GATES, GEAR, QUESTS, REGIONS } from './data.js';
import { makeRng } from './rng.js';

export const COLS = 80;
export const ROWS = 26;
const REGION_W = 26;
const REGION_H = 8;

// Region (row, col) -> index 0..8; index + 1 is the region number the player sees.
export function regionIndex(row, col) {
  return row * 3 + col;
}
export function regionRowCol(idx) {
  return { row: Math.floor(idx / 3), col: idx % 3 };
}
export function regionRect(idx) {
  const { row, col } = regionRowCol(idx);
  return { x0: col * (REGION_W + 1), y0: row * (REGION_H + 1), w: REGION_W, h: REGION_H };
}
export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / (REGION_W + 1)));
  const row = Math.min(2, Math.floor(y / (REGION_H + 1)));
  return regionIndex(row, col);
}

/** The gates between neighbouring regions, with a seeded position in the wall between them. */
function buildGates(rng) {
  const gates = [];
  const gateFor = (a, b) => GATES.find((g) => (g.from === a && g.to === b) || (g.from === b && g.to === a));
  // Vertical walls between columns.
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const a = regionIndex(row, col);
      const b = regionIndex(row, col + 1);
      const spec = gateFor(a, b);
      const rect = regionRect(a);
      const gy = rect.y0 + rng.int(1, REGION_H - 2);
      gates.push({ x: rect.x0 + REGION_W, y: gy, a, b, gear: spec ? spec.gear : null, open: !spec, label: spec ? spec.label : '' });
    }
  }
  // Horizontal walls between rows.
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const a = regionIndex(row, col);
      const b = regionIndex(row + 1, col);
      const spec = gateFor(a, b);
      const rect = regionRect(a);
      const gx = rect.x0 + rng.int(2, REGION_W - 3);
      gates.push({ x: gx, y: rect.y0 + REGION_H, a, b, gear: spec ? spec.gear : null, open: !spec, label: spec ? spec.label : '' });
    }
  }
  return gates;
}

function emptyGrid() {
  const grid = [];
  for (let y = 0; y < ROWS; y++) {
    const row = new Array(COLS).fill('#');
    grid.push(row);
  }
  return grid;
}

/** Carve an L-shaped open path from (x0,y0) to (x1,y1) through the grid. */
function carve(grid, x0, y0, x1, y1) {
  let x = x0;
  let y = y0;
  const stepX = x1 > x ? 1 : -1;
  while (x !== x1) {
    grid[y][x] = '.';
    x += stepX;
  }
  const stepY = y1 > y ? 1 : -1;
  while (y !== y1) {
    grid[y][x] = '.';
    y += stepY;
  }
  grid[y][x] = '.';
}

/** Scatter rock and pine inside one region, keeping its gates and centre clear. */
function scatterInterior(grid, rect, rng, density, reserved = []) {
  const blobs = rng.int(9, 13) + density;
  for (let i = 0; i < blobs; i++) {
    const bx = rect.x0 + rng.int(1, rect.w - 2);
    const by = rect.y0 + rng.int(1, rect.h - 2);
    const kind = rng.next() < 0.55 ? '#' : 'T';
    const size = rng.int(1, 3);
    for (let j = 0; j < size; j++) {
      const x = bx + rng.int(-1, 1);
      const y = by + rng.int(-1, 1);
      if (x > rect.x0 && x < rect.x0 + rect.w - 1 && y > rect.y0 && y < rect.y0 + rect.h - 1) {
        if (reserved.some((p) => p.x === x && p.y === y)) continue;
        grid[y][x] = kind;
      }
    }
  }
}

/** A random open floor tile inside a region, avoiding a set of reserved spots. */
function openTile(grid, rect, rng, reserved) {
  for (let tries = 0; tries < 200; tries++) {
    const x = rect.x0 + rng.int(1, rect.w - 2);
    const y = rect.y0 + rng.int(1, rect.h - 2);
    if (grid[y][x] !== '.') continue;
    if (reserved.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return { x: rect.x0 + 1, y: rect.y0 + 1 };
}

/**
 * Build the whole pass for a seed: the grid, the nine regions, the gates, the
 * gear, the foes, the clue stone and the one quest. Deterministic per seed.
 */
export function generatePass(seed) {
  const rng = makeRng(seed);
  const grid = emptyGrid();
  const questKey = rng.pick(['relic', 'curse', 'beast']);
  const quest = QUESTS[questKey];
  const gates = buildGates(rng);

  // Open every region floor and its gates, then scatter obstacles.
  for (let idx = 0; idx < 9; idx++) {
    const rect = regionRect(idx);
    for (let y = rect.y0; y < rect.y0 + rect.h; y++) {
      for (let x = rect.x0; x < rect.x0 + rect.w; x++) grid[y][x] = '.';
    }
  }
  for (const gate of gates) grid[gate.y][gate.x] = gate.open ? '.' : '+';
  for (let idx = 0; idx < 9; idx++) {
    scatterInterior(grid, regionRect(idx), rng, 0);
  }
  // Keep every gate reachable: carve from each gate to its regions' centres.
  for (const gate of gates) {
    for (const side of [gate.a, gate.b]) {
      const rect = regionRect(side);
      carve(grid, gate.x, gate.y, rect.x0 + Math.floor(rect.w / 2), rect.y0 + Math.floor(rect.h / 2));
    }
  }

  const reserved = [];
  const spawnRect = regionRect(0);
  const spawn = { x: spawnRect.x0 + 2, y: spawnRect.y0 + Math.floor(spawnRect.h / 2) };
  reserved.push(spawn);

  // The clue stone always stands in Region 2, and always tells the truth.
  const clueRect = regionRect(1);
  const clueStone = openTile(grid, clueRect, rng, reserved);
  reserved.push(clueStone);

  // Gear: each piece waits in a region the adventurer can reach before it is needed.
  const gearPlan = [
    { kind: 'sword', region: 0 },
    { kind: 'rope', region: 1 },
    { kind: 'torch', region: 0 },
    { kind: 'ration', region: 1 },
    { kind: 'boots', region: 2 },
    { kind: 'torch', region: 2 },
    { kind: 'lantern', region: 3 },
    { kind: 'ration', region: 3 },
    { kind: 'hammer', region: 4, only: 'curse' },
    { kind: 'torch', region: 4 },
    { kind: 'wolfsbane', region: 5, only: 'beast' },
    { kind: 'cloak', region: 5 },
    { kind: 'ration', region: 5 },
  ];
  const items = [];
  for (const plan of gearPlan) {
    if (plan.only && plan.only !== questKey) continue;
    const rect = regionRect(plan.region);
    const spot = openTile(grid, rect, rng, reserved);
    reserved.push(spot);
    items.push({ x: spot.x, y: spot.y, kind: plan.kind, taken: false });
  }

  // The quest site.
  const targetRect = regionRect(quest.target);
  let questSite;
  if (questKey === 'beast') {
    const spot = openTile(grid, targetRect, rng, reserved);
    reserved.push(spot);
    questSite = { x: spot.x, y: spot.y, kind: 'beast', done: false };
  } else {
    const spot = openTile(grid, targetRect, rng, reserved);
    reserved.push(spot);
    questSite = { x: spot.x, y: spot.y, kind: quest.site, done: false };
  }

  // Ordinary foes: two in each region from 2 to 8, tougher the deeper the pass.
  const enemies = [];
  let nextId = 1;
  const foeKinds = (idx) => {
    if (idx <= 1) return ['mite', 'mite', 'wolf'];
    if (idx <= 3) return ['wolf', 'wolf', 'mite'];
    if (idx <= 5) return ['wolf', 'bandit', 'mite'];
    return ['bandit', 'wolf', 'bandit'];
  };
  for (let idx = 1; idx < 9; idx++) {
    const rect = regionRect(idx);
    const count = idx === quest.target && questKey === 'beast' ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const spot = openTile(grid, rect, rng, reserved);
      reserved.push(spot);
      const kind = rng.pick(foeKinds(idx));
      const def = ENEMIES[kind];
      enemies.push({ id: nextId++, kind, x: spot.x, y: spot.y, hp: def.hp, maxHp: def.hp, cool: 0, alive: true, calm: false });
    }
  }
  // The shrine warden guards the relic; the beast is the quest itself.
  if (questKey === 'relic') {
    const around = [
      { x: questSite.x, y: questSite.y - 1 },
      { x: questSite.x + 1, y: questSite.y },
      { x: questSite.x - 1, y: questSite.y },
      { x: questSite.x, y: questSite.y + 1 },
    ];
    const spot = around.find((p) => grid[p.y] && grid[p.y][p.x] === '.' && !reserved.some((r) => r.x === p.x && r.y === p.y));
    if (spot) {
      enemies.push({ id: nextId++, kind: 'warden', x: spot.x, y: spot.y, hp: ENEMIES.warden.hp, maxHp: ENEMIES.warden.hp, cool: 0, alive: true, calm: false });
    }
  }
  if (questKey === 'beast') {
    enemies.push({ id: nextId++, kind: 'beast', x: questSite.x, y: questSite.y, hp: ENEMIES.beast.hp, maxHp: ENEMIES.beast.hp, cool: 0, alive: true, calm: false, isQuest: true });
  }

  return {
    seed,
    questKey,
    quest,
    grid,
    gates,
    items,
    enemies,
    questSite,
    clueStone,
    spawn,
    regions: REGIONS.map((r, i) => ({ ...r, idx: i, changed: false, visited: i === 0 })),
    visited: new Set([0]),
    changed: new Set(),
  };
}

/**
 * Regenerate one region after the adventurer walks back through it: the old gates
 * are blocked by rockfall, new gates open elsewhere, debris and snow cover the
 * floor, and a fresh foe wanders in. The region stays connected: a path is
 * carved from every new gate to the region's centre.
 */
export function changeRegion(pass, idx) {
  const rng = makeRng((pass.seed ^ 0x9e3779b9 ^ (idx + 1) * 7919) >>> 0);
  const rect = regionRect(idx);
  const grid = pass.grid;
  // Clear the region back to floor, then scatter a new interior.
  for (let y = rect.y0; y < rect.y0 + rect.h; y++) {
    for (let x = rect.x0; x < rect.x0 + rect.w; x++) grid[y][x] = '.';
  }
  // Block every old gate on this region's borders with rockfall, then open new ones.
  const borderGates = pass.gates.filter((g) => g.a === idx || g.b === idx);
  for (const gate of borderGates) {
    grid[gate.y][gate.x] = '#';
  }
  for (const gate of borderGates) {
    const other = gate.a === idx ? gate.b : gate.a;
    const otherRect = regionRect(other);
    // A new gate somewhere else along the same wall.
    if (gate.x === rect.x0 + REGION_W || gate.x === rect.x0 - 1) {
      // Vertical wall: new row.
      const ny = rect.y0 + rng.int(1, REGION_H - 2);
      gate.y = ny;
    } else {
      // Horizontal wall: new column.
      const nx = rect.x0 + rng.int(2, REGION_W - 3);
      gate.x = nx;
    }
    grid[gate.y][gate.x] = gate.open ? '.' : '+';
    // Carve from the new gate into both regions so the pass stays walkable.
    carve(grid, gate.x, gate.y, rect.x0 + Math.floor(rect.w / 2), rect.y0 + Math.floor(rect.h / 2));
    carve(grid, gate.x, gate.y, otherRect.x0 + Math.floor(otherRect.w / 2), otherRect.y0 + Math.floor(otherRect.h / 2));
  }
  scatterInterior(grid, rect, rng, 3, [
    pass.spawn,
    pass.clueStone,
    pass.questSite,
    ...pass.items.filter((it) => !it.taken).map((it) => ({ x: it.x, y: it.y })),
    ...pass.enemies.filter((e) => e.alive).map((e) => ({ x: e.x, y: e.y })),
  ]);
  // Snow and debris mark the change.
  for (let i = 0; i < 14; i++) {
    const x = rect.x0 + rng.int(0, rect.w - 1);
    const y = rect.y0 + rng.int(0, rect.h - 1);
    if (grid[y][x] === '.') grid[y][x] = rng.next() < 0.5 ? '~' : '*';
  }
  // Re-carve the gate paths (the scatter may have covered them).
  for (const gate of borderGates) {
    carve(grid, gate.x, gate.y, rect.x0 + Math.floor(rect.w / 2), rect.y0 + Math.floor(rect.h / 2));
  }
  // A fresh foe wanders in.
  const foeKinds = ['wolf', 'bandit', 'mite'];
  const kind = rng.pick(foeKinds);
  const def = ENEMIES[kind];
  const spot = openTile(grid, rect, rng, []);
  const id = Math.max(0, ...pass.enemies.map((e) => e.id)) + 1;
  pass.enemies.push({ id, kind, x: spot.x, y: spot.y, hp: def.hp, maxHp: def.hp, cool: 0, alive: true, calm: false });
  pass.regions[idx].changed = true;
  pass.changed.add(idx);
}

/** The tile character at (x, y), or '#' outside the map. */
export function tileAt(pass, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return pass.grid[y][x];
}

/** Whether the adventurer can stand on (x, y): floor, snow or debris, never rock, pine or a shut gate. */
export function walkable(pass, x, y) {
  const t = tileAt(pass, x, y);
  return t === '.' || t === '~' || t === '*';
}

/** The live enemy on (x, y), if any. */
export function enemyAt(pass, x, y) {
  return pass.enemies.find((e) => e.alive && e.x === x && e.y === y) ?? null;
}

/** The untaken item on (x, y), if any. */
export function itemAt(pass, x, y) {
  return pass.items.find((it) => !it.taken && it.x === x && it.y === y) ?? null;
}

/** The gate tile at (x, y), if any. */
export function gateAt(pass, x, y) {
  return pass.gates.find((g) => g.x === x && g.y === y) ?? null;
}

/** Gear definition lookup, for the panel and the log. */
export function gearName(kind) {
  return GEAR[kind].name;
}
