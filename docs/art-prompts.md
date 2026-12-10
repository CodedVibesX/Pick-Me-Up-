# Art prompts

Every prompt used for the game's art, so any picture can be made again. Pictures are generated from these prompts and then checked by eye before they go into `public/art/`.

## Rules for every picture

- One look for the whole cast: sharp inked lines, fine hatching, hard cel shading and a cool palette. It follows the two portraits already made for the owner.
- No text, no watermark, no signature and no logo in any picture.
- No picture is based on a real person or on a character from any existing work.
- Portraits: waist up, centered, same scale, eyes on the upper third. Aspect 2 to 3. The generator returns 832 by 1248.
- Backgrounds: 16 to 9. The generator returns 1280 by 720.
- Finished files are stored as WebP with all metadata removed. Pixel figures are stored as PNG with a clear background.

## Where the game looks for files

```
public/art/characters/<id>/card.webp        full art, shown on hover, on the hero page and in talk
public/art/characters/<id>/sprite.png       the small pixel figure on the island
public/art/characters/<id>/<expression>.png neutral, happy, angry, sad, surprised, embarrassed
public/art/backgrounds/<id>.webp           rooms, and one backdrop for each floor of the tower
public/art/things/<id>.webp                small square pictures of stones, gifts and signs
public/art/isle/<id>.webp                  the platforms of the island map, the bridges, the gate post and the water
```

A missing file never breaks the game. A flat stand in with initials and star pips is drawn in its place. The six expression files are not made yet, so talk uses the full art card for now.

## Style paragraph for full art cards

It is repeated at the top of every card prompt.

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.
```

## Style paragraph for expression sheets

The same look on a flat background that can be cut away. The background is magenta because some heroes wear green.

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.
```

## The island

This one picture was the island map until 2026-12-10. It is now the title card only. It was remade once from the earlier island picture, with only the sky and the underside changed. The map itself is made of platforms, and their prompts are under "The island map" near the end of this file.

```text
Edit this image. Keep the island exactly as it is: every building, wall, tower, path, tree, lawn and the fountain stay in the same place, at the same size and angle, in the same crisp ink line and flat cool colour style. Change only two things.

First, replace the whole background around the island. Remove the hexagon grid completely. The island now hangs in a deep blue green gulf, as if seen from above through clear water. Soft pale ripples of light, like the moving net of light on the floor of a pool, drift across the gulf and very faintly across the island's pale stone. Far below, tiny dim warm lights of distant towns show through mist.

Second, replace the jagged dark rock underneath the island with the broken top of one giant pale stone pillar: tall carved vertical flutes run down from the island's rim and break off into nothing.

No hexagons anywhere. No text, no labels, no watermark, no signature.
```

## The warden

He is not a hero and cannot be called. He still gets a portrait and a figure.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lantern glow. Small drifting motes in the air. Moody low key lighting.

Subject: a tall, lean man who looks about sixty, standing very straight under a small stone lantern pavilion. Long stone grey hair tied back at the nape, a short neat grey beard, pale grey eyes with deep smile lines. His skin has a faint grey cast, like weathered marble. He wears a long slate blue steward's coat with a high collar and a brass tag at the collar marked with six small notches. His right hand rests flat on a pale stone post beside him and never leaves it. His smile is warm and practised, the smile of a man who greets everyone, and it does not quite reach his eyes. A teal glass lantern hangs above his shoulder. Behind him, softly out of focus, pale stone arches of an island courtyard in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Big head, short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur. Keep his long grey hair tied back, his short grey beard, his long slate blue coat and the brass tag at his collar. Arms at his sides. Feet visible.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

## Hesper Callow

Fixed look, with no story in it: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat. She holds a wooden ladle and looks at the viewer with a warm, bossy smile. Behind her, softly out of focus, the glow of a kitchen hearth and hanging pots in a pale stone dining hall, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: short and round, auburn bun, slate blue dress, pale apron, rust kerchief. Arms at the sides. Feet visible.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A short, stout woman of fifty two with a round, ruddy face, deep laugh lines and quick brown eyes. Grey streaked auburn hair pinned up in a thick coiled bun, sleeves rolled past strong forearms. A slate blue dress under an oatmeal apron, with a faded rust kerchief at her throat. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Tobin Rudd

Fixed look, with no story in it: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt. He stands with his arms loose at his sides and his head tilted a little, as if listening to the wall, serious and calm. Behind him, softly out of focus, the huge pale blocks of a dormitory wall, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: very tall and broad, cropped black hair, grey sleeveless shirt, leather apron. Arms at the sides. Feet visible. Even neutral daylight: natural skin colour, with no teal, green or blue tint on the face or hands.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A very tall, broad shouldered young man of twenty three with deep brown skin dusted pale with stone dust, a wide calm face, heavy brows and dark eyes. Black hair cropped close to the skull. A dove grey work shirt with the sleeves torn off, a scarred leather apron and a cord of iron wedges at his belt. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Mave Fenwick

Fixed look, with no story in it: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder. She grins sideways at the viewer with one eyebrow up. Behind her, softly out of focus, the low wall at the edge of an island, with a deep blue green gulf beyond, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: lean, black bob with fringe, sea green coat, long barbed spear. Arms at the sides. Feet visible. Even neutral daylight: natural skin colour, with no teal, green or blue tint on the face or hands.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A lean, wiry woman of twenty nine with wind reddened cheeks, a crooked grin and narrow dark eyes. Black hair cropped hard at the jaw, with a blunt fringe she cuts herself. A sea green oilskin coat over a bone coloured jersey, with a barbed eel gig held over one shoulder. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Vida Crane

Fixed look, with no story in it: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots. She looks at the viewer over steepled fingers with a small knowing smile. Behind her, softly out of focus, a shadowed stone colonnade with one teal lamp, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: small, silver plait over one shoulder, long navy coat, plum gloves. Arms at the sides. Feet visible.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, sharp featured woman of fifty seven with a pale, lined face and watchful pewter grey eyes. Silver hair in a single severe plait over one shoulder, and a ring on nearly every finger. A long navy coat with many pockets, fingerless plum gloves and polished boots. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Ambrose Dunmore

Fixed look, with no story in it: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him. He stands at parade rest with his chin up and a kind, slightly anxious look. Behind him, softly out of focus, a dirt training oval with wooden practice dummies, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: tall and thin, bald with white moustache, faded blue coat with brass buttons, tall pike. Arms at the sides. Feet visible.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, thin, very upright old man of sixty one with a long face, a white walrus moustache and mild blue eyes. Bald on top, with neat white hair at the sides. A faded cornflower blue militia coat with polished brass buttons over white shirtsleeves, and a tall pike held upright beside him. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Joss Callender

