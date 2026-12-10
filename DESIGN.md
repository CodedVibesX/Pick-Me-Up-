# Design

One page. If it does not fit here, it is not decided yet. The story is in `docs/story-bible.md`. The cast is in `docs/cast.md` and in `heroes/`. The art prompts are in `docs/art-prompts.md`.

## The idea

A single player game about a cruel summoning app. The player stays outside the world. They summon heroes, house them on one island, send them up a tower, watch each climb as it happens, and talk to the ones who come back. Heroes are people, not cards. When one dies, they are gone for good.

The world: a sea hangs where the sky should be, and it is coming down. One tower, the Prop, still holds it up. The heroes are ordinary people drafted from the towns below, each stamped with a load rating that the app shows as stars. The island they live on is the Plinth, the carved top of an old broken pillar.

The owner has said the world will also hold many races and kinds of magic. The story bible has neither yet. This page and the bible follow when the owner rewrites it.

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
- A named hero is born three, four or five star. Promotion can raise the star, one at a time, up to six. The birth star never changes. Spare hands are not heroes and show no stars.
- Heroes speak in their own voices, each from their own file. One voice call speaks as one hero and sees only that hero's file.
- Romance with adult heroes is allowed. Nothing explicit.
- The base is one island seen from above. The player looks down on it and does not walk it. It is made of stone platforms joined by bridges. It starts as one platform that fits the screen and grows as floors are cleared and as the player builds, until the map has to be dragged to see it all.
- The island shows a small pixel figure for everyone who lives there. Hovering over a figure, or tapping it on a phone, shows that hero's full art. A figure stands where its hero is that day.
- The story, the names and the cast are original.
- The cast grows to about 212: the 12 written heroes, and about 200 more that the owner makes with Grok. The 12 stay exactly as written. Every other hero is one row of data: a name, a star, a race and a class.
- A class gives a hero a fight role and a shared set of skills. Race is a label, and no rule reads it. Only a four or five star can carry a skill of its own.
- Once a hero is in the game, the name, the birth star and the class are locked, because a save may already hold that hero. The one exception so far was the owner's own: seven of the 12 were raised to three stars, and every save that held them was raised with them.
- Three games can be kept side by side, and each one saves itself after every action. Inside the app a game only moves forward: there is no copy of a game to go back to. A backup is the save as text, kept outside the browser.
- The platform is a web page app built with Vite, TypeScript and Preact. The rules live apart from the screens, and the dice state is stored inside the save.
- A local version comes first, with a stand in voice read from the hero files and saves in the browser.
- A private hosted page may follow, for real voices and play on a phone. It needs the owner's word.

## Built so far

