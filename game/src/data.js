// The fixed facts of When the Mountain Calls: region names, the foes of the pass,
// the gear, and the three quests one seed can set. Nothing here is random; the
// pass generator picks from these lists with the seed.

// The nine regions, laid out 3 across by 3 down. Index 0 is Region 1.
// Each region has its own terrain theme: floor tint, obstacle glyphs the
// generator scatters, and decor glyphs laid on the floor (walkable texture).
export const REGIONS = [
  { name: 'Pine Gate', note: 'the trailhead', floor: '#8a9a7a', obstacles: ['T', 'T', '#'], decor: [',', ',', "'"], decorColor: '#4a7a52' },
  { name: 'Goat Trail', note: 'switchbacks', floor: '#9a8a72', obstacles: ['#', '#', 'T'], decor: [':', ':', '.'], decorColor: '#7a6a52' },
  { name: 'The Long Stair', note: 'cut steps', floor: '#8d929e', obstacles: ['#', '#', '^'], decor: ['=', '=', '-'], decorColor: '#5f6672' },
  { name: 'Echo Hollow', note: 'a hollow that answers', floor: '#7d8aa0', obstacles: ['#', 'T', '#'], decor: ['o', ':', 'o'], decorColor: '#54657e' },
  { name: 'Chasm Crossing', note: 'a rope bridge', floor: '#a08a68', obstacles: ['^', '#', '^'], decor: ['~', ':', '~'], decorColor: '#6a5a42' },
  { name: 'Lantern Deep', note: 'the dark mine', floor: '#6e6258', obstacles: ['|', '#', '|'], decor: [':', '`', ':'], decorColor: '#4e463e' },
  { name: 'Bell Shrine', note: 'the old bell', floor: '#9aa39a', obstacles: ['I', '#', 'I'], decor: [';', ':', ';'], decorColor: '#66705f' },
  { name: 'Frost Shelf', note: 'the frozen ledge', floor: '#b8c8d8', obstacles: ['^', '#', '^'], decor: ['~', "'", '~'], decorColor: '#7d94a8' },
  { name: 'The Summit', note: 'the high shrine', floor: '#a8aeb8', obstacles: ['^', 'I', '^'], decor: ['`', ':', '`'], decorColor: '#767e8a' },
];

// Ordinary foes of the pass. `glyph` is the ASCII mark on the map.
export const ENEMIES = {
  mite: {
    name: 'Rock Mite', glyph: 'm', hp: 3, dmg: [1, 2],
    line: 'a mite, clicking, blocks the trail.',
    fight: 0.7, sneak: 0.75,
  },
  wolf: {
    name: 'Cave Wolf', glyph: 'w', hp: 6, dmg: [2, 3],
    line: 'a cave wolf bares its teeth.',
    fight: 0.55, sneak: 0.6,
  },
  bandit: {
    name: 'Pass Bandit', glyph: 'b', hp: 9, dmg: [3, 5],
    line: 'a bandit steps out, blade already drawn.',
    fight: 0.45, sneak: 0.5,
  },
  warden: {
    name: 'Shrine Warden', glyph: 'W', hp: 10, dmg: [3, 5],
    line: 'the warden of the shrine will not step aside.',
    fight: 0.45, sneak: 0.45,
  },
  beast: {
    name: 'The Grey Beast', glyph: 'G', hp: 14, dmg: [5, 6],
    line: 'the Grey Beast rises from its den.',
    fight: 0.35, sneak: 0.3,
  },
  golem: {
    name: 'Stone Golem', glyph: 'O', hp: 12, dmg: [4, 6],
    line: 'a stone golem grinds awake, slow and certain.',
    fight: 0.4, sneak: 0.65, slow: true,
  },
  wraith: {
    name: 'Mist Wraith', glyph: 'x', hp: 5, dmg: [2, 4],
    line: 'a mist wraith drifts through the rock itself.',
    fight: 0.5, sneak: 0.4, drifts: true,
  },
};

