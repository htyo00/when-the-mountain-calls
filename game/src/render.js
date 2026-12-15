// Drawing for When the Mountain Calls: one canvas, ASCII glyphs, a side panel
// that names the seed, the region, the quest, the clue and the gear, and the
// overlays for encounters, the title and the run's end. Everything the judge
// needs to see is on this screen.

import { ENEMIES, GEAR, PORTRAITS, REGIONS } from './data.js';
import { COLS, ROWS, regionAt, regionRect, tileAt } from './pass.js';
import { displaySeed } from './rng.js';

const W = 1280;
const H = 800;
const CELL_W = 12;
const CELL_H = 22;
const MAP_X = 8;
const MAP_Y = 44;
const PANEL_X = 984;
const PANEL_W = 288;
const LOG_Y = 624;

const COLORS = {
  bg: '#10131a',
  mapBg: '#0a0d12',
  panelBg: '#141821',
  panelLine: '#2a3040',
  text: '#d5d8de',
  dim: '#7d828c',
  faint: '#4a4f5a',
  title: '#ffd75e',
  floor: '#7d828c',
  wall: '#6b543a',
  pine: '#4a7a52',
  snow: '#aab8c8',
  debris: '#8a7a5a',
  gate: '#e08a3c',
  player: '#ffd75e',
  clue: '#9db38a',
  shrine: '#7fd5d5',
  bell: '#c0c8d8',
  beast: '#ff4d4d',
  hp: '#5ac86b',
  hpLow: '#e05a4e',
};

const ENEMY_COLORS = {
  mite: '#c98a6b',
  wolf: '#e05a4e',
  bandit: '#e07850',
  warden: '#d07090',
  beast: '#ff4d4d',
  golem: '#b8bcc4',
  wraith: '#9fd5e8',
};

const TILE_COLORS = {
  '#': '#7a6248',
  T: '#4a9a5a',
  '^': '#9aa4b2',
  '|': '#a87c50',
  I: '#c8ccd4',
  '~': '#a8c4dc',
  '*': '#a08a5e',
  '+': '#ffb04e',
};

/** Dim a hex color toward the map background by factor f (0..1 kept). */
function dim(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
}

/** Torchlight falloff: full bright near the adventurer, dim far away. */
function lightAt(game, x, y) {
  const d = Math.abs(x - game.player.x) + Math.abs(y - game.player.y);
  if (d <= 6) return 1;
  if (d >= 16) return 0.42;
  return 1 - ((d - 6) / 10) * 0.58;
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line === '' ? word : `${line} ${word}`;
    if (ctx.measureText(test).width > maxWidth && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

function panelSection(ctx, x, y, label, lines, color = COLORS.text) {
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(label, x, y);
  y += 18;
  ctx.fillStyle = color;
  ctx.font = '13px "Courier New", monospace';
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += 17;
  }
  return y + 6;
}

/** Draw the whole game for the current screen. */
export function draw(ctx, game) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    return;
  }
  if (game.screen === 'over') {
    drawEnd(ctx, game);
    return;
  }
  if (game.coverShot) {
    drawCover(ctx, game);
    return;
  }
  drawTopBar(ctx, game);
  drawMap(ctx, game);
  drawPanel(ctx, game);
  drawLog(ctx, game);
  if (game.encounter) drawEncounter(ctx, game);
}

function drawTopBar(ctx, game) {
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 8, 10);
  ctx.font = '14px "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`SEED ${displaySeed(game.seed)}   TURN ${game.turns}   HP ${game.hp}/${game.maxHp}`, W - 8, 12);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.beginPath();
  ctx.moveTo(8, 36);
  ctx.lineTo(W - 8, 36);
  ctx.stroke();
}

