// Thornledger controller: owns run state, turn flow, AI animation pacing,
// floating combat numbers, petal particles, and localStorage progress.

import { applyAction, chooseNextAction, telegraphIntent } from './ai.js';
import { createAudioDeck } from './audio.js';
import { CARD_BY_ID } from './cards.js';
import {
  absorbDuelStats, applyDraft, attackWith, createDuel, createRun, draftOptions, endTurn, playCard, playBlocker,
} from './engine.js';
import { bindInput } from './input.js';
import { renderAppHtml } from './render.js';
import { createRng, seedFromLocation } from './rng.js';
import { shotFromLocation, stageDefeatShot, stageDraftShot, stageDuelShot, stageVictoryShot } from './shots.js';

const SAVE_KEY = 'thornledger-save-v1';
const RECORD_KEY = 'thornledger-record-v1';
const root = document.getElementById('app');
const audio = createAudioDeck();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  screen: 'title',
  overlay: null,
  run: null,
  duel: null,
  intent: null,
  selectedHand: null,
  selectedUnit: null,
  laneCursor: 1,
  message: null,
  muted: false,
  busy: false,
  shake: false,
  floaters: [],
  justDealt: false,
  tutorialStep: null,
  draftChoices: [],
  saved: loadJson(SAVE_KEY),
  record: loadJson(RECORD_KEY),
};

function loadJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function storeJson(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing may refuse storage; the game still plays.
  }
}

function render() {
  root.innerHTML = renderAppHtml(state);
  startPetals();
}

/** Drifting petals and leaves on a canvas behind the table. */
let petalFrame = null;
function startPetals() {
  const canvas = document.getElementById('petals');
  if (!canvas || reducedMotion) return;
  cancelAnimationFrame(petalFrame);
  const ctx = canvas.getContext('2d');
  const width = canvas.width = root.clientWidth || 1280;
  const height = canvas.height = root.clientHeight || 720;
  const rng = createRng('petals');
  const petals = Array.from({ length: 34 }, () => ({
    x: rng.next() * width,
    y: rng.next() * height,
    r: 2 + rng.next() * 4,
    speed: 0.25 + rng.next() * 0.7,
    sway: rng.next() * Math.PI * 2,
    hue: rng.pick(['#f6c9d4', '#ffe9bd', '#bfe6d8', '#d3ecff']),
  }));
  const tick = () => {
    if (!document.body.contains(canvas)) return;
    ctx.clearRect(0, 0, width, height);
    for (const p of petals) {
      p.y += p.speed;
      p.sway += 0.012;
      p.x += Math.sin(p.sway) * 0.6;
      if (p.y > height + 8) { p.y = -8; p.x = Math.random() * width; }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.sway);
      ctx.fillStyle = p.hue;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.7, p.r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    petalFrame = requestAnimationFrame(tick);
  };
  tick();
}

function floater(text, tone, x, y) {
  const id = Date.now() + Math.random();
  state.floaters.push({ id, text, tone, x, y });
  setTimeout(() => {
    state.floaters = state.floaters.filter((f) => f.id !== id);
    if (state.screen === 'duel') render();
  }, reducedMotion ? 400 : 1250);
}

/** Turn fresh engine events into sound, shake and floating numbers. */
function presentEvents(events, seenFrom = 0) {
  for (const event of events.slice(seenFrom)) {
    if (event.type === 'play') audio.play('play');
    else if (event.type === 'attack') audio.play('attack');
    else if (event.type === 'death') audio.play('death');
    else if (event.type === 'heal') { audio.play('heal'); floater(`+${event.amount} ♥`, 'heal', event.side === 'player' ? 86 : 14, event.side === 'player' ? 30 : 30); }
    else if (event.type === 'lifeDamage') {
      audio.play('hurt');
      floater(`-${event.amount}`, 'damage', event.side === 'player' ? 86 : 14, 22);
      if (event.side === 'player' && !reducedMotion) {
        state.shake = true;
        setTimeout(() => { state.shake = false; if (state.screen === 'duel') render(); }, 420);
      }
    } else if (event.type === 'unitDamage') {
      const x = 38 + event.lane * 13;
      floater(`-${event.amount}`, 'damage', x, event.side === 'player' ? 58 : 34);
    } else if (event.type === 'ward') audio.play('ward');
    else if (event.type === 'chain') floater('Chain: draw', 'info', 50, 46);
    else if (event.type === 'grow') floater('Grow +1/+1', 'heal', 38 + event.lane * 13, event.side === 'player' ? 58 : 34);
  }
}

