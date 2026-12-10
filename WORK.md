Push status: open. Both checks must pass before every push.

# Work

Newest on top. Keep this file short and prune it. The first line is the push status: the guard blocks every push while it says "waiting for go".

## Now

- The game runs. Start it with `npm run dev`. The first session plays through, and climbs work on floors 1 to 20.
- The island map grows. It starts as one stone platform that fits the screen. A platform comes after each of floors 2, 4, 5, 6, 8 and 10, and three more at dormitory level 5, dormitory level 10 and training ground level 4. Bridges join them. The map is dragged to look around, and one button shows all of it. An old save shows its whole island at once.
- Heroes grow now. Each part opens by itself as the player climbs:
  - After floor 5 the Daily Expedition is open, which the people call the stone run. Once an island day, one to three named heroes go out and bring home a stone. It is a short log, not a fight, and nobody dies there. Then one choice with the numbers shown: come home, or keep going for a second stone with a larger chance that someone comes back hurt for two days.
  - After floor 5 the Guild Store is on every hero's page. Each hero likes two kinds of thing and minds one, and that shows only when it is found out. A liked gift gives a point of skill progress, a little mood, and fills the Bond meter.
  - After floor 5 one hero at a time may ask for a day off, a thing, or a place beside someone. A kept promise lifts them. A broken one costs the most.
  - A hero with the level, a trained skill, the three stones and a catalyst can be promoted at the Tempering House, one star at a time, up to six. Each of the four numbers rises by 1, and the hero comes out with a choice of two hallmarks. The player never sees inside.
  - A hallmark is a rare trait. Each of the 12 has one of their own. Hallmarks wake when floor 6 is cleared.
  - Skills go to rank 10 and also grow by use. The five skills of the 12 that were only words now act in the fight.
  - The training ground has six levels. The measurers' hall makes catalysts. The recovery house mends a hurt hero. The second ring adds 12 beds.
- Once floor 6 is cleared, a hero who starts a climb with mood under 40 strikes a tenth softer and does not join a Focus order. The log says so.
- The things of growth have pictures, drawn by Grok from the builder's words: the three stones, the catalyst, the 14 gifts, three small signs and four rooms. Every floor of the tower has a backdrop of its own.
- The tower has 20 floors in five chapters. Each chapter opens gently and ends on its hardest floor. Floors 10, 15 and 20 are boss floors in two stages. Some floors carry a rule that the card hides until someone comes home: dark, steep, flooded or narrow.
- The log warns one round before anything heavy. Before a keeper's blow and between the two stages of a boss floor the climb waits for an order, also with Auto on. A Focus order on the keeper breaks its blow.
- The gate lists the next floor and every cleared floor. A cleared floor can be climbed again: it pays no Grit, and teaches only heroes who are still at or under that floor's level line.
- Heroes are born three, four or five star. A three star arrives as a trainee. Promotion can raise the star, and the birth star never changes.
- The floors are tuned for the 12 heroes that exist today. A careful player by rule clears floor 20 in 92 of 100 games and loses a first hero on floors 1 to 3 in about 27 of 100. A player who also uses growth clears floor 20 in 94 of 100. When new heroes are in the roster the floors need one more tuning pass.
- Three games can be kept side by side, and each one saves itself after every action. The Hall footer has a Saves door.
- The cast can grow without new code. A hero beyond the 12 is one row in `src/data/roster.json`. The roster is empty until the owner's first characters come in. The importer is ready: `node scripts/import-cast.mjs --dry`, then `--write`. It needs ffmpeg.
- The island has a life between climbs: days, jobs, mood, refusals, the training track, the cook and the Binding House.
- Once floor 20 is cleared the gate says that more floors arrive. The Exploration door is not built.
- Every choice the builder made alone is in the decision log of `docs/story-bible.md`, marked provisional.
- A private page holds the same build, for play on a phone. It stays or goes on the owner's word.