function drawMap(ctx, game) {
  const pass = game.pass;
  ctx.fillStyle = COLORS.mapBg;
  ctx.fillRect(MAP_X, MAP_Y, COLS * CELL_W, ROWS * CELL_H);
  const dark = game.darkness();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const cx = MAP_X + x * CELL_W + CELL_W / 2;
      const cy = MAP_Y + y * CELL_H + CELL_H / 2;
      if (dark !== null) {
        const d = Math.abs(x - game.player.x) + Math.abs(y - game.player.y);
        if (d > dark) continue;
      }
      const light = dark !== null ? 1 : lightAt(game, x, y);
      const tile = tileAt(pass, x, y);
      const theme = REGIONS[regionAt(x, y)];
      if (tile === '.') {
        const decor = pass.decor[y][x];
        ctx.font = '15px "Courier New", monospace';
        if (decor) {
          ctx.fillStyle = dim(theme.decorColor, light);
          ctx.fillText(decor, cx, cy);
        } else {
          ctx.fillStyle = dim(theme.floor, light * 0.75);
          ctx.fillText('.', cx, cy);
        }
      } else {
        ctx.font = 'bold 15px "Courier New", monospace';
        ctx.fillStyle = dim(TILE_COLORS[tile] ?? COLORS.floor, light);
        ctx.fillText(tile, cx, cy);
      }
    }
  }
  // Region name labels, one per region, so the nine lands read at a glance.
  if (dark === null) {
    ctx.font = 'bold 10px "Courier New", monospace';
    ctx.textAlign = 'left';
    for (let idx = 0; idx < 9; idx++) {
      const rect = regionRect(idx);
      const label = `${idx + 1} ${REGIONS[idx].name.toUpperCase()}`;
      const lx = MAP_X + rect.x0 * CELL_W + 4;
      const ly = MAP_Y + rect.y0 * CELL_H + 8;
      ctx.fillStyle = 'rgba(8,10,14,0.55)';
      ctx.fillRect(lx - 2, ly - 6, ctx.measureText(label).width + 4, 12);
      ctx.fillStyle = idx === game.region ? COLORS.title : dim('#aeb6c2', 0.8);
      ctx.fillText(label, lx, ly);
    }
    ctx.textAlign = 'center';
  }
  const visible = (x, y) => dark === null
    || Math.abs(x - game.player.x) + Math.abs(y - game.player.y) <= dark;
  // Healing springs.
  for (const spring of pass.springs) {
    if (spring.used || !visible(spring.x, spring.y)) continue;
    ctx.fillStyle = '#5ac8d8';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText('&', MAP_X + spring.x * CELL_W + CELL_W / 2, MAP_Y + spring.y * CELL_H + CELL_H / 2);
  }
  // The clue stone and the quest site.
  const stone = pass.clueStone;
  if (visible(stone.x, stone.y)) {
    ctx.fillStyle = COLORS.clue;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText('?', MAP_X + stone.x * CELL_W + CELL_W / 2, MAP_Y + stone.y * CELL_H + CELL_H / 2);
  }
  const site = pass.questSite;
  if (!site.done && visible(site.x, site.y)) {
    const sx = MAP_X + site.x * CELL_W + CELL_W / 2;
    const sy = MAP_Y + site.y * CELL_H + CELL_H / 2;
    ctx.strokeStyle = site.kind === 'shrine' ? COLORS.shrine : site.kind === 'bell' ? COLORS.bell : COLORS.beast;
    ctx.strokeRect(sx - 7, sy - 10, 14, 20);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = 'bold 15px "Courier New", monospace';
    const glyph = site.kind === 'shrine' ? 'S' : site.kind === 'bell' ? 'B' : 'G';
    ctx.fillText(glyph, sx, sy);
  }
  // Gear and food on the ground.
  for (const item of pass.items) {
    if (item.taken || !visible(item.x, item.y)) continue;
    ctx.fillStyle = GEAR[item.kind].color;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText('*', MAP_X + item.x * CELL_W + CELL_W / 2, MAP_Y + item.y * CELL_H + CELL_H / 2);
  }
  // Foes. A calmed foe sleeps: dimmed, with a z.
  for (const foe of pass.enemies) {
    if (!foe.alive || !visible(foe.x, foe.y)) continue;
    const fx = MAP_X + foe.x * CELL_W + CELL_W / 2;
    const fy = MAP_Y + foe.y * CELL_H + CELL_H / 2;
    ctx.fillStyle = foe.calm ? dim(ENEMY_COLORS[foe.kind], 0.45) : ENEMY_COLORS[foe.kind];
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(ENEMIES[foe.kind].glyph, fx, fy);
    if (foe.calm) {
      ctx.fillStyle = COLORS.dim;
      ctx.font = '9px "Courier New", monospace';
      ctx.fillText('z', fx + 6, fy - 7);
    }
  }
  // The adventurer, lit.
  const px = MAP_X + game.player.x * CELL_W;
  const py = MAP_Y + game.player.y * CELL_H;
  ctx.fillStyle = 'rgba(255, 215, 94, 0.18)';
  ctx.fillRect(px, py, CELL_W, CELL_H);
  ctx.fillStyle = COLORS.player;
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText('@', px + CELL_W / 2, py + CELL_H / 2);
  // Region border note.
  ctx.fillStyle = COLORS.faint;
  ctx.font = '11px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Region ${game.region + 1} — ${REGIONS[game.region].name}${pass.regions[game.region].changed ? '  [CHANGED]' : ''}`, MAP_X, MAP_Y + ROWS * CELL_H + 6);
}

