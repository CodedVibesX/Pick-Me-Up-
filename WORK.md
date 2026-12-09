Push status: open. Both checks must pass before every push.

# Work

Newest on top. Keep this file short and prune it. The first line is the push status: the guard blocks every push while it says "waiting for go".

## Now

- The game runs. Start it with `npm run dev`. The first session plays through, and climbs work on floors 1 to 6.
- The island has a life between climbs. A day turns on the first clear of a floor, or when the player comes back on a later date. A hall report says what the day did.
- Named heroes hold jobs: rest, the training track after floor 2, and cook after floor 4. Mood moves with them.
- A hero in grief or in low mood will not go up. The party screen says who, why and when they are back, and nobody is put in their place.
- The Binding House opens after floor 3. It shows the real numbers first, asks twice, and says plainly who is dead.
- 18 of the cast's skills work in the fight. A one or two star's skill stays hidden until it is used or seen at the track.
- A save from before this build loads. It hides the low stars' free skills again until they are used. A damaged save is repaired as it loads.
- Once floor 6 is cleared the gate has nothing more to offer. That was true before this build too. More floors are the next step.
- Every choice the builder made alone is in the decision log of `docs/story-bible.md`, marked provisional.
- A private page holds the same build, for play on a phone. It stays or goes on the owner's word.

## Next

1. The cast grows toward 200. The owner makes the characters and their art with Grok. The game needs one file per character, a checker, and pictures that load only when shown.
2. The floors past 6. The plan waits for the owner's pick.
3. The five skills that are written and not yet in the fight, and a use for rank in the skills that have no number to grow.
4. Three save slots with export, so a new game does not cost the old one.
5. Tempering and the stone run.
6. Chapter beats as scenes, and overheard talk.
7. Live voices on the private page, and a public demo page when the owner says so.

## Waiting on the owner

- The characters are the owner's, made with Grok. The cast in `docs/cast.md` and the title still wait for a sign off.
- The new cast brings races and classes. The story bible has neither yet, and it changes when the owner says so.
- A yes or a change for each provisional choice in the decision log. The largest are when a day turns, and that changing the device clock gives days and free summons.
- Three new moments wait for lines in the hero files: grieving, worn down and carrying. Until then the screens show only the plain reason.
- The log lines for each skill are in `src/data/skills.ts`. The builder wrote them, and they are the owner's to change.
- Two skill names sit oddly on the screens and were not renamed. Dead Weight puts a word in the app's voice that the app never uses. Measured Press shares its name with the enemy.
- Two rule changes are proposed and not applied. First: the reviewer file still grades against the old "three must haves", and should point at the play experience list in `DESIGN.md`. Second: `CLAUDE.md` should say to read the story bible and its decision log before writing story.
- The package is named after the working title in `package.json`. The title is still the owner's call.
- Keep or delete the private page that holds the game.
- About 10 minutes on a phone with the private test page. It is still waiting.
- Optional: yes or no on the settings proposal from the setup report, an allow list and a push hook.

## Review

- Island life, last pass by the reviewer: 86, clear. Top issue: a hero who was both hurt and worn down was told that rest would help, on a day when rest gives nothing. Fixed after the pass, along with a mercy rule that said nothing in the hall report and one rule that no test was watching.
- Island life, second pass by the reviewer: 84, clear. Top issue: a hero who grieves and is also worn down was told that the next day would bring them back. Fixed.
- Island life, first pass by the reviewer: 78, clear. Top issue: the Binding House named a skill nobody had seen. Fixed, along with four sentences on the screens that the rules did not honour.
- Between the passes, two rounds of agents played the game with scripts in their own copies, since the reviewer can only read. The first round found a mercy rule that cancelled low mood for small rosters, a refusal that outlived its cause, a wrong date that could stop time, and saves that could not open. The second round reran those scripts against the fixes and attacked the fixes. Everything they found is fixed, with one known choice left open: changing the device clock gives days and free summons, and the decision log says so.
- Before the build, five reviewers attacked the design, and their notes changed it. After the build, three more wrote 149 tests against the finished rules without having built them, and five real faults came out and were fixed.
- About 160 deliberate breaks were made in the rules and the screens, one at a time, to see whether a test would notice. After the last rewrite the first list was run again against the final code. That found two rules no test was watching any more, and both have tests now. Every break is noticed, except 2 that no play can reach.
- Earlier rounds, on the first build: 54 blocked, then 82 and 87 clear.

## Done

- 2026-12-08: Island life. Days, jobs, mood, refusals, the training track, the cook, the Binding House, and skills in the fight. 433 tests.
- 2026-12-05: Review fixes. Climbs live in the save, ranks are real, the result card always shows, the dormitory can be upgraded, and the screens have tests. 168 tests.
- 2026-12-05: First build of the new game. Engine, screens, voice files, art. The village test world and its engine package were removed with the owner's approval.
- 2026-12-05: Story bible, cast of 12, 12 voice files and art prompts written.
- 2026-12-05: Premises written and checked, and the owner picked the first. Phone test page published privately.
- 2026-12-05: The owner approved the platform and gave the go to push. The hold came off.
- 2026-12-05: Setup built. First test world built and pushed, now retired.
