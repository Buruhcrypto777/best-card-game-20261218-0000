// Pure duel rules for Thornledger. No DOM, no timers: the same functions drive
// the browser game, the AI planner, and the Node test simulations.

import { CARD_BY_ID, DRAFT_POOL, OPPONENTS, STARTER_DECK } from './cards.js';
import { createRng } from './rng.js';

export const LANE_COUNT = 3;
export const PLAYER_MAX_LIFE = 20;
export const MAX_SAP = 8;
export const HAND_LIMIT = 7;

let nextUnitId = 1;

/** Build a fresh run: starter deck, full life, first duelist waiting. */
export function createRun(seedText) {
  const rng = createRng(seedText);
  return {
    seed: String(seedText),
    rngState: rng.snapshot(),
    duelIndex: 0,
    playerLife: PLAYER_MAX_LIFE,
    deck: [...STARTER_DECK],
    drafted: [],
    stats: { turns: 0, damageDealt: 0, damageTaken: 0, cardsPlayed: 0, unitsSlain: 0, strongest: null, duelsWon: 0 },
    phase: 'duel',
  };
}

/** Rebuild an rng that continues a run's stream. */
export function runRng(run) {
  const rng = createRng(run.seed);
  // Fast-forward is avoided: each duel derives its own stream from seed + index.
  return rng;
}

function makeSide(name, life, deckIds, rng) {
  return {
    name,
    life,
    maxLife: Math.max(life, PLAYER_MAX_LIFE),
    sap: 0,
    maxSap: 0,
    deck: rng.shuffled(deckIds),
    hand: [],
    discard: [],
    lanes: [null, null, null],
    fatigue: 0,
  };
}

/** Start one duel of a run against the current opponent. */
export function createDuel(run) {
  const opponent = OPPONENTS[run.duelIndex];
  const rng = createRng(`${run.seed}:duel:${run.duelIndex}`);
  const duel = {
    runSeed: run.seed,
    duelIndex: run.duelIndex,
    opponent,
    turn: 1,
    active: 'player',
    winner: null,
    log: [`${opponent.name} opens the glasshouse doors.`],
    events: [],
    player: makeSide('You', run.playerLife, run.deck, rng),
    enemy: makeSide(opponent.name, opponent.life, opponent.deck, rng),
    stats: { turns: 0, damageDealt: 0, damageTaken: 0, cardsPlayed: 0, unitsSlain: 0, strongest: null },
  };
  duel.player.maxLife = PLAYER_MAX_LIFE;
  duel.enemy.maxLife = opponent.life;
  drawCards(duel, 'player', 5);
  drawCards(duel, 'enemy', 5);
  beginTurn(duel, 'player');
  return duel;
}

export function otherSide(side) {
  return side === 'player' ? 'enemy' : 'player';
}

function pushEvent(duel, event) {
  duel.events.push(event);
  if (event.text) duel.log.push(event.text);
  if (duel.log.length > 40) duel.log.splice(0, duel.log.length - 40);
}

/** Draw cards, burning past the hand limit and fatiguing on an empty deck. */
export function drawCards(duel, side, count) {
  const s = duel[side];
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (s.deck.length === 0) {
      s.fatigue += 1;
      damageDuelist(duel, side, s.fatigue, 'fatigue');
      pushEvent(duel, { type: 'fatigue', side, amount: s.fatigue, text: `${s.name} has no cards left — fatigue ${s.fatigue}.` });
      continue;
    }
    const id = s.deck.pop();
    if (s.hand.length >= HAND_LIMIT) {
      s.discard.push(id);
      pushEvent(duel, { type: 'burn', side, cardId: id, text: `${CARD_BY_ID[id].name} wilts — hand is full.` });
    } else {
      s.hand.push(id);
      drawn.push(id);
    }
  }
  return drawn;
}