Fixed look, with no story in it: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body. He looks at the viewer with a flat, dry half smile, one hand on the rope across his chest. Behind him, softly out of focus, timber scaffolding and coils of rope against pale stone, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: long and lean, long black rope plait, navy jumper, coil of pale rope across the chest. Arms at the sides. Feet visible. Even neutral daylight: natural skin colour, with no teal, green or blue tint on the face or hands.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A long, lean man of thirty three with a narrow weathered face, a nose broken twice and a wide thin mouth. Black hair bound in one long tight plait that looks like laid rope, and dark blue eyes under heavy brows. A thick navy knit jumper with fraying cuffs, tar stained canvas trousers and a coil of pale rope slung across his body. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Kit Crane

Fixed look, with no story in it: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself. He grins at the viewer with the crossbow resting on his shoulder, trying to look older than he is. Behind him, softly out of focus, a tall stone arch with a faint blue glow inside it, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: slight, tufty sandy hair, oversize grey blue jacket, red neckerchief, small crossbow. Arms at the sides. Feet visible.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A slight, wiry young man of twenty one with a narrow freckled face, a gap toothed grin and bright green eyes. Sandy hair that sticks up in tufts however he flattens it. An oversize grey blue guard jacket with the cuffs rolled, a rust red neckerchief and a small crossbow he rebuilt himself. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Noemi Fallow

Fixed look, with no story in it: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip. She looks at the viewer calmly with her head a little to one side, as if checking their breathing. Behind her, softly out of focus, a herb plot beside a small pale stone house, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: wiry, dark braids pinned in a crown, grey green coat, satchel, small glowing lamp at the hip. Arms at the sides. Feet visible. Even neutral daylight: natural skin colour, with no teal, green or blue tint on the face or hands.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A wiry woman of thirty six of middling height with olive skin, a calm square face and faint green stains of glow weed on her fingertips. Dark hair in two tight braids pinned up in a crown, and steady grey eyes. A grey green field coat with many pockets, a satchel of rolled bandages and a small sealed lamp at her hip. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Pella Gault

Fixed look, with no story in it: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs. She looks at the viewer coolly with her chin lifted and one hand raised, two fingers extended as if weighing something unseen, and the air ripples faintly around her fingers. Behind her, softly out of focus, tall pale stone shelves of books and teal glass, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: tall and slim, blonde high knot, long ash grey robe, ice blue belt. Arms at the sides. Feet visible.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, slim woman of thirty eight with a long, pale face, a sharp chin and ice blue eyes. Ash blonde hair scraped into a high, tight knot. A long ash grey measurer's robe dusted with chalk, belted in ice blue, with chalk white cuffs. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Everard Coyle

Fixed look, with no story in it: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves. He looks at the viewer over his spectacles with a courteous, faintly superior half smile, gloved hands folded. Behind him, softly out of focus, a domed hall with brass measuring instruments, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: tall, silver swept back hair, spectacles, long ivory coat, black gloves. Arms at the sides. Feet visible.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A tall, elegant old man of sixty six with a narrow, clean shaven face, fine wrinkles and pale grey eyes behind thin steel spectacles. Silver hair swept straight back to his collar and kept immaculate. A long ivory coat with a high collar and steel blue lining, and black gloves. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Fergus Roe

Fixed look, with no story in it: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield. He looks at the viewer with a tired, steady gaze, one hand on the rim of his shield. Behind him, softly out of focus, a stone gate and a rack of spears, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: big and broad, red beard, gunmetal armour over teal, red cord on one shoulder, tall shield. Arms at the sides. Feet visible. Even neutral daylight: natural skin colour, with no teal, green or blue tint on the face or hands.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A big, barrel chested man of forty eight with a broad, weathered face and tired blue eyes under heavy lids. Receding red hair and a thick red beard going grey at the chin. Gunmetal plates over a quilted deep teal jacket, a faded red captain's cord on one shoulder and a tall dented shield. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Wenna Greave

Fixed look, with no story in it: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass.

Full art card:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft green and teal light falls from above as if through deep water, with a cool blue rim light from behind and one small warm lamp glow. Small drifting motes in the air. Moody low key lighting.

Subject: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass. She looks a little upward, past the viewer, as if listening to something overhead, with both hands on her staff and a faint knowing smile. Behind her, softly out of focus, the open stone edge of an island under deep water light, in dim sea green light.

No text, no letters, no watermark, no signature, no logo. One person only. Not full body.
```

Pixel figure, made as an edit of the card:

```text
Turn this character into one small pixel art game sprite. Full body, standing still, facing the viewer, seen slightly from above like an overworld character in a 16 bit role playing game. Chibi proportions: a big head and a short body, about three heads tall. Chunky square pixels, limited palette, dark one pixel outline, no smooth gradients, no blur.

Keep these features: small and bent, very long loose white hair, blue black shawl, pale driftwood staff. Arms at the sides. Feet visible. Even neutral daylight: natural skin colour, with no teal, green or blue tint on the face or hands.

Background: one flat solid magenta colour, pure #FF00FF, filling the whole frame, with no shadow, no floor and nothing else. One character only, centered, filling about two thirds of the height. No text.
```

Expression sheet. Six separate pictures. Same pose and outfit in each. Only the face and hands change.

`neutral`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass. Standing straight, facing the viewer, arms relaxed.

Expression: A calm resting face with the mouth closed, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`happy`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass. Standing straight, facing the viewer, arms relaxed.

Expression: A real smile that reaches the eyes, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`angry`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass. Standing straight, facing the viewer, arms relaxed.

Expression: Brows drawn down, jaw set and eyes hard, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`sad`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes lowered, mouth soft and shoulders a little dropped.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`surprised`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass. Standing straight, facing the viewer, arms relaxed.

Expression: Eyes wide, brows up and lips parted, looking at the viewer.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

`embarrassed`:

```text
Sharp Korean action manhwa illustration, waist up portrait, centered, eyes on the upper third of the frame. Fine ink linework with hatching in the hair and cloth, hard cel shading, crisp dark contours, high contrast shadows, highly detailed face. Cool palette of deep navy, slate blue and teal. Soft even light with a cool blue rim light from behind.

Subject: A small, bent old woman of seventy one with deeply weathered brown skin, a hooked nose and a face full of fine lines. Very long white hair worn loose to her waist, and sharp pale sea green eyes. An oiled blue black shawl over a salt stained grey dress, and a staff of pale driftwood bound in brass. Standing straight, facing the viewer, arms relaxed.

Expression: A faint flush, eyes turned aside and an awkward half smile, with one hand lifted toward the back of the neck.