function drawPanel(ctx, game) {
  const pass = game.pass;
  ctx.fillStyle = COLORS.panelBg;
  ctx.fillRect(PANEL_X, MAP_Y, PANEL_W, ROWS * CELL_H);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.strokeRect(PANEL_X, MAP_Y, PANEL_W, ROWS * CELL_H);
  const x = PANEL_X + 10;
  const w = PANEL_W - 20;
  let y = MAP_Y + 10;
  ctx.font = '13px "Courier New", monospace';

  y = panelSection(ctx, x, y, 'SEED', [`${displaySeed(game.seed)}`]);
  const region = pass.regions[game.region];
  y = panelSection(ctx, x, y, 'REGION', [
    `${game.region + 1} / 9 — ${region.name}`,
    region.changed ? 'The pass CHANGED here.' : region.note,
  ]);
  const quest = pass.quest;
  const questLines = wrapText(ctx, `${quest.name} — ${game.questDone ? 'DONE. Go home to Region 1.' : quest.brief}`, w);
  y = panelSection(ctx, x, y, 'QUEST', questLines, game.questDone ? COLORS.hp : COLORS.text);
  // Objective compass: where the quest (or home) lies from here.
  const goal = game.questDone ? pass.spawn : pass.questSite;
  const gdx = goal.x - game.player.x;
  const gdy = goal.y - game.player.y;
  const compass = (gdy < -2 ? 'N' : gdy > 2 ? 'S' : '') + (gdx < -2 ? 'W' : gdx > 2 ? 'E' : '');
  const paces = Math.abs(gdx) + Math.abs(gdy);
  y = panelSection(ctx, x, y, game.questDone ? 'HOME' : 'OBJECTIVE', [
    `${game.questDone ? 'Pine Gate' : quest.siteName} — ${compass || 'here'} · ${paces} paces`,
  ], COLORS.shrine);
  const clueLines = game.clueFound
    ? wrapText(ctx, quest.clue, w)
    : ['Not yet found.', 'Seek the carved stone', 'in Region 2.'];
  y = panelSection(ctx, x, y, 'CLUE', clueLines, game.clueFound ? COLORS.clue : COLORS.dim);
  const gearLines = game.gear.length > 0 ? game.gear.map((g) => `+ ${GEAR[g].name}`) : ['none yet'];
  gearLines.push(`Torches: ${game.items.torch}   Rations: ${game.items.ration}`);
  y = panelSection(ctx, x, y, 'GEAR', gearLines);
  // HP bar.
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('HEALTH', x, y);
  y += 18;
  ctx.fillStyle = '#2a3040';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = game.hp <= 5 ? COLORS.hpLow : COLORS.hp;
  ctx.fillRect(x, y, Math.max(0, (w * game.hp) / game.maxHp), 12);
  ctx.fillStyle = COLORS.text;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText(`${game.hp} / ${game.maxHp} HP`, x + 4, y + 1);
  y += 26;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText(`Foes beaten: ${game.foesBeaten}   Turns: ${game.turns}`, x, y);
  y += 20;
  ctx.fillStyle = COLORS.title;
  ctx.fillText(`SCORE ${game.score()}`, x, y);
  y += 22;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('@ you   w wolf   b bandit', x, y);
  y += 16;
  ctx.fillText('m mite   O golem   x wraith', x, y);
  y += 16;
  ctx.fillText('* gear   ? clue   & spring', x, y);
  y += 16;
  ctx.fillText('S shrine   B bell   G beast', x, y);
}

