// Every visible surface of Thornledger, rendered as HTML strings: the glasshouse
// backdrop, procedural card art, the duel table, and the run's bookend screens.

import { CARD_BY_ID, KEYWORDS, OPPONENTS, SUITS, SUIT_ORDER, cardRulesText } from './cards.js';

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/** The suit mark: shape first, colour second, so suits read at thumbnail size. */
export function suitShapeSvg(suitId, size = 18) {
  const suit = SUITS[suitId];
  const shapes = {
    thorn: '<path d="M12 2 L22 21 L2 21 Z" />',
    rain: '<path d="M12 2 C12 2 4 12 4 16 a8 8 0 0 0 16 0 C20 12 12 2 12 2Z" />',
    sun: '<circle cx="12" cy="12" r="9" />',
    root: '<rect x="4" y="4" width="16" height="16" rx="2" />',
  };
  return `<svg class="suit-mark" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><g fill="${suit.color}" stroke="#fff8" stroke-width="1.4">${shapes[suitId]}</g></svg>`;
}

function artHash(text) {
  let h = 7;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return h;
}

/**
 * Procedural creature portrait for a card: arched glass, layered leaves, and a
 * silhouette whose horns, ears, wings or crown come from its archetype.
 */
export function cardArtSvg(def) {
  const suit = SUITS[def.suit];
  const h = artHash(def.art);
  const lean = (h % 13) - 6;
  const leafCount = 3 + (h % 3);
  let leaves = '';
  for (let i = 0; i < leafCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const y = 66 - i * 11;
    const len = 20 + ((h >> i) % 14);
    leaves += `<path d="M60 ${y} Q ${60 + side * len} ${y - 12} ${60 + side * (len + 8)} ${y + 2} Q ${60 + side * len * 0.5} ${y + 6} 60 ${y + 4}Z" fill="${suit.color}" opacity="${0.55 + i * 0.1}"/>`;
  }
  const features = {
    horns: '<path d="M42 30 Q30 12 38 4 Q46 16 50 26Z" fill="#f4e3c2"/><path d="M78 30 Q90 12 82 4 Q74 16 70 26Z" fill="#f4e3c2"/>',
    ears: '<path d="M40 32 L34 8 L54 24Z" fill="#2c2118"/><path d="M80 32 L86 8 L66 24Z" fill="#2c2118"/>',
    wings: '<path d="M44 44 Q10 30 12 58 Q30 66 46 58Z" fill="#ffffff" opacity=".55"/><path d="M76 44 Q110 30 108 58 Q90 66 74 58Z" fill="#ffffff" opacity=".55"/>',
    crown: '<path d="M42 24 L48 8 L60 20 L72 8 L78 24Z" fill="#f2c14e" stroke="#8a5205" stroke-width="2"/>',
    fins: '<path d="M40 48 Q18 44 22 66 Q36 66 44 58Z" fill="#bfe6ff" opacity=".8"/><path d="M80 48 Q102 44 98 66 Q84 66 76 58Z" fill="#bfe6ff" opacity=".8"/>',
    antlers: '<path d="M46 26 Q34 8 24 12 M40 16 Q32 14 28 6" stroke="#6b4423" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M74 26 Q86 8 96 12 M80 16 Q88 14 92 6" stroke="#6b4423" stroke-width="4" fill="none" stroke-linecap="round"/>',
  };
  const featureByArt = {
    imp: 'horns', lancer: 'horns', duelist: 'crown', hound: 'ears', mantis: 'antlers', elder: 'antlers',
    sprite: 'wings', archer: 'ears', heron: 'wings', golem: 'crown', orchid: 'crown', serpent: 'fins',
    squire: 'ears', priest: 'crown', knight: 'horns', fox: 'ears', titan: 'antlers', basilisk: 'fins',
    rat: 'ears', bulwark: 'antlers', troll: 'horns', witch: 'crown', stump: 'antlers', colossus: 'antlers',
  };
  const eyeY = 40 + (h % 5);
  return `<svg class="card-art" viewBox="0 0 120 88" role="img" aria-label="${escapeHtml(def.name)} illustration">
    <rect width="120" height="88" fill="${suit.deep}"/>
    <path d="M8 88 V34 Q60 -14 112 34 V88" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="3"/>
    <path d="M28 88 V40 Q60 4 92 40 V88" fill="none" stroke="#ffffff" stroke-opacity=".22" stroke-width="2"/>
    <circle cx="${24 + (h % 70)}" cy="18" r="11" fill="${suit.pale}" opacity=".5"/>
    ${leaves}
    <g transform="rotate(${lean} 60 60)">
      ${features[featureByArt[def.art] ?? 'ears']}
      <path d="M60 88 C48 70 42 56 44 42 Q46 26 60 24 Q74 26 76 42 C78 56 72 70 60 88Z" fill="${suit.color}"/>
      <path d="M60 88 C54 72 52 58 54 44 Q60 38 66 44 C68 58 66 72 60 88Z" fill="${suit.pale}" opacity=".65"/>
      <circle cx="52" cy="${eyeY}" r="3.4" fill="#1d140d"/><circle cx="68" cy="${eyeY}" r="3.4" fill="#1d140d"/>
      <circle cx="53" cy="${eyeY - 1}" r="1.1" fill="#fff"/><circle cx="69" cy="${eyeY - 1}" r="1.1" fill="#fff"/>
      <path d="M54 ${eyeY + 9} Q60 ${eyeY + 13} 66 ${eyeY + 9}" stroke="#1d140d" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    </g>
    <path d="M0 88 Q30 76 60 84 T120 80 V88Z" fill="#10251b" opacity=".75"/>
  </svg>`;
}