/** Start-of-turn upkeep: sap grows and refills, Grow triggers, units ready. */
export function beginTurn(duel, side) {
  const s = duel[side];
  duel.active = side;
  const bonus = side === 'enemy' ? duel.opponent.sapBonus : 0;
  s.maxSap = Math.min(MAX_SAP, Math.max(s.maxSap + 1, duel.turn + bonus));
  s.sap = s.maxSap;
  for (const unit of s.lanes) {
    if (!unit) continue;
    unit.ready = true;
    unit.justPlayed = false;
    if (unit.keywords.includes('grow')) {
      unit.power += 1;
      unit.health += 1;
      unit.maxHealth += 1;
      pushEvent(duel, { type: 'grow', side, lane: unit.lane, text: `${unit.name} grows to ${unit.power}/${unit.health}.` });
    }
  }
  if (!(duel.turn === 1 && side === 'player')) drawCards(duel, side, 1);
  pushEvent(duel, { type: 'turn', side, text: side === 'player' ? `Your turn ${duel.turn} — ${s.sap} Sap.` : `${duel.opponent.name} takes turn ${duel.turn}.` });
  checkWinner(duel);
}

/** Why a card cannot be played right now, or null when it can. */
export function playBlocker(duel, side, handIndex, lane) {
  if (duel.winner) return 'The duel is over.';
  if (duel.active !== side) return 'Not your turn.';
  const s = duel[side];
  const id = s.hand[handIndex];
  if (!id) return 'No such card.';
  if (lane < 0 || lane >= LANE_COUNT) return 'No such lane.';
  if (s.lanes[lane]) return 'That lane is occupied.';
  if (CARD_BY_ID[id].cost > s.sap) return `Needs ${CARD_BY_ID[id].cost} Sap.`;
  return null;
}

export function legalPlays(duel, side) {
  const plays = [];
  duel[side].hand.forEach((id, handIndex) => {
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      if (!playBlocker(duel, side, handIndex, lane)) plays.push({ handIndex, lane, cardId: id });
    }
  });
  return plays;
}

/** Resonance: a neighbour of the same suit feeds the newcomer +1/+1. */
export function resonanceBonus(duel, side, cardId, lane) {
  const suit = CARD_BY_ID[cardId].suit;
  const lanes = duel[side].lanes;
  const neighbours = [lane - 1, lane + 1].filter((l) => l >= 0 && l < LANE_COUNT);
  return neighbours.some((l) => lanes[l] && lanes[l].suit === suit) ? 1 : 0;
}

/** Play a hand card into a lane, resolving Bloom, Chain and Resonance. */
export function playCard(duel, side, handIndex, lane) {
  const blocker = playBlocker(duel, side, handIndex, lane);
  if (blocker) return { ok: false, error: blocker };
  const s = duel[side];
  const [id] = s.hand.splice(handIndex, 1);
  const def = CARD_BY_ID[id];
  s.sap -= def.cost;
  const resonance = resonanceBonus(duel, side, id, lane);
  const unit = {
    uid: nextUnitId++,
    cardId: id,
    name: def.name,
    suit: def.suit,
    art: def.art,
    cost: def.cost,
    power: def.power + resonance,
    health: def.health + resonance,
    maxHealth: def.health + resonance,
    ward: def.keywords.includes('ward') ? (def.ward ?? 2) : 0,
    keywords: [...def.keywords],
    lane,
    ready: def.keywords.includes('swift'),
    justPlayed: true,
    resonated: resonance > 0,
  };
  s.lanes[lane] = unit;
  if (side === 'player') {
    duel.stats.cardsPlayed += 1;
    const strongest = duel.stats.strongest;
    if (!strongest || unit.power + unit.maxHealth > strongest.score) {
      duel.stats.strongest = { name: unit.name, score: unit.power + unit.maxHealth };
    }
  }
  pushEvent(duel, {
    type: 'play', side, lane, cardId: id,
    text: `${s.name} plays ${def.name} in lane ${lane + 1}${resonance ? ' — Resonance +1/+1!' : '.'}`,
  });
  if (def.keywords.includes('bloom')) healDuelist(duel, side, def.bloom ?? 2, def.name);
  if (def.keywords.includes('chain')) {
    const drawn = drawCards(duel, side, 1);
    if (drawn.length) pushEvent(duel, { type: 'chain', side, lane, text: `${def.name} chains — ${s.name} draws a card.` });
  }
  checkWinner(duel);
  return { ok: true, unit };
}

export function healDuelist(duel, side, amount, source = 'Bloom') {
  const s = duel[side];
  const healed = Math.min(amount, s.maxLife - s.life);
  if (healed > 0) {
    s.life += healed;
    pushEvent(duel, { type: 'heal', side, amount: healed, text: `${source} restores ${healed} life to ${s.name}.` });
  }
  return healed;
}