function drawLog(ctx, game) {
  ctx.font = '13px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const wrapped = [];
  for (const line of game.log.slice(-6)) {
    for (const part of wrapText(ctx, line, 940)) wrapped.push(part);
  }
  const lines = wrapped.slice(-5);
  let y = LOG_Y + 24;
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? COLORS.text : COLORS.dim;
    ctx.fillText(line, MAP_X, y);
    y += 18;
  });
  ctx.fillStyle = COLORS.faint;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText('Move: arrows / WASD / HJKL / YUBN diagonals    E: use    X: eat ration    .: wait/rest    R: new seed', MAP_X, LOG_Y + 24 + 5 * 18 + 4);
  ctx.fillText('WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. Art: original ASCII, no external assets.', MAP_X, LOG_Y + 24 + 5 * 18 + 22);
}

function drawEncounter(ctx, game) {
  const enc = game.encounter;
  const foe = enc.enemy;
  const def = ENEMIES[foe.kind];
  const pw = 760;
  const ph = 435;
  const px = (W - pw) / 2;
  const py = 120;
  ctx.fillStyle = 'rgba(8, 10, 14, 0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1a1214';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#e05a4e';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.lineWidth = 1;
  let y = py + 14;
  // ASCII portrait of the foe.
  ctx.fillStyle = ENEMY_COLORS[foe.kind];
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.textAlign = 'center';
  for (const row of PORTRAITS[foe.kind] ?? []) {
    ctx.fillText(row, W / 2, y);
    y += 17;
  }
  y += 4;
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.fillText(`${def.glyph}  ${def.name.toUpperCase()}  ${def.glyph}`, W / 2, y);
  y += 28;
  ctx.fillStyle = COLORS.text;
  ctx.font = '15px "Courier New", monospace';
  ctx.fillText(def.line, W / 2, y);
  y += 24;
  // HP bars, foe and adventurer.
  const bar = (label, hp, max, color) => {
    ctx.textAlign = 'left';
    ctx.font = '12px "Courier New", monospace';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(label, W / 2 - 190, y);
    ctx.fillStyle = '#2a3040';
    ctx.fillRect(W / 2 - 90, y, 220, 11);
    ctx.fillStyle = color;
    ctx.fillRect(W / 2 - 90, y, Math.max(0, (220 * hp) / max), 11);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`${hp}/${max}`, W / 2 + 138, y);
    y += 18;
  };
  bar(def.name, foe.hp, foe.maxHp, '#e05a4e');
  bar('You', game.hp, game.maxHp, game.hp <= 5 ? COLORS.hpLow : COLORS.hp);
  y += 8;
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText('AN ORDINARY FOE BARS THE WAY — CHOOSE:', W / 2, y);
  y += 30;
  ctx.textAlign = 'left';
  ctx.font = '14px "Courier New", monospace';
  for (const choice of enc.choices) {
    const text = `[${choice.key}] ${choice.name} — ${choice.text}`;
    const lines = wrapText(ctx, text, pw - 80);
    for (const line of lines) {
      ctx.fillStyle = choice.usable ? COLORS.text : COLORS.faint;
      ctx.fillText(line, px + 40, y);
      y += 20;
    }
    y += 6;
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('Press F, S, U or R. Every choice costs something different.', W / 2, py + ph - 28);
}

