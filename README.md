# Block Builder

A packing puzzle about building an Ethereum block. You have 12 seconds to fit in the transactions that pay the most.

**Try it:** https://afox.im/experiments/block-builder/

## How it works

The labels and the guide beside the board explain how this mirrors the real thing: transactions wait, someone picks the ones worth including, and every 12 seconds the block is sealed and joins the chain.

Drag transactions into the 6 by 6 block. Tap one to rotate it. Gold pays most for the space it takes, then pink, violet and lilac. Fill the whole block and its fees are paid twice. A game is five blocks.

## Files

HTML, CSS and JavaScript. There is nothing to install or build.

- `main.js`: the rules and dragging. `SHAPES`, `WEIGHT` and the constants at the top set the balance.
- `scene.js`: the 3D table, pieces and the chain of finished blocks.
- `sound.js`: the effects, made on the spot.
- `music.js` and `tune.mp3`: the background tune, made with the program behind [Tailwind](https://github.com/OMA-AFOX/tailwind)'s soundtrack (`soundtrack/games.py` there).
- `vendor/three.js`: a cut-down build of [three.js](https://threejs.org) (MIT licence).

## Run it

```bash
npx serve .
```

## Publishing

This repo has no website of its own. [arthur-fox-consulting](https://github.com/OMA-AFOX/arthur-fox-consulting) copies the `main` branch into `/experiments/block-builder/` when it is deployed, so changes here go live the next time that site is published. Keep links relative.

## Next

This is a first version. Ideas for making it better:

- Special transactions, such as ones that only pay next to each other
- An endless mode where the blocks get bigger
- Play with the keyboard