Background: one flat solid magenta colour, pure #FF00FF, with no scenery, no shadow and no gradient.

No text, no watermark, no signature. Hands drawn simply with five fingers. Not full body. One person only.
```

## Backgrounds

Style paragraph, repeated at the top of every background prompt:

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.
```

### `plaza`

The hub, and the default backdrop for talk on the Plinth.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: Ground level view of a small island plaza. A round stone fountain stands in the centre with stone benches and low flower beds around it, on pale paving with joints that run out from the fountain like spokes. On the left is a long dormitory with many windows. On the right is a small lantern pavilion with one stone post and a teal glass lantern. A low wall with square teeth runs along the edge, and beyond the wall there is nothing but a deep blue green gulf. Calm and empty, early light.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `leak`

The gate into the tower, seen close.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A tall pale stone arch stands on the northern edge of an island, seen from a few steps away. Inside the arch hangs a vertical wound of bright blue light, like a tear in the air. Thin threads of water run upward out of it and beads of brine drift around it. Worn stone steps lead up to the arch. The air near the tear bends a little.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `training-track`

The training ground.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A dirt training oval ringed by a low stone kerb. Wooden practice dummies, a rack of blunt practice spears and round shields, a water trough and a blank slate tally board stand around it. A pale stone wall runs behind, and beyond it is a deep blue green gulf.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-1`

The first floor of the tower, seen through the gate.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: Inside a vast old stone tower. A wide low hall of huge pale blocks with thick square columns. A shallow film of water lies on the floor and beads of brine drip from the ceiling. One block in the near wall carries a small chiselled mark, a plain circle crossed by one line. Dim green light comes through cracks high above. The edges of the picture are a ragged frame of blue light, as if the viewer looks in through a tear in the air.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-5`

The fifth floor, the first hard fight.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: Inside the same old stone tower, in darkness. A long hall with a stone weir across it. Dark water pours over the weir in a sheet and floods the floor knee deep. Spray hangs in the air. A single teal lamp gutters on a column. In the flood stand several tall thin columns of darker water, each with the rough outline of a standing figure and no face. Cold and tense.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `plumb-wall`

The memorial where the dead are named.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A quiet cloister on an island. A long straight wall of pale stone runs under a covered walk with slender columns. The wall is cut with neat rows of small plain marks, too small and too far away to read. A plumb line with a brass weight hangs from a bracket at the near end. A few small lamps and sprigs of herbs have been left on a ledge at the foot of the wall.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `tempering-door`

The promotion chamber, of which only the door is ever seen.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A dim corridor of pale stone ending in a heavy round door, shut. Bright warm light spills from the gap under the door and from the thin seam around it, and spreads across the floor in a fan. Everything else is cool and dark. Nothing of the room behind the door can be seen.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `hoist-ring`

The place where the called arrive, and the backdrop for summons.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A round stone platform on an island, ringed by a low wall and covered by a small open dome on slender columns. In its centre is a circular well of soft teal light. Heavy chains hang down into the well from a great bronze bell in the dome. A few wet footprints lead away from the well across the pale paving.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

## The island map

The map of the island is not one picture. It is eleven platform pictures, two bridge pictures, one gate post and one water picture, and the game lays them over each other. Grok drew each one from the prompts below. Every prompt has a list of checks, written before the picture was made. A picture that missed a check was made again.

How a platform is made:

1. One empty platform was made as an edit of a first square map. Three more kinds of ground were made as edits of that one. All four share one camera and one size, and their four straight roads meet the rim at known points, so that bridges can land there.
2. Each platform is an edit of one of the four grounds. Its buildings stand in the four quarters between the roads.
3. For eight platforms a last edit changed only the ground, so that no two platforms share one plan.
4. A script cuts the platform out of its water. It fills in from the edges of the picture across water coloured pixels, so nothing inside the island is touched. Then it paints a shore: shallow water all around, foam at the waterline and a soft shadow. The file is a WebP with a clear background, 80 pixels larger on every side than the platform's own square of 1024.

Two platforms are mirrored when they are cut, so that neighbours differ: the dormitory wing and the drill field. The file of a platform is named after its id without the first word, so `isle-home` is `home.webp`. The cutting tools are not in the repo.

### The first square map

The picture every platform descends from. It is not in the game.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A game map of one small round island of pale stone, seen from high above at a steep angle, so that its whole flat top fills almost the entire picture. It is the carved top of a giant broken stone pillar. Its rim is a low wall, and beyond the rim there is only deep blue green light with pale ripples, like open water. In the centre is a round paved plaza with a stone fountain. Wide paved paths run out from the plaza like the spokes of a wheel, with open paved yards between the buildings. Around the plaza stand these, each one apart from the others with a clear yard in front of it. At the top, a tall stone archway with a tear of bright blue light hanging in it. A great stone ring lying flat on the ground with a wooden hoist over it, glowing faintly blue. A long dormitory with many windows, and beside it a dining hall with a smoking kitchen chimney. An oval training track of packed earth with wooden posts. A row of small workshops with a forge fire and an anvil. A small white house with a walled herb garden. A tall hall with a glass dome and tall windows. Two round sealed chambers of dark stone and bronze, side by side, one with warm light at its door and one dark. A long straight wall under a covered walk with slender columns. A small open pavilion with a pointed roof. At the rim, a half built wing wrapped in timber scaffolding. Every building is drawn large and simple, and is easy to tell from the others at a glance. The view is almost straight down, like a board game map.

Square picture, 1:1. No people. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

### `isle-blank`

The shared base of every platform: one empty round pillar top. Every other platform is an edit of this picture, so they all share one outline and one camera.

An edit of the first square map.

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Remove everything that stands on the island: every building, shed, arch, gate, hoist, scaffold, dome, colonnade, pavilion, fence, track, garden, tree, bush, barrel, fountain and chimney, and the smoke.

Where they stood, draw the same pale stone paving as the rest of the floor: large worn flagstones with thin dark joints, a few fine cracks and a little moss in the joints. Keep the round paved ring in the centre as flat paving only, with no fountain.

The result is one empty, flat, paved round island with nothing standing on it at all.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: the outline of the island is the same as in the input; nothing stands on the island; water on all four edges of the picture; no text.

### `isle-base-d`

A fourth empty platform: an old cracked one with a piece of its edge broken away.

An edit of `isle-blank`.

