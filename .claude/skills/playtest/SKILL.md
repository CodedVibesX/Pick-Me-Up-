---
name: playtest
description: Run the game in the browser pane, play the first session through a climb, and report with evidence.
---

# Playtest

Judge the game by running it. Do not ask the owner to check anything that can be checked here.

## Steps

1. Start the game. Use the `game` entry in `.claude/launch.json`. If something already serves the game on port 5173, reuse it and do not start a second server. If packages changed while it ran, stop it and start it again.
2. Open `http://localhost:5173` in the browser pane. The title card should show.
3. Read the console. Any error from the current page load is a finding.
4. Play the first session: touch to start, pick one of the three first heroes, make the standard ten pull, tap through the ten cards, answer the warden's offer.
5. On the island, confirm these with numbers read from the page:

   ```js
   document.querySelectorAll('.figure').length; // one small figure per person on the roster
   document.querySelector('.bar').innerText; // Grit, Keystones and beds
   ```

   Hover over a figure. A card with that hero's full art, name and rank should appear:

   ```js
   document.querySelector('.hover-card strong')?.textContent;
   ```

6. Open the Rift Gate. Only climbers and spare hands can be picked. Tap a trainee to give them a climber bunk if more people are needed. Put people in the front and back rows, and send them through. The log should play line by line. Give one order. Reload the page in the middle of the fight: the same fight must still be there. Then read the result card.

   ```js
   document.querySelectorAll('.log p').length; // lines shown so far
   ```

7. Open a hero's page and talk to them. The reply must come from that hero's own file.
8. Clear a floor for the first time. The result card should say that a new day has come, and the Hall should show a report strip. Open the report and read it. Each line must match what happened.
9. On a hero's page, give a job. On the roster, every named hero shows a status word, and "Rest the idle" gives every idle hero the rest job.
10. After floor 2, open the Training Ground and put someone on the track. After floor 3, open Enhancement: pick a host and a donor, read the numbers, and check that the Confirm button sleeps for a second before it can be pressed. After floor 4, open the Dining Hall and name a Chef.
11. Take a screenshot with the browser tool. The tool reports where it saved the image. Copy that file into `scratch/` with a dated name.

To start again from nothing, open "Saves" at the bottom of the island screen and use "Start a new game here" on an empty game. Before any press that writes, check which game is marked "Playing now". Never erase or replace a game that the owner is playing, and finish the test on the game the page opened with.

## Report

- First line: what can be seen or played now.
- Evidence for each step: the numbers and words read from the page, not an opinion.
- Console: clean, or the errors found.
- Screenshot: the file name in `scratch/`.
- Not checked: anything that could not be verified.
