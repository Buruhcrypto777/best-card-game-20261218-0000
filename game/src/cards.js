// The card catalogue: four suits told apart by colour AND silhouette, twenty-four
// glasshouse creatures, and the three duelists who tend them.

/** Suit identity: colour, shape, and the tactical flavour each house brings. */
export const SUITS = {
  thorn: { id: 'thorn', name: 'Thorn', shape: 'triangle', color: '#e5484d', deep: '#7c1d24', pale: '#ffd9d4', motto: 'Pierce and punish' },
  rain: { id: 'rain', name: 'Rain', shape: 'droplet', color: '#3e9be9', deep: '#174a73', pale: '#d3ecff', motto: 'Draw and endure' },
  sun: { id: 'sun', name: 'Sun', shape: 'circle', color: '#f2a81d', deep: '#8a5205', pale: '#ffe9bd', motto: 'Bloom and grow' },
  root: { id: 'root', name: 'Root', shape: 'square', color: '#43b581', deep: '#1d5c40', pale: '#d2f2df', motto: 'Ward and outlast' },
};

export const SUIT_ORDER = ['thorn', 'rain', 'sun', 'root'];

/** Keyword glossary shown on cards, in the how-to panel, and beside the board. */
export const KEYWORDS = {
  pierce: { name: 'Pierce', text: 'Excess damage spills to the duelist.' },
  bloom: { name: 'Bloom', text: 'Heal your duelist when played.' },
  ward: { name: 'Ward', text: 'A shield absorbs damage first.' },
  chain: { name: 'Chain', text: 'Draw a card when played.' },
  swift: { name: 'Swift', text: 'Can attack the turn it is played.' },
  briar: { name: 'Briar', text: 'Attackers take 1 damage back.' },
  grow: { name: 'Grow', text: '+1/+1 at the start of your turn.' },
  drain: { name: 'Drain', text: 'Heal your duelist for damage dealt.' },
};

function card(id, name, suit, cost, power, health, keywords, art, flavour, extra = {}) {
  return { id, name, suit, cost, power, health, keywords, art, flavour, ...extra };
}