```text
Edit this image. It is a game map of one empty round stone island seen from high above.

Keep exactly as they are: the camera angle, the size of the island and its place in the picture, the dark blue green water with pale ripples on every side, the crisp ink line and the flat cool colours. Keep the four straight paved roads, the one running up, the one running down, the one running left and the one running right, and the round paved ring in the centre, exactly where they are. Keep the four points where those four roads meet the rim exactly where they are. Nothing stands on the island: no buildings, no trees, no objects.

Change only these things:
1. Keep the four diagonal roads, but make them cracked and partly lost under grass.
2. The paving between the roads is old and uneven: big cracks, a few missing slabs that show dark earth, tufts of grass and small weeds.
3. On the lower left, between the left road and the down road, one bite of the edge of the island has broken away, leaving a jagged notch in the outline about one tenth of the island wide. The rest of the outline stays as it is.
4. The wall around the rim is low and crumbling. The cliff below it is rough broken stone with a few fallen blocks lying at the waterline, and a line of white foam where it meets the water.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: the island has the same size, place and camera as the first empty platform; the four straight roads and the centre ring are where they were, clear to the rim; cracked diagonal roads; old uneven paving with grass; one notch broken out of the lower left edge; a rough cliff with fallen blocks and foam; nothing stands on it; no text.

### `isle-base-c`

A third empty platform: a clean new court of square flagstones with a smooth parapet.

An edit of `isle-blank`.

```text
Edit this image. It is a game map of one empty round stone island seen from high above.

Keep exactly as they are: the camera angle, the size of the island and its place in the picture, the dark blue green water with pale ripples on every side, the crisp ink line and the flat cool colours. Keep the four straight paved roads, the one running up, the one running down, the one running left and the one running right, and the round paved ring in the centre, exactly where they are. Keep the four points where those four roads meet the rim exactly where they are. Nothing stands on the island: no buildings, no trees, no objects.

Change only these things:
1. Remove the four diagonal roads completely.
2. Between the four straight roads, replace the paving with neat square flagstones laid in straight rows like a grid. The stone is newer, cleaner and a little lighter, with no moss and no cracks.
3. The wall around the rim is a solid smooth parapet of dressed stone with a small square post every few steps.
4. The cliff below the rim is smooth and carved with tall upright flutes, like the shaft of one giant column, and a line of white foam where it meets the water.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: the island has the same size, place and camera as the first empty platform; the four straight roads and the centre ring are where they were, clear to the rim; no diagonal roads; a grid of square flagstones; a smooth parapet with small posts; a fluted cliff with foam; nothing stands on it; no text.

### `isle-base-b`

A second empty platform: a green one, with grass between the roads and an old broken rim.

An edit of `isle-blank`.