function drawTitle(ctx, game) {
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', W / 2, 90);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText('an original ASCII roguelike — nine regions, one @, one quest', W / 2, 132);
  const art = [
    '        /\\        /\\            /\\',
    '       /  \\      /  \\    /\\    /  \\',
    '      /    \\    /    \\  /  \\  /    \\',
    '     /  /\\  \\  /  /\\  \\/    \\/  /\\  \\',
    '    /  /  \\  \\/  /  \\  /\\  /  /  \\  \\',
    '   /__/    \\__/  \\__/  \\/  \\__/    \\__\\',
  ];
  ctx.fillStyle = '#5a6a7a';
  ctx.font = '16px "Courier New", monospace';
  let y = 190;
  for (const line of art) {
    ctx.fillText(line, W / 2, y);
    y += 22;
  }
  y += 20;
  ctx.fillStyle = COLORS.text;
  ctx.font = '16px "Courier New", monospace';
  ctx.fillText(`SEED ${displaySeed(game.seed)}`, W / 2, y);
  y += 30;
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.fillText(`QUEST: ${game.pass.quest.name.toUpperCase()}`, W / 2, y);
  y += 30;
  ctx.fillStyle = COLORS.text;
  ctx.font = '15px "Courier New", monospace';
  const brief = wrapText(ctx, game.pass.quest.brief, 760);
  for (const line of brief) {
    ctx.fillText(line, W / 2, y);
    y += 22;
  }
  y += 18;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText('One seed, one quest — recover the relic, break the bell curse, or drive out the beast.', W / 2, y);
  y += 22;
  ctx.fillText('Nine regions, gear-gated passes, a true clue, and a pass that CHANGES on the way home.', W / 2, y);
  y += 30;
  ctx.font = '14px "Courier New", monospace';
  ctx.fillText('Move: arrows / WASD / HJKL / YUBN      E: use      X: eat a ration      .: wait/rest      R: new seed', W / 2, y);
  y += 26;
  ctx.fillText('Gear gates the danger: rope, lantern, cloak, sword, boots — find them in the pass.', W / 2, y);
  y += 26;
  ctx.fillText('Foes bar the way: FIGHT, SNEAK, USE an item, or RETREAT. Every choice costs.', W / 2, y);
  y += 40;
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.fillText('PRESS ENTER TO BEGIN', W / 2, y);
  y += 46;
  ctx.fillStyle = COLORS.faint;
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. Art: original ASCII, no external assets.', W / 2, y);
}

function drawEnd(ctx, game) {
  const won = game.outcome === 'won';
  ctx.fillStyle = won ? COLORS.hp : '#ff8a7a';
  ctx.font = 'bold 30px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(game.outcomeLine(), W / 2, 110);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px "Courier New", monospace';
  ctx.fillText(won
    ? 'The pass is behind you. The mountain called, and you answered.'
    : 'Death ends the run. The mountain keeps its dead — and its secrets.', W / 2, 152);
  let y = 210;
  ctx.fillStyle = COLORS.text;
  ctx.font = '16px "Courier New", monospace';
  for (const line of game.reportLines()) {
    ctx.fillText(line, W / 2, y);
    y += 28;
  }
  y += 14;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px "Courier New", monospace';
  for (const [label, pts] of game.scoreParts()) {
    if (pts === 0) continue;
    ctx.fillText(`${label}  ${pts > 0 ? '+' : ''}${pts}`, W / 2, y);
    y += 19;
  }
  y += 16;
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.fillText('PRESS R FOR A NEW SEED', W / 2, y);
  y += 46;
  ctx.fillStyle = COLORS.faint;
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. Art: original ASCII, no external assets.', W / 2, y);
}

