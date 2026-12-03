# Santa's Data Lab · Canva Code prompt: "Plot it, elf!"

Used in step 11 of [psych-santas-data-lab.sql](psych-santas-data-lab.sql), on both touch screens
(half the class at each). Teams plot real festive data point by point, name the
correlation, then decide whether one thing causes the other.

**How to use it:** paste everything in the box into Canva Code, play it through once on a
tall touch screen, publish it, and send Clark the link.

---

```
Build a single-page interactive game for GCSE psychology students, used on large portrait touch screens (1080 by 1920) by a team standing together. British English. No em dashes. Festive and fun. No login. No timer. Gentle jingle sounds are allowed only when a point lands correctly, and there must be a mute button.

TITLE: Plot it, elf!
SUBTITLE: Santa's Data Lab needs your team to plot the data, then crack the correlation.

THREE LEVELS, one after another. Each level has a small data table at the top, a large scattergraph grid below it, and a level counter "Level 1 of 3".

HOW EACH LEVEL WORKS:
1. The data table shows 8 rows of two festive variables. The next row to plot is highlighted.
2. Tap the grid to place a bauble for the highlighted row. Points snap to the nearest grid line. If the bauble is in the right place it stays and sparkles; if not, it wobbles and slides to the right place with a hint: "Check your x value first" (or y). Then the next row is highlighted.
3. When all 8 points are plotted, three big buttons appear: POSITIVE, NEGATIVE, NO CORRELATION. A right answer shows a cheerful elf message and a faint line of best fit (no line for no correlation). A wrong answer gives a hint and lets them try again.
4. Then a bonus question appears: "Does one CAUSE the other?" with two buttons, "Yes, probably" and "Not necessarily: something else could explain it". Show the explanation after either answer (see each level).
5. A "Next level" button moves on. A score of correct first tries is shown in the corner as presents under a little tree.

LEVEL 1: Elf workshop overtime
x: Hours of overtime (0 to 8). y: Toys wrapped (0 to 80).
Data: (1, 12), (2, 18), (3, 30), (4, 35), (5, 48), (6, 52), (7, 63), (8, 74)
Answer: POSITIVE.
Cause bonus: "Yes, probably: more hours, more wrapping. But tired elves slow down, so it will not go up for ever."

LEVEL 2: Snow on the runway
x: Snow on the runway in cm (0 to 40). y: Sleigh take-off speed in mph (0 to 100).
Data: (5, 92), (10, 85), (15, 74), (20, 66), (25, 55), (30, 47), (35, 36), (40, 28)
Answer: NEGATIVE.
Cause bonus: "Probably: deep snow slows the runners. But check the reindeer were not just tired on snowy nights."

LEVEL 3: Reindeer names
x: Letters in the reindeer's name (3 to 10). y: Flying speed in mph (0 to 100).
Data: (3, 70), (4, 35), (5, 88), (6, 52), (7, 40), (8, 80), (9, 45), (10, 63)
Answer: NO CORRELATION.
Cause bonus: "No relationship at all, so nothing to cause. Names do not make reindeer fast!"

END SCREEN: "Data Lab certified!" with the team's score, a snowfall animation and a "Play again" button.

LOOK AND ACCESSIBILITY:
- Christmas colours: cream background (#FAF5EB), deep green (#16653E), berry red (#C41E3A), gold (#D6A020), dark ink text (#1C2630).
- Points are drawn as round baubles in red, green and gold.
- Very large text (at least 24px in the table, 36px for buttons), big touch targets (at least 70px high), generous spacing.
- Everything fits on one portrait screen without scrolling. Also works on a landscape tablet.
- No flashing. Snow animation is gentle and stops after a few seconds.
```

---

## Before using it

- Play all three levels on a touch screen. Check the snapping and the hints.
- Publish it and send the link. Step 11 then shows it on both touch screens.

---

# "Sort the sleigh: strengths and weaknesses of correlations"

Used in step 19, straight after the Correlation or Cause? game show, on both touch
screens (the class is already there). Teams drag each strength or weakness onto the
festive explanation that matches it.

```
Build a single-page drag-and-drop activity for GCSE psychology students, used on large portrait touch screens (1080 by 1920) by a team standing together. British English. No em dashes. Festive. Plain HTML, CSS and JavaScript only: NO outside libraries, fonts, icon packs or sound files. No login. No timer.

TITLE: Sort the sleigh
SUBTITLE: Strengths and weaknesses of correlations. Drag each label onto the explanation it matches.

LAYOUT:
- At the top, a tray of six label tiles, shuffled.
- Below, two columns of drop boxes: "STRENGTHS" (green header) and "WEAKNESSES" (red header), three boxes each. Each box shows its explanation text; the label tile drops into a slot at the top of the box.
- On a tall screen the two columns stack (strengths first), each box full width.

INTERACTION:
- Drag a tile onto a box with a finger or mouse (use pointer events). ALSO allow tap a tile, then tap a box, for anyone who finds dragging hard.
- A tile in a box can be dragged or tapped back to the tray.
- A "Check our sleigh" button. Correct tiles turn green with a tick. Wrong tiles turn orange, wobble once and return to the tray. Show "4 of 6 correct".
- When all six are right: gentle snowfall and the message "Sleigh sorted! Strengths: it shows us a link. Weaknesses: it cannot tell us why." plus a "Start again" button that reshuffles.

THE SIX PAIRS (label tile → explanation box):
STRENGTHS
1. "Shows the direction and strength of a relationship" → "It tells us whether Christmas shopping hours and stress go up together, and how closely they are linked."
2. "Can study things that would be unethical to change" → "We cannot make people stressed on purpose, but we can measure the stress they already have."
3. "Quick and cheap: can use data that already exists" → "The café's till already records every hot chocolate sold, so no new study is needed."
WEAKNESSES
4. "Cannot show cause and effect" → "Cold weather and hot chocolate sales are linked, but the data alone cannot prove that one causes the other."
5. "A third variable could explain the link" → "Streets with more lights have more cats, because longer streets have more houses."
6. "Easy to misreport" → "A newspaper headline says: Christmas jumpers make you cleverer!"

LOOK AND ACCESSIBILITY:
- Christmas colours: cream background (#FAF5EB), deep green (#16653E), berry red (#C41E3A), gold (#D6A020), dark ink text (#1C2630).
- Label tiles look like gift tags: rounded, with a small gold hole and string, at least 70px high, text at least 24px.
- Explanation text at least 22px. Big, clear drop slots.
- Everything fits on one portrait screen without scrolling. Also works on a landscape tablet.
- No flashing. Snowfall is gentle and stops after a few seconds.
- Test that all six can be dragged and placed before finishing.
```

## Before using it

- Drag all six on a touch screen, try a wrong one, and check "Start again" reshuffles.
- Publish it and send the link. Step 19 then shows it on both touch screens.