function refreshIntent() {
  if (state.duel) state.intent = telegraphIntent(state.duel);
}

function saveRun() {
  if (!state.run || state.screen === 'victory' || state.screen === 'defeat') return;
  const snapshot = {
    seed: state.run.seed,
    duelIndex: state.run.duelIndex,
    playerLife: state.duel && state.screen === 'duel' ? Math.max(1, state.duel.player.life) : state.run.playerLife,
    deck: state.run.deck,
    drafted: state.run.drafted,
    stats: state.run.stats,
  };
  state.saved = snapshot;
  storeJson(SAVE_KEY, snapshot);
}

function updateRecord() {
  const record = state.record ?? { wins: 0, furthest: 0 };
  record.furthest = Math.max(record.furthest, Math.min(2, state.run.duelIndex));
  if (state.screen === 'victory') record.wins += 1;
  state.record = record;
  storeJson(RECORD_KEY, record);
}

function beginDuel() {
  state.duel = createDuel(state.run);
  state.screen = 'duel';
  state.selectedHand = null;
  state.selectedUnit = null;
  state.busy = false;
  state.justDealt = true;
  state.message = `${state.duel.opponent.name}: “${state.duel.opponent.taunt}”`;
  if (!loadJson('thornledger-tutorial-done')) state.tutorialStep = 0;
  refreshIntent();
  audio.play('deal');
  render();
  setTimeout(() => { state.justDealt = false; }, 700);
  saveRun();
}

function startRun(seed) {
  const runSeed = seed ?? seedFromLocation(window.location) ?? `run-${Math.floor(Math.random() * 1e9)}`;
  state.run = createRun(runSeed);
  state.overlay = null;
  beginDuel();
}

function continueRun() {
  const saved = state.saved;
  if (!saved) return;
  state.run = {
    seed: saved.seed,
    duelIndex: saved.duelIndex,
    playerLife: saved.playerLife,
    deck: saved.deck,
    drafted: saved.drafted ?? [],
    stats: saved.stats,
    phase: 'duel',
  };
  state.overlay = null;
  beginDuel();
}

function finishDuelIfDecided() {
  if (!state.duel?.winner) return false;
  absorbDuelStats(state.run, state.duel);
  state.busy = false;
  if (state.duel.winner === 'enemy') {
    state.screen = 'defeat';
    audio.play('lose');
    storeJson(SAVE_KEY, null);
    state.saved = null;
    updateRecord();
    render();
    return true;
  }
  if (state.run.duelIndex >= 2) {
    state.run.duelIndex = 3;
    state.screen = 'victory';
    audio.play('win');
    storeJson(SAVE_KEY, null);
    state.saved = null;
    updateRecord();
    render();
    return true;
  }
  state.draftChoices = draftOptions(state.run);
  state.screen = 'draft';
  audio.play('draft');
  render();
  return true;
}

function afterPlayerAction(eventsBefore) {
  presentEvents(state.duel.events, eventsBefore);
  state.selectedHand = null;
  state.selectedUnit = null;
  refreshIntent();
  render();
  finishDuelIfDecided();
}

function tryPlayCard(handIndex, lane) {
  if (state.screen !== 'duel' || state.busy || state.overlay) return;
  const blocker = playBlocker(state.duel, 'player', handIndex, lane);
  if (blocker) {
    state.message = blocker;
    audio.play('error');
    render();
    return;
  }
  const eventsBefore = state.duel.events.length;
  const result = playCard(state.duel, 'player', handIndex, lane);
  if (result.ok) {
    state.message = `${result.unit.name} planted in lane ${lane + 1}. ${result.unit.ready ? 'Swift — it can strike now.' : 'It roots until next turn.'}`;
    afterPlayerAction(eventsBefore);
  }
}

