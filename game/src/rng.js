// Seeded randomness for When the Mountain Calls.
// Every random choice in the game comes from one mulberry32 stream per seed, so the
// same seed always builds the same pass, the same quest and the same encounters.

/** A small, fast seeded PRNG (mulberry32). `next()` returns a float in [0, 1). */
export function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    /** Pick one element of an array. */
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    /** Fisher-Yates shuffle, in place, returning the array. */
    shuffle(list) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(this.next() * (i + 1));
        const tmp = list[i];
        list[i] = list[j];
        list[j] = tmp;
      }
      return list;
    },
  };
}

/** Turn a seed string or number into a 32-bit seed. Strings are hashed; numbers pass through. */
export function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0;
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A short display seed: six digits, zero padded. */
export function displaySeed(seed) {
  return String((seed >>> 0) % 1000000).padStart(6, '0');
}
