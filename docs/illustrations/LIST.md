# SCREEN'D illustrations: the style and the list

The house illustration style (chosen by Clark, 11 Dec 2026): a hand-drawn navy line on white, with selective risograph colour. It is used where a slide needs a generic picture (a classroom, a salon, someone reading) instead of a stock photo. On the midnight big screen each picture sits as a white rounded card.

Sizes, following `PICTURE_RULES` in `src/lib/pictures.ts`:
- **Scene**: 16:9, saved at 1920 px wide, JPEG 0.8. For the big screen.
- **Spot**: 1:1, saved at 1280 px, JPEG 0.75. Small pictures for step cards, tablets, icons and printed resources.

Every picture is made with the shared prompt below plus its own line from the list, with the approved reference picture uploaded each time.

## The shared prompt

```text
Same style, line, colours and halftone as the reference image.

STYLE
- A confident hand-drawn line illustration in deep navy (#22307a): slightly wobbly, varied line weight, like a fine brush pen. Clean pure white background, edge to edge. No background blob, no walls or sky, only a light line for the floor or table edge. Lots of white space around the scene.
- Selective risograph colour: only a few things are filled, and only with royal blue (#2f5fd0) and orange-red (#ff5b2e), with purple only where they overlap. Clothing and objects not chosen for colour stay white inside the line.
- Each fill is a clean risograph halftone: round dots on a regular, visible grid, denser where darker, with paper texture inside the colour, printed about 1-2 mm out of register with the line. NOT speckle, stipple, sand or digital noise. No gradients, no shading outside the halftone, no 3D.

SKIN (applies to every person, every picture)
- Skin may be untinted (line only) or tinted with orange-red halftone. Either is fine, and it's a design choice per picture.
- Within one picture, the tint must not follow skin tone: never tint only the darker-skinned people, or only the lighter-skinned ones.
- Where skin is tinted, dot density sets the tone (open dots for pale skin, denser for deeper skin).

PEOPLE
- 16-18 year old students and adult staff: young-adult proportions, heads about one-seventh of body height, natural relaxed poses, everyday clothes (hoodies, cargo trousers, trainers, lanyards); staff in workwear where the scene says.
- Simple faces drawn with a few lines; no round baby faces, no rosy cheeks, no cartoon expressions.

SCENE
```

Add the scene line after `SCENE`, and the size: *"16:9 landscape"* for a scene, *"1:1 square, one subject, plenty of white space"* for a spot.

## The mix of people

Across the whole set, not in every picture: young women in a hijab, Black, South Asian, East Asian, white and mixed-heritage students, a wheelchair user in several pictures (not only "disability" scenes), an older adult learner, and staff of all of these too. The cast column says who is in each picture, so the set is balanced as a whole. Check each batch as a set before using it.

## Scenes (16:9)

| id | Scene | Cast |
|---|---|---|
| s-teach-screen | A tutor at a big wall screen explaining a simple chart; learners at tables watching | tutor South Asian woman; learners mixed, one in a hijab |
| s-group-laptop | Four students round a laptop, one pointing at the screen (the approved reference) | hijab, Black, East Asian, wheelchair user |
| s-pair-talk | Two students talking across a table, one gesturing as she explains | Black young woman, white young man |
| s-card-sort | Three students standing at a table sorting printed cards into groups | East Asian, white, South Asian |
| s-rank-cards | Two students arranging cards in a diamond shape on a table, deciding the order | hijab, mixed-heritage young man |
| s-big-paper | A small group writing and drawing on a large sheet of paper on a table | mixed |
| s-presenting | One student presenting to the class from the front, holding notes; backs of a few heads in the foreground | white young woman presenting |
| s-debate | Two small groups facing each other, one student standing to make a point | Black young man standing |
| s-circle | Students on chairs in a circle, one speaking, the others listening | mixed, includes wheelchair user |
| s-gallery-walk | Students walking past posters pinned on a wall, one pointing at a poster | mixed |
| s-watch-video | A class watching a video on a big screen, seen from behind, the screen glowing | mixed (backs of heads) |
| s-tablets-answer | Students answering on their own tablets at desks | mixed |
| s-quiet-study | One student reading at a desk with headphones on | East Asian young woman |
| s-library | Two students choosing books at library shelves | hijab, white |
| s-exam | Students writing at separate desks in rows, focused | mixed |
| s-one-to-one | A tutor giving one-to-one feedback on a student's written work | older white male tutor, Black young woman |
| s-peer-mark | Two students swapping worksheets and marking each other's work | South Asian, East Asian |
| s-reflect | A student writing in a notebook, pen to chin, thinking | mixed-heritage young man |
| s-practical-demo | A tutor demonstrating a practical skill to a small standing group | Black male tutor |
| s-role-play | Two students role playing a customer and a member of staff at a counter | hijab (customer), white young man (staff) |
| s-interview | A job interview across a desk, the student in a shirt, the interviewer taking notes | Black young man, South Asian interviewer |
| s-online-interview | A student on a video call at a laptop at a desk at home | East Asian young woman |
| s-esol | An adult ESOL learner and a tutor practising words with picture cards | older adult learner in a hijab, white tutor |
| s-maths | Two students working out a problem with a calculator and squared paper | white young woman, Black young man |
| s-science | Students in goggles doing an experiment with a beaker | mixed |
| s-digital | A student coding on a computer with two screens | wheelchair user |
| s-mentor | A student talking with a mentor in soft chairs, a calm one-to-one | mixed-heritage young woman, older Black female mentor |
| s-arrive | Students arriving at a college entrance with bags, chatting | mixed |
| s-canteen | Students eating and chatting at a canteen table | mixed |
| s-careers | A student talking to an employer at a careers fair stand | hijab, white employer |
| s-salon | A hairdressing student blow-drying a client's hair at a mirror | East Asian young man |
| s-barber | A barbering student cutting a client's hair with clippers | Black young man, client mixed |
| s-beauty | A beauty student doing a client's nails at a small table | South Asian young woman |
| s-childcare-out | A childcare student crouching to talk to a young child by a slide; another student in hi-vis nearby | South Asian, white |
| s-childcare-in | A childcare student reading a picture book to young children on a mat | Black young woman |
| s-care | A care student helping an older person with a cup of tea | hijab student, older white man |
| s-first-aid | Students practising CPR on a training manikin on the floor | mixed |
| s-kitchen | A catering student in whites chopping vegetables in a kitchen | Black young man |
| s-handwash | A catering student washing hands at a steel sink | South Asian young woman |
| s-cafe | A student serving a customer at a café counter | white young woman, customer in a wheelchair |
| s-reception | A student on a reception desk greeting a visitor | mixed |
| s-retail | A student stacking shelves in a shop, another at the till | mixed |
| s-office | A student at an office desk on a phone headset | older adult learner |
| s-bricks | A construction student laying bricks with a trowel, hard hat and hi-vis | Black young woman |
| s-carpentry | A carpentry student sawing wood at a workbench, goggles on | white young man |
| s-electrical | An electrical student wiring a practice board | East Asian young man |
| s-plumbing | A plumbing student fitting pipes under a sink | South Asian young man |
| s-motor | A motor vehicle student checking under a car bonnet | mixed-heritage young woman |
| s-engineering | An engineering student measuring a part with calipers | hijab |
| s-art | An art student painting at an easel | Black young man |
| s-music | A music student at a mixing desk with headphones | white young woman |
| s-media | A media student filming with a camera on a tripod | East Asian young woman |
| s-sport | A sport student coaching another through a stretch on a field | mixed |
| s-animal | An animal care student holding a rabbit | South Asian young woman |
| s-garden | A horticulture student planting seedlings in a raised bed | older adult learner |
| s-dental | A dental nursing student passing an instrument to a dentist, both in masks and gloves | hijab, Black dentist |
| s-teamwork | A team carrying a long plank together across a field, a team-building task | mixed, includes wheelchair user directing |

