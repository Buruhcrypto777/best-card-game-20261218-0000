// Duelist brains: each opponent rehearses plays and attacks on a cloned board,
// scores them through their personality weights, and telegraphs an intent.

import { CARD_BY_ID } from './cards.js';
import {
  attackWith, cloneDuel, evaluateBoard, legalAttacks, legalPlays, otherSide, playCard, resonanceBonus,
} from './engine.js';

function weightsFor(duel, side) {
  if (side === 'enemy') return duel.opponent.weights;
  return { face: 1.15, trade: 1.1, heal: 1.1, ward: 1, draw: 1.1, big: 1.05 };
}

/** Score one candidate play: raw value, lane counter, resonance, keyword flavour. */
export function scorePlay(duel, side, play) {
  const foe = otherSide(side);
  const def = CARD_BY_ID[play.cardId];
  const w = weightsFor(duel, side);
  const clone = cloneDuel(duel);
  const before = evaluateBoard(clone, side);
  const result = playCard(clone, side, play.handIndex, play.lane);
  if (!result.ok) return -Infinity;
  let score = (evaluateBoard(clone, side) - before) * 2;
  score += (def.power + def.health) * 0.35 * w.big;
  score += resonanceBonus(duel, side, play.cardId, play.lane) * 2.2;
  const opposite = duel[foe].lanes[play.lane];
  if (opposite) {
    // Blocking a lane that threatens lethal is precious; feeding a giant is not.
    score += opposite.power * 0.9 * w.trade;
    if (def.power >= opposite.health + opposite.ward) score += 2.4 * w.trade;
    if (opposite.power >= def.health && def.cost >= 4) score -= 1.6;
  } else {
    score += def.power * 0.55 * w.face;
  }
  if (def.keywords.includes('bloom')) score += (duel[side].maxLife - duel[side].life > 3 ? 2.2 : 0.4) * w.heal;
  if (def.keywords.includes('ward')) score += 1.1 * w.ward;
  if (def.keywords.includes('chain')) score += 1.5 * w.draw;
  if (def.keywords.includes('swift')) score += 1.3 * w.face;
  if (def.keywords.includes('pierce')) score += 0.9 * w.face;
  // Prefer spending sap fully rather than hoarding it.
  score += (duel[side].sap - def.cost === 0 ? 0.8 : 0);
  return score;
}

/** Score one candidate attack: lethal first, then clean trades, then face. */
export function scoreAttack(duel, side, attack) {
  const foe = otherSide(side);
  const w = weightsFor(duel, side);
  const attacker = duel[side].lanes[attack.lane];
  if (!attacker) return -Infinity;
  const clone = cloneDuel(duel);
  const foeLifeBefore = clone[foe].life;
  const before = evaluateBoard(clone, side);
  const result = attackWith(clone, side, attack.lane, attack.targetLane);
  if (!result.ok) return -Infinity;
  if (clone.winner === side) return 1000;
  let score = (evaluateBoard(clone, side) - before) * 2;
  const lifeDamage = foeLifeBefore - clone[foe].life;
  score += lifeDamage * 1.5 * w.face;
  if (attack.targetLane === 'life') {
    score += attacker.power * 0.8 * w.face;
    if (duel[foe].life - attacker.power <= 4) score += 3;
  } else {
    const defender = duel[foe].lanes[attack.targetLane];
    const kills = !clone[foe].lanes[attack.targetLane];
    const survives = Boolean(clone[side].lanes[attack.lane]);
    if (kills && survives) score += 3.2 * w.trade;
    if (kills && !survives) score += (defender.cost - attacker.cost) * 0.9 * w.trade;
    if (!kills && !survives) score -= 2.6;
    if (defender.keywords.includes('grow')) score += 1.4 * w.trade;
  }
  return score;
}

