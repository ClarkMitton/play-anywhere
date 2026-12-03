# Basic Engines, Level 1 · two Canva Code prompts

Used in [engines-level-1.sql](engines-level-1.sql):

| Prompt | Where it is used |
|---|---|
| **1. Engine Explorer** | Step 3 on the big screen as the hook ("watch it run"), and step 7 on both touch screens, where one runner per table taps each part to learn its job. |
| **2. Engine Detective** | Step 17 on both touch screens, a race between the screens: eight faults, find the part and say why. |

**How to use them:**

1. Open Canva, choose Canva Code, paste one prompt (the code block) per page.
2. Check each with its test list underneath, on a touch screen if you can, and in portrait as well as landscape.
3. Publish each so it has a public address, and open that in a private window to be sure it needs no login.
4. Both pages are published and their Canva embed addresses are already in the lesson SQL. If you republish under a new address, change it in the Stage Designer.

Both pages use the same eight parts, the same colours and the same short job lines as the lesson's pictures, so what learners see in one place matches the others.

---

## 1. Engine Explorer

```
Build a single-page interactive animated cutaway of a four-stroke petrol engine for a Level 1 motor vehicle lesson. It is shown on a big landscape wall screen (1920 by 1080) and on large portrait touch screens (1080 by 1920). British English. No em dashes. No sound. No login. No external services, no saving, no network calls. No images of people.

TITLE: Engine Explorer
THE IDEA: learners watch a real engine cycle run, tap any part to find out its job, and then test themselves by naming parts.

THE ENGINE DRAWING (one large SVG, a side-on cutaway of a SINGLE cylinder):
- Cylinder block in light grey with a pale bore inside. Cylinder head on top in a darker grey with an inlet port on the left and an exhaust port on the right, both open to the bore at the top.
- Piston in orange with three thin ring lines across its top, and a small gudgeon pin circle.
- Connecting rod in steel blue-grey, from the gudgeon pin down to the crank pin.
- Crankshaft in dark blue: a round web with a crank pin and a counterweight on the opposite side, turning inside the block.
- Inlet valve on the left, green, with a coil spring on its stem. Exhaust valve on the right, red, with a coil spring on its stem. Valve heads sit in the top of the bore.
- Two camshafts above the valves in teal, each a small circle with a single lobe (nose) touching the top of its valve stem.
- Spark plug in the middle of the head in purple, with its electrode inside the top of the bore.
- Draw the eight parts as separate SVG groups so each can be highlighted and tapped.
- Colours: parts as above, outline near black (#16202C), page background dark navy (#0E1A2B), text near white (#F4F7FB). Gas inside the cylinder is a coloured fill (see below).

THE EIGHT PARTS AND THEIR JOBS (use exactly these words):
1. Spark plug: "Makes the spark that lights the air and fuel mixture."
2. Inlet valve: "Opens to let air and fuel into the cylinder."
3. Exhaust valve: "Opens to let the burnt gases out."
4. Camshaft: "Opens and closes the valves at the right time."
5. Cylinder: "The tube the piston slides up and down in. The mixture burns here."
6. Piston: "Squeezes the mixture on the way up. Is pushed down by the burning mixture."
7. Connecting rod: "Joins the piston to the crankshaft."
8. Crankshaft: "Turns the up and down push of the piston into spinning."

THREE MODES (three large tabs under the title). Start in "Run it".

MODE 1: "Run it" (the animation)
- The engine runs by crank angle A from 0 to 720 degrees, repeating. A = 0 is the piston at the top (TDC) at the start of the intake stroke.
- Piston and rod positions come from real crank geometry: crank radius r, rod length L, piston height above the crank centre = r*cos(A) + sqrt(L*L - r*r*sin(A)*sin(A)). Use r = 45 and L = 150 in drawing units. The crank turns once per 360 degrees, so the piston goes up and down twice per cycle. The rod must stay joined to the piston and to the crank pin at all times.
- The camshafts turn at HALF the crank speed (cam angle = A / 2).
- Valves: the inlet valve is open (a smooth bump, 0 to about 8 mm of lift in drawing terms) for A from 0 to 180 and shut otherwise. The exhaust valve is open the same way for A from 540 to 720 and shut otherwise. A valve visibly moves down off its seat when open and the spring compresses. Each cam lobe nose points at its valve stem at the middle of that valve's open time.
- Four strokes, each 180 degrees. A badge near the top of the drawing shows the current stroke in large letters and a one line explanation under it:
  - INTAKE (A 0 to 180): "Piston goes down. Inlet valve open. Air and fuel come in."
  - COMPRESSION (A 180 to 360): "Piston goes up. Both valves shut. The mixture is squeezed."
  - POWER (A 360 to 540): "Spark! The mixture burns and pushes the piston down."
  - EXHAUST (A 540 to 720): "Piston goes up. Exhaust valve open. Burnt gas goes out."
- Gas colour inside the bore above the piston: intake pale blue and thin; compression orange and denser as the volume shrinks; power bright yellow for the first moments with a small white flash at the spark plug at about A = 360, then deep orange fading; exhaust grey.
- Controls, big buttons at least 64 pixels high: "Play" and "Pause" (one toggle), "Slow" and "Faster" (two speeds, start on Slow, Slow is about 1 full cycle every 12 seconds), and "Next stroke" (runs to the start of the next stroke, pausing there). The engine starts paused at A = 0 with a large Play button.
- In this mode tapping a part highlights it and shows its name and job in the info panel, exactly as in Learn the parts.

MODE 2: "Learn the parts" (the engine is paused at a clear position, A = 90, and the learner taps parts)
- Tapping any of the eight parts gives it a bright glowing outline, dims the others slightly, and shows in a large info panel: the part's name in large type, and its job line. Tapping the same part again, or tapping empty space, clears it.
- Tap areas must be generous: at least 56 pixels across in the real screen, even for the spark plug and the valve stems.
- A row of eight buttons under the drawing, one per part name, lets the learner pick a part by its name too (same effect). Keep all eight job lines available. Do not show any job text until a part has been tapped.

MODE 3: "Name it" (a quiz)
- A random part is highlighted with a pulsing outline. The panel says "What is this part called?" and shows four big name buttons: the right name and three other part names, in random order.
- Tap a name: if right, the button turns green with a tick and the part's job line appears; if wrong, that button turns orange and the correct button turns green, with the job line. The learner then taps "Next". No scolding words.
- Eight rounds, each of the eight parts exactly once in random order. A score "3 of 8" is shown. At the end show "You named 7 of 8 parts" (with the real number) and a "Start again" button that reshuffles.

LAYOUT (this matters most; a common failure is content overflowing the screen, or the page freezing after the first tap):
- The whole page must fit exactly inside the window with NO scrolling and NO cut-off content, in landscape and in portrait. Use the full viewport, overflow hidden on the page, sizes in viewport units and clamp().
- Landscape: the engine drawing on the left, about 55 percent of the width. Info panel, controls and mode content on the right.
- Portrait: one stacked column: title and tabs, then the engine drawing (about 45 percent of the height), then the info panel, then the controls.
- Test the layout at 1920 by 1080, 1080 by 1920, 1366 by 768 and 768 by 1024. At every size, every button must be fully visible and tappable and no text may be cut off or overlap.
- Touch targets at least 64 pixels. No hover-only behaviour. No dragging needed. No double-tap zoom (touch-action: manipulation). No text selection.

RELIABILITY (do all of these):
- Drive the animation with requestAnimationFrame and a single crank-angle value in React state or a ref. Stop the loop on Pause. No other timers. Clean up every listener.
- After ANY sequence of taps every button must still respond. Test this: in each mode, tap every part and every button, switch modes, change speed, pause and play, press Next stroke, and repeat at least 20 times. Nothing may freeze, flicker, jump or get stuck.
- Switching modes must never leave a stale highlight, a half-finished quiz or a wrong stroke badge showing.
- Calm, very readable sans-serif. High contrast. Nothing smaller than 24 pixels on a 1080 pixel wide screen.

LANGUAGE: tab names exactly "Run it", "Learn the parts", "Name it". Button words exactly "Play", "Pause", "Slow", "Faster", "Next stroke", "Next", "Start again". Do not add any other instructions, tips or hints to the page.
```