/** A duelist portrait medallion, each rival drawn with her own silhouette. */
export function portraitSvg(opponent, size = 84) {
  const palettes = {
    mabel: { bg: '#174a73', robe: '#3e9be9', skin: '#f2c9a4', hair: '#dfe9f2', accent: '#43b581' },
    cassian: { bg: '#7c1d24', robe: '#e5484d', skin: '#e8b08a', hair: '#2c1a12', accent: '#f2a81d' },
    vesper: { bg: '#2c2140', robe: '#7a5fd0', skin: '#f0d7c8', hair: '#171126', accent: '#e5484d' },
  };
  const p = palettes[opponent.portrait] ?? palettes.mabel;
  const extras = {
    mabel: '<path d="M30 34 Q50 6 70 34 L64 30 Q50 16 36 30Z" fill="#dfe9f2"/><circle cx="72" cy="26" r="5" fill="#43b581"/>',
    cassian: '<path d="M28 40 Q24 14 50 12 Q76 14 72 40 L64 26 Q50 18 36 26Z" fill="#2c1a12"/><path d="M74 30 l8 -12 l2 14Z" fill="#e5484d"/>',
    vesper: '<path d="M26 46 Q22 10 50 8 Q78 10 74 46 L66 24 Q50 14 34 24Z" fill="#171126"/><path d="M38 16 L44 4 L50 14 L56 4 L62 16Z" fill="#c9d6e8"/>',
  };
  return `<svg class="portrait" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${escapeHtml(opponent.name)}">
    <rect width="100" height="100" rx="14" fill="${p.bg}"/>
    <path d="M10 100 V38 Q50 2 90 38 V100" fill="none" stroke="#ffffff" stroke-opacity=".4" stroke-width="3"/>
    <path d="M18 100 Q24 66 50 62 Q76 66 82 100Z" fill="${p.robe}"/>
    <circle cx="50" cy="42" r="19" fill="${p.skin}"/>
    ${extras[opponent.portrait] ?? ''}
    <circle cx="43" cy="42" r="2.4" fill="#20150f"/><circle cx="57" cy="42" r="2.4" fill="#20150f"/>
    <path d="M44 52 Q50 56 56 52" stroke="#20150f" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="74" r="6" fill="${p.accent}" stroke="#fff" stroke-width="1.6"/>
    <path d="M8 100 Q20 84 30 96 M92 100 Q80 84 70 96" stroke="${p.accent}" stroke-width="4" fill="none" stroke-linecap="round"/>
  </svg>`;
}

