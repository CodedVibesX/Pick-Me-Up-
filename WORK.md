Setup push waiting for go

# Work

Newest on top. Keep this file short and prune it. The first line is the push status: the guard blocks every push while it says "waiting for go".

## Now

- The owner has written a new design brief. It replaces the village test world. DESIGN.md lists what it settles.
- Step 1 of the brief is done: a platform recommendation was given in chat. It waits for the owner's answer.
- The brief was red teamed by 9 review agents before any build. The notes are in `scratch/redteam/` and are not committed.
- Project setup is still committed locally and held until the owner says go.

## Next

In the order the brief sets. Each step ends with a stop for the owner.

1. Three original premises, each with a title.
2. The story bible, a cast of 10 to 12 and the art prompts.
3. A playable build of the first two chapters.
4. The tests the brief requires.

## Waiting on the owner

- Yes or no on the platform recommendation.
- Yes or no on one private test page for a phone check. Nothing is published without it.
- Yes or no on removing the village test world and Phaser when the new build starts.
- Whether small figures should move on the island.
- Go for the setup push.
- Answers to the setup questions and the settings proposal from the setup report.
- Before the build step: choices on the rule gaps that the review found. Each has a default.

## Done

- 2026-12-05: New brief received and red teamed. Platform recommendation given. A throwaway test of the recommended tools passed: type check, 4 tests, a production build and a tap test in the browser.
- 2026-12-05: Setup built. 48 tests pass, and 12 of 12 deliberate breaks were caught by them.
- 2026-12-05: First test world built and pushed. Four villagers fetch timber, raise a hut and a store shed in stages, and chat in speech bubbles. It is now retired.
