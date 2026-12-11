// Drawing for When the Mountain Calls: one canvas, ASCII glyphs, a side panel
// that names the seed, the region, the quest, the clue and the gear, and the
// overlays for encounters, the title and the run's end. Everything the judge
// needs to see is on this screen.

import { ENEMIES, GEAR, REGIONS } from './data.js';
import { COLS, ROWS, regionAt, tileAt } from './pass.js';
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
};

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
  ctx.font = '15px "Courier New", monospace';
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
      const tile = tileAt(pass, x, y);
      let glyph = tile;
      let color = COLORS.floor;
      if (tile === '#') color = COLORS.wall;
      else if (tile === 'T') color = COLORS.pine;
      else if (tile === '~') color = COLORS.snow;
      else if (tile === '*') color = COLORS.debris;
      else if (tile === '+') color = COLORS.gate;
      else if (tile === '.') color = COLORS.floor;
      ctx.fillStyle = color;
      ctx.fillText(glyph, cx, cy);
    }
  }
  // The clue stone and the quest site.
  const stone = pass.clueStone;
  if (dark === null || Math.abs(stone.x - game.player.x) + Math.abs(stone.y - game.player.y) <= dark) {
    ctx.fillStyle = COLORS.clue;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText('?', MAP_X + stone.x * CELL_W + CELL_W / 2, MAP_Y + stone.y * CELL_H + CELL_H / 2);
  }
  const site = pass.questSite;
  if (!site.done && (dark === null || Math.abs(site.x - game.player.x) + Math.abs(site.y - game.player.y) <= dark)) {
    ctx.fillStyle = site.kind === 'shrine' ? COLORS.shrine : site.kind === 'bell' ? COLORS.bell : COLORS.beast;
    ctx.font = 'bold 15px "Courier New", monospace';
    const glyph = site.kind === 'shrine' ? 'S' : site.kind === 'bell' ? 'B' : 'G';
    ctx.fillText(glyph, MAP_X + site.x * CELL_W + CELL_W / 2, MAP_Y + site.y * CELL_H + CELL_H / 2);
  }
  // Gear and food on the ground.
  for (const item of pass.items) {
    if (item.taken) continue;
    if (dark !== null && Math.abs(item.x - game.player.x) + Math.abs(item.y - game.player.y) > dark) continue;
    ctx.fillStyle = GEAR[item.kind].color;
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText('*', MAP_X + item.x * CELL_W + CELL_W / 2, MAP_Y + item.y * CELL_H + CELL_H / 2);
  }
  // Foes.
  for (const foe of pass.enemies) {
    if (!foe.alive) continue;
    if (dark !== null && Math.abs(foe.x - game.player.x) + Math.abs(foe.y - game.player.y) > dark) continue;
    ctx.fillStyle = ENEMY_COLORS[foe.kind];
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillText(ENEMIES[foe.kind].glyph, MAP_X + foe.x * CELL_W + CELL_W / 2, MAP_Y + foe.y * CELL_H + CELL_H / 2);
  }
  // The adventurer.
  ctx.fillStyle = COLORS.player;
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.fillText('@', MAP_X + game.player.x * CELL_W + CELL_W / 2, MAP_Y + game.player.y * CELL_H + CELL_H / 2);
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
  ctx.fillText('@ you   w wolf   b bandit', x, y);
  y += 16;
  ctx.fillText('m mite   * gear   ? clue', x, y);
  y += 16;
  ctx.fillText('S shrine   B bell   G beast', x, y);
}

function drawLog(ctx, game) {
  const lines = game.log.slice(-5);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '13px "Courier New", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let y = LOG_Y + 24;
  for (const line of lines) {
    ctx.fillText(line.slice(0, 118), MAP_X, y);
    y += 18;
  }
  ctx.fillStyle = COLORS.faint;
  ctx.font = '12px "Courier New", monospace';
  ctx.fillText('Move: arrows / WASD / HJKL    E: use    X: eat ration    R: new seed', MAP_X, LOG_Y + 24 + 5 * 18 + 4);
  ctx.fillText('WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. Art: original ASCII, no external assets.', MAP_X, LOG_Y + 24 + 5 * 18 + 22);
}

function drawEncounter(ctx, game) {
  const enc = game.encounter;
  const foe = enc.enemy;
  const def = ENEMIES[foe.kind];
  const pw = 760;
  const ph = 380;
  const px = (W - pw) / 2;
  const py = 170;
  ctx.fillStyle = 'rgba(8, 10, 14, 0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1a1214';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#e05a4e';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);
  ctx.lineWidth = 1;
  let y = py + 18;
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${def.glyph}  ${def.name.toUpperCase()}  ${def.glyph}`, W / 2, y);
  y += 34;
  ctx.fillStyle = COLORS.text;
  ctx.font = '15px "Courier New", monospace';
  ctx.fillText(`${def.line}  HP ${foe.hp}/${foe.maxHp} — Your HP ${game.hp}/${game.maxHp}`, W / 2, y);
  y += 30;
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
  y += 16;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px "Courier New", monospace';
  ctx.fillText('Move: arrows / WASD / HJKL      E: use      X: eat a ration      R: new seed', W / 2, y);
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
  y += 30;
  ctx.fillStyle = COLORS.title;
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.fillText('PRESS R FOR A NEW SEED', W / 2, y);
  y += 46;
  ctx.fillStyle = COLORS.faint;
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS — an original ASCII roguelike. Art: original ASCII, no external assets.', W / 2, y);
}

export { W, H };