// ASCII portraits shown on the encounter screen, one per foe kind.
export const PORTRAITS = {
  mite: ['  \\|/  ', ' (o o) ', '  \\_/  ', ' /| |\\ '],
  wolf: [' /\\_/\\ ', '( o.o )', ' > ^ < ', '  |||  '],
  bandit: ['  ___  ', ' (o_o) ', ' /|#|\\ ', '  / \\  '],
  warden: ['  /|\\  ', ' (o o) ', ' /|S|\\ ', '  /_\\  '],
  beast: [' /\\  /\\', '( O  O )', ' \\_ww_/ ', '  /||\\  '],
  golem: ['  [O]  ', ' [o o] ', ' /[###]\\', '  | |  '],
  wraith: ['  .~.  ', ' (o o) ', '  \\~/  ', ' ~ ~ ~ '],
};

// Gear found in the pass. `gate` names what a locked gate needs; `opens` is the human
// reading of what it unlocks.
export const GEAR = {
  rope: { name: 'Climbing Rope', glyph: '*', color: '#c98a4b', opens: 'the chasm bridge (Region 4-5)' },
  lantern: { name: 'Storm Lantern', glyph: '*', color: '#ffd75e', opens: 'the dark tunnel (Region 5-6)' },
  cloak: { name: 'Warm Cloak', glyph: '*', color: '#7fb3d5', opens: 'the frozen door (Region 7-8) and the cold' },
  sword: { name: 'Iron Sword', glyph: '*', color: '#d5d8de', opens: 'better odds in a fight (+20%)' },
  boots: { name: 'Soft Boots', glyph: '*', color: '#9db38a', opens: 'quieter steps (+25% to sneak)' },
  hammer: { name: 'Silver Hammer', glyph: '*', color: '#c0c8d8', opens: 'the Bell of Undoing' },
  wolfsbane: { name: 'Wolfsbane', glyph: '*', color: '#a78bda', opens: 'facing the Grey Beast (+45% to fight)' },
  torch: { name: 'Torch', glyph: '*', color: '#ff9a3d', opens: 'drives off wolves and mites' },
  ration: { name: 'Ration', glyph: '*', color: '#e0a458', opens: 'distracts any foe, or heals 5 HP (X)' },
};

// The three quests. One seed sets exactly one. `target` is the region index (0-based).
export const QUESTS = {
  relic: {
    key: 'relic',
    name: 'Recover the Sun Relic',
    short: 'RELIC',
    target: 8,
    site: 'shrine',
    siteGlyph: 'S',
    siteName: 'the Sun Shrine',
    brief: 'Take the Sun Relic from its shrine, then walk home to the Pine Gate.',
    clue: 'The Sun Relic sleeps in Region 9 - The Summit, past the frozen shelf.',
  },
  curse: {
    key: 'curse',
    name: 'Break the Curse of the Bell',
    short: 'CURSE',
    target: 6,
    site: 'bell',
    siteGlyph: 'B',
    siteName: 'the Bell of Undoing',
    brief: 'Ring the Bell of Undoing with the Silver Hammer, then walk home to the Pine Gate.',
    clue: 'The Bell of Undoing hangs in Region 7 - Bell Shrine. Only the silver hammer can wake it.',
  },
  beast: {
    key: 'beast',
    name: 'Drive Out the Grey Beast',
    short: 'BEAST',
    target: 7,
    site: 'beast',
    siteGlyph: 'G',
    siteName: "the Beast's Den",
    brief: 'Drive the Grey Beast from its den, then walk home to the Pine Gate.',
    clue: 'The Grey Beast dens in Region 8 - Frost Shelf. Wolfsbane smoke is its fear.',
  },
};

// Locked gates: the pass between two regions that needs gear to open.
export const GATES = [
  { from: 3, to: 4, gear: 'rope', label: 'the chasm bridge' },
  { from: 4, to: 5, gear: 'lantern', label: 'the dark tunnel' },
  { from: 6, to: 7, gear: 'cloak', label: 'the frozen door' },
];