**Test it before it goes in the lesson:**

1. **Run it:** press Play. The four stroke names appear in order INTAKE, COMPRESSION, POWER, EXHAUST. The inlet valve opens only on INTAKE and the exhaust valve only on EXHAUST. The piston goes up and down twice per cycle and the rod never comes off.
2. **The camshafts turn at half the speed** of the crank.
3. **Learn the parts:** tap every part, including the spark plug and the valve stems. Each shows the right name and job, and nothing shows before a tap.
4. **Name it:** eight rounds, each part once, the right answer shown in green, the score correct at the end.
5. **Nothing is cut off or scrolls**, in landscape and portrait, at all four sizes.
6. **Twenty goes:** keep tapping through modes, parts, speed, pause and play. It must never freeze.
7. **Wall screen:** open the public address on the big screen and play it from the back of the room: the stroke badge must be readable.

If the animation is too fiddly for Canva Code to get right, tell me what it does wrong and I will tighten the prompt, or build it into the app (the Tiny AI way).

---

## 2. Engine Detective

```
Build a single-page interactive fault-finding game for a Level 1 motor vehicle lesson, used on large portrait touch screens (1080 by 1920) and also on a landscape wall screen (1920 by 1080). British English. No em dashes. No sound. No timer. No login. No external services, no saving, no network calls. No images of people.

TITLE: Engine Detective
THE IDEA: a customer brings in a car with a problem. The learner works out which part of the engine has failed, then says WHY that part's failure causes the problem. Eight cases, one for each of the eight parts.

THE EIGHT PARTS (the answer buttons, each with a small coloured dot):
Spark plug (purple), Inlet valve (green), Exhaust valve (red), Camshaft (teal), Cylinder (grey), Piston (orange), Connecting rod (steel blue-grey), Crankshaft (dark blue).

THE EIGHT JOBS (used for the "why" step; use exactly these words):
- Spark plug: "Makes the spark that lights the air and fuel mixture."
- Inlet valve: "Opens to let air and fuel into the cylinder."
- Exhaust valve: "Opens to let the burnt gases out."
- Camshaft: "Opens and closes the valves at the right time."
- Cylinder: "The tube the piston slides up and down in. The mixture burns here."
- Piston: "Squeezes the mixture on the way up. Is pushed down by the burning mixture."
- Connecting rod: "Joins the piston to the crankshaft."
- Crankshaft: "Turns the up and down push of the piston into spinning."

THE EIGHT CASES (part of the page's data; shown in a random order each play):
1. Customer says: "It turns over but will not start." Mechanic finds: "Fuel and air are fine. There is no spark at the end of the plug." Answer: Spark plug.
2. Customer says: "It cut out and will not restart." Mechanic finds: "The belt that drives this part has snapped. The valves are no longer opening." Answer: Camshaft.
3. Customer says: "It has lost power and I can smell burning." Mechanic finds: "A compression test is low. The valve on the hot side is burnt and will not seal." Answer: Exhaust valve.
4. Customer says: "It runs badly and one cylinder seems dead." Mechanic finds: "The valve that lets the mixture in is stuck shut with carbon." Answer: Inlet valve.
5. Customer says: "There was a loud bang and now it has no power." Mechanic finds: "There is a hole burnt through the top of the part the explosion pushes down." Answer: Piston.
6. Customer says: "There is a heavy knocking from low down in the engine." Mechanic finds: "The bearing where the link from the piston joins the crank is worn." Answer: Connecting rod.
7. Customer says: "It stopped with a bang and the wheels will not turn." Mechanic finds: "The piston still moves, but the part that turns its push into spinning has snapped." Answer: Crankshaft.
8. Customer says: "It smokes and has lost power." Mechanic finds: "There are deep scratches down the walls of the tube the piston slides in." Answer: Cylinder.

HOW A CASE WORKS (two steps):
STEP 1, "Which part has failed?": show the case as a paper job card (cream card, thin ruled lines, a small case number "Case 3 of 8"): "Customer says" in large type, then "Mechanic finds" in large type. Below it, eight big buttons, one per part, each with its coloured dot, in a grid. Tap one:
 - Right: it turns green with a tick and the page goes to Step 2.
 - Wrong: it turns orange, shakes once and is disabled for this case. The learner tries again. The page counts the number of tries for the score. Never say what the answer is. No scolding words.
STEP 2, "Why does that cause the problem?": show three big choices. One is the job line of the failed part (the right "why"). The other two are the job lines of two OTHER random parts. Order random. Tap one:
 - Right: green with a tick, then show "Case solved" and a "Next case" button.
 - Wrong: orange, shake, disabled for this case, try again.
The tutor-style reveal after each solved case shows one line in large type: "[Part name]: [its job line]".

SCORING (shown quietly at the top of the page): "Solved 3 of 8". Count a case as "first time" only if the learner picked the right part on the first try AND the right why on the first try. After case 8 show a results screen: "You solved all 8 cases", "First time: 6 of 8", and a rank line chosen by the first-time count: 8 = "Master mechanic", 6 or 7 = "Senior technician", 4 or 5 = "Apprentice", 0 to 3 = "Keep practising: every mechanic starts here". Add a "Start again" button that reshuffles the case order.

LAYOUT (this matters most; a common failure is content overflowing the screen, or the page freezing after the first tap):
- The whole page must fit exactly inside the window with NO scrolling and NO cut-off content, in portrait and in landscape. Use the full viewport, overflow hidden on the page, sizes in viewport units and clamp().
- Portrait: one stacked column: title and score at the top, then the job card, then the answer buttons (a 2 by 4 grid of part buttons in Step 1, or three full-width choices in Step 2), then any feedback line and the Next button.
- Landscape: the job card on the left (about 45 percent), the buttons on the right.
- Test at 1080 by 1920, 1920 by 1080, 1366 by 768 and 768 by 1024. At every size every button is fully visible and tappable and no text is cut off or overlaps.
- Touch targets at least 64 pixels in both directions. No hover-only behaviour. No dragging needed. No double-tap zoom (touch-action: manipulation). No text selection.
- Colours: dark navy page (#0E1A2B), near-white text (#F4F7FB), cream job card (#F3EBDD) with dark navy text (#1D2B36), orange accent (#E07A3F) for wrong answers, green (#4FD18B) for right answers. Nothing smaller than 24 pixels on a 1080 pixel wide screen.

RELIABILITY (do all of these):
- Keep all state in one place with simple React state. No timers other than a short shake animation. Clean up every listener.
- After ANY sequence of taps every button must still respond. Test this: play all eight cases, getting some wrong first, press Start again, and repeat at least 20 times. Nothing may freeze, flicker, jump or get stuck.
- Starting again must never show a stale case, a stale score or a disabled button.

LANGUAGE: use exactly the case words above. Button words exactly "Next case" and "Start again". Do not add any other instructions, tips or hints, and never show the answer before the learner has found it.
```

**Test it before it goes in the lesson:**

1. **Play all eight cases.** Each has exactly one right part (the list above), and the "why" step offers the failed part's job line plus two others.
2. **Wrong picks:** the button turns orange, shakes and disables, the answer is never shown, and the number of tries is counted.
3. **Results screen:** "First time: x of 8" matches what you did, and the rank line matches the count.
4. **Start again** reshuffles the order and clears everything.
5. **Nothing is cut off or scrolls**, portrait and landscape, at all four sizes.
6. **Twenty goes** without a freeze.
7. **Race:** run it on both touch screens. The two screens play on their own, so the tutor compares final scores aloud.