```text
Edit this image. It is a game map of one empty round stone island seen from high above.

Keep exactly as they are: the camera angle, the size of the island and its place in the picture, the dark blue green water with pale ripples on every side, the crisp ink line and the flat cool colours. Keep the four straight paved roads, the one running up, the one running down, the one running left and the one running right, and the round paved ring in the centre, exactly where they are. Keep the four points where those four roads meet the rim exactly where they are. Nothing stands on the island: no buildings, no trees, no objects.

Change only these things:
1. Remove the four diagonal roads completely.
2. Between the four straight roads, replace the stone paving with short mown grass and low moss, with a few flat stepping stones set in it. The grass is a muted cool green.
3. The low wall around the rim is older and broken: several blocks are missing, there are two short gaps, and ivy hangs over it in places.
4. The cliff below the rim is taller rough rock with hanging roots and small ferns, and a line of white foam where it meets the water.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: the island has the same size, place and camera as the first empty platform; the four straight roads and the centre ring are where they were, clear to the rim; no diagonal roads; grass between the roads; a broken old rim with ivy; a rough cliff with roots and foam; nothing stands on it; no text.

### `isle-home`

The home platform, there from the first day: the gate, the hoist ring, the dormitory, the warden's pavilion, the wall of names and the sealed binding house.

An edit of `isle-blank`.

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with eight paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island. Keep the eight paved roads and the round ring in the centre visible. Nothing may stand on a road, and nothing may stand where a road meets the rim.

Add exactly these seven things, each one standing on the open paving between two roads, and add nothing else:

1. At the very top of the island, at the end of the upright road and just inside the far rim: one tall weathered stone gate arch with a pale blue crystal light hanging in its opening. It is the tallest thing on the island.
2. In the upper left part: one round stone basin set in the floor, filled with pale glowing water, with a timber hoist frame standing over it: two A shaped legs, a beam, a hanging chain and a hook.
3. In the upper right part: one long low dormitory of pale stone with a dark grey slate roof and a row of small windows.
4. In the round ring in the centre: one stone fountain with clear water.
5. Just beside the fountain, on its left: one small open pavilion, a little pointed dark teal roof on six slim columns, with a single stone chair under it.
6. In the lower left part: one small round vault of dark stone with a low domed roof and one heavy door, shut and bound with iron.
7. In the lower right part: one straight open colonnade, a single row of six pale stone columns carrying a stone beam, with a low wall behind it covered in small plain plates.

Every building is small beside the island, so wide paved floor stays open between them. No other buildings, no trees, no fences, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: same outline as the base; exactly seven things: gate arch at the top, hoist over a basin upper left, one long dormitory upper right, fountain in the centre, small pavilion, one dark vault lower left, one row of columns lower right; the ends of the eight roads at the rim are clear; no text.

### `isle-yard`

The training yard. It rises when the training ground opens.

An edit of `isle-base-b`.

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

The road that runs down to the near rim, the road that runs left and the road that runs right must stay completely clear and visible all the way to the rim. Nothing may stand on them or at their ends.

Add exactly these three things:

1. Across the lower half of the island: one large oval running track of packed brown earth, with a low timber rail fence all the way around it. It is the largest thing on the island. The end of the road that runs down still shows below it, at the near rim.
2. In the upper left quarter: one open timber shelter, a slate roof on four posts, with a rack of wooden practice swords and round wooden shields under it.
3. In the upper right quarter: one straight line of five upright wooden practice posts, each wrapped in rope and standing in a patch of sand.

Then add these small details beside them, never on a straight road: two timber benches, one water barrel, and one rack of wooden staves.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: same island, same size, same camera as its base; exactly three things: a fenced oval track across the lower half, an open shelter upper left, a line of practice posts upper right; the left, right and upper roads are clear, and the lower road end shows at the rim; the small details are there and off the roads; no people, no text.

### `isle-kitchen`

The kitchen court. It rises when the dining hall opens.

Made in two edits. First, on `isle-base-b`:

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Four of the roads are straight: one runs up to the far rim, one runs down to the near rim, one runs left and one runs right. These four roads must stay completely clear and visible from the ring in the centre all the way to the rim. Nothing may stand on them, across them or at their ends. The ring in the centre stays clear too. Everything you add stands inside one of the four quarters between those roads: the upper left quarter, the upper right quarter, the lower left quarter or the lower right quarter. Every building is small enough to fit inside its quarter.

Add exactly these three things:

1. In the upper left quarter: one dining hall of pale stone with a dark grey slate roof, a wide arched door standing open with warm light inside, and one broad stone chimney with a thin line of pale smoke.
2. In the lower left quarter: three long timber tables with benches, standing in a row under an open timber roof on posts.
3. In the lower right quarter: one kitchen garden, neat rows of green vegetables in raised stone beds, inside a low stone wall with one gap for a gate.

Then add these small details beside them, never on a straight road: four barrels, one handcart loaded with sacks, one stack of firewood, and one small bread oven of stone.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Then, on the result, an edit that changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four faint diagonal paths completely, so that grass covers them.
2. Keep the four straight paved paths just as they are: the one that runs up to the far rim, the one that runs down to the near rim, the one that runs left to the rim and the one that runs right to the rim. All four stay pale paved paths, as wide as they are now, and all four still reach the rim. Do not cover any of them with grass.
3. Change only the round paved ring in the middle, where the four paths meet. It becomes one small round paved court with a large cooking fire pit in its centre, ringed with stones, with a low glow of embers. The four paths end at that court.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; all four straight paths are still there and reach the rim; the diagonal paths are gone; the middle is a small court with a fire pit; no people, no text.

### `isle-measurers`

The measurers' court. It rises when the catalyst press opens: the measurers' hall and the tempering house.

An edit of `isle-base-c`.

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

The road that runs down to the near rim, the road that runs left and the road that runs right must stay completely clear and visible all the way to the rim. Nothing may stand on them or at their ends.

Add exactly these three things:

1. In the upper half of the island, standing over the upper part of the ring in the centre and set well inside the rim so that none of it reaches past the rim: one very large round hall of pale stone with tall arched windows and a great round dome on top made of ribs of brass and panes of dark green glass. The hall is about one third as wide as the whole island. Its dome is the tallest and largest thing in the picture, far larger than the vault and the dial.
2. In the lower left quarter: one squat round vault of dark stone with a low domed roof and one heavy round stone door, shut, with a thin line of warm light around the edge of the door.
3. In the lower right quarter: one wide circle of brass lines set into the paving like a great dial, and standing over it a tall slim brass frame from which a brass plumb weight hangs on a thin line.

Then add these small details beside them, never on a straight road: two tall brass lamp posts, one stone bench, and one small brass telescope on a stand.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: same island, same size, same camera as its base; exactly three things: a very large domed hall about one third as wide as the island, in the upper half and inside the rim; a squat dark vault with a round door lower left; a brass dial with a plumb frame lower right; the left, right and lower roads are clear to the rim; the small details are there and off the roads; no people, no text.

### `isle-craft`

Craft row. It rises when craft row opens.

Made in two edits. First, on `isle-base-d`:

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Four of the roads are straight: one runs up to the far rim, one runs down to the near rim, one runs left and one runs right. These four roads must stay completely clear and visible from the ring in the centre all the way to the rim. Nothing may stand on them, across them or at their ends. The ring in the centre stays clear too. Everything you add stands inside one of the four quarters between those roads: the upper left quarter, the upper right quarter, the lower left quarter or the lower right quarter. Every building is small enough to fit inside its quarter.

Add exactly these four things:

1. In the upper left quarter: two small workshops side by side under dark grey slate roofs, each with an open front: a smithy with a glowing forge fire, and a carpenter's shop with planks and a workbench.
2. In the upper right quarter: two more small workshops like them: a potter's shop with a small kiln and jars, and a rope maker's shop with coils of rope.
3. In the lower right quarter: neat stacks of cut timber beams and squared pale stone blocks.
4. In the lower left quarter, well away from the broken edge: one large anvil on a tree stump, a stone trough of water, and a round grindstone in a timber frame.

Then add these small details beside them, never on a straight road: three barrels, one handcart, one stack of crates, and one lantern on a post.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Then, on the result, an edit that changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four diagonal roads completely.
2. Remove the round paved ring in the middle. In its place the four straight roads simply cross.
3. The ground between the roads becomes a work yard of dark packed earth, with wheel ruts, scattered wood shavings and a few flat stones. No moss, no grass.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; the four straight roads still reach the rim, clear; the diagonal roads are gone; the middle is a plain crossing of four roads; the ground is dark packed earth; no people, no text.

### `isle-recovery`

The recovery house. It rises when the recovery house opens.

Made in two edits. First, on `isle-base-b`:

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Four of the roads are straight: one runs up to the far rim, one runs down to the near rim, one runs left and one runs right. These four roads must stay completely clear and visible from the ring in the centre all the way to the rim. Nothing may stand on them, across them or at their ends. The ring in the centre stays clear too. Everything you add stands inside one of the four quarters between those roads: the upper left quarter, the upper right quarter, the lower left quarter or the lower right quarter. Every building is small enough to fit inside its quarter.

Add exactly these three things:

1. In the upper left quarter: one long infirmary house with white plastered walls, a dark grey slate roof, a row of windows with open shutters and one open door.
2. In the lower right quarter: one herb garden inside a low stone wall, with dense green herbs in beds and one small round stone well.
3. In the lower left quarter: three washing lines strung between timber posts, hung with plain white linen sheets.

Then add these small details beside them, never on a straight road: two stone benches, one iron lamp post with a soft warm light, and a small bed of white flowers.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Then, on the result, an edit that changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four faint diagonal paths completely, so that grass covers them.
2. Remove the round paved ring in the middle. In its place: one round pond of still clear water with a few lily pads and a low stone kerb, and the four straight roads end at the kerb.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; the four straight roads still reach the rim, clear; the diagonal roads are gone; the middle is a round pond with lily pads; no people, no text.

### `isle-scaffold`

The second ring while it is only on offer: a wing still being built.

Made in two edits. First, on `isle-base-c`:

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Four of the roads are straight: one runs up to the far rim, one runs down to the near rim, one runs left and one runs right. These four roads must stay completely clear and visible from the ring in the centre all the way to the rim. Nothing may stand on them, across them or at their ends. The ring in the centre stays clear too. Everything you add stands inside one of the four quarters between those roads: the upper left quarter, the upper right quarter, the lower left quarter or the lower right quarter. Every building is small enough to fit inside its quarter.

Everything on this island is still being built. Add exactly these three things:

1. In the upper left quarter: the unfinished walls of one new building of fresh pale stone. The walls are only shoulder high and there is no roof. Timber scaffolding with ladders and plank walks wraps all the way around it.
2. In the upper right quarter: one tall timber crane with a rope and a pulley, holding one stone block in the air.
3. In the lower right quarter: neat stacks of squared pale stone blocks, timber beams and coils of rope.

Then add these small details beside them, never on a straight road: one handcart, one wooden trough of mortar, and two ladders lying on the ground, in the lower left quarter.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Then, on the result, an edit that changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four diagonal roads completely.
2. Remove the round paved ring in the middle. In its place: one square of pale sand, freshly levelled, with four small wooden marker pegs at its corners, and the four straight roads end at its four sides.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; the four straight roads still reach the rim, clear; the diagonal roads are gone; the middle is a square of levelled sand with marker pegs; no people, no text.

### `isle-ring`

The second ring once it is bought: the finished barracks.

Made in two edits. First, on `isle-base-c`:

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Four of the roads are straight: one runs up to the far rim, one runs down to the near rim, one runs left and one runs right. These four roads must stay completely clear and visible from the ring in the centre all the way to the rim. Nothing may stand on them, across them or at their ends. The ring in the centre stays clear too. Everything you add stands inside one of the four quarters between those roads: the upper left quarter, the upper right quarter, the lower left quarter or the lower right quarter. Every building is small enough to fit inside its quarter.

Add exactly these four things:

1. In the upper left quarter: one long barracks hall of fresh clean pale stone with a dark grey slate roof and a row of small windows. It is new and neat.
2. In the upper right quarter: a second barracks hall just like the first.
3. In the lower left quarter: one bronze bell hanging from a timber post, standing in the middle of a small square of swept paving.
4. In the lower right quarter: one neat stack of leftover timber scaffold poles and two spare stone blocks.

Then add these small details beside them, never on a straight road: two iron lamp posts with a soft warm light, one stone bench, and one rack of wooden staves.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Then, on the result, an edit that changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four diagonal roads completely.
2. Remove the round paved ring in the middle. In its place: one square parade ground of pale sand with a thin white line painted around its edge, and the four straight roads end at its four sides.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; the four straight roads still reach the rim, clear; the diagonal roads are gone; the middle is a square parade ground of pale sand; no people, no text.

### `isle-wing`

A dormitory wing. It rises when the dormitory has grown large.

Made in two edits, the first on `isle-blank` with the same buildings and small things. The second, which changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four diagonal roads completely.
2. Remove the round paved ring in the middle. In its place: one round flower bed with low white flowers and a low stone kerb, and the four straight roads end at the kerb.
3. The ground between the roads becomes neat small square paving stones laid in straight rows.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; the four straight roads still reach the rim, clear; the diagonal roads are gone; the middle is a round bed of white flowers; the ground is small square paving in rows; no people, no text.

### `isle-wing-2`

A second dormitory wing, for a very large dormitory.

Made in two edits. First, on `isle-base-d`:

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Four of the roads are straight: one runs up to the far rim, one runs down to the near rim, one runs left and one runs right. These four roads must stay completely clear and visible from the ring in the centre all the way to the rim. Nothing may stand on them, across them or at their ends. The ring in the centre stays clear too. Everything you add stands inside one of the four quarters between those roads: the upper left quarter, the upper right quarter, the lower left quarter or the lower right quarter. Every building is small enough to fit inside its quarter.

Add exactly these four things:

1. In the upper left quarter: one small dormitory house of pale stone with a dark grey slate roof, two small windows and one door.
2. In the upper right quarter: one more small dormitory house just like it.
3. In the lower right quarter: one open timber store, a slate roof on posts, stacked full of cut firewood.
4. In the lower left quarter, well away from the broken edge: one round stone well under a small pointed slate roof on four posts.

Then add these small details beside them, never on a straight road: one stone bench, one iron lamp post with a soft warm light, one small vegetable patch, and one washing line with two white sheets.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Then, on the result, an edit that changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four diagonal roads completely.
2. Remove the round paved ring in the middle. In its place: one small round green with a low stone kerb and one old tree with a wide round crown, and the four straight roads end at the kerb.
3. The ground between the roads becomes rough cobbles with short grass growing between them.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; the four straight roads still reach the rim, clear; the diagonal roads are gone; the middle is a small round green with one old tree; the ground is cobbles and grass; no people, no text.

### `isle-drill`

The drill field. It rises when the training ground passes its third level.

Made in two edits. First, on `isle-base-d`:

```text
Edit this image. It is a game map of one empty round stone island seen from high above, with paved roads running from a round paved ring in the centre out to the rim.

