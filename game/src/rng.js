// Deterministic randomness: every shuffle, draft and AI tie-break in Thornledger
// flows through one seeded stream, so a run can be replayed from its seed alone.

/** Hash any seed text into a 32-bit starting state. */
export function hashSeedText(seedText) {
  let h = 2166136261 >>> 0;
  const text = String(seedText ?? 'thornledger');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small fast generator (mulberry32) whose whole state is one integer. */
export function createRng(seedText) {
  let state = hashSeedText(seedText) || 2654435769;
  const rng = {
    next() {
      state = (state + 1831565813) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(maxExclusive) {
      return Math.floor(rng.next() * maxExclusive);
    },
    range(min, maxInclusive) {
      return min + rng.int(maxInclusive - min + 1);
    },
    pick(list) {
      return list[rng.int(list.length)];
    },
    chance(probability) {
      return rng.next() < probability;
    },
    /** Fisher-Yates shuffle that returns a new array and leaves the input alone. */
    shuffled(list) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
    /** Draw n distinct entries without replacement. */
    sample(list, n) {
      return rng.shuffled(list).slice(0, Math.min(n, list.length));
    },
    snapshot() {
      return state;
    },
    /** A child stream for one subsystem, so AI jitter never reshuffles decks. */
    fork(label) {
      return createRng(`${state}:${label}`);
    },
  };
  return rng;
}

/** Read the ?seed= parameter so screenshots and shared runs stay reproducible. */
export function seedFromLocation(locationLike) {
  try {
    const params = new URLSearchParams(locationLike?.search ?? '');
    return params.get('seed') || null;
  } catch {
    return null;
  }
}