function tryAttack(targetLane) {
  if (state.screen !== 'duel' || state.busy || state.overlay || state.selectedUnit === null) return;
  const eventsBefore = state.duel.events.length;
  const attacker = state.duel.player.lanes[state.selectedUnit];
  const result = attackWith(state.duel, 'player', state.selectedUnit, targetLane);
  if (!result.ok) {
    state.message = result.error;
    audio.play('error');
    render();
    return;
  }
  state.message = targetLane === 'life'
    ? `${attacker.name} strikes for ${attacker.power}!`
    : `${attacker.name} trades blows in lane ${targetLane + 1}.`;
  afterPlayerAction(eventsBefore);
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, reducedMotion ? Math.min(ms, 60) : ms));

/** The rival's turn, one readable step at a time. */
async function runEnemyTurn() {
  state.busy = true;
  state.selectedHand = null;
  state.selectedUnit = null;
  refreshIntent();
  render();
  await wait(650);
  const rng = createRng(`${state.run.seed}:ai:${state.duel.duelIndex}:${state.duel.turn}`);
  let guard = 0;
  while (!state.duel.winner && guard < 24) {
    const action = chooseNextAction(state.duel, 'enemy', rng);
    if (!action) break;
    const eventsBefore = state.duel.events.length;
    const result = applyAction(state.duel, 'enemy', action);
    if (!result.ok) break;
    presentEvents(state.duel.events, eventsBefore);
    state.message = state.duel.log[state.duel.log.length - 1];
    render();
    guard += 1;
    await wait(780);
  }
  if (finishDuelIfDecided()) return;
  const eventsBefore = state.duel.events.length;
  endTurn(state.duel, 'enemy');
  presentEvents(state.duel.events, eventsBefore);
  state.busy = false;
  state.justDealt = true;
  state.message = `Your turn ${state.duel.turn}. ${state.duel.player.sap} Sap — read the intent, then plant.`;
  audio.play('turn');
  refreshIntent();
  render();
  setTimeout(() => { state.justDealt = false; }, 700);
  saveRun();
}

async function endPlayerTurn() {
  if (state.screen !== 'duel' || state.busy || state.overlay || state.duel.active !== 'player') return;
  const eventsBefore = state.duel.events.length;
  endTurn(state.duel, 'player');
  presentEvents(state.duel.events, eventsBefore);
  if (finishDuelIfDecided()) return;
  await runEnemyTurn();
}

function handleAction(action, { index, lane }) {
  audio.unlock();
  if (action === 'start-run' || action === 'restart-run') startRun();
  else if (action === 'continue-run') continueRun();
  else if (action === 'to-title') {
    state.screen = 'title';
    state.overlay = null;
    state.saved = loadJson(SAVE_KEY);
    render();
  } else if (action === 'howto') { state.overlay = 'howto'; render(); }
  else if (action === 'pause') { if (state.screen === 'duel') { state.overlay = 'pause'; render(); } }
  else if (action === 'close-overlay') { state.overlay = null; render(); }
  else if (action === 'mute') { state.muted = audio.toggleMute(); render(); }
  else if (action === 'tutorial-next') {
    state.tutorialStep += 1;
    if (state.tutorialStep > 2) {
      state.tutorialStep = null;
      storeJson('thornledger-tutorial-done', true);
    }
    render();
  } else if (action === 'select-card') {
    if (state.busy || state.overlay || state.duel?.active !== 'player') return;
    state.selectedUnit = null;
    state.selectedHand = state.selectedHand === index ? null : index;
    if (state.selectedHand !== null) {
      const def = CARD_BY_ID[state.duel.player.hand[index]];
      state.message = def.cost > state.duel.player.sap
        ? `${def.name} needs ${def.cost} Sap — you have ${state.duel.player.sap}.`
        : `${def.name} selected. Choose a lane${state.duel.player.lanes.some((u) => u?.suit === def.suit) ? ' beside a matching suit for Resonance' : ''}.`;
      audio.play('select');
    }
    render();
  } else if (action === 'play-lane') {
    if (state.selectedHand !== null) tryPlayCard(state.selectedHand, lane);
  } else if (action === 'drop-card') {
    tryPlayCard(index, lane);
  } else if (action === 'select-unit') {
    if (state.busy || state.overlay) return;
    state.selectedHand = null;
    state.selectedUnit = state.selectedUnit === lane ? null : lane;
    if (state.selectedUnit !== null) {
      const unit = state.duel.player.lanes[lane];
      state.message = state.duel.enemy.lanes[lane]
        ? `${unit.name} ready. Click an enemy unit to attack it.`
        : `${unit.name} ready — lane ${lane + 1} is open. Strike life, or hit another lane.`;
      audio.play('select');
    }
    render();
  } else if (action === 'attack-unit') {
    tryAttack(lane);
  } else if (action === 'attack-life') {
    tryAttack('life');
  } else if (action === 'end-turn') {
    endPlayerTurn();
  } else if (action === 'draft-pick') {
    const cardId = state.draftChoices[index];
    if (!cardId) return;
    applyDraft(state.run, cardId);
    audio.play('draft');
    beginDuel();
  }
}

