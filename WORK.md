Push status: open. Both checks must pass before every push.

# Work

Newest on top. Keep this file short and prune it. The first line is the push status: the guard blocks every push while it says "waiting for go".

## Now

- The game runs. Start it with `npm run dev`. The first session plays through, and climbs work on floors 1 to 20.
- The tower has 20 floors in five chapters. Each chapter opens gently and ends on its hardest floor. Floors 10, 15 and 20 are boss floors in two stages. Some floors carry a rule that the card hides until someone comes home: dark, steep, flooded or narrow.
- The log warns one round before anything heavy. Before a keeper's blow and between the two stages of a boss floor the climb waits for an order, also with Auto on. A Focus order on the keeper breaks its blow. Falling back between the stages costs no order.
- The gate lists the next floor and every cleared floor. A cleared floor can be climbed again: it pays no Grit, and teaches only heroes who are still at or under that floor's level line.
- Heroes are three, four or five star. The seven of the 12 who were lower are three star now. A three star arrives as a trainee. A save from before loads with its low heroes raised, at the same level.
- The floors are tuned for the 12 heroes that exist today. A careful player by rule clears floor 20 in 92 of 100 games and loses a first hero on floors 1 to 3 in about 30 of 100. When new heroes are in the roster the floors need one more tuning pass.
- Three games can be kept side by side, and each one saves itself after every action. The Hall footer has a Saves door: play another game, start a new one, make a backup as a file or as text, load one, or erase with two presses.
- The cast can grow without new code. A hero beyond the 12 is one row in `src/data/roster.json`. The roster is empty until the owner's first characters come in. The importer is ready: `node scripts/import-cast.mjs --dry`, then `--write`. It needs ffmpeg.
- The island has a life between climbs: days, jobs, mood, refusals, the training track, the cook and the Binding House.
- Once floor 20 is cleared the gate says that more floors arrive, and the cleared floors stay open. The Daily Expedition and the Exploration door are not built.
- Every choice the builder made alone is in the decision log of `docs/story-bible.md`, marked provisional.
- A private page holds the same build, for play on a phone. It stays or goes on the owner's word.

## Next

1. The first wave of characters: the 12 redrawn and about 20 new ones from Grok. The builder imports them, tunes the floors once more for the larger cast, plays a session and runs the reviewer. About 2 hours of builder time once the pictures are there.
2. Screens for a big cast: counts in place of the full pool list, filters on the roster, and island markers for people with no pixel figure. Then star frames and a bigger reveal.
3. The five skills that are written and not yet in the fight, and a use for rank in the skills that have no number to grow.
4. Tempering and the stone run. Then the Daily Expedition and the Exploration door.
5. Chapter beats as scenes, and overheard talk.
6. Live voices on the private page, and a public demo page when the owner says so.

## Waiting on the owner

- Make a backup of the game being played: the Saves door in the Hall, then Make a backup. About 1 minute.
- A yes or a change for the star choices in the decision log. The largest: three stars arrive as trainees, the standard call gives a three star 90 times in 100 and a four star 10 times, and the warden's first offer names a three star. About 5 minutes.
- A yes or a change for the floor choices in the decision log. The largest: a second clear pays no Grit, the Daily Expedition is left out, a landing shows the first half of the boss floor above it, and falling back between the two stages is free. About 10 minutes.
- The names of floors 7 to 20 and of the twelve new kinds of Press, in `src/engine/floors.ts`, and the screen words in `FLOOR_WORDS` in `src/ui/content.ts`. Grok, asked as a second judge for taste, rated the floor names 6 of 10, the names of the Press 5 of 10 and the three boss warnings 5 of 10. Five floor names were changed after that. The rest is the owner's. About 15 minutes.
- The story parts of the story bible still tell of one and two notch people: the table of what each star understands, the rule that a birth star never changes, and beats of chapters 1 and 2. They are the owner's to rewrite.
- Two words of game text changed with the stars, to keep them true: Ambrose now says three notches, and the guide's tip names three star heroes.
- The prompt block for the 200 characters now asks for 165 three stars, 25 four stars and 10 five stars, with a plainer look for three stars. A yes or a change before it goes to Grok, then its first 10 samples. About 10 minutes.
- Try Save as a file and a load from a file once, on the PC and on a phone. The builder did not press the file button, because a download needs the owner's yes. About 3 minutes.
- Approve each picture sheet before the builder writes a wave into the game. About 20 minutes over all the waves.
- The draft race and class of the 12. Wenna is tagged an alchemist, which is a medic class for new heroes, and she fights as a caster.
- The words on screen for classes and races. Two read oddly: Sword and Crossbow, as in "Human sword".
- The names and lines of the 54 shared skills in `src/data/kits.ts`. About 15 minutes to skim.
- The skills of their own for the 35 four and five stars, written with Grok. About 45 minutes.
- The story bible has no races and one kind of magic. It is marked out of date until the owner rewrites it.
- The cast in `docs/cast.md` and the title still wait for a sign off.
- A yes or a change for the older provisional choices in the decision log: when a day turns, that changing the device clock gives days and free summons, that a once a climb skill is shared by the party, and that three games are three places to play and not checkpoints.
- The words on the Saves screen, in `SAVES` in `src/ui/content.ts`.
- Three moments wait for lines in the hero files: grieving, worn down and carrying.
- The log lines for the 12's skills are in `src/data/skills.ts`. The builder wrote them, and they are the owner's to change.
- Two skill names sit oddly on the screens and were not renamed: Dead Weight and Measured Press.
- Two rule changes are proposed and not applied. First: the reviewer file still grades against the old "three must haves", and should point at the play experience list in `DESIGN.md`. Second: `CLAUDE.md` should say to read the story bible and its decision log before writing story.
- The package is named after the working title in `package.json`. The title is still the owner's call. The names of the places where games are kept in the browser carry it too, and a rename must move the games along.
- Keep or delete the private page that holds the game.
- About 10 minutes on a phone with the private test page. It is still waiting.
- Optional: yes or no on the settings proposal from the setup report, an allow list and a push hook.

