Push status: open. Both checks must pass before every push.

# Work

Newest on top. Keep this file short and prune it. The first line is the push status: the guard blocks every push while it says "waiting for go".

## Now

- The new game runs. Start it with `npm run dev`. The first session plays through: a first hero, the ten pull, the island with a pixel figure for every hero, full art on hover, talk, and climbs on floors 1 to 6.
- A climb is saved round by round. Closing the page in the middle of a fight changes nothing.
- Only climbers and spare hands can be sent up. There is one climber bunk for every two beds. The dormitory can be upgraded for more of both.
- The story bible, the cast of 12, their voice files and the art are in place. The cast waits for the owner's sign off.
- Every choice made while the owner was out is in the decision log of `docs/story-bible.md`, marked provisional.
- A private page holds the same build, for play on a phone. It was first published while the owner was out, and it stays or goes on their word.

## Next

1. The owner signs off the cast, or changes it. Then the beats for chapter 2.
2. The owner picks which new features to build from the shortlist given in chat.
3. Refusals on the party screen, rest and the dining hall buff, so that mood and rank have teeth.
4. Chapter beats as scenes, and overheard talk.
5. Jobs on the island, the Binding House, tempering and the stone run.
6. Three save slots with export, then the hosted page with live voices.

## Waiting on the owner

- Sign off on the cast in `docs/cast.md`, and on the title.
- A yes or a change for each provisional choice in the decision log.
- Two rule changes are proposed and not applied. First: the reviewer file still grades against the old "three must haves", and should point at the play experience list in `DESIGN.md`. Second: `CLAUDE.md` should say to read the story bible and its decision log before writing story.
- The package is named after the working title in `package.json`. The title is still the owner's call.
- Keep or delete the private page that holds the game.
- About 10 minutes on a phone with the private test page. It is still waiting.
- Optional: yes or no on the settings proposal from the setup report, an allow list and a push hook.

## Review

- Round 1: 54, blocked. Top issue: reloading the page could undo a climb, deaths included. Fixed, with tests that fail if it breaks again.
- Round 2: 82, clear. Top issue: the words on screen about a scout run were false in two cases. Fixed, along with its other four points: summoning could lock for good, a party with no leader got no message, two order rules had no test, and the reviewer file had been edited by the author.
- Follow up on the changes made after round 2: 87, clear. Top issue: the fixes were not staged yet when it looked. Three small points from it were then fixed: the message for a party with no leader, a phase check on the upgrade, and one warden line.

## Done

- 2026-12-05: Review fixes. Climbs live in the save, ranks are real, the result card always shows, the dormitory can be upgraded, and the screens have tests. 168 tests.
- 2026-12-05: First build of the new game. Engine, screens, voice files, art. The village test world and its engine package were removed with the owner's approval.
- 2026-12-05: Story bible, cast of 12, 12 voice files and art prompts written.
- 2026-12-05: Premises written and checked, and the owner picked the first. Phone test page published privately.
- 2026-12-05: The owner approved the platform and gave the go to push. The hold came off.
- 2026-12-05: Setup built. First test world built and pushed, now retired.