bindInput(root, {
  unlockAudio: () => audio.unlock(),
  action: handleAction,
  refresh: render,
  numberKey(index) {
    if (state.screen === 'draft') handleAction('draft-pick', { index, lane: null });
    else if (state.screen === 'duel' && index < state.duel.player.hand.length) {
      handleAction('select-card', { index, lane: null });
    }
  },
  laneFocus(delta) {
    if (state.screen !== 'duel') return;
    state.laneCursor = Math.max(0, Math.min(2, state.laneCursor + delta));
    state.message = `Lane ${state.laneCursor + 1} focused. Enter to ${state.selectedHand !== null ? 'plant there' : state.selectedUnit !== null ? 'attack there' : 'confirm'}.`;
    render();
    const slots = root.querySelectorAll('.lane-row-mine .lane-slot');
    slots[state.laneCursor]?.classList.add('cursor-lane');
  },
  confirm() {
    if (state.screen !== 'duel') return;
    if (state.selectedHand !== null) tryPlayCard(state.selectedHand, state.laneCursor);
    else if (state.selectedUnit !== null) {
      if (state.duel.enemy.lanes[state.selectedUnit] || state.laneCursor !== state.selectedUnit) tryAttack(state.laneCursor);
      else tryAttack('life');
    }
  },
  escape() {
    if (state.overlay) { state.overlay = null; render(); }
    else if (state.screen === 'duel') { state.overlay = 'pause'; render(); }
    else if (state.selectedHand !== null || state.selectedUnit !== null) {
      state.selectedHand = null;
      state.selectedUnit = null;
      render();
    }
  },
  tabLane(event) {
    if (state.screen !== 'duel' || state.selectedHand === null) return;
    event.preventDefault();
    state.laneCursor = (state.laneCursor + (event.shiftKey ? 2 : 1)) % 3;
    render();
    root.querySelectorAll('.lane-row-mine .lane-slot')[state.laneCursor]?.classList.add('cursor-lane');
  },
});

/** Boot: screenshot staging when asked, otherwise the title screen. */
function boot() {
  const seed = seedFromLocation(window.location) ?? 'glasshouse-7';
  const shot = shotFromLocation(window.location);
  state.run = createRun(seed);
  if (shot === 'duel') {
    const staged = stageDuelShot(seed);
    state.run = staged.run;
    state.duel = staged.duel;
    state.intent = staged.intent;
    state.screen = 'duel';
    state.selectedHand = 0;
    state.selectedUnit = 2;
    state.message = 'Lane 3 is open — Barb Hound can strike Cassian for 2, or plant Scarlet Mantis with Swift.';
  } else if (shot === 'victory') {
    state.run = stageVictoryShot(seed).run;
    state.screen = 'victory';
  } else if (shot === 'defeat') {
    state.run = stageDefeatShot(seed).run;
    state.screen = 'defeat';
  } else if (shot === 'draft') {
    const staged = stageDraftShot(seed);
    state.run = staged.run;
    state.draftChoices = staged.draftChoices;
    state.screen = 'draft';
  } else {
    state.screen = 'title';
  }
  render();
}

document.addEventListener('visibilitychange', () => audio.setSuspended(document.hidden));
window.addEventListener('beforeunload', saveRun);

boot();
