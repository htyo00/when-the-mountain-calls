// The game itself: one adventurer, keyboard turns, the quest, and the run's
// outcome. The pass is generated from the seed; every choice the player makes
// is a turn, and after each turn the foes of the pass take theirs.

import { ENEMIES, GEAR, REGIONS } from './data.js';
import { encounterChoices, resolveEncounter } from './encounter.js';
import { changeRegion, enemyAt, gateAt, generatePass, itemAt, regionAt, springAt, tileAt, walkable } from './pass.js';
import { displaySeed, hashSeed, makeRng } from './rng.js';

const MAX_HP = 20;

/** A fresh run for a seed. */
export class Game {
  constructor(seed) {
    this.seed = hashSeed(seed);
    this.pass = generatePass(this.seed);
    // A second stream for encounter rolls, so play never disturbs generation.
    this.rng = makeRng((this.seed ^ 0x51ab3f) >>> 0);
    this.player = { x: this.pass.spawn.x, y: this.pass.spawn.y };
    this.hp = MAX_HP;
    this.maxHp = MAX_HP;
    this.gear = [];
    this.items = { torch: 0, ration: 0 };
    this.turns = 0;
    this.foesBeaten = 0;
    this.clueFound = false;
    this.questDone = false;
    this.beastDriven = false;
    this.relicTaken = false;
    this.bellRung = false;
    this.region = 0;
    this.screen = 'title';
    this.outcome = null;
    this.deathCause = '';
    this.encounter = null;
    this.log = [];
    this.coldTimer = 0;
    this.restStreak = 0;
    this.springsUsed = 0;
    this.say(`Seed ${displaySeed(this.seed)} — ${this.pass.quest.name}.`);
    this.say('The mountain calls. Reach the quest, then walk home to the Pine Gate.');
  }

  /** A log line, newest last, kept short. */
  say(text) {
    this.log.push(text);
    if (this.log.length > 40) this.log.shift();
  }

  hasGear(kind) {
    return this.gear.includes(kind);
  }

  /** The region the player stands in, 0-based. */
  regionOf(x, y) {
    return regionAt(x, y);
  }

  /** Darkness radius in Lantern Deep without a lantern; null when the way is lit. */
  darkness() {
    if (this.region === 5 && !this.hasGear('lantern')) return 4;
    return null;
  }

  start() {
    if (this.screen === 'title') {
      this.screen = 'play';
      this.say('You step onto the trail. Arrows or WASD to move, E to use, X to eat.');
    }
  }

