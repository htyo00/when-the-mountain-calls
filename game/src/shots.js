// Screenshot scenes behind ?shot=cover|encounter|return|end. Each one plays the
// real rules forward from a fresh run for a fixed seed, steered by a simple
// autopilot (breadth-first paths to the next goal, encounters answered by a
// fixed policy), so the frame is what a short game really looks like and the
// same seed always gives the same frame. No scene is staged by hand.

import { ENEMIES } from './data.js';
import { fightOdds, sneakOdds } from './encounter.js';
import { COLS, ROWS, enemyAt, gateAt, regionAt, walkable } from './pass.js';

/**
 * Cheapest path from (x0,y0) to (x1,y1): a list of steps, or null. A step
 * onto a live foe costs 7 instead of 1 — walking into one opens an encounter
 * the autopilot must answer — so the path walks around a foe when a short
 * detour exists and only goes through one where it bars the only way. A foe
 * calmed by a sneak wakes when stepped on (game.js), so it costs the same.
 */
function bfs(game, x0, y0, x1, y1) {
  const pass = game.pass;
  const key = (x, y) => y * COLS + x;
  const cost = new Map([[key(x0, y0), 0]]);
  const prev = new Map();
  const open = [[0, x0, y0]];
  const canEnter = (x, y) => {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    const gate = gateAt(pass, x, y);
    if (gate && !gate.open) return game.hasGear(gate.gear);
    if (!walkable(pass, x, y)) return false;
    return true;
  };
  while (open.length > 0) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = open.shift();
    if (c !== cost.get(key(x, y))) continue;
    if (x === x1 && y === y1) {
      const path = [];
      let cur = key(x, y);
      while (cur !== key(x0, y0)) {
        const [cx, cy] = prev.get(cur);
        path.unshift([cx, cy]);
        cur = key(cx, cy);
      }
      path.shift();
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const k = key(nx, ny);
      if (!canEnter(nx, ny)) continue;
      const nc = c + (enemyAt(pass, nx, ny) ? 7 : 1);
      if (cost.has(k) && cost.get(k) <= nc) continue;
      cost.set(k, nc);
      prev.set(k, [x, y]);
      open.push([nc, nx, ny]);
    }
  }
  return null;
}

/** The nearest live, non-calm foe to the player. */
function nearestFoe(game) {
  let best = null;
  let bestDist = Infinity;
  for (const foe of game.pass.enemies) {
    if (!foe.alive || foe.calm) continue;
    const d = Math.abs(foe.x - game.player.x) + Math.abs(foe.y - game.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = foe;
    }
  }
  return best;
}

/** One step toward a target tile, moving around nothing on purpose. */
function stepToward(game, tx, ty) {
  const dx = Math.sign(tx - game.player.x);
  const dy = Math.sign(ty - game.player.y);
  const options = Math.abs(tx - game.player.x) > Math.abs(ty - game.player.y)
    ? [[dx, 0], [0, dy], [-dx, 0], [0, -dy]]
    : [[0, dy], [dx, 0], [0, -dy], [-dx, 0]];
  for (const [sx, sy] of options) {
    if (sx === 0 && sy === 0) continue;
    if (game.move(sx, sy)) return true;
  }
  return false;
}

/** Answer an open encounter by policy. `retreats` counts retreats per foe id. */
function answerEncounter(game, policy, retreats) {
  const foe = game.encounter.enemy;
  if (policy === 'reckless') {
    game.choose('F');
    return;
  }
  // No-risk endings first: a torch drives off wolves, mites and the beast,
  // a ration distracts any foe — both end the fight untouched.
  const torchOk = game.items.torch > 0 && (foe.kind === 'wolf' || foe.kind === 'mite' || foe.kind === 'beast');
  if (torchOk) {
    game.choose('U');
    return;
  }
  const fight = fightOdds(game, foe);
  const sneak = sneakOdds(game, foe);
  // A foe woken by stepping on it stands on the way through: sneaking it
  // only puts it back to sleep on the same tile, so fight it, spend an
  // item, or retreat instead — never sneak it again.
  if (game.encounter.woke) {
    if (fight >= sneak) {
      game.choose('F');
      return;
    }
    if (game.items.ration > 0) {
      game.choose('U');
      return;
    }
    const n = retreats.get(foe.id) ?? 0;
    if (n >= 2) {
      game.choose('F');
      return;
    }
    retreats.set(foe.id, n + 1);
    game.choose('R');
    return;
  }
  // A near-certain win or a near-certain quiet slip first. A ration ends any
  // fight untouched. Otherwise take the better of fight and sneak.
  if (fight >= 0.8) {
    game.choose('F');
    return;
  }
  if (sneak >= 0.8) {
    game.choose('S');
    return;
  }
  if (game.items.ration > 0) {
    game.choose('U');
    return;
  }
  if (fight >= sneak) {
    game.choose('F');
    return;
  }
  if (sneak >= 0.55) {
    game.choose('S');
    return;
  }
  const n = retreats.get(foe.id) ?? 0;
  if (n >= 2) {
    game.choose('F');
    return;
  }
  retreats.set(foe.id, n + 1);
  game.choose('R');
}