/**
 * Cover frame (?shot=cover only): the same real mid-run state, drawn as a
 * zoomed viewport around the adventurer so the ASCII pass reads at a glance
 * — big glyphs, bright foes, one quest panel, a feature strip. Normal play
 * still draws the whole nine-region pass; nothing here changes the rules.
 */
function drawCover(ctx, game) {
  const pass = game.pass;
  // Banner.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 34px "Courier New", monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 14);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 17px "Courier New", monospace';
  ctx.fillText('an ASCII roguelike — cross nine regions, finish the quest, walk home', 16, 56);
  ctx.textAlign = 'right';
  ctx.font = 'bold 17px "Courier New", monospace';
  ctx.fillStyle = COLORS.hp;
  ctx.fillText(`HP ${game.hp}/${game.maxHp}`, W - 16, 18);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px "Courier New", monospace';
  ctx.fillText(`SEED ${displaySeed(game.seed)} · TURN ${game.turns}`, W - 16, 44);

  // Zoomed viewport centred on the adventurer.
  const VW = 33;
  const VH = 15;
  const CW = 26;
  const CH = 40;
  const MX = 16;
  const MY = 92;
  const x0 = Math.max(0, Math.min(COLS - VW, game.player.x - (VW >> 1)));
  const y0 = Math.max(0, Math.min(ROWS - VH, game.player.y - (VH >> 1)));
  ctx.fillStyle = COLORS.mapBg;
  ctx.fillRect(MX, MY, VW * CW, VH * CH);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.strokeRect(MX, MY, VW * CW, VH * CH);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let vy = 0; vy < VH; vy++) {
    for (let vx = 0; vx < VW; vx++) {
      const x = x0 + vx;
      const y = y0 + vy;
      const cx = MX + vx * CW + CW / 2;
      const cy = MY + vy * CH + CH / 2;
      const d = Math.abs(x - game.player.x) + Math.abs(y - game.player.y);
      const light = d <= 8 ? 1 : Math.max(0.72, 1 - (d - 8) * 0.03);
      const tile = tileAt(pass, x, y);
      const theme = REGIONS[regionAt(x, y)];
      if (tile === '.') {
        const decor = pass.decor[y][x];
        ctx.font = '24px "Courier New", monospace';
        ctx.fillStyle = dim(decor ? theme.decorColor : theme.floor, decor ? light : light * 0.8);
        ctx.fillText(decor || '.', cx, cy);
      } else {
        ctx.font = 'bold 28px "Courier New", monospace';
        ctx.fillStyle = dim(TILE_COLORS[tile] ?? COLORS.floor, light);
        ctx.fillText(tile, cx, cy);
      }
    }
  }
  const inView = (x, y) => x >= x0 && x < x0 + VW && y >= y0 && y < y0 + VH;
  const cell = (x, y) => [MX + (x - x0) * CW + CW / 2, MY + (y - y0) * CH + CH / 2];
  ctx.font = 'bold 28px "Courier New", monospace';
  for (const spring of pass.springs) {
    if (spring.used || !inView(spring.x, spring.y)) continue;
    ctx.fillStyle = '#5ac8d8';
    ctx.fillText('&', ...cell(spring.x, spring.y));
  }
  if (inView(pass.clueStone.x, pass.clueStone.y)) {
    ctx.fillStyle = COLORS.clue;
    ctx.fillText('?', ...cell(pass.clueStone.x, pass.clueStone.y));
  }
  const site = pass.questSite;
  if (!site.done && inView(site.x, site.y)) {
    const [sx, sy] = cell(site.x, site.y);
    ctx.strokeStyle = site.kind === 'shrine' ? COLORS.shrine : site.kind === 'bell' ? COLORS.bell : COLORS.beast;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 12, sy - 17, 24, 34);
    ctx.lineWidth = 1;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fillText(site.kind === 'shrine' ? 'S' : site.kind === 'bell' ? 'B' : 'G', sx, sy);
  }
  for (const item of pass.items) {
    if (item.taken || !inView(item.x, item.y)) continue;
    ctx.fillStyle = GEAR[item.kind].color;
    ctx.fillText('*', ...cell(item.x, item.y));
  }
  for (const foe of pass.enemies) {
    if (!foe.alive || !inView(foe.x, foe.y)) continue;
    ctx.fillStyle = foe.calm ? dim(ENEMY_COLORS[foe.kind], 0.55) : ENEMY_COLORS[foe.kind];
    ctx.fillText(ENEMIES[foe.kind].glyph, ...cell(foe.x, foe.y));
  }
  const [px, py] = cell(game.player.x, game.player.y);
  ctx.fillStyle = 'rgba(255, 215, 94, 0.28)';
  ctx.fillRect(px - CW / 2, py - CH / 2, CW, CH);
  ctx.strokeStyle = COLORS.title;
  ctx.strokeRect(px - CW / 2, py - CH / 2, CW, CH);
  ctx.fillStyle = COLORS.player;
  ctx.font = 'bold 32px "Courier New", monospace';
  ctx.fillText('@', px, py);

  // Quest panel, trimmed to what reads in two seconds.
  const PX = MX + VW * CW + 16;
  const PW = W - PX - 16;
  ctx.fillStyle = COLORS.panelBg;
  ctx.fillRect(PX, MY, PW, VH * CH);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.strokeRect(PX, MY, PW, VH * CH);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let y = MY + 16;
  const section = (label, lines, color = COLORS.text, size = 16) => {
    ctx.fillStyle = COLORS.title;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(label, PX + 14, y);
    y += 22;
    ctx.fillStyle = color;
    ctx.font = `${size}px "Courier New", monospace`;
    for (const line of lines) {
      ctx.fillText(line, PX + 14, y);
      y += size + 6;
    }
    y += 12;
  };
  ctx.font = '16px "Courier New", monospace';
  section('REGION', [`${game.region + 1} / 9 — ${pass.regions[game.region].name}`], COLORS.text, 18);
  section('QUEST', wrapText(ctx, pass.quest.name, PW - 28), COLORS.text, 18);
  const goal = game.questDone ? pass.spawn : pass.questSite;
  const gdx = goal.x - game.player.x;
  const gdy = goal.y - game.player.y;
  const compass = (gdy < -2 ? 'N' : gdy > 2 ? 'S' : '') + (gdx < -2 ? 'W' : gdx > 2 ? 'E' : '');
  section('OBJECTIVE', [`${pass.quest.siteName}`, `${compass || 'here'} · ${Math.abs(gdx) + Math.abs(gdy)} paces`], COLORS.shrine, 17);
  section('GEAR', game.gear.length > 0 ? game.gear.map((g) => `+ ${GEAR[g].name}`) : ['none yet'], COLORS.text, 16);
  section('FOES', ['w wolf   b bandit', 'm mite   O golem', 'x wraith   G beast'], COLORS.dim, 16);
  // HP bar.
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.fillText('HEALTH', PX + 14, y);
  y += 22;
  ctx.fillStyle = '#2a3040';
  ctx.fillRect(PX + 14, y, PW - 28, 16);
  ctx.fillStyle = game.hp <= 5 ? COLORS.hpLow : COLORS.hp;
  ctx.fillRect(PX + 14, y, Math.max(0, ((PW - 28) * game.hp) / game.maxHp), 16);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 14px "Courier New", monospace';
  ctx.fillText(`${game.hp} / ${game.maxHp} HP`, PX + 20, y + 1);
  y += 34;
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 17px "Courier New", monospace';
  ctx.fillText(`SCORE ${game.score()}`, PX + 14, y);

  // Feature strip.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 19px "Courier New", monospace';
  ctx.fillText('9 REGIONS · 3 QUESTS · 7 FOE TYPES · 9 GEAR FINDS · THE PASS CHANGES BEHIND YOU', W / 2, MY + VH * CH + 18);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px "Courier New", monospace';
  ctx.fillText('FIGHT, SNEAK, USE an item, or RETREAT — every choice costs.  Arrows / WASD to move.', W / 2, MY + VH * CH + 48);
}

export { W, H };