Keep exactly as they are: the round island itself, its outline, its size and its place in the picture; the low rim wall all the way around; the stone cliff face below the rim and the foam where it meets the water; the dark blue green water with pale ripples on every side; the camera angle; the crisp ink line and the flat cool colours. Do not move, turn, shrink, enlarge or crop the island.

Four of the roads are straight: one runs up to the far rim, one runs down to the near rim, one runs left and one runs right. These four roads must stay completely clear and visible from the ring in the centre all the way to the rim. Nothing may stand on them, across them or at their ends. The ring in the centre stays clear too. Everything you add stands inside one of the four quarters between those roads: the upper left quarter, the upper right quarter, the lower left quarter or the lower right quarter. Every building is small enough to fit inside its quarter.

Add exactly these three things:

1. In the upper left quarter: three round straw archery targets on timber stands, in a row.
2. In the lower right quarter: one short straight lane of pale sand with three low timber hurdles across it and, at its far end, a timber climbing wall with a rope net.
3. In the lower left quarter, well away from the broken edge: a few round stone weights of different sizes and one timber lifting frame with a stone hanging from it.

Then add these small details beside them, never on a straight road: one water barrel, one timber bench, and one rack of wooden staves, in the upper right quarter.

Add nothing else. The rest of the floor stays as it is. No other buildings, no trees, no boats.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Then, on the result, an edit that changed only the ground:

```text
Edit this image. It is a game map of one round stone island seen from high above.

Keep exactly as they are: the outline of the island, its size and its place in the picture; the wall around its rim; the cliff below the rim and the foam; the water on every side; the camera angle; the crisp ink line and the flat cool colours; every building and every object that stands on the island, each in its place and at its size; and the four straight roads that run up, down, left and right from the middle of the island to the rim.

Change only the ground, in these ways:

1. Remove the four diagonal roads completely.
2. Remove the round paved ring in the middle. In its place: one square of pale raked sand with a low stone kerb, and the four straight roads end at its four sides.
3. The ground between the roads becomes worn pale gravel.

Change nothing else. Add no buildings and no objects other than the ones named above.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: every building and object is where it was; the four straight roads still reach the rim, clear; the diagonal roads are gone; the middle is a square of raked sand with a kerb; the ground is pale gravel; no people, no text.

### `isle-bridge-h`

The bridge between two platforms that stand side by side.

Drawn new, not an edit.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: One piece of a game map, seen from high above at a steep angle. One straight stone footbridge crosses open water. It runs exactly level across the whole picture, from the middle of the left edge to the middle of the right edge, and both edges of the picture cut it off, so neither end of the bridge can be seen. The bridge is narrow: a deck of pale worn flagstones wide enough for two people, with a low stone wall along each side. It is carried on a row of five round stone arches whose feet stand in the water, and the arches show on the side that faces the viewer. The bridge and its arches together take up about one quarter of the height of the picture, in the middle. Everything else in the picture is dark blue green water with pale ripples, above the bridge and below it.

No land, no island, no shore, no towers, no lamps, no boats. Wide picture, 16:9.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: one bridge only, level, from the left edge to the right edge at mid height; cut off by both side edges, no end, no land; arches show on the near side, feet in the water; water above and below, nothing else; no people, no text.

### `isle-bridge-v`

The bridge between two platforms that stand one above the other on the map.

Drawn new, not an edit.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: One piece of a game map, seen from high above at a steep angle. One straight stone footbridge crosses open water. It runs exactly upright through the middle of the picture, from the middle of the top edge to the middle of the bottom edge, and both of those edges cut it off, so neither end of the bridge can be seen. The bridge is narrow: a deck of pale worn flagstones wide enough for two people, with a low stone wall along each side. Because it runs away from the viewer, the whole deck is seen from above, like a straight road. At even steps a round stone pier stands out a little on both sides of the bridge and goes down into the water. The bridge takes up about one quarter of the width of the picture, in the middle. Everything else in the picture is dark blue green water with pale ripples, to the left of the bridge and to the right of it.

No land, no island, no shore, no towers, no lamps, no boats. Tall picture, 9:16.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: one bridge only, upright, from the top edge to the bottom edge in the middle; cut off by the top and bottom edges, no end, no land; the deck and both low walls are seen from above; water left and right, nothing else; no people, no text.

### `isle-sea`

The water under the whole map, used as a repeating tile.

Drawn new, not an edit.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: Only water, seen from straight above. Deep dark blue green water covered by a soft even net of thin pale ripples of light. The pattern and the brightness are the same over the whole picture, from edge to edge and in every corner. No darker corners, no brighter centre, no vignette.

No objects, no land, no rocks, no foam, no horizon, no sky, no boats, no fish. Square picture, 1:1.

No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: only water, evenly lit from edge to edge; no objects, no land, no horizon, no dark corners; no text.

### `isle-post`

One gate post. Two of them stand at each end of every bridge, so a bridge has a landing.

Drawn new, not an edit.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from high above at a steep angle, filling about two thirds of the height of the picture. A plain flat very dark navy background with nothing else in it.

The object: one short square gate post built of pale weathered stone blocks, about as tall as a person, with a flat stone cap. On top of the cap stands one small iron lantern with a soft warm light. A little moss grows at the foot of the post.

Square picture, 1:1. Nothing else in the picture. No wall, no gate, no ground, no path, no second post. No people. No animals. No text, no letters, no labels, no numbers, no watermark, no signature, no logo.
```

Checked for: one post only, with a lantern on top; a plain flat very dark navy background, nothing else; no text.

## Things of growth

Small square pictures of the three stones, the catalyst, the things in the Guild Store and three signs, and four rooms. Grok drew them from these prompts. The files are in `public/art/things` and `public/art/backgrounds`, named after their ids.

### `stone-ember`

The Ember stone: in the purse, on the stone run card, at the Tempering House.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A rough stone the size of a fist. Its dark crust is cracked, and a dull orange and red glow shows through the cracks from inside, like a banked coal. It is the one warm thing in the picture.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `stone-tide`

The Tide stone.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A smooth rounded stone the size of a fist, like a river cobble. It is deep blue green and looks wet, with a sheen of water on it and a few pale curved lines across it like ripples.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `stone-gale`

The Gale stone.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A pale grey white stone the size of a fist, light and full of small holes, with thin layered ridges like rock worn by wind. A faint wisp of cool mist curls off it.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `catalyst`

The catalyst a promotion needs.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small glass vial with a brass cap, standing upright. It holds a pale fine powder that glints a little. The glass is thick and clear, with a faint teal tint.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-salt`

Guild Store: coarse salt.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small cloth sack, open at the top and tied loosely with string, full of coarse grey white salt. A few grains have spilled beside it.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-tea`

Guild Store: strong black tea.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small plain round tin with its lid off, full of dark curled tea leaves, with a little metal scoop resting in it. The tin is old and a little scuffed, with smooth plain sides and no holes or shapes cut in it.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-bun`

Guild Store: a sweet bun.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A round glazed sweet bun, golden brown and shiny on top, sitting on a square of plain waxed paper.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-socks`

Guild Store: thick wool socks.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A pair of thick grey wool socks, folded together into a neat bundle, with the knit showing clearly.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-linen`

Guild Store: clean boiled linen.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A neat folded stack of clean white linen strips, tied once around the middle with plain string.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-whetstone`

Guild Store: a good whetstone.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A flat rectangular grey whetstone, a little worn in the middle, lying on a strip of brown leather.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-ink`

Guild Store: paper and a bottle of ink.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A few sheets of blank cream paper, squared up, with a small squat bottle of black ink and a plain steel pen lying on top.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-chalk`

Guild Store: a box of white chalk.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small shallow wooden box with its lid slid half open, full of sticks of white chalk laid side by side.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-herbs`

Guild Store: fresh herbs.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small bundle of fresh green herbs with slender leaves, tied at the stems with string.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-tonic`

Guild Store: a tonic.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small round bottle of thick dark green liquid, closed with a cork, with a plain blank paper tag on a string around its neck.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-rope`

Guild Store: a hank of hemp rope.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A hank of tightly laid pale brown hemp rope, coiled in a neat loop and bound around the middle with its own end.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-tar`