## Known and left alone

- Three fresh heroes sent up floor 1 clear it about 1 time in 5. Five clear it about 93 times in 100. The line under the party picker says how many places stay empty.
- Seven floors are cleared more often than their band asks: 5, 6, 10, 12, 15, 17 and 20. A climb there fails almost only when the whole party goes down, so a lower clear rate would cost more deaths than the bands allow. The rows are named in `tests/balance.test.ts`.
- A party built from the shared class skills is stronger than the 12 and finds every floor easier. It is printed beside the real party in the balance tests and held to no band.
- With only the 12, both calls give mostly spare hands after the first ten, and every game starts with nearly the same people. Grit and Keystones pile up late, with nothing left to spend them on.
- With no orders left, a keeper's warning still stops the climb, and the only button is Go on.
- A Focus order turns the whole party onto the keeper for three rounds. On floor 20 that lowers the deaths only a little.
- The result card has one line for a fall back, a retreat and a scout's return in a second stage.
- A climb that was under way when a save was made by an older build fights on with the new numbers of its floor.
- The balance tests play thousands of climbs and take about a minute.
- A caster with no skill at all can clear more often than one with skills, because a skill takes turns away from the caster's strong basic move. This was measured on the old floor 6 and not since.
- A skill that reaches the fallen is wasted while a medic still stands.
- The island shows a plain grey marker for a hero with no pixel figure, and the pool list names every hero in the cast. Both wait for the big cast screens.
- With no ffmpeg on the machine, the importer tests that make real pictures are skipped. A line in the test output says so.
- A dry run that turns some rows down still leaves the others waiting for the write. The report says how many wait.
- A game that has not called its first ten heroes yet counts as empty: one press starts a new game in its place or loads a backup over it.
- The check that refuses a damaged save is stricter than the old loading was. A save with a broken number shows as unreadable, with its text to copy.
- When the browser cannot write at all, a reload brings back the last state it did keep. The page says so on every screen and asks for a backup.

## Review

- Stars and floors, pass by the reviewer: 86, clear. Top issue: falling back between the two stages of a boss floor made the second stage known, though nobody had fought a round of it. Fixed: only someone who fought in the second stage brings it home. Also fixed after the pass: the round limit of a stage is kept in the climb, so a climb from an older build is not sent home early, one save test says what it can see, and the guide's tip names three star heroes. Left as a design call: a keeper's warning that stops the climb when no order is left.
- Eleven agents built and checked it in separate copies: for the stars a builder, a checker and a fixer, and for the floors a writer, a builder of the rules, a builder of the screens, a tuner, two checkers, a fixer and a second tuner. The checkers had not built what they checked. They made about 30 findings. The worst: the floors closed on round limits that nothing told the player, and the first tuning was so deadly for the 12 that a careful player lost every named hero in 7 games of 10. Both are fixed.
- The floor rules moved nothing on the old floors, and that was measured before the tuning: 800 recorded games, 200,800 actions in all, gave the same saved state after every action once the three new rules of a second clear were switched back. The tuning then moved the numbers of floors 1 to 6 on purpose.
- The balance was checked with a player that the tuner did not write. Careful play clears floor 20 in 184 of 200 games. Careless play, with no scouting and no orders, clears it in 124 of 200, and the boss floors are what stops it.
- The owner's four real save files load on this build: the low heroes are three star, with the same levels, moods and ranks, and a second load changes nothing.
- About 300 deliberate breaks were made in throwaway copies, one at a time. Those that no test noticed became tests.
- It was looked at in a real browser at phone width, with a new game and with a copy of the owner's save: the first session, the gate and its floor cards, climbs on floors 1 and 7, the boss floor 10 with its break and its warning, a Focus breaking a blow, a blow landing, a second clear, and the wide layout. Four small faults came out and were fixed.
- Not tried by the builder: a real phone, the hosted page after this build, a whole game played by hand, and the importer with real pictures.
- Earlier passes: save slots 88, the cast build 88, island life 86, the first build 54 blocked, then 82 and 87. All clear but the first.

## Done

- 2026-12-09: Three, four and five stars only, and a floor system up to floor 20. 1,326 tests.
- 2026-12-09: Three games side by side, with backups as a file or as text. 1,075 tests.
- 2026-12-09: The cast can grow. A roster file, shared class skills, the importer, small pictures in lists, and the lines for the Master. 923 tests.
- 2026-12-08: Island life. Days, jobs, mood, refusals, the training track, the cook, the Binding House, and skills in the fight. 433 tests.
- 2026-12-05: Review fixes. Climbs live in the save, ranks are real, the result card always shows, the dormitory can be upgraded, and the screens have tests. 168 tests.
- 2026-12-05: First build of the new game. Engine, screens, voice files, art. The village test world and its engine package were removed with the owner's approval.
- 2026-12-05: Story bible, cast of 12, 12 voice files and art prompts written.
- 2026-12-05: Premises written and checked, and the owner picked the first. Phone test page published privately.
- 2026-12-05: The owner approved the platform and gave the go to push. The hold came off.
- 2026-12-05: Setup built. First test world built and pushed, now retired.
