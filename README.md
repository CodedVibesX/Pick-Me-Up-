# Pick Me Up

A small living world, seen from a high diagonal camera, where villagers walk around, build things, and talk to each other.

This is the first test world. All of the art in it is placeholder art drawn by code, so the look can be swapped for real artwork later without changing how the world works.

The design is changing. DESIGN.md describes the game that comes next. The code here is still the test world until that build starts.

## What is in the test world

- A forest clearing with a pond, a path, a campfire, and a log pile.
- Four villagers who fetch timber, carry it to a building plot, and hammer.
- Two buildings that go up in stages: plot, foundation, frame, walls, finished.
- Short conversations in speech bubbles.
- A camera you can drag around and zoom, and a speed control.

## Run it

You need [Node.js](https://nodejs.org) installed.

```
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173.

## Check it

```
npm run check
```

This runs the type check, the tests and a production build.

## Where things live

| Folder | What it holds |
| --- | --- |
| `src/art` | Code that draws the placeholder art: villagers, trees, buildings, the ground. |
| `src/world` | The map, the diagonal grid, and route finding. |
| `src/sim` | The village itself: who goes where, who builds what, who says what. |
| `src/scenes` | The game screen that puts the art and the village together. |
| `src/ui` | The status panel and speech bubbles. |
| `tests` | Tests for the village and for the publish guard. |
| `scripts` | The publish guard, which runs before every push. |

Built with [Phaser](https://phaser.io) 4, TypeScript, and Vite.
