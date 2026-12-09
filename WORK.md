Push status: open. Both checks must pass before every push.

# Work

Newest on top. Keep this file short and prune it. The first line is the push status: the guard blocks every push while it says "waiting for go".

## Now

- The game runs. Start it with `npm run dev`. The first session plays through, and climbs work on floors 1 to 6.
- Three games can be kept side by side, and each one saves itself after every action. The Hall footer has a Saves door: play another game, start a new one in an empty place, make a backup, load a backup, or erase with two presses. The game that was already in the browser is Game 1, with nothing to convert.
- A backup is the save as text: a file, or text to copy. It is the only thing that keeps a game safe from a browser that clears its storage. The Saves door says which game is being played and when its last backup was made.
- Inside the app a game only moves forward. There is no copy of a game and no way back in one, so death stays permanent. Loading a backup does bring back whoever died after it was made, and the decision log says so.
- The cast can grow without new code. A hero beyond the 12 is one row in `src/data/roster.json`. The class gives the fight role and a shared set of skills. The roster is empty until the owner's first characters come in, so today the game still plays with the 12.
- The importer is ready: `node scripts/import-cast.mjs --dry`, then `--write` once the owner has approved the picture sheet. It needs ffmpeg.
- When heroes are added, a pull not yet made in an old save gives someone else than it would have, because the pool is larger. Nothing a save already holds changes.
- The island has a life between climbs: days, jobs, mood, refusals, the training track, the cook and the Binding House.
- A save from an older build loads, and a damaged save is repaired as it loads. A save that cannot be read at all is left where it is, never played and never written over, and its text can still be copied out.
- Once floor 6 is cleared the gate has nothing more to offer. More floors are the step in work now.
- Every choice the builder made alone is in the decision log of `docs/story-bible.md`, marked provisional.
- A private page holds the same build, for play on a phone. It stays or goes on the owner's word.

## Next

1. In work now, on the owner's word: the floor system past floor 6, and a cast of three, four and five stars only.
2. The first wave of characters: the 12 redrawn and about 20 new ones from Grok. The builder imports them, plays a session and runs the reviewer. About 1 hour of builder time once the pictures are there.
3. Screens for a big cast: counts in place of the full pool list, filters on the roster, and island markers for people with no pixel figure. Then star frames and a bigger reveal.
4. The five skills that are written and not yet in the fight, and a use for rank in the skills that have no number to grow.
5. Tempering and the stone run.
6. Chapter beats as scenes, and overheard talk.
7. Live voices on the private page, and a public demo page when the owner says so.

## Waiting on the owner

- Make a backup of the game being played: the Saves door in the Hall, then Make a backup. About 1 minute.
- Try Save as a file and a load from a file once, on the PC and on a phone. The builder did not press the file button, because a download needs the owner's yes. About 3 minutes.
- Pass the prompt block for the 200 characters to Grok, and approve its first 10 samples. About 7 minutes. Wait for the new block first: the old one still asks for one and two stars.
- Approve each picture sheet before the builder writes a wave into the game. About 20 minutes over all the waves.
- The draft race and class of the 12. Wenna is tagged an alchemist, which is a medic class for new heroes, and she fights as a caster.
- The words on screen for classes and races. Two read oddly: Sword and Crossbow, as in "Human sword".
- The names and lines of the 54 shared skills in `src/data/kits.ts`. About 15 minutes to skim.
- The skills of their own for the 35 four and five stars, written with Grok. About 45 minutes.
- The story bible has no races and one kind of magic. It is marked out of date until the owner rewrites it.
- The cast in `docs/cast.md` and the title still wait for a sign off.
- A yes or a change for each provisional choice in the decision log. The largest are when a day turns, that changing the device clock gives days and free summons, the rule that a once a climb skill is shared by the party, and that three games are three places to play and not checkpoints.
- The words on the Saves screen. They are in one list, `SAVES` in `src/ui/content.ts`, and are the owner's to change.
- Three new moments wait for lines in the hero files: grieving, worn down and carrying.
- The log lines for the 12's skills are in `src/data/skills.ts`. The builder wrote them, and they are the owner's to change.
- Two skill names sit oddly on the screens and were not renamed: Dead Weight and Measured Press.
- Two rule changes are proposed and not applied. First: the reviewer file still grades against the old "three must haves", and should point at the play experience list in `DESIGN.md`. Second: `CLAUDE.md` should say to read the story bible and its decision log before writing story.
- The package is named after the working title in `package.json`. The title is still the owner's call. The names of the places where games are kept in the browser carry it too, and a rename must move the games along.
- Keep or delete the private page that holds the game.
- About 10 minutes on a phone with the private test page. It is still waiting.
- Optional: yes or no on the settings proposal from the setup report, an allow list and a push hook.

