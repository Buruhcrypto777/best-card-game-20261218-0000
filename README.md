# Thornledger — Duel of the Glasshouse

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Buruhcrypto777/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Buruhcrypto777/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A deckbuilding card duel under glass. You are the Ledger-Keeper, and three
duelists tend the glasshouse between you and the Glass Duchess: Mabel the
Rainkeeper, who walls up and heals; Cassian Thornwright, who prunes straight
for your life total; and Vesper herself, who commands all four houses at once.

## How a run works

Beat all three duelists in a row. Your life carries between duels, winning
mends 6, and after each victory you draft 1 of 3 new cards into your deck.
Lose once and the run ends — the ledger keeps your numbers either way.

Each turn your Sap grows by one and refills. Spend it to plant cards into your
three lanes, one unit per lane. A unit attacks once per turn starting the turn
after it is planted; it can fight any enemy unit, but it only strikes the
duelist directly through an empty opposite lane, and defenders strike back.
That single rule makes every lane a decision: block, trade, or race.

Four houses, told apart by shape as well as colour — Thorn (red triangle,
Pierce and Briar), Rain (blue droplet, Chain draw and Ward), Sun (amber
circle, Bloom healing and Grow), Root (green square, Ward walls). Planting
beside a friendly unit of the same suit triggers **Resonance** for +1/+1, so
where a card goes matters as much as which card you play. Your rival's hand is
face-up and their next move is telegraphed beside the table, so you can counter
the lane they mean to take — if you read it in time.

Keywords: Pierce, Bloom, Ward, Chain, Swift, Briar, Grow and Drain, all
explained on the cards and in the in-game rules panel.

## Controls

Click or tap a card, then a lane — or drag the card onto the lane. Click a
glowing ready unit, then its target. Keyboard: `1`–`7` select a card, arrow
keys move the lane cursor, `Enter` plants or strikes, `E` ends the turn,
`M` mutes, `Esc` pauses. Sound is synthesised live with WebAudio (card slides,
hits, heals, a quiet music-box loop); petals drift on a canvas behind the
table. Progress and your glasshouse record persist in localStorage, and
`?seed=` makes any run reproducible.

## Running it

The game is plain static files with no dependencies and no network requests.
Either open `game/index.html` in a desktop browser, or serve the folder:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

To stage the make.fun entry (copies `game/` and `screenshots/` and writes
`dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Engine tests simulate hundreds of AI-versus-AI duels plus the keyword, lane,
draft and cost rules:

```sh
node --test test/engine.test.mjs
```

## Screenshots

`screenshots/` holds four renders of the game itself, staged deterministically
with `?shot=duel|title|victory|defeat&seed=glasshouse-7`: the mid-duel table
against Cassian (cover), the title screen, and the victory and defeat ledgers.

## Layout

- `game/src/cards.js` — the 24-card catalogue, four suits, three duelists
- `game/src/engine.js` — pure duel rules (no DOM), shared by game, AI and tests
- `game/src/ai.js` — personality-weighted move scoring and intent telegraphs
- `game/src/render.js` — every screen, plus procedural SVG card art and portraits
- `game/src/input.js` — pointer, drag, touch and keyboard
- `game/src/audio.js` — procedural WebAudio sounds and ambience
- `game/src/shots.js` — deterministic screenshot staging (`?shot=duel` etc.)
- `main.ts` — entrypoint that stages the entry and writes the dossier

---

Built for the make.fun bounty above. New to make.fun? Start here:
https://make.fun/?ref=1dmvtzwc