## Next

1. The first wave of characters: the 12 redrawn and about 20 new ones from Grok. The builder imports them, tunes the floors once more for the larger cast, plays a session and runs the reviewer. About 2 hours of builder time once the pictures are there.
2. Gear and crafting at the forge, with staff. More floors, with new kinds of task. This is the second half of the owner's list of 2026-12-09.
3. Screens for a big cast: counts in place of the full pool list, filters on the roster, and island markers for people with no pixel figure. Then star frames and a bigger reveal.
4. The Exploration door.
5. Chapter beats as scenes, and overheard talk.
6. Live voices on the private page, and a public demo page when the owner says so.

## Waiting on the owner

- Look at the island map that grows, and say what to change: which platforms there are, what stands on each, and when each comes. About 5 minutes of play.
- The words on the map, all the app's: Centre, All of it, Closer, Not on the map yet, and "The Plinth has grown, Master!". Three new place names: Dormitory Wing, Far Dormitory and Drill Field. About 2 minutes.
- A yes or a change for the five rows of 2026-12-10 in the decision log, about the map. About 5 minutes.
- The story does not say what holds a new platform up. The warden holds the first one.
- Say which of the new pictures to draw again, if any. About 5 minutes.
- About 10 minutes of play with the new parts: a stone run, a gift, a promotion. The game in the browser now holds them, and an old save opens them at once if floor 5 is cleared.
- A yes or a change for the growth choices in the decision log: 19 rows of 2026-12-09. The largest: a promotion adds 1 to each number, no seventh step is built, the card after a promotion says nothing of what was seen, and a hero holds one more hallmark for each promotion. About 15 minutes.
- The first floors are a little softer since the five written skills act: a first hero is lost on floors 1 to 3 in about 27 of 100 careful games, where it was about 30. Keep, or have them tuned back. About 2 minutes.
- What a seventh notch is. A save may hold one, and nothing in the game can make one.
- The people's word for a hallmark. The app says Hallmark, and the fight log never names it.
- The words of growth: 18 hallmark names with a sentence and a log line each, 14 things in the Guild Store, the lines of a request, the log of the stone run, and the app's lines on the new screens. The line after a promotion is one stand in for all 12: the hero comes out and says nothing for a while. About 30 minutes.
- Each hero's own hallmark, and what each likes and minds as a gift. Both were read off the cast sheet. About 10 minutes.
- The store pushes a purse of Grit and a guild commendation with the words "Everyone loves these!", and most of the 12 take them badly. That is the app being wrong on purpose. Keep or change.
- A proposal: put the other work's word for traits into the private list that the guard reads. A test already keeps it out of the code and the tests.
- Make a backup of the game being played: the Saves door in the Hall, then Make a backup. About 1 minute.
- A yes or a change for the star choices and the floor choices in the decision log. About 15 minutes.
- The names of floors 7 to 20 and of the twelve new kinds of Press, in `src/engine/floors.ts`, and the screen words in `FLOOR_WORDS` in `src/ui/content.ts`. Grok rated the floor names 6 of 10, the names of the Press 5 of 10 and the three boss warnings 5 of 10. About 15 minutes.
- The story parts of the story bible still tell of one and two notch people. They are the owner's to rewrite. The bible has no races and one kind of magic, and is marked out of date until then.
- The prompt block for the 200 characters asks for 165 three stars, 25 four stars and 10 five stars. A yes or a change before it goes to Grok, then its first 10 samples. About 10 minutes.
- Try Save as a file and a load from a file once, on the PC and on a phone. The builder did not press the file button, because a download needs the owner's yes. About 3 minutes.
- Approve each picture sheet before the builder writes a wave into the game. About 20 minutes over all the waves.
- The draft race and class of the 12. Wenna is tagged an alchemist, which is a medic class for new heroes, and she fights as a caster.
- The words on screen for classes and races, the names and lines of the 54 shared skills in `src/data/kits.ts`, and the log lines for the 12's skills in `src/data/skills.ts`. About 30 minutes to skim.
- The skills of their own for the 35 four and five stars, written with Grok. About 45 minutes.
- The cast in `docs/cast.md` and the title still wait for a sign off. The package and the places where games are kept in the browser carry the working title.
- A yes or a change for the older provisional choices in the decision log: when a day turns, that changing the device clock gives days, free summons and now stone runs, that a once a climb skill is shared by the party, and that three games are three places to play and not checkpoints.
- Three moments wait for lines in the hero files: grieving, worn down and carrying.
- Two rule changes are proposed and not applied. First: the reviewer file still grades against the old "three must haves", and should point at the play experience list in `DESIGN.md`. Second: `CLAUDE.md` should say to read the story bible and its decision log before writing story.
- Keep or delete the private page that holds the game.
- Optional: yes or no on the settings proposal from the setup report, an allow list and a push hook.