/** Walk to a goal tile (or beside it), answering encounters on the way.
 * The route is committed once and followed step by step: re-planning on
 * every step against foes that move lets a shadowing foe flip the route
 * back and forth forever. Only a step that turned impassable, or an
 * encounter, drops the route. `stopWhen`, when given, ends the walk early
 * the moment it is true. */
function walkTo(game, tx, ty, policy, retreats, budget, stopWhen = null) {
  let failed = 0;
  let route = null;
  const stepEnterable = (x, y) => {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    const gate = gateAt(game.pass, x, y);
    if (gate && !gate.open && !game.hasGear(gate.gear)) return false;
    if (!walkable(game.pass, x, y)) return false;
    // A foe on the step is enterable: stepping in opens an encounter the
    // autopilot answers, which is how a foe barring the way gets resolved.
    return true;
  };
  for (let i = 0; i < budget; i++) {
    if (game.screen !== 'play') return false;
    if (stopWhen && stopWhen(game)) return true;
    if (game.encounter) {
      answerEncounter(game, policy, retreats);
      route = null;
      continue;
    }
    // Eat before walking on while hurt: a ration heals 5 HP.
    if (game.hp <= 10 && game.items.ration > 0 && game.hp < game.maxHp) game.heal();
    const dist = Math.abs(tx - game.player.x) + Math.abs(ty - game.player.y);
    if (dist <= 1) return true;
    if (!route || route.length === 0 || !stepEnterable(route[0][0], route[0][1])) {
      route = bfs(game, game.player.x, game.player.y, tx, ty);
      if (!route || route.length === 0) {
        // No way through: the way is barred by a foe. Walk into it.
        const foe = nearestFoe(game);
        if (!foe) return false;
        if (Math.abs(foe.x - game.player.x) + Math.abs(foe.y - game.player.y) <= 1) {
          game.move(Math.sign(foe.x - game.player.x), Math.sign(foe.y - game.player.y));
          continue;
        }
        if (!stepToward(game, foe.x, foe.y)) return false;
        continue;
      }
    }
    const [nx, ny] = route.shift();
    if (game.move(nx - game.player.x, ny - game.player.y)) {
      failed = 0;
      continue;
    }
    if (game.encounter) {
      failed = 0;
      route = null;
      continue;
    }
    // A step that went nowhere: drop the route and re-plan.
    route = null;
    failed++;
    if (failed >= 2) {
      failed = 0;
      if (!stepToward(game, tx, ty)) return false;
    }
  }
  return Math.abs(tx - game.player.x) + Math.abs(ty - game.player.y) <= 1;
}

/** Collect every untaken item in the pass, region by region. */
function collectGear(game, policy, retreats) {
  for (const item of game.pass.items) {
    if (item.taken) continue;
    walkTo(game, item.x, item.y, policy, retreats, 120);
    if (game.screen !== 'play') return;
    // Step onto the item itself.
    if (!item.taken && Math.abs(item.x - game.player.x) + Math.abs(item.y - game.player.y) <= 1) {
      game.move(Math.sign(item.x - game.player.x), Math.sign(item.y - game.player.y));
    }
  }
}

/**
 * Stage one screenshot scene on a fresh game. The game is left on the screen
 * the shot shows: play for cover/encounter/return, over for end.
 */
