# Block Builder

A packing puzzle about building an Ethereum block. You have 12 seconds to fit in the transactions that pay the most.

**Try it:** https://oma-afox.github.io/arthur-fox-consulting/experiments/block-builder/

## How it works

Drag transactions into the 6 by 6 block. Tap one to rotate it. Darker pieces pay more for the space they take. Fill the whole block and its fees are paid twice. A game is five blocks.

## Files

Plain HTML, CSS and JavaScript. There is nothing to install or build.

- `main.js`: the rules, dragging and drawing. `SHAPES`, `WEIGHT` and the constants at the top set the balance.

## Run it

```bash
npx serve .
```

## Publishing

This repo has no website of its own. [arthur-fox-consulting](https://github.com/OMA-AFOX/arthur-fox-consulting) copies the `main` branch into `/experiments/block-builder/` when it is deployed, so changes here go live the next time that site is published. Keep links relative.

## Next

This is a first version. Ideas for making it better:

- Special transactions, such as ones that only pay next to each other
- Sound and a proper sealing animation
- Play with the keyboard
