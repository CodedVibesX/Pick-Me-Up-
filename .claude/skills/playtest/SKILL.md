---
name: playtest
description: Run the game in the browser pane, confirm that characters move, build and talk, and report with evidence.
---

# Playtest

Judge the game by running it. Do not ask the owner to check anything that can be checked here.

## Steps

1. Start the game. Use the `game` entry in `.claude/launch.json`. If something already serves the game on port 5173, reuse it and do not start a second server.
2. Open `http://localhost:5173` in the browser pane and wait for the world to appear.
3. Read the console. Any error is a finding.
4. Confirm the three must haves with the handle that the game leaves on the page:

   ```js
   const game = window.__game;
   const scene = game.scene.getScene('world');
   scene.village.villagers.map((v) => [v.look.name, v.state, v.gx, v.gy]);
   scene.village.sites.map((s) => [s.def.id, s.stage, s.progress]);
   document.querySelectorAll('.bubble').length;
   ```

   - Move: positions differ between two readings taken a few seconds apart.
   - Build: a site's stage or progress goes up.
   - Talk: at least one speech bubble appears, and its text can be read on screen.
5. Take a screenshot with the browser tool. The tool reports where it saved the image. Copy that file into `scratch/` with a dated name.
6. Report what was seen.

## When the pane is frozen

Sometimes the pane stops redrawing while the page still reports that it is visible. Check with:

```js
const before = window.__game.loop.frame;
await new Promise((r) => setTimeout(r, 1000));
window.__game.loop.frame - before;
```

A result of zero means the game is not being stepped. That is the pane, not a bug in the game. Step it by hand:

```js
const game = window.__game;
const scene = game.scene.getScene('world');
scene.speed = 8;
let t = performance.now();
for (let n = 0; n < 600; n++) {
  t += 16.6;
  game.step(t, 16.6);
}
scene.speed = 1;
```

Then take the screenshot, and say in the report that the game was stepped by hand.

## Report

- First line: what can be seen or played now.
- Evidence for each must have: the numbers read from the page, not an opinion.
- Console: clean, or the errors found.
- Screenshot: the file name in `scratch/`.
- Not checked: anything that could not be verified.
