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
public/art/backgrounds/<id>.webp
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

One picture exists and is the layout for every tap target. It was remade once from the earlier island picture, with only the sky and the underside changed. Do not make a second overhead island.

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