- The first session: title card, a first hero picked from three, the first ten pull shown one card at a time, and the warden's offer.
- The island map. Each platform is a picture of its own on one sea, with a shore of shallow water and foam, and bridges with gate posts join them. The first platform is there from day one. Six more come with the floors that open their places: the training yard after floor 2, the kitchen court after floor 4, the measurers and the Tempering House after floor 5, craft row after floor 6, the recovery house after floor 8 and the second ring after floor 10. Three come with what the player builds: a dormitory wing at dormitory level 5, a far dormitory at level 10 and a drill field at training ground level 4. A platform stands only when a bridge can reach it.
- The map is dragged to look around, with a finger or with the mouse. One button shows the whole island at once, and one brings the view back to the first platform. When a platform is new since the last look, the view travels to it and the app says that the island has grown. Nothing about the map is stored: it is read from the game, so an old save shows its whole island at once.
- Every place keeps a button: on the map once its platform stands, and before that in a list under the map, with a few words on when it comes onto the map. A place in that list does what it did before, so an open one still opens. On a touch screen every place on the map shows its name.
- A figure stands where its hero is that day: at the track, at the door of the dining hall, at the recovery house, at the measurers' hall, at craft row for a spare hand, or on the first platform. Nobody stands on anybody, and a crowd stays on its platform.
- Summoning: two banners with the real rates on screen, the guarantee counter, a finite cast, spare hands when the cast runs out, and beds.
- The roster, the hero page, and talk with a stand in voice.
- Climbs on floors 1 to 20: who goes, front and back rows, a leader, a tactic, three orders, death checks and the result card. A climb in progress is part of the save, so closing the page cannot undo it.
- The floors come in five chapters. Each chapter opens gently and ends on its hardest floor, and from chapter 3 a quieter landing comes before it. Floors 10, 15 and 20 are boss floors in two stages: wounds carry over, and at the break between the stages the party may fall back at no cost in orders.
- Some floors carry one rule: dark, steep, flooded or narrow. The floor card hides it until someone comes home. The climbers name it in the log as they arrive.
- The log warns one round before anything heavy. Before a keeper's blow the climb waits for the Master, and a Focus order on the keeper breaks the blow.
- Whoever clears a landing and comes home has seen the first stage of the boss floor above. A floor from 7 up pays a bonus once for a clear with no death.
- Any cleared floor can be climbed again. A second clear pays no Grit and no Keystones, and teaches only heroes at or under the floor's level line.
- Ranks: only climbers and spare hands can be sent up, and climber bunks are limited to one for every two beds. A new three star is a trainee until the player gives them a bunk.
- The dormitory can be upgraded for more beds.
- Days on the island. A day turns on a first clear, or when the player comes back on a later date. A hall report says what the day did.
- Jobs: rest, the training track and the cook. Mood moves with them.
- Promotion, which the people call tempering. A named hero with a set level, one trained skill, three kinds of stone and a catalyst goes into the Tempering House and comes out one star higher, up to six. Each of the four numbers rises by 1, and by 2 at the last step. The player never sees inside, and the card after it says nothing of what was seen. The house is dark until someone first qualifies.
- The Daily Expedition, which the people call the stone run. Once floor 5 is cleared, one to three named heroes go out once an island day and bring home a stone. It is a short log, not a fight, and nobody dies there. Then one choice with the numbers shown: come home, or keep going for a second stone with a larger chance of coming back hurt for two days.
- Skills to rank 10. The training ground sets the top rank. A skill with no number to grow gains from rank too. From rank 6 a skill is seasoned and has a second small effect. Once floor 6 is cleared, a skill used on a first clear gains a point.
- Hallmarks: rare traits. Each of the 12 has one of their own, and six more can be offered to anyone. A hero born at four or five holds their own from the start, and it shows the first time it acts. Each promotion brings a choice of two.
- From level 6 each hero grows a little in their own way: one number faster, one slower, the same total.
- Low Mood in the fight. Once floor 6 is cleared, a hero who starts a climb with mood under 40 strikes a tenth softer and does not join a Focus order.
- The Guild Store, on every hero's page once floor 5 is cleared. Each hero likes two kinds of thing and minds one, and that shows only when it is found out. A liked gift gives a point of skill progress, a little mood and favour that fills the bond with the Master.
- Requests. One hero at a time may ask for a day off, a thing, or a place beside someone. A kept promise lifts them, and a broken one costs the most.
- Buildings. The training ground has six levels. From floor 5 the measurers' hall makes a catalyst for Grit with the odds shown first, and the Guild sells a sure one for Keystones. The recovery house mends one hurt hero a day. The second ring is bought once and adds 12 beds.
- Before floor 6 is cleared, no hallmark, no Low Mood, no growth by use and no rank above 5 acts in a fight. Four things are not held back: the five written skills act from floor 1, a hero who is promoted early keeps the numbers, a hero grows in their own way from level 6, and a training ground level gives its extra place at once. With the five skills in the fight the first floors are a little softer: a careful player loses a first hero on floors 1 to 3 in about 27 of 100 games, where it was about 30.
- The new systems draw lots from a number kept in the save and never from the game's dice. The same save always gives the same lot.
- Pictures for the things of growth: the three stones, the catalyst, the things in the Guild Store, three small signs and four rooms. Every floor of the tower has a backdrop of its own.
- Refusals: a hero in grief or in low mood will not go up, and the party screen says who and why.
- The Binding House, with real numbers before the choice and plain words after it.
- Skills: 23 of the cast's skills work in the fight. A three star's skill that has a first use line stays hidden until it is used.
- A cast that grows without new code. A hero is one row in `src/data/roster.json`. 13 classes each have a shared set of four skills, and there are two shared passives. Every one uses a number the game already had. The roster is empty until the first new characters come in, so today the game plays with the 12.
- A skill that works once a climb is shared: two heroes who hold the same one get one use between them.
- The cast importer, `scripts/import-cast.mjs`. It reads a list of new characters and their pictures, checks every row, makes web pictures and a sheet for the owner to approve, and writes nothing into the game until the owner has.
- A hero with no voice file has no Talk button. Where a spoken line would stand, the screen shows one line built from the star, the race and the class.
- Lists show small pictures that load only when they come near the screen.
- The Plumb Wall, where the dead are named.
- Three games in the browser, each written after every action, each round of a climb included. The Saves screen starts a new game beside the old ones, takes a backup of a game as a file or as text, and loads a backup back in.
- A page that finds its game changed by another tab stops saving and says so. A save that cannot be read is left where it is and is not played.

## Not built yet

- Floors past 20. The Exploration door.
- Screens for a big cast: counts in place of the full pool list, filters on the roster, and island markers for people with no pixel figure.
- Star frames and a bigger reveal. Voices for the new heroes.
- The chapter beats as scenes, and overheard talk between heroes.
- The forge, the armory and the warehouse, with gear, crafting and staff.
- A seventh star. Joining two skills into one turn. Passing a hallmark in a binding.
- An order refused at 3 Stress. The scout rule beyond a first draft.
- A salve for the Item order.
- Live voices. The hosted page.

## Not decided yet

- The title. The current one came with the premise and waits for the owner's word.
- The cast. The 12 are written and wait for the owner's sign off. Their race and class are drafts.
- The words on screen for the 13 classes and 11 races, and the names and lines of the shared skills. The builder wrote them plainly, and they are the owner's to change.
- The skills of their own for the four and five stars. The owner writes them with Grok.
- What a seventh notch is, and the people's word for a hallmark.
- The words of growth: the hallmark names and lines, the things in the Guild Store, the lines of a request and of the stone run, and what each hero says after a promotion. The builder wrote them plainly, and they are the owner's to change.
- The beats for chapter 2.
- Several rule gaps, listed as provisional in the decision log of the story bible.

## Retired

The village test world. It was removed on 2026-12-05 with the owner's approval.