export function stageShot(name, game) {
  game.start();
  const retreats = new Map();
  const careful = 'careful';
  const reckless = 'reckless';

  if (name === 'cover') {
    game.coverShot = true;
    // Pick up the early gear, then read the carved stone: the panel shows the
    // seed, the region, the quest, the true clue and the gear.
    for (const item of game.pass.items) {
      if (item.taken) continue;
      if (regionAt(item.x, item.y) > 1) continue;
      walkTo(game, item.x, item.y, careful, retreats, 120);
      if (game.screen !== 'play') return;
      if (!item.taken) game.move(Math.sign(item.x - game.player.x), Math.sign(item.y - game.player.y));
    }
    const stone = game.pass.clueStone;
    const nearStone = () => Math.abs(stone.x - game.player.x) + Math.abs(stone.y - game.player.y) <= 1;
    walkTo(game, stone.x, stone.y, careful, retreats, 200);
    if (game.screen === 'play' && !nearStone()) walkTo(game, stone.x, stone.y, careful, retreats, 300);
    if (game.screen === 'play' && nearStone()) game.interact();
    // Then press on toward the quest so the cover shows the pass opening up:
    // themed regions, the compass, gear carried, the true clue in the panel.
    if (game.screen === 'play') {
      const site = game.pass.questSite;
      walkTo(game, site.x, site.y, careful, retreats, 260, (g) => g.region >= 4);
      if (game.encounter) answerEncounter(game, careful, retreats);
    }
    return;
  }

  if (name === 'encounter') {
    // Walk at the nearest foe until an ordinary encounter opens.
    for (let i = 0; i < 400 && game.screen === 'play' && !game.encounter; i++) {
      const foe = nearestFoe(game);
      if (!foe) return;
      const dist = Math.abs(foe.x - game.player.x) + Math.abs(foe.y - game.player.y);
      if (dist <= 1) {
        game.move(Math.sign(foe.x - game.player.x), Math.sign(foe.y - game.player.y));
      } else {
        const path = bfs(game, game.player.x, game.player.y, foe.x, foe.y);
        if (path && path.length > 0) {
          const [nx, ny] = path[0];
          game.move(nx - game.player.x, ny - game.player.y);
        } else {
          stepToward(game, foe.x, foe.y);
        }
      }
    }
    return;
  }

  if (name === 'return') {
    // Play the whole run carefully — gear, clue, quest — then walk home until
    // a region the adventurer already crossed comes back changed.
    collectGear(game, careful, retreats);
    if (game.screen !== 'play') return;
    const stone = game.pass.clueStone;
    walkTo(game, stone.x, stone.y, careful, retreats, 200);
    if (game.screen === 'play' && !game.clueFound) game.interact();
    if (game.screen !== 'play') return;
    const site = game.pass.questSite;
    walkTo(game, site.x, site.y, careful, retreats, 400);
    if (game.screen === 'play') game.interact();
    if (game.screen !== 'play') return;
    if (!game.questDone) {
      // The site would not answer: go fight the nearest foe instead, then try again.
      const foe = nearestFoe(game);
      if (foe) {
        walkTo(game, foe.x, foe.y, careful, retreats, 200);
        if (game.encounter) answerEncounter(game, careful, retreats);
      }
      walkTo(game, site.x, site.y, careful, retreats, 400);
      if (game.screen === 'play') game.interact();
    }
    if (!game.questDone || game.screen !== 'play') return;
    // Walk home. The first region crossed again changes behind the player.
    const home = game.pass.spawn;
    walkTo(game, home.x, home.y, careful, retreats, 500, (g) => g.pass.changed.size > 0);
    return;
  }

  if (name === 'end') {
    // A reckless run: no gear, no clue, straight at the quest, always fighting.
    // It ends the way such runs end.
    const site = game.pass.questSite;
    let refused = false;
    for (let i = 0; i < 900 && game.screen === 'play'; i++) {
      if (game.encounter) {
        answerEncounter(game, reckless, retreats);
        continue;
      }
      if (!game.questDone && !refused) {
        const dist = Math.abs(site.x - game.player.x) + Math.abs(site.y - game.player.y);
        if (dist <= 1) {
          const turnsBefore = game.turns;
          game.interact();
          // The site refused (no hammer, the warden, the beast still there):
          // it spent no turn, so asking again would spin forever. From here
          // the run only looks for trouble until it ends.
          if (!game.questDone && game.turns === turnsBefore) refused = true;
          continue;
        }
        // Committed route to the site: re-planning every step against moving
        // foes flips the route back and forth forever.
        const reached = walkTo(game, site.x, site.y, reckless, retreats, 300);
        if (!reached && game.screen === 'play' && !game.encounter) refused = true;
        continue;
      }
      // Quest done and still alive, or the site refused: go looking for
      // trouble instead of home until the run ends. A committed route, not
      // step-by-step chasing: foe and adventurer move at the same speed and
      // would orbit a pillar forever.
      const foe = nearestFoe(game);
      if (!foe) return;
      walkTo(game, foe.x, foe.y, reckless, retreats, 160);
      if (game.screen === 'play' && !game.encounter
        && Math.abs(foe.x - game.player.x) + Math.abs(foe.y - game.player.y) <= 1) {
        game.move(Math.sign(foe.x - game.player.x), Math.sign(foe.y - game.player.y));
      }
    }
  }
}
