@WORK.md
@LESSONS.md

# Project contract

This is the public contract for anyone, human or AI, who works on this repo. The owner sets the order of work. The live state is in WORK.md, the lessons are in LESSONS.md and the design is in DESIGN.md.

## Run and check

- `npm install` once after cloning.
- `npm run dev` starts the game at `http://localhost:5173`.
- `npm test` runs the tests alone.
- `npm run check` asks "does it work": type check, tests, then a production build.
- `npm run guard` asks "is it safe to publish". See rule 5.
- `node scripts/import-cast.mjs --dry` checks a list of new characters and their pictures and changes nothing in the game. `--write` adds what a dry run left waiting, after the owner has approved the picture sheet. It needs ffmpeg.

The test runner is Vitest. Tests live in `tests/`.

## Folder map

- `src/engine`: the rules of the game. It imports no screen code, reads no clock, and all of its randomness is seeded and stored in the save, so tests can run it. Keep it that way.
- `src/data`: the cast as data. The 12 written heroes are in `cast.ts`. Every other hero is one row in `roster.json`, which only the importer writes. `kits.ts` holds the shared skills of each class, `signatures.json` the skills of their own for four and five stars, and `codes.json` the class and race codes that the game and the importer share. The tables of growth are here too: `hallmarks.ts`, `gifts.ts`, `asks.ts`, `leans.ts` and `temperLines.ts`.
- `src/ports`: the edges of the game: who speaks for a hero, what one voice call may see, and where saves are kept in the browser.
- `src/ui`: the screens. Each part of growth has its own screen file, and its own style file under `src/ui/css`. The island map is `Hall.tsx`, and its platforms, bridges and standing spots are data in `isle.ts`.
- `heroes`: one voice file for each hero who has a voice. A voice call sees only that hero's file. A hero with no file has no Talk button.
- `docs`: the story bible with its decision log, the cast sheet and the art prompts.
- `public/art`: portraits, pixel figures, backgrounds, the platforms of the island map, and small pictures of things.
- `tests`: tests for the engine, the screens, the voice rules, the importer and the guard.
- `scripts/guard.mjs`: the publish guard.
- `scripts/import-cast.mjs`: the cast importer. Its rules are in `scripts/import-cast/`.
- `.claude`: the launch entry, the reviewer agent and the skills.
- `scratch/`: throwaway files. Git ignores it.
## Rules

1. **Publishing.** Work is published to one place only:
   https://github.com/CodedVibesX/Pick-Me-Up-
   There is a standing permission to push finished work there. Without the owner's word: no new repo, no deleted repo, no visibility change, no Pages or other deploy, no gist, no push anywhere else. Never force push. Work on main, with no branches and no pull requests unless the owner asks. Commits use the identity `CodedVibesX` with `279907569+CodedVibesX@users.noreply.github.com`.
2. **Never committed.** Secrets, reference material, personal information, absolute paths, Windows user names or machine names. Screenshots and playtest reports go in `scratch/` unless the owner asks for one to be committed. Never open or print credential files, and never run a command that prints a stored token.
3. **Original work only.** Never use the names, characters, scenes, text or art of any existing work.
4. **No dashes in prose.** No em dash, and no hyphen between words. Write "top down", not the hyphenated form. This covers every committed prose file, commit messages and game text. Code, text in backticks, file names, URLs, command flags, list markers, table rules, dates and git trailers are exempt.
5. **Two checks gate every push.** `npm run check` and `npm run guard` must both pass on the commit being pushed. If either fails, do not push. Say so at the top of WORK.md, naming the file and the rule but never the matched text, and tell the owner in chat. If the guard seems wrong, do not change it and do not push: tell the owner what it flagged and propose the fix. Never push while the first line of WORK.md contains "waiting for go".
6. **Never grade your own work.** The check output and the reviewer are the truth, not the author's opinion. Judge by running the game, not by reading the code. Before a push that changes how the game plays, run the reviewer on the changes since the last push and put its score and top issue in WORK.md. A score under 70 blocks the push until it is fixed or the owner says go.
7. **Session routine.** Start: say in one line what is about to happen. End: update WORK.md, commit, run both checks, push with the publish skill unless a hold is in place, and name in the first line of the last message what can be seen or played now.
8. **Lessons.** When something fails or the owner corrects the work, propose one dated lesson. Write it to LESSONS.md only after the owner says yes.
9. **Keep facts in step.** When a fact changes, fix every file that carries it in the same turn. Facts in this file, such as commands and the folder map, may be fixed directly. Changes to rules need the owner's yes first: the rules here and in the private local rules file, settings, hooks, the guard script, and the check and guard entries in `package.json`.
10. **Guard every loop.** Five rounds at most, stop when a round repeats or does not improve, and set a budget.
11. **Red team before a big build.** Attack a design before building it. For taste calls, such as whether it is fun or whether the art looks cheap, ask Grok as a second judge, read only.
12. **Edits.** Normal edits are fine. Ask before deleting files or touching anything the owner added by hand.
