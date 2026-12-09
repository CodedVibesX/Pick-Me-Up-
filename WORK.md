Push status: open. Both checks must pass before every push.

# Work

Newest on top. Keep this file short and prune it. The first line is the push status: the guard blocks every push while it says "waiting for go".

## Now

- The game runs. Start it with `npm run dev`. The first session plays through, and climbs work on floors 1 to 6.
- The cast can grow without new code. A hero beyond the 12 is one row in `src/data/roster.json`. The class gives the fight role and a shared set of skills. The roster is empty until the owner's first characters come in, so today the game still plays with the 12.
- The importer is ready: `node scripts/import-cast.mjs --dry`, then `--write` once the owner has approved the picture sheet. It needs ffmpeg. It was run for real on 8 sample heroes with real pictures in a throwaway copy, and the game loaded them.
- For the 12, three things changed on screen and nothing in the rules. Each shows one new line with race and class, such as Human healer. Lists load small pictures. The lines written for the Master are now said in talk, where an everyday line used to come out.
- When heroes are added, a pull not yet made in an old save gives someone else than it would have, because the pool is larger. Nothing a save already holds changes.
- The island has a life between climbs: days, jobs, mood, refusals, the training track, the cook and the Binding House.
- A save from an older build loads, and a damaged save is repaired as it loads.
- Once floor 6 is cleared the gate has nothing more to offer. More floors are a later step.
- Every choice the builder made alone is in the decision log of `docs/story-bible.md`, marked provisional.
- A private page holds the same build, for play on a phone. It stays or goes on the owner's word.

## Next

1. The first wave of characters: the 12 redrawn and about 20 new ones from Grok. The builder imports them, plays a session and runs the reviewer. About 1 hour of builder time once the pictures are there.
2. Screens for a big cast: counts in place of the full pool list, filters on the roster, and island markers for people with no pixel figure. Then star frames and a bigger reveal.
3. Save slots with export and import, so a save can be kept as a file and a new game does not cost the old one.
4. The floors past 6. The plan waits for the owner's pick.
5. The five skills that are written and not yet in the fight, and a use for rank in the skills that have no number to grow.
6. Tempering and the stone run.
7. Chapter beats as scenes, and overheard talk.
8. Live voices on the private page, and a public demo page when the owner says so.

## Waiting on the owner

- Pass the prompt block for the 200 characters to Grok, and approve its first 10 samples. About 7 minutes.
- Approve each picture sheet before the builder writes a wave into the game. About 20 minutes over all the waves.
- The draft race and class of the 12. Wenna is tagged an alchemist, which is a medic class for new heroes, and she fights as a caster.
- The words on screen for classes and races. Two read oddly: Sword and Crossbow, as in "Human sword".
- The names and lines of the 54 shared skills in `src/data/kits.ts`. About 15 minutes to skim.
- The skills of their own for the 35 four and five stars, written with Grok. About 45 minutes.
- The story bible has no races and one kind of magic. It is marked out of date until the owner rewrites it.
- The cast in `docs/cast.md` and the title still wait for a sign off.
- A yes or a change for each provisional choice in the decision log. The largest are when a day turns, that changing the device clock gives days and free summons, and the new rule that a once a climb skill is shared by the party.
- Three new moments wait for lines in the hero files: grieving, worn down and carrying.
- The log lines for the 12's skills are in `src/data/skills.ts`. The builder wrote them, and they are the owner's to change.
- Two skill names sit oddly on the screens and were not renamed: Dead Weight and Measured Press.
- Two rule changes are proposed and not applied. First: the reviewer file still grades against the old "three must haves", and should point at the play experience list in `DESIGN.md`. Second: `CLAUDE.md` should say to read the story bible and its decision log before writing story.
- The package is named after the working title in `package.json`. The title is still the owner's call.
- Keep or delete the private page that holds the game.
- About 10 minutes on a phone with the private test page. It is still waiting.
- Optional: yes or no on the settings proposal from the setup report, an allow list and a push hook.

## Known and left alone

- On floor 6 a caster with no skill at all clears more often than a caster with skills, because a skill takes turns away from the caster's own strong basic move. This was so for the 12 before this build. New one star casters therefore do about 6 points better there than the other one stars.
- A skill that reaches the fallen is wasted while a medic still stands. This is so for Noemi today, and for the new healer and alchemist sets.
- The island shows a plain grey marker for a hero with no pixel figure, and the pool list names every hero in the cast. Both wait for the big cast screens.
- With no ffmpeg on the machine, the importer tests that make real pictures are skipped. A line in the test output says so.
- A dry run that turns some rows down still leaves the others waiting for the write. The report says how many wait, and that the rest are in the fix file.

## Review

- The cast build, pass by the reviewer: 88, clear. It found no fault that a player with the 12 would meet. Top issue: on a machine with no ffmpeg the importer tests that make real pictures were skipped without a word. Fixed: the test output now says so. Also fixed after the pass: a clearer report when a dry run turns some rows down, a stale line at the top of the cast file, and a test for the 12 small pictures on disk.
- The 12 were recorded before the change and replayed after it. 800 recorded games, 200,800 actions in all, gave the same saved state after every action. 41 saves loaded to the same game. 15,998 recorded pages read the same once the two asked for changes, the race and class line and the small pictures, were taken out. After the talk fix, the only pages that differ are talk screens, and only in which of a hero's own lines is said.
- Agents built and checked the work in two copies, in rounds: a builder, then a checker who had not built it, then a fixer. The checkers made 40 findings, among them a write that trusted a plan changed by hand, a wrong folder flag that could delete real files, and shared skills that left some classes far weaker than the 12. All were fixed or are listed above, and the balance tables were run again afterwards.
- 61 deliberate breaks were made in the joined code, one at a time, in a throwaway copy, to see whether a test would notice. The tests noticed 57, one of them only after a new test for the age rule. The other 4 are a second guard behind a first one that is tested, or a guard that no play can reach.
- The sample heroes were looked at in a real browser at phone width: the roster, a hero page, the card over the island, a summon, the party screen, a whole climb, the track, the kitchen and the Binding House. One fault came out and was fixed: the pool list named a retired hero as still in the pool. The small pictures were made half as wide again after 208 wide looked soft on a dense phone screen.
- Island life, last pass by the reviewer: 86, clear. Two rounds of agents played the game with scripts between the passes, and about 160 deliberate breaks were run against it.
- Earlier rounds, on the first build: 54 blocked, then 82 and 87 clear.

## Done

- 2026-12-09: The cast can grow. A roster file, shared class skills, the importer, small pictures in lists, and the lines for the Master. 923 tests.
- 2026-12-08: Island life. Days, jobs, mood, refusals, the training track, the cook, the Binding House, and skills in the fight. 433 tests.
- 2026-12-05: Review fixes. Climbs live in the save, ranks are real, the result card always shows, the dormitory can be upgraded, and the screens have tests. 168 tests.
- 2026-12-05: First build of the new game. Engine, screens, voice files, art. The village test world and its engine package were removed with the owner's approval.
- 2026-12-05: Story bible, cast of 12, 12 voice files and art prompts written.
- 2026-12-05: Premises written and checked, and the owner picked the first. Phone test page published privately.
- 2026-12-05: The owner approved the platform and gave the go to push. The hold came off.
- 2026-12-05: Setup built. First test world built and pushed, now retired.