## Known and left alone

- Growth makes the late floors only a little safer: 94 clears of 100 against 92, and fewer deaths on the plain floors. A promotion that adds 2 to each number was measured, and floor 20 then killed almost nobody who grows. So it stays at 1.
- A hero born at five holds only their own hallmark until they are promoted.
- Three hallmarks never write a line in the fight log: Noemi's acts at the death check, and Kit's and Everard's act outside the fight.
- A player who never answers a request loses up to 10 mood each time one lapses.
- After loading a backup, a player can know how that day's stone run will go, because its lots follow the save.
- A hero's own way of growing acts from level 6 whatever floor is cleared, and a hero can be promoted before floor 6 is cleared.
- The recorded run is a picture of how 40 careful games end. It is taken again when play changes on purpose, with the command its test names.
- Joining two skills into one turn, passing a hallmark in a binding, staff for buildings, and an order refused at 3 Stress are not built.
- The test that boss floors still kill the player who grows counts deaths on the whole floor. It does not prove that the keeper of floor 10 kills.
- Three fresh heroes sent up floor 1 clear it about 1 time in 5. Five clear it about 93 times in 100. The line under the party picker says how many places stay empty.
- Seven floors are cleared more often than their band asks: 5, 6, 10, 12, 15, 17 and 20. The rows are named in `tests/balance.test.ts`.
- A party built from the shared class skills is stronger than the 12 and finds every floor easier. It is printed beside the real party in the balance tests and held to no band.
- With only the 12, both calls give mostly spare hands after the first ten, and every game starts with nearly the same people.
- With no orders left, a keeper's warning still stops the climb, and the only button is Go on.
- A climb that was under way when a save was made by an older build fights on with the new numbers of its floor.
- The balance tests play thousands of climbs and take about a minute.
- A skill that reaches the fallen is wasted while a medic still stands.
- The island shows a plain grey marker for a hero with no pixel figure, and the pool list names every hero in the cast. Both wait for the big cast screens.
- Every platform of the island has the same round outline and the same four straight roads, because the bridges land on those roads. Grok named that as the main thing that still looks made by a tool.
- The dormitory levels 2 to 4, 6 to 9 and 11 to 15, and the training ground levels 2, 3, 5 and 6, change nothing on the map.
- A platform that building has earned still waits for a bridge: a dormitory wing bought before floor 2 comes after floor 2, and the list under the map says so.
- The map remembers where the Master was looking only while the page is open. After a reload it rests on the first platform, and it does not say that the island has grown.
- The old island picture is now only the title card.
- With no ffmpeg on the machine, the importer tests that make real pictures are skipped. A line in the test output says so.
- A game that has not called its first ten heroes yet counts as empty: one press starts a new game in its place or loads a backup over it.
- When the browser cannot write at all, a reload brings back the last state it did keep. The page says so on every screen and asks for a backup.

## Review

