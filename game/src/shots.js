// Screenshot staging (?shot=title|duel|victory|defeat): honest mid-game states
// assembled with the real engine and card data, never a separate mockup.

import { telegraphIntent } from './ai.js';
import { CARD_BY_ID } from './cards.js';
import { createDuel, createRun } from './engine.js';

function stagedUnit(cardId, lane, tweaks = {}) {
  const def = CARD_BY_ID[cardId];
  return {
    uid: 9000 + lane * 17 + cardId.length,
    cardId,
    name: def.name,
    suit: def.suit,
    art: def.art,
    cost: def.cost,
    power: tweaks.power ?? def.power,
    health: tweaks.health ?? def.health,
    maxHealth: tweaks.maxHealth ?? def.health,
    ward: tweaks.ward ?? (def.keywords.includes('ward') ? def.ward ?? 2 : 0),
    keywords: [...def.keywords],
    lane,
    ready: tweaks.ready ?? true,
    justPlayed: tweaks.justPlayed ?? false,
    resonated: tweaks.resonated ?? false,
  };
}

/** A tense turn-5 duel against Cassian: full lanes, intent telegraphed. */
export function stageDuelShot(seed) {
  const run = createRun(seed);
  run.duelIndex = 1;
  run.playerLife = 14;
  run.deck = [...run.deck, 'storm-orchid'];
  run.drafted = ['storm-orchid'];
  run.stats = { turns: 9, damageDealt: 18, damageTaken: 6, cardsPlayed: 11, unitsSlain: 4, strongest: { name: 'Storm Orchid', score: 8 }, duelsWon: 1 };
  const duel = createDuel(run);
  duel.turn = 5;
  duel.active = 'player';
  duel.player.life = 14;
  duel.enemy.life = 11;
  duel.player.sap = 4;
  duel.player.maxSap = 5;
  duel.enemy.sap = 0;
  duel.enemy.maxSap = 5;
  duel.player.hand = ['scarlet-mantis', 'sun-priest', 'mist-heron', 'thorn-lancer', 'moss-bulwark'];
  duel.enemy.hand = ['rose-duelist', 'solar-fox', 'briar-imp', 'marigold-knight'];
  duel.player.deck = duel.player.deck.slice(0, 9);
  duel.player.discard = ['puddle-sprite', 'root-rat', 'seedling-squire'];
  duel.enemy.deck = duel.enemy.deck.slice(0, 7);
  duel.enemy.discard = ['briar-imp', 'barb-hound'];
  duel.player.lanes = [
    stagedUnit('storm-orchid', 0, { health: 3, maxHealth: 4 }),
    stagedUnit('marigold-knight', 1, { power: 4, health: 5, maxHealth: 5, ward: 1, resonated: true }),
    stagedUnit('barb-hound', 2, { health: 2, maxHealth: 3 }),
  ];
  duel.enemy.lanes = [
    stagedUnit('rose-duelist', 0, { health: 2, maxHealth: 3 }),
    stagedUnit('thornwall', 1, { health: 6, maxHealth: 7, ward: 2 }),
    null,
  ];
  duel.log = [
    'Cassian Thornwright opens the glasshouse doors.',
    'You play Storm Orchid in lane 1 — Chain draws a card.',
    'Rose Duelist attacks Storm Orchid. Pierce spills 1 to you.',
    'Marigold Knight blooms — Resonance +1/+1 beside the orchid.',
    'Your turn 5 — 4 Sap. Lane 3 is open: Barb Hound can strike Cassian.',
  ];
  duel.stats = { turns: 4, damageDealt: 11, damageTaken: 6, cardsPlayed: 6, unitsSlain: 2, strongest: { name: 'Storm Orchid', score: 8 } };
  return { run, duel, intent: telegraphIntent(duel) };
}

/** A completed run's ledger for the victory screen. */
export function stageVictoryShot(seed) {
  const run = createRun(seed);
  run.duelIndex = 3;
  run.playerLife = 9;
  run.deck = [...run.deck, 'storm-orchid', 'thornwall'];
  run.drafted = ['storm-orchid', 'thornwall'];
  run.stats = { turns: 21, damageDealt: 66, damageTaken: 31, cardsPlayed: 34, unitsSlain: 17, strongest: { name: 'Thornwall Elder', score: 10 }, duelsWon: 3 };
  run.phase = 'victory';
  return { run };
}

/** A run pruned by the Duchess, for the defeat screen. */
export function stageDefeatShot(seed) {
  const run = createRun(seed);
  run.duelIndex = 2;
  run.playerLife = 0;
  run.deck = [...run.deck, 'dawn-titan', 'ancient-stump'];
  run.drafted = ['dawn-titan', 'ancient-stump'];
  run.stats = { turns: 17, damageDealt: 48, damageTaken: 44, cardsPlayed: 27, unitsSlain: 12, strongest: { name: 'Dawn Titan', score: 11 }, duelsWon: 2 };
  run.phase = 'defeat';
  return { run };
}

/** A between-duel draft offer, staged for checking that screen too. */
export function stageDraftShot(seed) {
  const run = createRun(seed);
  run.duelIndex = 1;
  run.playerLife = 15;
  run.stats.duelsWon = 1;
  return { run, draftChoices: ['scarlet-mantis', 'deluge-serpent', 'dawn-titan'] };
}

/** Resolve the ?shot= parameter into a starting screen, or null for normal play. */
export function shotFromLocation(locationLike) {
  try {
    const shot = new URLSearchParams(locationLike?.search ?? '').get('shot');
    return ['title', 'duel', 'victory', 'defeat', 'draft'].includes(shot) ? shot : null;
  } catch {
    return null;
  }
}