/** The arched glasshouse that sits behind every screen. */
export function glasshouseBackdropHtml() {
  let arches = '';
  for (let i = 0; i < 7; i++) {
    const x = 40 + i * 185;
    arches += `<path d="M${x} 720 V300 Q${x + 92} 60 ${x + 185} 300 V720" fill="none" stroke="#bfe6d8" stroke-opacity=".16" stroke-width="5"/>`;
  }
  let plants = '';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % 1280;
    const tall = 60 + ((i * 67) % 130);
    const side = i % 2 ? 1 : -1;
    plants += `<path d="M${x} 720 Q${x + side * 26} ${720 - tall * 0.6} ${x + side * 44} ${720 - tall}" stroke="#1e5c40" stroke-opacity=".55" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    plants += `<ellipse cx="${x + side * 48}" cy="${716 - tall}" rx="22" ry="10" fill="#2a7a52" opacity=".4" transform="rotate(${side * -28} ${x + side * 48} ${716 - tall})"/>`;
  }
  return `<svg class="backdrop" viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0d2b33"/><stop offset=".55" stop-color="#123a2e"/><stop offset="1" stop-color="#0a1f18"/>
    </linearGradient></defs>
    <rect width="1280" height="720" fill="url(#sky)"/>
    <circle cx="1060" cy="110" r="64" fill="#ffe9bd" opacity=".8"/>
    <circle cx="1060" cy="110" r="96" fill="#ffe9bd" opacity=".18"/>
    ${arches}${plants}
    <rect y="648" width="1280" height="72" fill="#08170f" opacity=".72"/>
  </svg>`;
}

function keywordChipsHtml(def) {
  return def.keywords.map((k) => `<span class="kw kw-${k}" title="${escapeHtml(KEYWORDS[k].text)}">${escapeHtml(cardRulesText({ ...def, keywords: [k] }))}</span>`).join('');
}

/** A full hand card: cost, suit, art, keywords and power/health all legible. */
export function handCardHtml(cardId, options = {}) {
  const def = CARD_BY_ID[cardId];
  const suit = SUITS[def.suit];
  const classes = ['card', `suit-${def.suit}`];
  if (options.selected) classes.push('is-selected');
  if (options.unaffordable) classes.push('is-unaffordable');
  if (options.small) classes.push('is-small');
  if (options.dealt) classes.push('is-dealt');
  const tag = options.button ? 'button' : 'article';
  const attrs = options.button
    ? `type="button" data-action="${options.action ?? 'select-card'}" data-index="${options.index}" aria-label="Select ${escapeHtml(def.name)}, cost ${def.cost} Sap, ${def.power} power, ${def.health} health, ${escapeHtml(cardRulesText(def))}" aria-pressed="${Boolean(options.selected)}"`
    : `aria-label="${escapeHtml(def.name)}"`;
  return `<${tag} class="${classes.join(' ')}" style="--suit:${suit.color};--suit-deep:${suit.deep};--suit-pale:${suit.pale};--tilt:${options.tilt ?? 0}deg" ${attrs}>
    <span class="card-top"><span class="cost-badge" title="Sap cost">${def.cost}</span>
    <span class="card-name">${escapeHtml(def.name)}</span>${suitShapeSvg(def.suit, 17)}</span>
    ${cardArtSvg(def)}
    <span class="card-suitline">${suit.name} · ${suit.shape}</span>
    <span class="card-keywords">${keywordChipsHtml(def)}</span>
    ${options.small ? '' : `<span class="card-flavour">${escapeHtml(def.flavour)}</span>`}
    <span class="stat-badge stat-power" title="Power">${def.power}</span>
    <span class="stat-badge stat-health" title="Health">${def.health}</span>
  </${tag}>`;
}

/** A unit standing in a lane, with ward shield and readiness made obvious. */
export function unitCardHtml(unit, options = {}) {
  if (!unit) return '';
  const def = CARD_BY_ID[unit.cardId];
  const suit = SUITS[unit.suit];
  const classes = ['unit', `suit-${unit.suit}`];
  if (unit.ready && options.mine) classes.push('is-ready');
  if (options.selected) classes.push('is-selected');
  if (options.targetable) classes.push('is-targetable');
  if (unit.health < unit.maxHealth) classes.push('is-hurt');
  const tag = options.button ? 'button' : 'article';
  const attrs = options.button
    ? `type="button" data-action="${options.action}" data-lane="${unit.lane}" aria-label="${escapeHtml(unit.name)}, ${unit.power} power, ${unit.health} health${unit.ward ? `, ward ${unit.ward}` : ''}${unit.ready ? ', ready to attack' : ''}"`
    : '';
  return `<${tag} class="${classes.join(' ')}" style="--suit:${suit.color};--suit-deep:${suit.deep};--suit-pale:${suit.pale}" ${attrs}>
    <span class="unit-top">${suitShapeSvg(unit.suit, 15)}<span class="unit-name">${escapeHtml(unit.name)}</span>
    ${unit.ward ? `<span class="ward-badge" title="Ward shield absorbs damage first">Ward ${unit.ward}</span>` : ''}</span>
    ${cardArtSvg(def)}
    <span class="unit-keywords">${escapeHtml(cardRulesText(def))}${unit.resonated ? ' · Resonance' : ''}</span>
    <span class="stat-badge stat-power">${unit.power}</span>
    <span class="stat-badge stat-health">${unit.health}</span>
    ${unit.ready && options.mine ? '<span class="ready-flag">READY</span>' : ''}
    ${unit.justPlayed && !unit.ready ? '<span class="rooting-flag">ROOTING</span>' : ''}
  </${tag}>`;
}

function lifeOrbHtml(label, life, maxLife, tone) {
  const pct = Math.max(0, Math.min(100, (life / maxLife) * 100));
  return `<div class="life-orb life-${tone}" aria-label="${escapeHtml(label)} life ${life} of ${maxLife}">
    <span class="life-heart">♥</span><strong>${Math.max(0, life)}</strong>
    <span class="life-bar"><i style="width:${pct}%"></i></span><small>${escapeHtml(label)}</small></div>`;
}

function sapPipsHtml(sap, maxSap) {
  let pips = '';
  for (let i = 0; i < Math.max(maxSap, 1); i++) pips += `<i class="${i < sap ? 'on' : ''}"></i>`;
  return `<div class="sap" aria-label="Sap ${sap} of ${maxSap}"><span class="sap-label">SAP ${sap}/${maxSap}</span><span class="sap-pips">${pips}</span></div>`;
}

function pileCountsHtml(sideState) {
  return `<div class="piles"><span title="Cards in deck">Deck <b>${sideState.deck.length}</b></span><span title="Cards discarded">Discard <b>${sideState.discard.length}</b></span><span title="Cards in hand">Hand <b>${sideState.hand.length}</b></span></div>`;
}

function laneSlotHtml(state, side, lane) {
  const duel = state.duel;
  const unit = duel[side].lanes[lane];
  const mine = side === 'player';
  const canPlace = mine && state.selectedHand !== null && !unit && duel.active === 'player' && !state.busy;
  const canTarget = !mine && state.selectedUnit !== null && unit && !state.busy;
  const intentLane = side === 'enemy' && state.intent?.lane === lane;
  const classes = ['lane-slot', mine ? 'lane-mine' : 'lane-foe'];
  if (canPlace) classes.push('can-place');
  if (canTarget) classes.push('can-target');
  if (intentLane) classes.push('intent-lane');
  const inner = unit
    ? unitCardHtml(unit, {
      mine,
      selected: mine && state.selectedUnit === lane,
      targetable: canTarget,
      button: (mine && unit.ready && duel.active === 'player') || canTarget,
      action: mine ? 'select-unit' : 'attack-unit',
    })
    : `<span class="lane-ghost">${suitShapeSvg(SUIT_ORDER[lane % 4], 22)}<small>Lane ${lane + 1}${canPlace ? ' — plant here' : ''}</small></span>`;
  const slotTag = canPlace ? 'button' : 'div';
  const slotAttrs = canPlace ? `type="button" data-action="play-lane" data-lane="${lane}" aria-label="Play selected card in lane ${lane + 1}"` : '';
  return `<${slotTag} class="${classes.join(' ')}" ${slotAttrs}>${inner}</${slotTag}>`;
}

function enemyHandHtml(state) {
  const cards = state.duel.enemy.hand.map((id, i) => {
    const def = CARD_BY_ID[id];
    const suit = SUITS[def.suit];
    const planned = state.intent?.cardId === id;
    return `<div class="foe-card ${planned ? 'is-planned' : ''}" style="--suit:${suit.color};--suit-deep:${suit.deep}" title="${escapeHtml(def.name)} — ${def.cost} Sap, ${def.power}/${def.health}, ${escapeHtml(cardRulesText(def))}">
      <span class="foe-cost">${def.cost}</span>${suitShapeSvg(def.suit, 14)}
      <span class="foe-name">${escapeHtml(def.name)}</span>
      <span class="foe-stats">${def.power} PWR · ${def.health} HP</span>
      ${planned ? '<span class="foe-plan">PLANNED</span>' : ''}
    </div>`;
  }).join('');
  return `<div class="foe-hand" aria-label="Opponent hand, face up">${cards || '<span class="foe-empty">No cards in hand</span>'}</div>`;
}

function playerHandHtml(state) {
  const duel = state.duel;
  const cards = duel.player.hand.map((id, i) => handCardHtml(id, {
    button: true,
    index: i,
    selected: state.selectedHand === i,
    unaffordable: CARD_BY_ID[id].cost > duel.player.sap || duel.active !== 'player',
    tilt: (i - (duel.player.hand.length - 1) / 2) * 1.6,
    dealt: state.justDealt,
  })).join('');
  return `<div class="player-hand" role="group" aria-label="Your hand">${cards || '<p class="hand-empty">Your hand is empty — end the turn to draw.</p>'}</div>`;
}

function suitLegendHtml() {
  return `<div class="suit-legend"><h3>Four houses</h3>${SUIT_ORDER.map((id) => {
    const s = SUITS[id];
    return `<p>${suitShapeSvg(id, 16)}<b style="color:${s.color}">${s.name}</b><span>${s.motto}</span></p>`;
  }).join('')}
  <p class="resonance-note"><b>Resonance:</b> plant beside a matching suit for +1/+1.</p></div>`;
}

/** The duel table: rival and intent above, three lanes, your hand below. */
export function duelScreenHtml(state) {
  const duel = state.duel;
  const opp = duel.opponent;
  const myTurn = duel.active === 'player' && !duel.winner && !state.busy;
  const selectedUnit = state.selectedUnit !== null ? duel.player.lanes[state.selectedUnit] : null;
  const canStrikeLife = selectedUnit && !duel.enemy.lanes[state.selectedUnit] && myTurn;
  const logLines = duel.log.slice(-4).map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  return `<section class="screen duel-screen ${state.shake ? 'is-shaking' : ''}" aria-label="Duel against ${escapeHtml(opp.name)}">
    <header class="duel-header">
      <div class="brand-mini">${suitShapeSvg('thorn', 18)} THORNLEDGER</div>
      <div class="duel-progress" aria-label="Duel ${duel.duelIndex + 1} of 3">
        ${OPPONENTS.map((o, i) => `<span class="duel-pip ${i < duel.duelIndex ? 'done' : i === duel.duelIndex ? 'now' : ''}">${i + 1}. ${escapeHtml(o.name.split(',')[0].split(' the ')[0])}</span>`).join('<i class="pip-arrow">›</i>')}
      </div>
      <div class="header-actions">
        <button type="button" data-action="howto" aria-label="How to play">? Rules</button>
        <button type="button" data-action="mute" aria-label="Toggle sound (M)">${state.muted ? '🔇 Muted' : '🔊 Sound'}</button>
        <button type="button" data-action="pause" aria-label="Pause (Esc)">⏸ Pause</button>
      </div>
    </header>

    <div class="duel-grid">
      <aside class="rail rail-left">
        <div class="rival-card">
          ${portraitSvg(opp, 92)}
          <h2>${escapeHtml(opp.name)}</h2>
          <p class="rival-title">${escapeHtml(opp.title)}</p>
          ${lifeOrbHtml(opp.name.split(/[ ,]/)[0], duel.enemy.life, duel.enemy.maxLife, 'foe')}
          ${pileCountsHtml(duel.enemy)}
          <p class="rival-style">${escapeHtml(opp.style)}</p>
          <p class="rival-taunt">“${escapeHtml(opp.taunt)}”</p>
        </div>
        <div class="intent-box" aria-live="polite">
          <h3>⚠ Read the rival</h3>
          <p class="intent-head">${escapeHtml(state.intent?.headline ?? '')}</p>
          <p>${escapeHtml(state.intent?.detail ?? '')}</p>
        </div>
        <div class="rival-houses">
          <h3>Rival's houses</h3>
          <p>${opp.suits.map((id) => `<span class="house-chip">${suitShapeSvg(id, 15)} ${SUITS[id].name}</span>`).join('')}</p>
          <p class="rail-tip">Tip: ${['Ward walls blunt her rain; Pierce spills past them.', 'Block his open lanes — Pierce punishes a single blocker.', 'She chains draws, so race her life before her hand refills.'][duel.duelIndex]}</p>
        </div>
      </aside>

      <div class="table-centre">
        ${enemyHandHtml(state)}
        <div class="lane-row lane-row-foe">${[0, 1, 2].map((lane) => laneSlotHtml(state, 'enemy', lane)).join('')}</div>
        <div class="table-divider">
          <span class="turn-banner ${myTurn ? 'mine' : 'theirs'}">${duel.winner ? 'Duel decided' : myTurn ? `✦ Your turn ${duel.turn} — plant, then strike` : state.busy ? `✦ ${escapeHtml(opp.name)} is moving…` : `Turn ${duel.turn}`}</span>
          ${canStrikeLife ? `<button type="button" class="strike-life" data-action="attack-life">⚔ Strike ${escapeHtml(opp.name.split(',')[0])} for ${selectedUnit.power}</button>` : ''}
        </div>
        <div class="lane-row lane-row-mine">${[0, 1, 2].map((lane) => laneSlotHtml(state, 'player', lane)).join('')}</div>
        ${playerHandHtml(state)}
      </div>

      <aside class="rail rail-right">
        <div class="you-card">
          <h2>You, the Ledger-Keeper</h2>
          ${lifeOrbHtml('Your life', duel.player.life, duel.player.maxLife, 'mine')}
          ${sapPipsHtml(duel.player.sap, duel.player.maxSap)}
          ${pileCountsHtml(duel.player)}
          <button type="button" class="end-turn" data-action="end-turn" ${myTurn ? '' : 'disabled'} aria-label="End turn (E)">End Turn ⏎</button>
          <p class="hint">${escapeHtml(state.message ?? 'Pick a card, then a lane. Ready units attack.')}</p>
        </div>
        ${suitLegendHtml()}
        <div class="duel-log" aria-label="Duel log">${logLines}</div>
      </aside>
    </div>
    <footer class="duel-footer">Keys <b>1–7</b> card · <b>←→</b> lane · <b>Enter</b> plant/strike · <b>E</b> end turn · <b>M</b> mute · <b>Esc</b> pause &nbsp;|&nbsp; Seed ${escapeHtml(state.run.seed)}</footer>
    <div class="floaters" aria-hidden="true">${(state.floaters ?? []).map((f) => `<span class="floater floater-${f.tone}" style="left:${f.x}%;top:${f.y}%">${escapeHtml(f.text)}</span>`).join('')}</div>
  </section>`;
}

function previewFanHtml() {
  const ids = ['rose-duelist', 'storm-orchid', 'dawn-titan', 'ancient-stump'];
  return `<div class="preview-fan" aria-hidden="true">${ids.map((id, i) => handCardHtml(id, { tilt: (i - 1.5) * 5 })).join('')}</div>`;
}

/** Title screen with run entry points, rival ladder and card preview. */
export function titleScreenHtml(state) {
  const saved = state.saved;
  return `<section class="screen title-screen" aria-label="Thornledger title screen">
    <div class="title-copy">
      <p class="title-kicker">A DECKBUILDING DUEL IN THE GLASSHOUSE</p>
      <h1>THORN<span>LEDGER</span></h1>
      <p class="title-sub">Duel of the Glasshouse — plant three lanes, read your rival's intent,
      draft a stronger deck between duels, and settle the ledger against the Glass Duchess.</p>
      <div class="title-actions">
        <button type="button" class="btn-primary" data-action="start-run">▶ Start Run</button>
        ${saved ? `<button type="button" class="btn-ghost" data-action="continue-run">Continue — Duel ${saved.duelIndex + 1}, ${saved.playerLife} life</button>` : ''}
        <button type="button" class="btn-ghost" data-action="howto">How to Play</button>
        <button type="button" class="btn-ghost" data-action="mute">${state.muted ? '🔇 Muted' : '🔊 Sound on'}</button>
      </div>
      <div class="title-ladder">
        ${OPPONENTS.map((o, i) => `<div class="ladder-rival">${portraitSvg(o, 54)}<div><b>${i + 1}. ${escapeHtml(o.name)}</b><span>${escapeHtml(o.title)} · ${o.life} life</span><small>${escapeHtml(o.style)}</small></div></div>`).join('')}
      </div>
      <p class="title-record">${state.record ? `Glasshouse record: ${state.record.wins} run${state.record.wins === 1 ? '' : 's'} won · furthest duel ${state.record.furthest + 1} of 3` : 'Win a duel, draft 1 of 3 cards, heal 6 — lose once and the run ends.'}</p>
    </div>
    ${previewFanHtml()}
  </section>`;
}

/** Between-duel draft: choose exactly one of three offered cards. */
export function draftScreenHtml(state) {
  const beaten = OPPONENTS[state.run.duelIndex - 1];
  const next = OPPONENTS[state.run.duelIndex];
  return `<section class="screen draft-screen" aria-label="Draft a card">
    <p class="title-kicker">✦ ${escapeHtml(beaten?.name ?? 'Rival')} YIELDS · YOU MEND 6 LIFE ✦</p>
    <h2 class="draft-title">Draft one card for your deck</h2>
    <p class="draft-sub">Your deck grows to ${state.run.deck.length + 1} cards. Next: <b>${escapeHtml(next.name)}</b> — ${escapeHtml(next.style)}</p>
    <div class="draft-row">
      ${state.draftChoices.map((id, i) => `<div class="draft-choice">${handCardHtml(id, { button: true, action: 'draft-pick', index: i })}
        <p>${escapeHtml(KEYWORDS[CARD_BY_ID[id].keywords[0]]?.text ?? '')}</p></div>`).join('')}
    </div>
    <p class="draft-hint">Click a card (or press 1–3). Resonance rewards matching suits side by side.</p>
  </section>`;
}

function runStatsHtml(state) {
  const s = state.run.stats;
  const tiles = [
    ['Duels won', `${s.duelsWon} / 3`],
    ['Turns taken', s.turns],
    ['Damage dealt', s.damageDealt],
    ['Cards planted', s.cardsPlayed],
    ['Units pruned', s.unitsSlain],
    ['Strongest card', s.strongest ? s.strongest.name : '—'],
  ];
  return `<div class="stat-grid">${tiles.map(([label, value]) => `<div class="stat-tile"><small>${label}</small><b>${escapeHtml(value)}</b></div>`).join('')}</div>`;
}

/** The three rivals as a progress row on the end screens. */
function rivalLadderRowHtml(beatenCount) {
  return `<div class="end-ladder">${OPPONENTS.map((o, i) => `
    <div class="end-rival ${i < beatenCount ? 'is-beaten' : 'is-standing'}">
      ${portraitSvg(o, 62)}
      <span>${i < beatenCount ? '✓ beaten' : i === beatenCount ? '✕ your pruner' : 'still waiting'}</span>
      <b>${escapeHtml(o.name.split(/[ ,]/)[0])}</b>
    </div>${i < 2 ? '<i class="end-arrow">›</i>' : ''}`).join('')}
  </div>`;
}

/** Victory screen after the third duelist falls, with the full run ledger. */
export function victoryScreenHtml(state) {
  return `<section class="screen end-screen victory-screen" aria-label="Victory">
    <div class="end-art end-art-win" aria-hidden="true">
      <svg viewBox="0 0 200 160"><path d="M100 150 V70" stroke="#43b581" stroke-width="8" stroke-linecap="round"/>
      <path d="M100 96 Q56 84 44 48 Q84 50 100 84Z" fill="#43b581"/><path d="M100 84 Q144 72 156 36 Q116 38 100 72Z" fill="#7ed6a5"/>
      <g fill="#f2a81d"><circle cx="100" cy="38" r="17"/><circle cx="78" cy="50" r="12"/><circle cx="122" cy="50" r="12"/><circle cx="86" cy="24" r="12"/><circle cx="114" cy="24" r="12"/></g>
      <circle cx="100" cy="38" r="10" fill="#8a5205"/>
      <path d="M40 150 H160" stroke="#f2c14e" stroke-width="6" stroke-linecap="round"/></svg>
    </div>
    <p class="title-kicker">✦ THE LEDGER IS SETTLED ✦</p>
    <h2 class="end-title">VICTORY IN THE GLASSHOUSE</h2>
    <p class="end-sub">Vesper, Glass Duchess, bows among the thorns. All three duelists beaten,
    ${state.run.deck.length} cards in your final deck${state.run.drafted.length ? `, drafted: ${state.run.drafted.map((id) => CARD_BY_ID[id].name).join(', ')}` : ''}.</p>
    ${rivalLadderRowHtml(3)}
    ${runStatsHtml(state)}
    <div class="title-actions centred">
      <button type="button" class="btn-primary" data-action="start-run">▶ New Run</button>
      <button type="button" class="btn-ghost" data-action="to-title">Title Screen</button>
    </div>
  </section>`;
}

/** Defeat screen: the run ends, the ledger keeps the numbers. */
export function defeatScreenHtml(state) {
  const opp = OPPONENTS[state.run.duelIndex];
  return `<section class="screen end-screen defeat-screen" aria-label="Defeat">
    <div class="end-art" aria-hidden="true">${portraitSvg(opp, 128)}</div>
    <p class="title-kicker">THE GLASS CRACKS · RUN ENDED AT DUEL ${state.run.duelIndex + 1}</p>
    <h2 class="end-title end-title-lose">PRUNED BY ${escapeHtml(opp.name.split(',')[0].toUpperCase())}</h2>
    <p class="end-sub">“${escapeHtml(opp.taunt)}” Your deck of ${state.run.deck.length} cards returns to seed.
    Draft for Resonance, block Pierce lanes, and strike only when the trade favours you.</p>
    ${rivalLadderRowHtml(state.run.duelIndex)}
    ${runStatsHtml(state)}
    <div class="title-actions centred">
      <button type="button" class="btn-primary" data-action="start-run">▶ Try a New Run</button>
      <button type="button" class="btn-ghost" data-action="to-title">Title Screen</button>
    </div>
  </section>`;
}

/** Full rules overlay: lanes, sap, keywords, resonance, drafting. */
export function howToPlayHtml() {
  const keywordRows = Object.entries(KEYWORDS).map(([id, k]) => `<p><b>${k.name}</b><span>${k.text}</span></p>`).join('');
  return `<div class="overlay" role="dialog" aria-modal="true" aria-label="How to play Thornledger">
    <div class="overlay-card howto-card">
      <h2>How to Play</h2>
      <div class="howto-columns">
        <div>
          <h3>The duel</h3>
          <p>Beat <b>3 duelists in a row</b>. Your life carries between duels; winning mends 6 and lets you <b>draft 1 of 3 cards</b> into your deck. Lose once and the run ends.</p>
          <p>Each turn your <b>Sap</b> grows by 1 (max 8) and refills. Spend Sap to plant cards into your <b>3 lanes</b> — one unit per lane.</p>
          <p>A unit attacks once per turn, starting the turn after it is planted (<b>Swift</b> excepted). It may hit any enemy unit, or strike the duelist directly only when the lane opposite it is empty. Defenders strike back.</p>
          <p><b>Resonance:</b> planting beside a friendly unit of the same suit grants +1/+1. The rival's hand is face-up and their <b>intent</b> is telegraphed — counter the lane they plan to take.</p>
        </div>
        <div>
          <h3>Keywords</h3>
          <div class="keyword-list">${keywordRows}</div>
          <h3>Controls</h3>
          <p>Click / tap a card then a lane. Keys <b>1–7</b> select, <b>←→</b> move lane focus, <b>Enter</b> plants or strikes, <b>E</b> ends turn, <b>M</b> mutes, <b>Esc</b> pauses.</p>
        </div>
      </div>
      <button type="button" class="btn-primary" data-action="close-overlay">Back to the Glasshouse</button>
    </div>
  </div>`;
}

/** Pause overlay with resume, restart and quit. */
export function pauseHtml(state) {
  return `<div class="overlay" role="dialog" aria-modal="true" aria-label="Paused">
    <div class="overlay-card pause-card">
      <h2>Paused</h2>
      <p>The glasshouse holds its breath. Duel ${state.run.duelIndex + 1} of 3 · seed ${escapeHtml(state.run.seed)}</p>
      <div class="pause-actions">
        <button type="button" class="btn-primary" data-action="close-overlay">▶ Resume</button>
        <button type="button" class="btn-ghost" data-action="restart-run">↻ Restart Run</button>
        <button type="button" class="btn-ghost" data-action="mute">${state.muted ? '🔇 Unmute' : '🔊 Mute'}</button>
        <button type="button" class="btn-ghost" data-action="to-title">Quit to Title</button>
      </div>
    </div>
  </div>`;
}

/** Three-step in-duel tutorial coach marks. */
export function tutorialHtml(step) {
  const steps = [
    ['1 · Plant a card', 'Pick a glowing card in your hand, then choose one of your three lanes. Sap (bottom right) is what you can spend.'],
    ['2 · Mind the lanes', 'Units strike the duelist only through an empty opposite lane. Block the rival’s planned lane — their intent is shown on the left.'],
    ['3 · Strike, then end', 'Ready units glow. Click one, then an enemy unit — or strike life directly. Press End Turn (E) when you are done.'],
  ];
  const [title, body] = steps[Math.min(step, steps.length - 1)];
  return `<div class="tutorial" role="status">
    <b>${title}</b><p>${body}</p>
    <button type="button" data-action="tutorial-next">${step >= steps.length - 1 ? 'Got it ✦' : 'Next ›'}</button>
  </div>`;
}

/** Compose the current screen plus any overlay. */
export function renderAppHtml(state) {
  let screen = '';
  if (state.screen === 'title') screen = titleScreenHtml(state);
  else if (state.screen === 'duel') screen = duelScreenHtml(state);
  else if (state.screen === 'draft') screen = draftScreenHtml(state);
  else if (state.screen === 'victory') screen = victoryScreenHtml(state);
  else if (state.screen === 'defeat') screen = defeatScreenHtml(state);
  let overlay = '';
  if (state.overlay === 'howto') overlay = howToPlayHtml();
  else if (state.overlay === 'pause') overlay = pauseHtml(state);
  const tutorial = state.screen === 'duel' && state.tutorialStep !== null && state.tutorialStep !== undefined
    ? tutorialHtml(state.tutorialStep) : '';
  return `${glasshouseBackdropHtml()}<canvas id="petals" aria-hidden="true"></canvas>${screen}${tutorial}${overlay}`;
}
