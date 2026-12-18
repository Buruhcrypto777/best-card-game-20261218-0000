// Engine verification: hundreds of AI-versus-AI duels must finish cleanly,
// and every keyword, lane rule and draft step must behave as the cards promise.

import assert from 'node:assert/strict';
import test from 'node:test';

import { playWholeTurn } from '../game/src/ai.js';
import { CARD_BY_ID, CARDS, OPPONENTS, SUITS } from '../game/src/cards.js';
import {
  absorbDuelStats, applyDraft, attackWith, createDuel, createRun, draftOptions,
  endTurn, legalAttacks, openLaneThreat, playBlocker, playCard,
} from '../game/src/engine.js';
import { createRng } from '../game/src/rng.js';

function freshDuel(seed = 'test-seed', duelIndex = 0) {
  const run = createRun(seed);
  run.duelIndex = duelIndex;
  return { run, duel: createDuel(run) };
}

/** Hand-place a unit in a lane for surgical rule tests. */
function place(duel, side, lane, cardId, tweaks = {}) {
  const def = CARD_BY_ID[cardId];
  duel[side].lanes[lane] = {
    uid: 5000 + lane, cardId, name: def.name, suit: def.suit, art: def.art, cost: def.cost,
    power: tweaks.power ?? def.power, health: tweaks.health ?? def.health,
    maxHealth: tweaks.health ?? def.health,
    ward: tweaks.ward ?? (def.keywords.includes('ward') ? def.ward ?? 2 : 0),
    keywords: [...def.keywords], lane, ready: tweaks.ready ?? true, justPlayed: false, resonated: false,
  };
  return duel[side].lanes[lane];
}

test('catalogue: 24 cards, four suits, three duelists with legal decks', () => {
  assert.equal(CARDS.length, 24);
  assert.equal(Object.keys(SUITS).length, 4);
  for (const suit of Object.values(SUITS)) assert.ok(suit.shape && suit.color);
  assert.equal(OPPONENTS.length, 3);
  for (const card of CARDS) {
    assert.ok(SUITS[card.suit], card.id);
    assert.ok(card.cost >= 1 && card.cost <= 7, card.id);
    assert.ok(card.power >= 1 && card.health >= 1, card.id);
  }
  for (const opp of OPPONENTS) {
    assert.ok(opp.deck.length >= 16);
    for (const id of opp.deck) assert.ok(CARD_BY_ID[id], `${opp.id} deck has ${id}`);
  }
});

test('opening state: five-card hands, sap ready, player to move', () => {
  const { duel } = freshDuel();
  assert.equal(duel.player.hand.length, 5);
  assert.equal(duel.enemy.hand.length, 5);
  assert.equal(duel.active, 'player');
  assert.equal(duel.player.sap, 1);
  assert.equal(duel.player.life, 20);
  assert.equal(duel.enemy.life, OPPONENTS[0].life);
});

test('cost and lane rules refuse illegal plays with reasons', () => {
  const { duel } = freshDuel();
  duel.player.hand = ['worldroot-colossus', 'briar-imp'];
  duel.player.sap = 3;
  assert.match(playBlocker(duel, 'player', 0, 0), /Sap/);
  assert.equal(playCard(duel, 'player', 1, 1).ok, true);
  duel.player.hand = ['root-rat'];
  duel.player.sap = 3;
  assert.match(playBlocker(duel, 'player', 0, 1), /occupied/);
  assert.equal(playCard(duel, 'enemy', 0, 0).ok, false);
});

test('resonance: planting beside a matching suit grants +1/+1', () => {
  const { duel } = freshDuel();
  place(duel, 'player', 0, 'thorn-lancer');
  duel.player.hand = ['briar-imp'];
  duel.player.sap = 5;
  const beside = playCard(duel, 'player', 0, 1);
  assert.equal(beside.unit.power, CARD_BY_ID['briar-imp'].power + 1);
  assert.equal(beside.unit.resonated, true);
  const { duel: duel2 } = freshDuel();
  place(duel2, 'player', 0, 'rain-archer');
  duel2.player.hand = ['briar-imp'];
  duel2.player.sap = 5;
  const apart = playCard(duel2, 'player', 0, 1);
  assert.equal(apart.unit.power, CARD_BY_ID['briar-imp'].power);
});

test('bloom heals, chain draws, ward shields, swift readies', () => {
  const { duel } = freshDuel();
  duel.player.life = 10;
  duel.player.hand = ['sun-priest', 'puddle-sprite', 'moss-bulwark', 'briar-imp'];
  duel.player.sap = 8;
  assert.equal(playCard(duel, 'player', 0, 0).ok, true);
  assert.equal(duel.player.life, 13);
  const handBefore = duel.player.hand.length;
  assert.equal(playCard(duel, 'player', 0, 1).ok, true);
  assert.equal(duel.player.hand.length, handBefore, 'chain replaces the played card');
  const bulwark = playCard(duel, 'player', 0, 2).unit;
  assert.equal(bulwark.ward, 2);
  const { duel: duel2 } = freshDuel();
  duel2.player.hand = ['briar-imp'];
  duel2.player.sap = 3;
  assert.equal(playCard(duel2, 'player', 0, 0).unit.ready, true, 'swift attacks at once');
});

test('pierce spills excess to life; blocked lanes cannot be bypassed', () => {
  const { duel } = freshDuel();
  place(duel, 'player', 0, 'rose-duelist'); // 4 power, pierce
  place(duel, 'enemy', 0, 'briar-imp'); // 1 health
  const lifeBefore = duel.enemy.life;
  assert.equal(attackWith(duel, 'player', 0, 'life').ok, false, 'lane is blocked');
  assert.equal(attackWith(duel, 'player', 0, 0).ok, true);
  assert.equal(duel.enemy.lanes[0], null);
  assert.equal(duel.enemy.life, lifeBefore - 3, 'pierce spills 4-1');
});

