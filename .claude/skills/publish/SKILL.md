---
name: publish
description: Gate finished work with the two checks, push it to the one allowed remote, and confirm that the remote matches.
---

# Publish

Work goes to one place only: `origin` on `main`. Never force push. Never push anywhere else.

## Before the push

1. Hold. Read the first line of `WORK.md`. If it contains "waiting for go", stop. Do not push.
2. Review. If the change alters how the game plays, run the reviewer agent on everything since the last push. Write its score and top issue into `WORK.md`. A score under 70 blocks the push until it is fixed or the owner says go.
3. Commit. Update `WORK.md`, then commit everything that is meant to ship. `git status --short` must print nothing, so that what was checked is what gets pushed.
4. Check. Run `npm run check`. It must pass.
5. Guard. Run `npm run guard`. It must pass on this same commit.

## If a check fails

- Do not push.
- Write the failure at the top of `WORK.md`. Name the file and the rule. Never copy the matched text.
- Tell the owner in chat.
- If the guard looks wrong, do not change it. Tell the owner what it flagged and propose the fix.

## The push

```
git push origin main
```

## After the push

Confirm that the remote now holds the last commit. These two must print the same hash:

```
git rev-parse HEAD
git rev-parse origin/main
```

Then report. The first line names what can be seen or played now.