Guild Store: a pot of pine tar.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small squat clay pot of thick black pine tar, with a short stiff brush standing in it and a dark drip down one side.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-purse`

Guild Store: a purse of Grit. The app pushes it.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small plump leather purse closed with a drawstring, a little too new and shiny. A pinch of pale stone dust lies on it and beside it.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `gift-commendation`

Guild Store: a guild commendation. The app pushes it.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A rolled sheet of stiff cream paper tied with a bright ribbon, with a round wax seal on the ribbon. The seal is blank and smooth, with no mark on it.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `hallmark`

The sign for a hallmark, on the hero page and the promotion card.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small rectangular brass tag on a short leather cord. One clean diamond shaped mark is punched into the middle of the tag, crisp and deep. The brass is worn at the corners.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `request`

The sign for a request, on the Hall.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small sheet of cream paper folded twice into a note, held down by a smooth grey pebble. The paper is blank on the outside.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `low-mood`

The sign for Low Mood, on the party picker.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. One single object, centred, seen from a little above, filling about two thirds of the picture. A plain flat very dark navy background with nothing else in it. Soft teal light falls from above, with a thin cool rim of light on the object's edge.

The object: A small oil lamp with a glass chimney, turned down low. Its flame is tiny and blue and about to go out, and the glass is a little sooty.

Square picture, 1:1. Nothing else in the picture. No table, no room, no hands, no people. No text, no letters, no numbers, no labels, no watermark, no signature, no logo, no border, no frame.
```

### `tempering-door-dark`

The Tempering House while it is dark, and the wait during a promotion.

An edit of the picture `tempering-door`.

```text
Keep this picture exactly as it is: the same corridor of pale stone, the same heavy round door, shut, the same view. Change only the light. The warm light under the door and around its seam is out. There is no warm light anywhere. The door is dark and cold, the corridor is dim, and only a little faint teal light falls from above. Nothing of the room behind the door can be seen. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `measurers-hall`

The measurers' hall, where catalysts are made.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A tall quiet workroom of pale stone. Long stone benches run down both sides. On them stand brass scales, rules and plumb weights, rows of small glass vessels and stoppered vials, and a heavy brass hand press with a long lever. A large slate on the far wall is covered in neat chalk lines and curves, too far away to read. Shelves of plain jars reach up into the dim.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `recovery-house`

The recovery house, where a hurt hero is mended.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: A clean white room with six low beds in two rows, each with a folded grey blanket. Stacks of folded linen and a basin of water stand on a table. Bundles of herbs hang drying from a beam. At the far end a door stands open to a small walled herb plot full of green.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `second-ring`

The second ring, a new wing that is bought once.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. Pale white and blue stone, teal glass, muted green plants. All light is soft green and teal and falls from above as if through deep clear water, with faint ripples of light moving on the stone.

Scene: The outer edge of a stone island, seen from its plaza. A new wing is going up: fresh pale stone walls to shoulder height, wrapped in neat timber scaffolding with ladders and plank walks. Stacked blocks, coiled rope and a hoist with a pulley stand ready. Beyond the edge there is only deep blue green light, like open water.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

## Floor backdrops

One backdrop for each floor of the tower from 2 to 20, shown dim behind the climb. Floors 1 and 5 kept their older pictures. The files are `public/art/backgrounds/floor-<n>.webp`.

### `floor-2`

The backdrop of floor 2, The Old Stair.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A broad stone stair climbs along the inner wall of the tower, its steps worn hollow in the middle. Water runs down the steps in thin threads. A rope handline is pinned to the wall beside it.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-3`

The backdrop of floor 3, The Cistern.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A round chamber. Dark still water fills a wide basin sunk in the floor. One thick timber brace post stands in the middle of the room, wedged between the floor and the ceiling.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-4`

The backdrop of floor 4, The Lamp Gallery.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A long narrow gallery with a row of small teal lamps set in niches along one wall, most of them out. The floor is a walkway of planks laid over a dark drop.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-6`

The backdrop of floor 6, The Quarry Face.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A raw quarried wall inside the tower, cut in great steps and ledges, with drill holes and wedge marks in the stone. A wide landing of rough stone lies at its foot, scattered with chips.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-7`

The backdrop of floor 7, The Blind Arch.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: Near darkness. A great arch that has been filled in with newer, paler stone, so that it leads nowhere. Black water seeps from the joints of the filling. Only a faint green glow from above shows its outline.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-8`

The backdrop of floor 8, The Buttress.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A huge sloping buttress of stone leans against the inner wall of the tower. A thick timber brace post stands beside it. Fine cracks run across the wall behind.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-9`

The backdrop of floor 9, The Spillway.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A smooth sloping channel of stone crosses the hall, with a thin sheet of water sliding down it. A narrow plank bridge with a rope rail crosses over the channel.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-10`

The backdrop of floor 10, The Loose Course.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A wide landing under a wall where one whole row of great blocks has slipped out of line and juts forward, with dark gaps between them. The row above it sags. Dust and small stones lie on the landing below.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-11`

The backdrop of floor 11, The Aqueduct.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A long stone aqueduct on tall arches runs through a flooded hall. Water brims over its sides and falls in thin curtains to the flood below.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-12`

The backdrop of floor 12, The Millrace.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A narrow fast channel of dark water races between stone walls and turns a great broken wooden wheel that drives nothing any more.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-13`

The backdrop of floor 13, The Chimney.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A tall narrow shaft of rough stone rising straight up, seen from the bottom. Iron rungs and a hanging rope run up one side. A small patch of green light shows at the top.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-14`

The backdrop of floor 14, The Cutting Floor.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A broad flat floor where blocks were once cut. Half sawn slabs lie on stone trestles, and long straight saw grooves cross the floor. Everything is covered in pale dust.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-15`

The backdrop of floor 15, The Floodgate.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A massive gate of timber and iron across a flooded hall, braced with heavy beams. Water sprays through its seams. A thick brace post stands in front of it.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-16`

The backdrop of floor 16, The Corbels.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A narrow ledge runs along a sheer wall, held up by a row of carved stone corbels. Below it is a deep dark drop. Above it the wall leans outward.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-17`

The backdrop of floor 17, The Newel Stair.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A tight spiral stair winds up around a thick central stone post, seen from below. Water drips down the middle of the well.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-18`

The backdrop of floor 18, The Cofferdam.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: Near darkness. A ring wall of timber piles and clay holds back black water on every side. Inside the ring the floor is dry stone, and a thick brace post stands in the middle.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-19`

The backdrop of floor 19, The Sill.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A great stone threshold, chest high, across a wide opening. Beyond it lies a brighter hall. Water laps against the near side of the sill and pours over one corner.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```

### `floor-20`

The backdrop of floor 20, The Barrel Vault.

```text
Crisp webtoon ink illustration with clean dark linework, flat cool colour and light cel shading. No painterly brushwork. The inside of a vast old stone tower built of huge pale blocks. Dim green and teal light falls from cracks high above. Dark water, damp stone, deep shadow. Cold, quiet and tense.

Scene: A huge hall under a long round vault of stone ribs, like the inside of a barrel. Water sheets down the ribs, and the far end is lost in the dark. The floor is a wide wet pavement.

Wide establishing shot, 16:9. No people. No text, no letters, no labels, no watermark, no signature, no logo.
```
