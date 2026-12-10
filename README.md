# Everyone Holds

A single player game about a cruel summoning app, and the people inside it.

A sea hangs where the sky should be, and it is coming down. One tower still holds it up. You stay outside that world. You call ordinary people up from the towns below, house them on one island, send them up the tower, watch each climb as it happens, and talk to the ones who come back. When someone dies, they are gone for good.

The title is a working title.

## What you can do today

- Start a new game, pick a first hero from three, and make the first ten pull.
- Look down on the island. It starts as one stone platform and grows as you clear floors and build, until you drag the map to see all of it. Everyone on your roster stands on it as a small pixel figure. Hover over one to see their full art.
- Open the roster and a hero's page, and talk to them. For now a stand in voice answers with lines from that hero's own file.
- Choose who is a climber, then send a party through the gate. Watch the climb as a log, give up to three orders, and read the result. A climb is saved round by round, so closing the page does not undo it.
- Climb 20 floors in five chapters. Some floors have a rule that nobody knows until someone comes home. Boss floors come in two stages, the log warns one round before the worst blows, and the climb waits for your order.
- Give people jobs: rest, the training track, the kitchen. A day turns when you clear a new floor or come back on a later date, and a hall report says what it did.
- Watch a three star show a skill nobody knew they had.
- Send up to three heroes on the Daily Expedition once floor 5 is cleared. They bring home a stone, and then you choose: come home, or keep going for a second one and risk someone coming back hurt.
- Promote a hero at the Tempering House, one star at a time, up to six. It takes a level, a trained skill, three kinds of stone and a catalyst. You never see inside.
- Pick one of two hallmarks at each promotion. A hallmark is a rare trait, and each of the 12 has one of their own.
- Train skills up to rank 10, and watch them grow by use.
- Give gifts from the Guild Store and find out what each hero likes. Answer a request, and keep the promise.
- Raise the training ground, make catalysts at the measurers' hall, mend a hurt hero at the recovery house, and buy the second ring.
- Open the Binding House after floor 3. It shows the real numbers first.
- Visit the wall where the dead are named.
- Keep up to three games side by side. Take a backup of a game as a file or as text, and load it back in.

## Adding heroes

The first 12 heroes are written by hand in `src/data/cast.ts`. Every other hero is one row in `src/data/roster.json`: an id, a name, a star, a race and a class. The class gives the hero a fight role and a shared set of skills, so a new hero needs no new code. The roster is empty for now.

The importer turns a list of characters and their pictures into roster rows and web pictures. It needs [ffmpeg](https://ffmpeg.org).

```
node scripts/import-cast.mjs --dry
node scripts/import-cast.mjs --write
```

The dry run checks every row, converts the pictures and makes a sheet of small pictures to look over. It changes nothing in the game, and it writes a plain fix line for every row it turns down. The write adds only what a dry run left waiting, and refuses if anything was changed by hand in between.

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
| `src/data` | The cast as data: the 12 written heroes, the roster file for every other hero, and the shared skills of each class. Also the tables of growth: hallmarks, gifts and requests. |
| `src/ports` | Who speaks for a hero, what one voice call may see, and where saves are kept in the browser. |
| `src/ui` | The screens. |
| `heroes` | One voice file per named hero. |
| `docs` | The story bible, the cast sheet and the art prompts. |
| `public/art` | Portraits, pixel figures and backgrounds. |
| `tests` | Tests for the rules, the screens, the voices and the publish guard. |
| `scripts` | The publish guard, which runs before every push, and the cast importer. |

Built with [Preact](https://preactjs.com), TypeScript and Vite. The story bible holds the full answer to the game's mystery under a heading that says so. Skip that heading if you want to find out by playing.
