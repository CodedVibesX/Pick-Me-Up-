# Everyone Holds

A single player game about a cruel summoning app, and the people inside it.

A sea hangs where the sky should be, and it is coming down. One tower still holds it up. You stay outside that world. You call ordinary people up from the towns below, house them on one island, send them up the tower, watch each climb as it happens, and talk to the ones who come back. When someone dies, they are gone for good.

The title is a working title.

## What you can do today

- Start a new game, pick a first hero from three, and make the first ten pull.
- Look down on the island. Everyone on your roster stands on it as a small pixel figure. Hover over one to see their full art.
- Open the roster and a hero's page, and talk to them. For now a stand in voice answers with lines from that hero's own file.
- Choose who is a climber, then send a party through the gate. Watch the climb as a log, give up to three orders, and read the result. A climb is saved round by round, so closing the page does not undo it.
- Give people jobs: rest, the training track, the kitchen. A day turns when you clear a new floor or come back on a later date, and a hall report says what it did.
- Watch a low star show a skill nobody knew they had.
- Open the Binding House after floor 3. It shows the real numbers first.
- Visit the wall where the dead are named.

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
| `src/engine` | The rules: summoning, the roster, climbs, saves. No screen code, and seeded dice that live in the save. |
| `src/data` | The cast as data. |
| `src/ports` | Who speaks for a hero, and what one voice call may see. |
| `src/ui` | The screens. |
| `heroes` | One voice file per named hero. |
| `docs` | The story bible, the cast sheet and the art prompts. |
| `public/art` | Portraits, pixel figures and backgrounds. |
| `tests` | Tests for the rules, the screens, the voices and the publish guard. |
| `scripts` | The publish guard, which runs before every push. |

Built with [Preact](https://preactjs.com), TypeScript and Vite. The story bible holds the full answer to the game's mystery under a heading that says so. Skip that heading if you want to find out by playing.