## Spots (1:1)

### Things

| id | Subject |
|---|---|
| o-laptop | An open laptop |
| o-tablet | A tablet with a simple chart on the screen |
| o-phone | A phone held in a hand |
| o-headphones | A pair of headphones |
| o-notebook | An open notebook and a pen |
| o-books | A small stack of books |
| o-cards | A fan of printed cards |
| o-worksheet | A worksheet on a clipboard with a pencil |
| o-calculator | A calculator and squared paper |
| o-timer | A kitchen timer or stopwatch |
| o-lightbulb | A lightbulb (an idea) |
| o-magnifier | A magnifying glass over a page |
| o-speech | Two speech bubbles overlapping |
| o-question | A big question mark made of paper |
| o-checklist | A checklist with ticks |
| o-certificate | A certificate with a ribbon |
| o-cv | A CV page in an envelope |
| o-map | A folded map with a pin |
| o-globe | A small globe |
| o-goggles | Safety goggles |
| o-hi-vis | A hi-vis vest on a hanger |
| o-hard-hat | A hard hat |
| o-gloves | A pair of work gloves |
| o-first-aid | A first aid kit |
| o-stethoscope | A stethoscope |
| o-hairdryer | A hairdryer and a comb |
| o-scissors | Hairdressing scissors |
| o-whisk | A whisk and a mixing bowl |
| o-paintbrush | A paintbrush and a paint pot |
| o-camera | A camera |
| o-microphone | A microphone |
| o-spanner | A spanner and a screwdriver |
| o-tape | A tape measure |
| o-seedling | A seedling in a pot |
| o-plug | A plug and a cable |
| o-trophy | A small cup or medal |

### People

| id | Subject | Cast |
|---|---|---|
| p-hand-up | A student with a hand up to answer | hijab |
| p-thinking | A student thinking, pen to chin | Black young man |
| p-writing | A student writing at a desk | East Asian young woman |
| p-reading | A student reading a book | white young man |
| p-listening | A student listening with headphones | South Asian young woman |
| p-laptop | A student at a laptop | wheelchair user |
| p-pointing | A student pointing to the side | mixed-heritage young woman |
| p-presenting | A student presenting, one hand out | Black young woman |
| p-wave | A student waving hello | older adult learner |
| p-phone | A student checking a phone | white young woman |
| p-pair | Two students talking | hijab, Black young man |
| p-group | Three students talking | mixed |
| p-tutor | A tutor with a lanyard, smiling | South Asian man |
| p-celebrate | A student holding up finished work, proud but calm | East Asian young man |
| p-hi-vis | A student in hi-vis and a hard hat | Black young woman |
| p-chef | A student in chef's whites | white young man |
| p-carer | A student in care tunic | hijab |
| p-stylist | A student holding scissors and a comb | mixed-heritage young man |

## Next: places (Clark, 11 Dec 2026, after the first 75)

Scenes of places with no lesson happening in them, for setting a scene. Map them to what Bradford College actually teaches (research its course list first), and make two or three versions of the common ones so lessons don't all reuse one picture:
- Streets: a high street, a residential street, a town centre with a bus stop.
- Shops: a corner shop, a supermarket aisle, a clothes shop, a café front.
- Parks and outdoor spaces: a park with benches and a path, a playground, a garden.
- Workplaces by course: a garage (motor vehicle), a building site (bricklaying, construction), a salon, a barber's, a commercial kitchen, a care home lounge, a nursery room, a dental surgery, an office, a hotel reception, a warehouse, a hospital ward, a gym, a recording studio, a farm or animal centre.