/** Every playable card. `art` names a procedural SVG archetype in render.js. */
export const CARDS = [
  card('briar-imp', 'Briar Imp', 'thorn', 1, 2, 1, ['swift'], 'imp', 'It prunes first and apologises never.'),
  card('thorn-lancer', 'Thorn Lancer', 'thorn', 2, 3, 2, ['pierce'], 'lancer', 'A hedge with a point to make.'),
  card('rose-duelist', 'Rose Duelist', 'thorn', 3, 4, 3, ['pierce'], 'duelist', 'Every petal is a drawn blade.'),
  card('barb-hound', 'Barb Hound', 'thorn', 2, 2, 3, ['briar'], 'hound', 'Pet it once. Learn forever.'),
  card('scarlet-mantis', 'Scarlet Mantis', 'thorn', 4, 5, 3, ['swift', 'pierce'], 'mantis', 'The garden goes quiet before it moves.'),
  card('thornwall', 'Thornwall Elder', 'thorn', 5, 3, 7, ['briar', 'ward'], 'elder', 'A fence that remembers every trespass.', { ward: 2 }),
  card('puddle-sprite', 'Puddle Sprite', 'rain', 1, 1, 2, ['chain'], 'sprite', 'It knows where the leaks are.'),
  card('rain-archer', 'Rain Archer', 'rain', 2, 3, 2, ['chain'], 'archer', 'Arrows arrive with the weather.'),
  card('mist-heron', 'Mist Heron', 'rain', 3, 3, 4, ['ward'], 'heron', 'Still water, patient spear.', { ward: 2 }),
  card('gutter-golem', 'Gutter Golem', 'rain', 3, 2, 5, ['briar'], 'golem', 'Built from everything the roof rejected.'),
  card('storm-orchid', 'Storm Orchid', 'rain', 4, 4, 4, ['chain', 'pierce'], 'orchid', 'It blooms loudest in a downpour.'),
  card('deluge-serpent', 'Deluge Serpent', 'rain', 6, 6, 6, ['chain', 'ward'], 'serpent', 'The cistern has opinions now.', { ward: 3 }),
  card('seedling-squire', 'Seedling Squire', 'sun', 1, 1, 3, ['grow'], 'squire', 'Small today. Shade tomorrow.'),
  card('sun-priest', 'Sun Priest', 'sun', 2, 2, 3, ['bloom'], 'priest', 'Morning is a kind of medicine.', { bloom: 3 }),
  card('marigold-knight', 'Marigold Knight', 'sun', 3, 3, 4, ['bloom', 'ward'], 'knight', 'Polished petals, unpolished temper.', { bloom: 2, ward: 2 }),
  card('solar-fox', 'Solar Fox', 'sun', 3, 4, 2, ['swift', 'drain'], 'fox', 'It steals warmth and returns bites.'),
  card('dawn-titan', 'Dawn Titan', 'sun', 5, 5, 6, ['grow', 'bloom'], 'titan', 'The glasshouse roof bends toward it.', { bloom: 4 }),
  card('honey-basilisk', 'Honey Basilisk', 'sun', 4, 4, 5, ['drain'], 'basilisk', 'Sweet gaze, sour outcome.'),
  card('root-rat', 'Root Rat', 'root', 1, 2, 2, ['ward'], 'rat', 'It lives under every argument.', { ward: 1 }),
  card('moss-bulwark', 'Moss Bulwark', 'root', 2, 1, 5, ['ward', 'briar'], 'bulwark', 'Soft to look at. Awful to climb.', { ward: 2 }),
  card('tuber-troll', 'Tuber Troll', 'root', 3, 3, 5, ['grow'], 'troll', 'Buried grudges sprout eventually.'),
  card('fern-witch', 'Fern Witch', 'root', 3, 3, 3, ['chain', 'bloom'], 'witch', 'She reads fortunes in wet soil.', { bloom: 2 }),
  card('ancient-stump', 'Ancient Stump', 'root', 4, 2, 8, ['ward', 'briar'], 'stump', 'It was old when the glass was sand.', { ward: 3 }),
  card('worldroot-colossus', 'Worldroot Colossus', 'root', 7, 7, 8, ['ward', 'grow'], 'colossus', 'Every lane is its front yard.', { ward: 3 }),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

/** The deck every run starts with: a little of each house, nothing exotic. */
export const STARTER_DECK = [
  'briar-imp', 'thorn-lancer', 'barb-hound', 'rose-duelist',
  'puddle-sprite', 'rain-archer', 'mist-heron', 'gutter-golem',
  'seedling-squire', 'sun-priest', 'marigold-knight', 'solar-fox',
  'root-rat', 'moss-bulwark', 'tuber-troll', 'fern-witch',
  'thorn-lancer', 'rain-archer', 'sun-priest', 'moss-bulwark',
];

/** Cards offered in the between-duel draft, weighted toward the dramatic. */
export const DRAFT_POOL = [
  'scarlet-mantis', 'thornwall', 'storm-orchid', 'deluge-serpent',
  'dawn-titan', 'honey-basilisk', 'ancient-stump', 'worldroot-colossus',
  'rose-duelist', 'mist-heron', 'marigold-knight', 'fern-witch',
  'solar-fox', 'tuber-troll', 'gutter-golem', 'barb-hound',
];

/** The three duelists, in order. Personality weights steer ai.js. */
export const OPPONENTS = [
  {
    id: 'mabel', name: 'Mabel the Rainkeeper', title: 'Keeper of the Cisterns', life: 18, sapBonus: 0,
    suits: ['rain', 'root'], portrait: 'mabel',
    style: 'Patient walls, steady rain. She heals, wards, and waits for you to overextend.',
    taunt: 'Mind the puddles, dear. They mind you back.',
    weights: { face: 0.7, trade: 1.25, heal: 1.6, ward: 1.5, draw: 1.2, big: 0.8 },
    deck: ['puddle-sprite', 'root-rat', 'moss-bulwark', 'rain-archer', 'mist-heron', 'gutter-golem', 'fern-witch', 'moss-bulwark', 'rain-archer', 'tuber-troll', 'storm-orchid', 'ancient-stump', 'puddle-sprite', 'mist-heron', 'root-rat', 'gutter-golem'],
  },
  {
    id: 'cassian', name: 'Cassian Thornwright', title: 'The Pruning Duelist', life: 22, sapBonus: 0,
    suits: ['thorn', 'sun'], portrait: 'cassian',
    style: 'All thorns and tempo. Pierce and Swift cards hunt your life total directly.',
    taunt: 'A garden is just a duel that has not started yet.',
    weights: { face: 1.7, trade: 0.8, heal: 0.7, ward: 0.6, draw: 0.8, big: 1.1 },
    deck: ['briar-imp', 'thorn-lancer', 'seedling-squire', 'barb-hound', 'rose-duelist', 'solar-fox', 'thorn-lancer', 'sun-priest', 'scarlet-mantis', 'briar-imp', 'rose-duelist', 'marigold-knight', 'barb-hound', 'solar-fox', 'thornwall', 'sun-priest'],
  },
  {
    id: 'vesper', name: 'Vesper, Glass Duchess', title: 'Sovereign of the Glasshouse', life: 26, sapBonus: 1,
    suits: ['thorn', 'rain', 'sun', 'root'], portrait: 'vesper',
    style: 'Every house answers to her. She chains draws, blooms, and strikes for lethal.',
    taunt: 'You may keep the thorns. I keep the ledger.',
    weights: { face: 1.3, trade: 1.15, heal: 1.2, ward: 1.1, draw: 1.5, big: 1.4 },
    deck: ['briar-imp', 'puddle-sprite', 'seedling-squire', 'root-rat', 'thorn-lancer', 'rain-archer', 'sun-priest', 'moss-bulwark', 'rose-duelist', 'mist-heron', 'marigold-knight', 'fern-witch', 'scarlet-mantis', 'storm-orchid', 'dawn-titan', 'ancient-stump', 'deluge-serpent', 'worldroot-colossus'],
  },
];

/** Every card of one house, cheapest first — used by balance checks. */
export function cardsOfSuit(suitId) {
  return CARDS.filter((c) => c.suit === suitId).sort((a, b) => a.cost - b.cost);
}

/** One-line rules text printed on a card face. */
export function cardRulesText(def) {
  const parts = def.keywords.map((k) => {
    if (k === 'bloom') return `Bloom ${def.bloom ?? 2}`;
    if (k === 'ward') return `Ward ${def.ward ?? 2}`;
    return KEYWORDS[k].name;
  });
  return parts.join(' · ');
}