## Known and left alone

- On floor 6 a caster with no skill at all clears more often than a caster with skills, because a skill takes turns away from the caster's own strong basic move. New one star casters therefore do about 6 points better there than the other one stars.
- A skill that reaches the fallen is wasted while a medic still stands. This is so for Noemi today, and for the new healer and alchemist sets.
- The island shows a plain grey marker for a hero with no pixel figure, and the pool list names every hero in the cast. Both wait for the big cast screens.
- With no ffmpeg on the machine, the importer tests that make real pictures are skipped. A line in the test output says so.
- A dry run that turns some rows down still leaves the others waiting for the write. The report says how many wait, and that the rest are in the fix file.
- A game that has not called its first ten heroes yet counts as empty: one press starts a new game in its place or loads a backup over it. At most one picked first hero is lost.
- The check that refuses a damaged save is stricter than the old loading was. A save with a broken number that used to open now shows as unreadable, with its text to copy. No play found so far writes such a save.
- When the browser cannot write at all, a reload brings back the last state it did keep. The page says so on every screen and asks for a backup. It cannot do more.

## Review

- Save slots, pass by the reviewer: 88, clear. It found nothing a player with one game and a working browser would meet. Top issue: the reader refused any text over 512 KB, also for the game already stored, so a very large game would have locked itself out. Fixed: the limit is now more than a browser keeps for a whole page. Also fixed after the pass: a game erased in another tab is no longer written back by this one, and a failed write is said on every screen, not only in the Hall.
- The rules did not change, and that was measured. 800 recorded games, 200,800 actions in all, gave the same saved state after every action. 41 saves loaded to the same game. Of 15,998 recorded pages, the only ones that differ are the Hall, where the Saves door stands in place of the old button to start over, and the screens before the Hall, which have one small Saves button.
- Agents built and checked it in a separate copy: a builder, two checkers who had not built it and two fixers. The checkers made 3 high findings, among them a screen that wrote to another game without looking first, and a storage that fails on every read leaving no way to play. All were fixed, and the open choices are in the decision log.
- 18 deliberate breaks of the builder's own were made in a throwaway copy, one at a time. The tests noticed 17. The last showed a missing test for the lists inside a save, and it was added. The agents ran breaks of their own as well.
- It was looked at in a real browser at phone width: the Saves screen, a backup copied for real, a wiped storage followed by a load of that backup, a second game and the switch back, two tabs on one game, a save that cannot be read, a write that the browser refuses, and a storage emptied while the page was open. One fault came out and was fixed: emptying the storage made the open page stop saving and drop the only copy of the game.
- Not tried by the builder: a real file download, a load from a real file, the hosted page after this build, and a real phone.
- The cast build before it: 88, clear. Island life: 86, clear. The first build: 54 blocked, then 82 and 87 clear.

## Done

- 2026-12-09: Three games side by side, with backups as a file or as text. 1,075 tests.
- 2026-12-09: The cast can grow. A roster file, shared class skills, the importer, small pictures in lists, and the lines for the Master. 923 tests.
- 2026-12-08: Island life. Days, jobs, mood, refusals, the training track, the cook, the Binding House, and skills in the fight. 433 tests.
- 2026-12-05: Review fixes. Climbs live in the save, ranks are real, the result card always shows, the dormitory can be upgraded, and the screens have tests. 168 tests.
- 2026-12-05: First build of the new game. Engine, screens, voice files, art. The village test world and its engine package were removed with the owner's approval.
- 2026-12-05: Story bible, cast of 12, 12 voice files and art prompts written.
- 2026-12-05: Premises written and checked, and the owner picked the first. Phone test page published privately.
- 2026-12-05: The owner approved the platform and gave the go to push. The hold came off.
- 2026-12-05: Setup built. First test world built and pushed, now retired.