/** The single best next action for a side, or null when passing is wiser. */
export function chooseNextAction(duel, side, rng) {
  if (duel.winner || duel.active !== side) return null;
  const jitter = () => (rng ? rng.next() * 0.35 : 0);
  let best = null;
  for (const play of legalPlays(duel, side)) {
    const score = scorePlay(duel, side, play) + jitter();
    if (!best || score > best.score) best = { kind: 'play', ...play, score };
  }
  for (const attack of legalAttacks(duel, side)) {
    const score = scoreAttack(duel, side, attack) + jitter();
    if (!best || score > best.score) best = { kind: 'attack', ...attack, score };
  }
  if (!best || best.score < 0.4) return null;
  return best;
}

/** Apply an action chosen by chooseNextAction; returns the engine result. */
export function applyAction(duel, side, action) {
  if (action.kind === 'play') return playCard(duel, side, action.handIndex, action.lane);
  return attackWith(duel, side, action.lane, action.targetLane);
}

/**
 * A readable telegraph of the enemy's likely next turn, shown beside their hand
 * so the player can counter it: which card, which lane, and what it threatens.
 */
export function telegraphIntent(duel) {
  const side = 'enemy';
  if (duel.winner) return { headline: 'The duel is decided', detail: '' };
  const foe = 'player';
  const lethal = legalAttacks({ ...duel, active: side }, side)
    .filter((a) => a.targetLane === 'life')
    .reduce((sum, a) => sum + duel[side].lanes[a.lane].power, 0);
  if (duel.active === side) return { headline: `${duel.opponent.name} is moving`, detail: 'Watch each step land.' };
  // Preview with next turn's sap (one more than this turn's maximum).
  const preview = cloneDuel(duel);
  preview.active = side;
  preview[side].sap = Math.min(8, preview[side].maxSap + 1 + duel.opponent.sapBonus);
  preview[side].lanes.forEach((u) => { if (u) u.ready = true; });
  const action = chooseNextAction(preview, side, null);
  if (lethal >= duel[foe].life && lethal > 0) {
    return { headline: 'Intent: lethal strike!', detail: `Open lanes threaten ${lethal}. Block or heal now.` };
  }
  if (!action) return { headline: 'Intent: holding back', detail: 'No strong play in hand — press the advantage.' };
  if (action.kind === 'play') {
    const def = CARD_BY_ID[action.cardId];
    const blocked = duel[foe].lanes[action.lane];
    return {
      headline: `Intent: ${def.name} → Lane ${action.lane + 1}`,
      detail: blocked
        ? `It would challenge your ${blocked.name}. Trade, ward, or move the fight.`
        : `An open lane — ${def.power} power would aim at your life.`,
      cardId: action.cardId,
      lane: action.lane,
    };
  }
  const attacker = duel[side].lanes[action.lane];
  return {
    headline: action.targetLane === 'life'
      ? `Intent: ${attacker.name} strikes your life`
      : `Intent: ${attacker.name} attacks Lane ${action.targetLane + 1}`,
    detail: action.targetLane === 'life' ? 'Block its lane to stop the hit.' : 'Ward or heal the target to flip the trade.',
    lane: action.lane,
  };
}

/** A plain-words read of how dangerous a duelist's deck is, for the title ladder. */
export function duelistThreatLabel(opponent) {
  const averageCost = opponent.deck.reduce((sum, id) => sum + CARD_BY_ID[id].cost, 0) / opponent.deck.length;
  if (opponent.sapBonus > 0) return 'Sovereign threat — extra Sap every turn';
  return averageCost >= 2.6 ? 'Heavy cards, hard trades' : 'Light cards, fast pressure';
}

/** Play a whole turn instantly (tests and autoplay); returns the action count. */
export function playWholeTurn(duel, side, rng, maxActions = 24) {
  let actions = 0;
  while (actions < maxActions && !duel.winner) {
    const action = chooseNextAction(duel, side, rng);
    if (!action) break;
    const result = applyAction(duel, side, action);
    if (!result.ok) break;
    actions += 1;
  }
  return actions;
}