  /** Lose HP; death ends the run with its outcome shown. */
  hurt(amount, cause) {
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.outcome = 'dead';
      this.deathCause = cause;
      this.screen = 'over';
      this.say(`You fall to ${cause}. The mountain keeps you.`);
    }
  }

  /** Try to step (dx, dy). Returns true when a turn was spent. */
  move(dx, dy) {
    if (this.screen !== 'play' || this.encounter) return false;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    const foe = enemyAt(this.pass, nx, ny);
    if (foe) {
      // A foe asleep on the trail wakes when stepped on — a sneak past it
      // buys one quiet passage, never a permanent wall on a narrow gate.
      const woke = foe.calm;
      if (woke) {
        foe.calm = false;
        this.say(`You wake the sleeping ${ENEMIES[foe.kind].name}!`);
      }
      this.openEncounter(foe, woke);
      return false;
    }
    const gate = gateAt(this.pass, nx, ny);
    if (gate && !gate.open) {
      if (this.hasGear(gate.gear)) {
        gate.open = true;
        this.pass.grid[ny][nx] = '.';
        this.say(`You open ${gate.label} with the ${GEAR[gate.gear].name}.`);
        return this.stepTo(nx, ny);
      }
      this.say(`Shut fast: ${gate.label} needs the ${GEAR[gate.gear].name}.`);
      return false;
    }
    if (!walkable(this.pass, nx, ny)) {
      if (this.darkness() !== null) this.say('Too dark to see where to step. A lantern would help.');
      return false;
    }
    return this.stepTo(nx, ny);
  }

  /** The step itself: move, pick up, cold, region change, foes, win. */
  stepTo(nx, ny) {
    this.player.x = nx;
    this.player.y = ny;
    this.turns++;
    this.restStreak = 0;
    const item = itemAt(this.pass, nx, ny);
    if (item) this.pickUp(item);
    const spring = springAt(this.pass, nx, ny);
    if (spring) {
      spring.used = true;
      this.springsUsed++;
      const healed = Math.min(6, this.maxHp - this.hp);
      this.hp += healed;
      this.say(healed > 0 ? `A clear spring bubbles here. You drink deep (+${healed} HP).` : 'A clear spring bubbles here. You drink, already whole.');
    }
    const region = this.regionOf(nx, ny);
    if (region !== this.region) this.enterRegion(region);
    if (this.region === 7 && !this.hasGear('cloak')) {
      this.coldTimer++;
      if (this.coldTimer % 3 === 0) {
        this.say('The cold bites through you (-1 HP). A warm cloak would help.');
        this.hurt(1, 'the cold of the Frost Shelf');
        if (this.screen === 'over') return true;
      }
    }
    this.enemiesAct();
    this.checkWin();
    return true;
  }

  pickUp(item) {
    item.taken = true;
    if (item.kind === 'torch') {
      this.items.torch++;
      this.say('Found: a Torch. It drives off wolves and mites.');
    } else if (item.kind === 'ration') {
      this.items.ration++;
      this.say('Found: a Ration. Toss it to distract a foe, or eat it (X) to heal 5 HP.');
    } else {
      this.gear.push(item.kind);
      this.say(`Found: ${GEAR[item.kind].name} — ${GEAR[item.kind].opens}.`);
    }
  }

  /** Walking into a region: the first visit is noted; a return after the quest is done finds it changed. */
  enterRegion(idx) {
    this.region = idx;
    if (!this.pass.visited.has(idx)) {
      this.pass.visited.add(idx);
      this.pass.regions[idx].visited = true;
      this.say(`Region ${idx + 1} — ${REGIONS[idx].name}.`);
      return;
    }
    if (this.questDone && !this.pass.changed.has(idx)) {
      changeRegion(this.pass, idx, this.player);
      this.say(`The pass has CHANGED behind you — Region ${idx + 1} is not as you left it.`);
    }
  }

  /** Every live foe takes a step toward the adventurer when close enough. */
  enemiesAct() {
    for (const foe of this.pass.enemies) {
      if (!foe.alive || foe.calm) continue;
      if (foe.cool > 0) foe.cool--;
      const def = ENEMIES[foe.kind];
      // A golem is slow: it stirs only every second turn.
      if (def.slow) {
        foe.stirs = !foe.stirs;
        if (!foe.stirs) continue;
      }
      const dist = Math.abs(foe.x - this.player.x) + Math.abs(foe.y - this.player.y);
      if (dist > 6 || dist === 0) continue;
      const dx = Math.sign(this.player.x - foe.x);
      const dy = Math.sign(this.player.y - foe.y);
      const steps = Math.abs(this.player.x - foe.x) > Math.abs(this.player.y - foe.y)
        ? [[dx, 0], [0, dy]]
        : [[0, dy], [dx, 0]];
      for (const [sx, sy] of steps) {
        const tx = foe.x + sx;
        const ty = foe.y + sy;
        if (tx === this.player.x && ty === this.player.y) {
          if (foe.cool === 0 && this.screen === 'play' && !this.encounter) this.openEncounter(foe);
          break;
        }
        // A wraith drifts through rock and timber, but never through the
        // walls between regions or a shut gate.
        const drifts = def.drifts && regionAt(tx, ty) === regionAt(foe.x, foe.y)
          && tileAt(this.pass, tx, ty) !== '+';
        if ((walkable(this.pass, tx, ty) || drifts) && !enemyAt(this.pass, tx, ty)) {
          foe.x = tx;
          foe.y = ty;
          break;
        }
      }
    }
  }

  /** An ordinary encounter opens: the game waits for a real choice. */
  openEncounter(foe, woke = false) {
    const def = ENEMIES[foe.kind];
    this.encounter = { enemy: foe, choices: encounterChoices(this, foe), woke };
    this.say(`${def.line}`);
  }

  /** Answer an open encounter with F, S, U or R. */
  choose(key) {
    if (!this.encounter) return;
    const foe = this.encounter.enemy;
    const result = resolveEncounter(this, foe, key);
    if (!result.over) {
      this.say(result.text);
      return;
    }
    this.say(result.text);
    if (result.damage) this.hurt(result.damage, `the ${ENEMIES[foe.kind].name}`);
    if (this.screen === 'over') {
      this.encounter = null;
      return;
    }
    if (result.sneakThrough) this.sneakThrough(foe);
    if (result.pushBack) this.pushBackFrom(foe);
    if (result.retreat) {
      this.retreatFrom(foe);
      this.turns += 2;
      this.enemiesAct();
      this.enemiesAct();
    } else {
      this.turns++;
      foe.cool = 5;
      this.enemiesAct();
    }
    // Driving the Grey Beast off is the beast quest: the run's quest is done
    // the moment it flees, wherever the fight happened.
    if (this.beastDriven && !this.questDone) {
      this.pass.questSite.done = true;
      this.questDone = true;
      this.say('The Grey Beast is driven from its den. Now walk home to the Pine Gate.');
    }
    this.encounter = null;
    this.checkWin();
  }

  /** A successful sneak: the foe steps aside asleep and the way is yours. */
  sneakThrough(foe) {
    const px = this.player.x;
    const py = this.player.y;
    this.player.x = foe.x;
    this.player.y = foe.y;
    // The foe settles on the tile you came from, or any open tile beside it.
    const spots = [[px, py], [foe.x + 1, foe.y], [foe.x - 1, foe.y], [foe.x, foe.y + 1], [foe.x, foe.y - 1]];
    for (const [sx, sy] of spots) {
      if (walkable(this.pass, sx, sy) && !enemyAt(this.pass, sx, sy)
        && !(sx === this.player.x && sy === this.player.y)) {
        foe.x = sx;
        foe.y = sy;
        break;
      }
    }
    this.region = this.regionOf(this.player.x, this.player.y);
    const item = itemAt(this.pass, this.player.x, this.player.y);
    if (item) this.pickUp(item);
  }

  /** Wait a turn. Resting six turns in a row mends 1 HP; foes still act. */
  wait() {
    if (this.screen !== 'play' || this.encounter) return;
    this.turns++;
    this.restStreak++;
    if (this.restStreak >= 6 && this.hp < this.maxHp) {
      this.restStreak = 0;
      this.hp++;
      this.say('You rest a while, breathing slow (+1 HP).');
    } else {
      this.say('You wait, listening to the mountain.');
    }
    this.enemiesAct();
  }

  /** One step away from a foe, when the ground allows. */
  pushBackFrom(foe) {
    const dx = Math.sign(this.player.x - foe.x);
    const dy = Math.sign(this.player.y - foe.y);
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    if (walkable(this.pass, nx, ny) && !enemyAt(this.pass, nx, ny)) {
      this.player.x = nx;
      this.player.y = ny;
    }
  }

  /** Two steps back from a foe, the way the adventurer came. */
  retreatFrom(foe) {
    for (let i = 0; i < 2; i++) {
      const dx = Math.sign(this.player.x - foe.x);
      const dy = Math.sign(this.player.y - foe.y);
      const nx = this.player.x + dx;
      const ny = this.player.y + dy;
      if (walkable(this.pass, nx, ny) && !enemyAt(this.pass, nx, ny)) {
        this.player.x = nx;
        this.player.y = ny;
      } else break;
    }
    this.region = this.regionOf(this.player.x, this.player.y);
  }

  /** Use what is at hand: the clue stone, the quest site, or nothing at all. */
  interact() {
    if (this.screen !== 'play' || this.encounter) return;
    const { x, y } = this.player;
    const near = (tx, ty) => Math.max(Math.abs(tx - x), Math.abs(ty - y)) <= 1;
    // The carved stone: the true clue.
    if (near(this.pass.clueStone.x, this.pass.clueStone.y)) {
      this.clueFound = true;
      this.say(`The carved stone reads: "${this.pass.quest.clue}"`);
      this.turns++;
      this.enemiesAct();
      return;
    }
    // The quest site.
    const site = this.pass.questSite;
    if (!site.done && near(site.x, site.y)) {
      if (site.kind === 'shrine') {
        const warden = this.pass.enemies.find((e) => e.alive && !e.calm && e.kind === 'warden' && Math.abs(e.x - site.x) + Math.abs(e.y - site.y) <= 2);
        if (warden) {
          this.say('The Shrine Warden steps between you and the relic!');
          this.openEncounter(warden);
          return;
        }
        site.done = true;
        this.relicTaken = true;
        this.questDone = true;
        this.say('You lift the Sun Relic from its shrine. Now walk home to the Pine Gate.');
      } else if (site.kind === 'bell') {
        if (!this.hasGear('hammer')) {
          this.say('The bell is silent. It needs the Silver Hammer to wake.');
          return;
        }
        site.done = true;
        this.bellRung = true;
        this.questDone = true;
        this.say('You ring the Bell of Undoing. The curse breaks like ice. Now walk home.');
      } else if (site.kind === 'beast') {
        if (this.beastDriven) {
          site.done = true;
          this.questDone = true;
          this.say('The den stands empty — the Grey Beast is gone. Now walk home to the Pine Gate.');
        } else {
          const beast = this.pass.enemies.find((e) => e.alive && e.kind === 'beast');
          if (beast) {
            this.say('The Grey Beast rises to guard its den!');
            this.openEncounter(beast);
          } else {
            this.say('The den stands empty — the Grey Beast is gone. Now walk home to the Pine Gate.');
            site.done = true;
            this.questDone = true;
          }
          return;
        }
      }
      this.turns++;
      this.enemiesAct();
      this.checkWin();
      return;
    }
    if (site.done && near(site.x, site.y)) {
      this.say('The quest is done here. Home now — the Pine Gate, Region 1.');
      return;
    }
    this.say('Nothing to use here.');
  }

  /** Eat a ration to heal. */
  heal() {
    if (this.screen !== 'play' || this.encounter) return;
    if (this.items.ration <= 0) {
      this.say('No rations left.');
      return;
    }
    if (this.hp >= this.maxHp) {
      this.say('Already at full health.');
      return;
    }
    this.items.ration--;
    this.hp = Math.min(this.maxHp, this.hp + 5);
    this.say('You eat a ration (+5 HP).');
    this.turns++;
    this.enemiesAct();
  }

  /** The run is won when the quest is done and the adventurer stands at the Pine Gate. */
  checkWin() {
    if (this.questDone && this.region === 0 && this.screen === 'play') {
      this.outcome = 'won';
      this.screen = 'over';
      this.say('You walk out of the pass, the quest done. The mountain lets you go.');
    }
  }

  /** The one-line outcome the end screen reports. */
  outcomeLine() {
    if (this.outcome === 'won') return 'QUEST COMPLETE — YOU CAME HOME';
    return `YOU DIED — ${this.deathCause.toUpperCase()}`;
  }

  /** The run's score, and how it was earned. */
  scoreParts() {
    const parts = [];
    if (this.questDone) parts.push(['Quest done', 500]);
    if (this.outcome === 'won') parts.push(['Came home alive', 300]);
    if (this.clueFound) parts.push(['Clue read and followed', 100]);
    parts.push([`Foes beaten or driven off x${this.foesBeaten}`, this.foesBeaten * 40]);
    parts.push([`Gear carried x${this.gear.length}`, this.gear.length * 25]);
    parts.push([`Regions walked x${this.pass.visited.size}`, this.pass.visited.size * 15]);
    if (this.springsUsed > 0) parts.push([`Springs drunk x${this.springsUsed}`, this.springsUsed * 10]);
    parts.push([`Health kept ${this.hp}/${this.maxHp}`, this.hp * 5]);
    parts.push([`Turns taken ${this.turns}`, -Math.floor(this.turns / 2)]);
    return parts;
  }

  score() {
    return Math.max(0, this.scoreParts().reduce((sum, [, pts]) => sum + pts, 0));
  }

  /** The run report: turns, foes, gear, regions, quest, score. */
  reportLines() {
    const visited = [...this.pass.visited].map((i) => i + 1).sort((a, b) => a - b).join(', ');
    const changed = [...this.pass.changed].map((i) => i + 1).sort((a, b) => a - b);
    return [
      `Seed ${displaySeed(this.seed)} — ${this.pass.quest.name}`,
      `Turns taken: ${this.turns}`,
      `Foes beaten or driven off: ${this.foesBeaten}`,
      `Gear carried: ${this.gear.length > 0 ? this.gear.map((g) => GEAR[g].name).join(', ') : 'none'}`,
      `Regions walked: ${visited}`,
      changed.length > 0 ? `Regions changed on the way back: ${changed.join(', ')}` : 'The pass never changed behind you.',
      this.clueFound ? 'Clue: found and followed — it was true.' : 'Clue: never read.',
      this.questDone ? 'Quest: done.' : 'Quest: left undone.',
      `SCORE: ${this.score()}`,
    ];
  }
}