- The island map, pass by the reviewer: 86, clear. Top issue: a dormitory wing that was bought before floor 2 said it comes at a level the player already had. Fixed: it names the floor that brings its bridge.
- Two more agents hunted for faults in the map, one in its rules and one on its screen. They found 15. The two worst: a resting hero and a hurt hero stood on the same spot, and Closer dropped the view on a corner of the sea. All 15 are fixed, each with a test, and the map tests now catch 37 of 37 deliberate breaks.
- Not covered by a test: that the page forgets what it saw of an island when another game is put in its place. Not tried by the builder: a real phone, and a browser that cannot size the island to the view.
- The island map, the look, judged by Grok four times, read only. Does it look cheap: 5, 5, 6 and 6 of 10, where 10 is not cheap at all. Drawn by one hand: 6, 7, 7 and 7. The fourth round did not raise the score, so the builder stopped there. What Grok still names: every platform has the same round outline, the two bridge pictures are used again and again, and the water repeats in open stretches.
- Hero growth, pass by the reviewer: 83, clear. Top issue: the design page said that nothing from growth acts in a fight before floor 6 is cleared, and that was not true. The five written skills act from floor 1, and they made floors 1 to 3 a little softer. Fixed: the page and the decision log now name what is held back and what is not. Also fixed after the pass: the measurers' hall no longer takes a new player's last Grit on day 1, a repair drops a hallmark offer that could never be picked, and the test that nothing from growth acts early can now see Low Mood.
- How it was built: 24 agents, none of whom checked their own work. Four researched, three attacked the design, three laid a shared ground that changed nothing, eight built in separate copies, one wrote a test player who uses growth, one tuned, two checked, and two fixed. The design attack threw out a promotion worth 3 on each number, a seventh step, and a card that told what the hero saw. The two checkers and a look in a real browser made 40 findings. The worst: a game with no living measurer could never promote anyone, and a save could stop loading back equal when a hero on an open card died. All are fixed.
- Before the parts were built, 40 recorded games ended in the same state on the shared ground as on the old build, and 27 screens drew the same markup.
- A storm of 270,000 random actions, the twelve new ones among them, found no error, no save that failed to load back equal, no purse under zero and no star above six.
- The owner's three real save files load on this build with every level, mood, bond and rank kept, and load the same twice.
- It was played in a real browser at phone width with a copy of the owner's save: a whole stone run, a gift, a promotion with its card and its choice of two, a catalyst, a mend, the second ring, a training ground level, a request, and a climb on floor 10 with a hero in Low Mood. That look found that the new places had no door in the Hall footer and sat under pixel figures on a phone. Fixed.
- Not tried by the builder: a real phone, the hosted page after this build, a whole game played by hand, a promise of company kept or broken by hand, and the importer with real pictures.
- Earlier passes: stars and floors 86, save slots 88, the cast build 88, island life 86, the first build 54 blocked, then 82 and 87. All clear but the first.

## Done

- 2026-12-10: The island map grows: ten platforms, bridges, and a map that is dragged. 2,118 tests.
- 2026-12-10: Pictures for the things of growth, and a backdrop for every floor. 2,059 tests.
- 2026-12-09: Hero growth. Promotion to six stars, the stone run, skills to rank 10, hallmarks, the Guild Store, requests, Low Mood in the fight and buildings. 2,036 tests.
- 2026-12-09: Three, four and five stars only, and a floor system up to floor 20. 1,326 tests.
- 2026-12-09: Three games side by side, with backups as a file or as text. 1,075 tests.
- 2026-12-09: The cast can grow. A roster file, shared class skills, the importer, small pictures in lists, and the lines for the Master. 923 tests.
- 2026-12-08: Island life. Days, jobs, mood, refusals, the training track, the cook, the Binding House, and skills in the fight. 433 tests.
- 2026-12-05: Review fixes, the first build of the new game, the story bible with a cast of 12, the premises, the platform and the setup.