export function damageDuelist(duel, side, amount, source = 'attack') {
  if (amount <= 0) return 0;
  const s = duel[side];
  s.life -= amount;
  if (side === 'enemy') duel.stats.damageDealt += amount;
  else duel.stats.damageTaken += amount;
  pushEvent(duel, { type: 'lifeDamage', side, amount, source, text: `${s.name} takes ${amount} damage (${Math.max(0, s.life)} life left).` });
  checkWinner(duel);
  return amount;
}

/** Damage a unit through its Ward shield; returns damage that reached health. */
export function damageUnit(duel, side, lane, amount, source = 'attack') {
  const unit = duel[side].lanes[lane];
  if (!unit || amount <= 0) return 0;
  let remaining = amount;
  if (unit.ward > 0) {
    const absorbed = Math.min(unit.ward, remaining);
    unit.ward -= absorbed;
    remaining -= absorbed;
    pushEvent(duel, { type: 'ward', side, lane, amount: absorbed, text: `${unit.name}'s Ward absorbs ${absorbed}.` });
  }
  unit.health -= remaining;
  pushEvent(duel, { type: 'unitDamage', side, lane, amount, text: `${unit.name} takes ${amount} damage.` });
  if (unit.health <= 0) {
    duel[side].lanes[lane] = null;
    duel[side].discard.push(unit.cardId);
    if (side === 'enemy') duel.stats.unitsSlain += 1;
    pushEvent(duel, { type: 'death', side, lane, cardId: unit.cardId, text: `${unit.name} is pruned from lane ${lane + 1}.` });
  }
  return remaining;
}

/** Legal attack targets for a ready unit: any enemy unit, or life if its lane is open. */
export function legalAttacks(duel, side) {
  if (duel.winner || duel.active !== side) return [];
  const foe = otherSide(side);
  const attacks = [];
  duel[side].lanes.forEach((unit, lane) => {
    if (!unit || !unit.ready) return;
    duel[foe].lanes.forEach((target, targetLane) => {
      if (target) attacks.push({ lane, targetLane });
    });
    if (!duel[foe].lanes[lane]) attacks.push({ lane, targetLane: 'life' });
  });
  return attacks;
}

/** Resolve one attack with Pierce spill, Briar backlash and Drain healing. */
export function attackWith(duel, side, lane, targetLane) {
  if (duel.winner) return { ok: false, error: 'The duel is over.' };
  if (duel.active !== side) return { ok: false, error: 'Not your turn.' };
  const foe = otherSide(side);
  const attacker = duel[side].lanes[lane];
  if (!attacker) return { ok: false, error: 'No unit there.' };
  if (!attacker.ready) return { ok: false, error: attacker.justPlayed ? `${attacker.name} is still rooting.` : `${attacker.name} already attacked.` };
  const legal = legalAttacks(duel, side).some((a) => a.lane === lane && a.targetLane === targetLane);
  if (!legal) return { ok: false, error: 'That target is shielded by its lane.' };
  attacker.ready = false;
  let dealtToLife = 0;
  if (targetLane === 'life') {
    dealtToLife = attacker.power;
    pushEvent(duel, { type: 'attack', side, lane, targetLane, amount: attacker.power, text: `${attacker.name} strikes ${duel[foe].name} directly for ${attacker.power}!` });
    damageDuelist(duel, foe, attacker.power, attacker.name);
  } else {
    const defender = duel[foe].lanes[targetLane];
    const defenderName = defender.name;
    const healthBefore = defender.health + defender.ward;
    pushEvent(duel, { type: 'attack', side, lane, targetLane, amount: attacker.power, text: `${attacker.name} attacks ${defenderName}.` });
    damageUnit(duel, foe, targetLane, attacker.power, attacker.name);
    if (attacker.keywords.includes('pierce')) {
      const excess = attacker.power - healthBefore;
      if (excess > 0 && !duel[foe].lanes[targetLane]) {
        dealtToLife = excess;
        pushEvent(duel, { type: 'pierce', side, lane, amount: excess, text: `Pierce! ${excess} spills through to ${duel[foe].name}.` });
        damageDuelist(duel, foe, excess, 'Pierce');
      }
    }
    // The defender strikes back, and Briar adds its sting.
    if (duel[side].lanes[lane] && defender.power > 0) {
      damageUnit(duel, side, lane, defender.power, defenderName);
    }
    if (defender.keywords.includes('briar') && duel[side].lanes[lane]) {
      pushEvent(duel, { type: 'briar', side, lane, amount: 1, text: `Briar stings ${attacker.name} for 1.` });
      damageUnit(duel, side, lane, 1, 'Briar');
    }
  }
  if (attacker.keywords.includes('drain') && attacker.power > 0) {
    healDuelist(duel, side, Math.min(attacker.power, 3), `${attacker.name}'s Drain`);
  }
  checkWinner(duel);
  return { ok: true, dealtToLife };
}

