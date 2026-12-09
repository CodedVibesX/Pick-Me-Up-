# Design

One page. If it does not fit here, it is not decided yet. The story is in `docs/story-bible.md`. The cast is in `docs/cast.md` and in `heroes/`. The art prompts are in `docs/art-prompts.md`.

## The idea

A single player game about a cruel summoning app. The player stays outside the world. They summon heroes, house them on one island, send them up a tower, watch each climb as it happens, and talk to the ones who come back. Heroes are people, not cards. When one dies, they are gone for good.

The world: a sea hangs where the sky should be, and it is coming down. One tower, the Prop, still holds it up. The heroes are ordinary people drafted from the towns below, each stamped with a load rating that the app shows as stars. The island they live on is the Plinth, the carved top of an old broken pillar.

## Required play experience

These eight come from the owner's brief and outrank everything else.

1. You watch every climb. Sending a party opens a window where the fight plays out as a log. Nothing resolves while you are not looking.
2. Information comes home with a survivor. Enemy details stay hidden until someone returns alive from that floor.
3. The first floors may kill the people you started with.
4. The island has ranks. New arrivals are trainees, and you choose who becomes a climber.
5. Heroes can refuse a climb together after a death.
6. The app and the people use different words. The app is bright and vague. The people say the name and say that they are dead.
7. The guide gives bad advice, and one daily rumor may contradict it.
8. The result card names the best of those who came back, or says that there is no one to name.

## Settled

- One player. No other players and no ranking.
- Pretend currency only. The game never takes real money.
- Death is permanent. Nothing brings a hero back.
- Each named hero exists once. There are no duplicates.
- Heroes speak in their own voices, each from their own file. One voice call speaks as one hero and sees only that hero's file.
- Romance with adult heroes is allowed. Nothing explicit.
- The base is one island seen from above. The player looks down on it and does not walk it.
- The island shows a small pixel figure for everyone who lives there. Hovering over a figure, or tapping it on a phone, shows that hero's full art.
- The story, the names and the cast are original.
- The platform is a web page app built with Vite, TypeScript and Preact. The rules live apart from the screens, and the dice state is stored inside the save.
- A local version comes first, with a stand in voice read from the hero files and saves in the browser.
- A private hosted page may follow, for real voices and play on a phone. It needs the owner's word.

## Built so far

- The first session: title card, a first hero picked from three, the first ten pull shown one card at a time, and the warden's offer.
- The island, with places to tap and a figure for everyone on the roster.
- Summoning: two banners with the real rates on screen, the guarantee counter, a finite cast, spare hands when the cast runs out, and beds.
- The roster, the hero page, and talk with a stand in voice.
- Climbs on floors 1 to 6: who goes, front and back rows, a leader, a tactic, three orders, death checks and the result card. A climb in progress is part of the save, so closing the page cannot undo it.
- Ranks: only climbers and spare hands can be sent up, and climber bunks are limited to one for every two beds.
- The dormitory can be upgraded for more beds.
- Days on the island. A day turns on a first clear, or when the player comes back on a later date. A hall report says what the day did.
- Jobs: rest, the training track and the cook. Mood moves with them.
- Refusals: a hero in grief or in low mood will not go up, and the party screen says who and why.
- The Binding House, with real numbers before the choice and plain words after it.
- Skills: 18 of the cast's skills work in the fight. A low star's skill stays hidden until it is used.
- The Plumb Wall, where the dead are named.
- One save in the browser, written after every action, each round of a climb included.

## Not built yet

- Floors past 6. Once floor 6 is cleared the gate has nothing to offer.
- The chapter beats as scenes, and overheard talk between heroes.
- Upgrades for every building except the dormitory.
- Tempering and the stone run.
- Requests and gifts. An order refused at 3 Stress. The scout rule beyond a first draft.
- A salve for the Item order. Five skills that are written and not yet in the fight. A use for rank in the skills that have no number to grow.
- Three save slots with export. Live voices. The hosted page.

## Not decided yet

- The title. The current one came with the premise and waits for the owner's word.
- The cast. It is written and waits for the owner's sign off.
- The beats for chapter 2.
- Several rule gaps, listed as provisional in the decision log of the story bible.

## Retired

The village test world. It was removed on 2026-12-05 with the owner's approval.