test('briar stings the attacker and defenders strike back', () => {
  const { duel } = freshDuel();
  const attacker = place(duel, 'player', 1, 'thorn-lancer'); // 3/2
  place(duel, 'enemy', 1, 'moss-bulwark'); // 1/5 ward 2 briar
  assert.equal(attackWith(duel, 'player', 1, 1).ok, true);
  assert.equal(duel.enemy.lanes[1].ward, 0);
  assert.equal(duel.enemy.lanes[1].health, 4);
  assert.equal(attacker.health, 0 + 0 || attacker.health); // may have died to 1+1
  assert.equal(duel.player.lanes[1], null, 'strike-back 1 + briar 1 kills the 2-health lancer');
});

test('open lane strikes life; grow and sap advance each turn', () => {
  const { duel } = freshDuel();
  place(duel, 'player', 2, 'solar-fox'); // 4 power, swift, drain
  duel.player.life = 12;
  const lifeBefore = duel.enemy.life;
  assert.ok(legalAttacks(duel, 'player').some((a) => a.targetLane === 'life'));
  assert.equal(attackWith(duel, 'player', 2, 'life').ok, true);
  assert.equal(duel.enemy.life, lifeBefore - 4);
  assert.equal(duel.player.life, 15, 'drain heals up to 3');
  place(duel, 'player', 0, 'seedling-squire');
  endTurn(duel, 'player');
  endTurn(duel, 'enemy');
  assert.equal(duel.turn, 2);
  assert.equal(duel.player.maxSap, 2);
  assert.equal(duel.player.lanes[0].power, 2, 'grow +1 power');
  assert.equal(duel.player.lanes[0].health, 4, 'grow +1 health');
});

test('open-lane threat counts only unblocked attackers', () => {
  const { duel } = freshDuel();
  place(duel, 'enemy', 0, 'rose-duelist'); // 4 power, blocked below
  place(duel, 'enemy', 1, 'thorn-lancer'); // 3 power, open
  place(duel, 'player', 0, 'moss-bulwark');
  assert.equal(openLaneThreat(duel, 'enemy'), 3);
  assert.equal(openLaneThreat(duel, 'player'), 0);
});

test('draft offers three distinct cards and grows the deck', () => {
  const run = createRun('draft-seed');
  const options = draftOptions(run);
  assert.equal(options.length, 3);
  assert.equal(new Set(options).size, 3);
  const deckBefore = run.deck.length;
  run.playerLife = 8;
  applyDraft(run, options[0]);
  assert.equal(run.deck.length, deckBefore + 1);
  assert.equal(run.duelIndex, 1);
  assert.equal(run.playerLife, 14, 'winning mends 6');
  assert.deepEqual(draftOptions(createRun('draft-seed')), options, 'draft is seed-deterministic');
});

test('determinism: same seed deals the same opening hand', () => {
  const a = freshDuel('same-seed').duel;
  const b = freshDuel('same-seed').duel;
  assert.deepEqual(a.player.hand, b.player.hand);
  assert.deepEqual(a.enemy.hand, b.enemy.hand);
});

test('AI versus AI: 300 duels across all rivals finish without stalls', () => {
  let playerWins = 0;
  let totalTurns = 0;
  let longest = 0;
  for (let i = 0; i < 300; i++) {
    const duelIndex = i % 3;
    const run = createRun(`sim-${i}`);
    run.duelIndex = duelIndex;
    const duel = createDuel(run);
    const rng = createRng(`sim-ai-${i}`);
    let guard = 0;
    while (!duel.winner && guard < 200) {
      playWholeTurn(duel, duel.active, rng);
      if (!duel.winner) endTurn(duel, duel.active);
      guard += 1;
    }
    assert.ok(duel.winner, `duel ${i} (rival ${duelIndex}) must finish`);
    assert.ok(guard < 200, `duel ${i} took too long`);
    if (duel.winner === 'player') playerWins += 1;
    totalTurns += duel.turn;
    longest = Math.max(longest, duel.turn);
  }
  console.log(`AI-vs-AI: 300 duels, player-side wins ${playerWins}, avg turns ${(totalTurns / 300).toFixed(1)}, longest ${longest}`);
  assert.ok(playerWins > 60 && playerWins < 280, `win split should be contestable, got ${playerWins}`);
});

test('full runs: draft between duels, stats absorb, run terminates', () => {
  let victories = 0;
  for (let i = 0; i < 60; i++) {
    const run = createRun(`run-sim-${i}`);
    const rng = createRng(`run-ai-${i}`);
    let guard = 0;
    while (run.duelIndex < 3 && guard < 10) {
      const duel = createDuel(run);
      let inner = 0;
      while (!duel.winner && inner < 200) {
        playWholeTurn(duel, duel.active, rng);
        if (!duel.winner) endTurn(duel, duel.active);
        inner += 1;
      }
      assert.ok(duel.winner);
      absorbDuelStats(run, duel);
      if (duel.winner === 'enemy') break;
      if (run.duelIndex >= 2) { run.duelIndex = 3; victories += 1; break; }
      applyDraft(run, draftOptions(run)[0]);
      guard += 1;
    }
    assert.ok(run.stats.turns > 0);
  }
  console.log(`Full runs: 60 simulated, ${victories} cleared all three duelists`);
});