/** Hand the turn over; the round counter advances after the enemy acts. */
export function endTurn(duel, side) {
  if (duel.winner || duel.active !== side) return { ok: false };
  duel.events = [];
  if (side === 'player') {
    duel.stats.turns += 1;
    beginTurn(duel, 'enemy');
  } else {
    duel.turn += 1;
    beginTurn(duel, 'player');
  }
  return { ok: true };
}

export function checkWinner(duel) {
  if (duel.winner) return duel.winner;
  if (duel.enemy.life <= 0 && duel.player.life > 0) duel.winner = 'player';
  else if (duel.player.life <= 0) duel.winner = 'enemy';
  if (duel.winner) {
    pushEvent(duel, {
      type: 'duelEnd', side: duel.winner,
      text: duel.winner === 'player' ? `${duel.opponent.name} yields the glasshouse!` : `${duel.opponent.name} closes the ledger on you.`,
    });
  }
  return duel.winner;
}

/** Three draft choices after a won duel, seeded so a run replays identically. */
export function draftOptions(run) {
  const rng = createRng(`${run.seed}:draft:${run.duelIndex}`);
  const pool = DRAFT_POOL.filter((id) => run.deck.filter((d) => d === id).length < 2);
  return rng.sample(pool.length >= 3 ? pool : DRAFT_POOL, 3);
}

/** Take a drafted card, mend a little, and step toward the next duelist. */
export function applyDraft(run, cardId) {
  run.deck.push(cardId);
  run.drafted.push(cardId);
  run.duelIndex += 1;
  run.playerLife = Math.min(PLAYER_MAX_LIFE, run.playerLife + 6);
  run.phase = run.duelIndex >= OPPONENTS.length ? 'victory' : 'duel';
  return run;
}

/** Fold a finished duel's numbers into the run totals. */
export function absorbDuelStats(run, duel) {
  run.playerLife = Math.max(0, duel.player.life);
  run.stats.turns += duel.stats.turns;
  run.stats.damageDealt += duel.stats.damageDealt;
  run.stats.damageTaken += duel.stats.damageTaken;
  run.stats.cardsPlayed += duel.stats.cardsPlayed;
  run.stats.unitsSlain += duel.stats.unitsSlain;
  if (duel.winner === 'player') run.stats.duelsWon += 1;
  const s = duel.stats.strongest;
  if (s && (!run.stats.strongest || s.score > run.stats.strongest.score)) run.stats.strongest = s;
  return run;
}

/** Deep copy a duel so the AI can rehearse lines without touching the real one. */
export function cloneDuel(duel) {
  return JSON.parse(JSON.stringify(duel));
}

/**
 * Incoming life damage if a side attacks through every open lane next turn —
 * the number the intent panel warns about and the AI races against.
 */
export function openLaneThreat(duel, attackingSide) {
  const foe = otherSide(attackingSide);
  return duel[attackingSide].lanes.reduce((sum, unit, lane) => {
    if (!unit || duel[foe].lanes[lane]) return sum;
    return sum + unit.power;
  }, 0);
}

/** A rough board score from one side's point of view, for AI decisions. */
export function evaluateBoard(duel, side) {
  const foe = otherSide(side);
  const unitValue = (u) => (u ? u.power * 1.6 + u.health * 1.1 + u.ward * 0.8 + u.keywords.length * 0.7 + (u.ready ? 0.5 : 0) : 0);
  const mine = duel[side].lanes.reduce((sum, u) => sum + unitValue(u), 0);
  const theirs = duel[foe].lanes.reduce((sum, u) => sum + unitValue(u), 0);
  return (duel[side].life - duel[foe].life) * 1.4
    + (mine - theirs)
    + (duel[side].hand.length - duel[foe].hand.length) * 0.9
    + duel[side].sap * 0.15;
}
