// Ordinary encounters: the tactical heart of the game. When a foe of the pass
// bars the way, the game stops and offers a real choice, each option with its
// own cost and its own way of ending: fight, sneak, spend an item, or retreat.
// Nothing here is a boss set piece; the same choice faces the player in every
// ordinary fight of the run.

import { ENEMIES, GEAR } from './data.js';

/**
 * The four choices for an encounter, with the numbers the player sees.
 * `usable` says whether the option can be picked right now; `why` explains a
 * greyed-out one. Chances are shown as percentages, not hidden.
 */
export function encounterChoices(state, enemy) {
  const def = ENEMIES[enemy.kind];
  const has = (kind) => state.gear.includes(kind);
  const torches = state.items.torch;
  const rations = state.items.ration;

  const fightChance = fightOdds(state, enemy);
  const sneakChance = sneakOdds(state, enemy);
  const torchWorks = enemy.kind === 'wolf' || enemy.kind === 'mite' || enemy.kind === 'beast' || enemy.kind === 'wraith';
  const itemOk = torches > 0 ? 'torch' : rations > 0 ? 'ration' : null;
  const itemLine = itemOk === 'torch'
    ? `Torch: drive it off (${torches} left)`
    : itemOk === 'ration'
      ? `Ration: toss food, it eats (${rations} left)`
      : 'Use item: nothing to spend';

  return [
    {
      key: 'F', name: 'FIGHT',
      text: `Steel it out — ${Math.round(fightChance * 100)}% to win${has('sword') ? ' (Iron Sword)' : ' (bare hands)'}. Lose: -${def.dmg[0]}-${def.dmg[1]} HP, pushed back.`,
      usable: true, why: '',
    },
    {
      key: 'S', name: 'SNEAK',
      text: `Slip past — ${Math.round(sneakChance * 100)}% quiet${has('boots') ? ' (Soft Boots)' : ''}. Fail: it strikes first, -${def.dmg[0]}-${def.dmg[1]} HP.`,
      usable: true, why: '',
    },
    {
      key: 'U', name: 'USE ITEM',
      text: itemOk === 'torch' && !torchWorks
        ? 'Torch: bandits are not scared of fire. Ration instead.'
        : itemLine,
      usable: itemOk !== null && !(itemOk === 'torch' && !torchWorks),
      why: itemOk === null ? 'no torch, no ration' : 'torch will not work on this foe',
    },
    {
      key: 'R', name: 'RETREAT',
      text: 'Fall back two steps. Costs 2 turns, and it stays in your way.',
      usable: true, why: '',
    },
  ];
}

/** The chance a fight is won, from the foe and the gear carried. */
export function fightOdds(state, enemy) {
  const def = ENEMIES[enemy.kind];
  let odds = def.fight;
  if (state.gear.includes('sword')) odds += 0.2;
  if (enemy.kind === 'beast') {
    odds += state.gear.includes('wolfsbane') ? 0.45 : -0.1;
  }
  return Math.max(0.05, Math.min(0.95, odds));
}

/** The chance a sneak works, from the foe and the boots. */
export function sneakOdds(state, enemy) {
  const def = ENEMIES[enemy.kind];
  let odds = def.sneak;
  if (state.gear.includes('boots')) odds += 0.25;
  return Math.max(0.05, Math.min(0.95, odds));
}

/**
 * Resolve one choice. Returns { text, over } where `text` is the log line and
 * `over` says the encounter is finished. The caller applies the damage and the
 * movement the result names; this function only decides, using the game's RNG.
 */
export function resolveEncounter(state, enemy, choiceKey) {
  const rng = state.rng;
  const def = ENEMIES[enemy.kind];
  const dmg = () => rng.int(def.dmg[0], def.dmg[1]);

  if (choiceKey === 'F') {
    if (rng.next() < fightOdds(state, enemy)) {
      enemy.alive = false;
      state.foesBeaten++;
      if (enemy.kind === 'beast') state.beastDriven = true;
      return { text: `You beat the ${def.name} — it falls.`, over: true, moved: false };
    }
    const hit = dmg();
    return { text: `The ${def.name} gets the better of you (-${hit} HP). You stagger back.`, over: true, damage: hit, pushBack: true };
  }
  if (choiceKey === 'S') {
    if (rng.next() < sneakOdds(state, enemy)) {
      enemy.calm = true;
      // A successful sneak carries the adventurer through the foe's tile:
      // it steps aside asleep, never a permanent wall on a narrow gate.
      return { text: `You slip past the ${def.name}. It never knew you were there.`, over: true, sneakThrough: true };
    }
    const hit = dmg();
    return { text: `It hears you! The ${def.name} strikes first (-${hit} HP).`, over: true, damage: hit, pushBack: false };
  }
  if (choiceKey === 'U') {
    if (state.items.torch > 0 && (enemy.kind === 'wolf' || enemy.kind === 'mite' || enemy.kind === 'beast' || enemy.kind === 'wraith')) {
      state.items.torch--;
      enemy.alive = false;
      state.foesBeaten++;
      if (enemy.kind === 'beast') state.beastDriven = true;
      return { text: `You raise the torch — the ${def.name} flees from the flame.`, over: true, moved: false };
    }
    if (state.items.ration > 0) {
      state.items.ration--;
      enemy.alive = false;
      state.foesBeaten++;
      if (enemy.kind === 'beast') state.beastDriven = true;
      return { text: `You toss a ration. The ${def.name} eats, and wanders off.`, over: true, moved: false };
    }
    return { text: 'You have nothing to spend.', over: false };
  }
  if (choiceKey === 'R') {
    return { text: `You fall back. The ${def.name} keeps its ground.`, over: true, retreat: true };
  }
  return { text: '', over: false };
}

/** A one-line summary of an encounter for the run report. */
export function foeLine(enemy) {
  const def = ENEMIES[enemy.kind];
  return `${def.name} (${def.glyph})`;
}

export function gearOpens(kind) {
  return GEAR[kind].opens;
}
