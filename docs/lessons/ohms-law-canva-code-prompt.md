# Ohm's Law, Level 1 · Canva Code prompt: "Ohm's Law Lab"

Used in steps 5 and 6 of [ohms-law-level-1.sql](ohms-law-level-1.sql):

- **Step 5, on the big screen:** the tutor sets up 12 V and 6 Ω and asks each table to predict before the ammeter is revealed.
- **Step 6, on both touch screens:** two runners per table take the readings for Mission 1 and Mission 2 and carry the numbers back to their table.

**How to use it:**

1. Open Canva, choose Canva Code, paste everything in the box below.
2. Check the result with the test list further down, on a touch screen if you can (a portrait screen too).
3. Publish it so it has a public page address. Open that address in a private window to be sure it needs no login.
4. The published lab's Canva embed address is already in steps 5 and 6 of the lesson SQL (`https://www.canva.com/design/DAHbvxV-5pg/Oa621D8W9XA7tEvO2yZyFA/view?embed`). If you republish under a new address, change it in the Stage Designer.

---

```
Build a single-page interactive circuit lab for an electrical lesson, used on a large landscape wall screen (1920 by 1080) and on large portrait touch screens (1080 by 1920). British English. No em dashes. No sound. No timer. No login. No images of people. No external services, no saving, no network calls.

TITLE: Ohm's Law Lab
IDEA: a learner sets up a circuit, PREDICTS the current, locks the prediction in, and only then sees what the ammeter really reads. The page must NEVER show a formula, a calculation, or the words "V divided by R". The learners work the rule out for themselves from the readings.

THE CIRCUIT (one drawing, large, clear, drawn in SVG):
- A series loop. A cell (battery) on the left labelled with the supply voltage. One fixed resistor on the right, drawn as an open rectangle (UK symbol), labelled with its resistance in ohms. An ammeter, a circle with the letter A, in the top wire (in series). A voltmeter, a circle with the letter V, wired across the resistor (in parallel), with two small dots where it joins.
- Colours: supply voltage and the voltmeter in light blue (#5AB0FF), resistor in orange (#FF9A4D), ammeter and current in green (#4FD18B), wires in near white. Dark navy background (#0E1A2B), near white text (#F4F7FB).
- Small dots travel round the wire loop to show current. They move faster for a bigger current and slower for a smaller one, in proportion to the real current. Keep the animation simple (SVG animateMotion or a CSS animation). It must never slow the page down or stop buttons working.
- The voltmeter always shows the supply voltage in volts, for example "12 V".
- The ammeter shows a large "?" until the learner has locked in a prediction. After locking in, it shows the real current, for example "2 A" or "0.75 A". Remove trailing zeros: 2 A, not 2.00 A.

THREE MODES (three large tabs under the title):
1. Mission 1: "Change the voltage". The resistance is fixed at 6 ohms and shown locked. The learner chooses the voltage with big buttons: 3 V, 6 V, 9 V, 12 V.
2. Mission 2: "Change the resistance". The voltage is fixed at 12 V and shown locked. The learner chooses the resistance with big buttons: 2 ohms, 3 ohms, 4 ohms, 6 ohms.
3. Free play: the learner chooses both. Voltage buttons: 3 V, 6 V, 9 V, 12 V, 24 V. Resistance buttons: 2, 3, 4, 6 ohms. Start in Free play with 12 V and 6 ohms selected.
Switching tab keeps each tab's own table of readings. The tab that is selected must be obvious.

THE PREDICT, LOCK IN, REVEAL FLOW (the heart of the page):
1. Choosing a voltage or resistance button resets the ammeter back to "?" and clears the prediction box.
2. A big prediction box reads "Your prediction" and shows what the learner types, followed by the unit A. Under it, a big on-screen number pad (0 to 9, a decimal point, and a backspace key). Keys at least 64 pixels high. No keyboard needed.
3. A big button "LOCK IN". It stays disabled (greyed) until something has been typed. When pressed, the ammeter reveals the real current and the prediction box locks.
4. After the reveal, show one plain line only, in large text:
   - If the prediction equals the real current: "You predicted 2 A. The ammeter reads 2 A." with a green tick.
   - Otherwise: "You predicted 1.5 A. The ammeter reads 2 A." with no tick, neutral colour, no scolding words, and no hint about the rule.
5. The reading is added as a new row in the results table for the current tab. If that exact setting is already in the table, update its row instead of adding a second one.

THE CURRENT VALUES (real current = voltage divided by resistance, worked out silently by the page, never shown as a calculation):
- Mission 1 at 6 ohms: 3 V gives 0.5 A, 6 V gives 1 A, 9 V gives 1.5 A, 12 V gives 2 A.
- Mission 2 at 12 V: 2 ohms gives 6 A, 3 ohms gives 4 A, 4 ohms gives 3 A, 6 ohms gives 2 A.
- Free play also gives, for example, 24 V at 6 ohms = 4 A, and 9 V at 4 ohms = 2.25 A.

THE RESULTS TABLE (big, always visible, never scrolls the page):
- Columns: V (volts), R (ohms), My prediction (A), Ammeter (A). One row per locked-in reading, newest at the bottom. Text at least 28 pixels on a 1080 pixel wide screen. Maximum 10 rows per tab.
- In Mission 1 and Mission 2, when all four readings for that mission are in, show a bright banner: "Mission complete. Take these four readings back to your table." (Do not say what the pattern is.)
- A "Start again" button clears the current tab's table and resets the circuit.

LAYOUT (this matters most: a common failure is content overflowing the screen, or the page freezing after the first tap):
- The whole page must fit exactly inside the window with NO scrolling and NO cut-off content, in landscape and in portrait. Use the full viewport height and width, with overflow hidden on the page and no fixed pixel sizes larger than the screen. Size text and elements with viewport units and clamp().
- Landscape (wider than tall): the circuit drawing on the left, taking about 55 percent of the width. On the right, from top to bottom: the voltage and resistance buttons, the prediction box with the number pad and LOCK IN, then the results table.
- Portrait (taller than wide): everything stacked in one column: title and tabs at the top, then the circuit drawing (about one third of the height), then the voltage and resistance buttons, then the prediction box with number pad and LOCK IN, then the results table at the bottom.
- Test the layout at 1920 by 1080, 1080 by 1920, 1366 by 768 and 768 by 1024. At every size, every button must be fully visible and fully tappable, and no text may be cut off or overlap.
- Touch targets at least 64 pixels in both directions. No hover-only behaviour. No dragging needed. No double-tap zoom (touch-action: manipulation). No text selection. Buttons give a clear pressed state.

RELIABILITY (do all of these):
- Keep all state in one place with simple React state. No timers or intervals other than the dot animation. No listeners that are not cleaned up.
- After ANY sequence of taps, every button must still respond. Test this: in each tab, tap every voltage and resistance button, type a prediction, lock in, change the setting, press Start again, and repeat at least 20 times. Nothing may freeze, flicker, jump or get stuck.
- Switching tabs must never lose the other tabs' tables or leave a stale ammeter reading showing.
- Type text in a calm, very readable sans-serif. High contrast. Large text: nothing smaller than 24 pixels on a 1080 pixel wide screen.

LANGUAGE (exact wording where given): tab names "Mission 1: Change the voltage", "Mission 2: Change the resistance", "Free play". Unit symbols: V, A and the omega sign for ohms. Button words: "LOCK IN" and "Start again". Do not add any other instructions, tips, formulas or hints to the page.
```

---

## Test it before it goes in the lesson

On the touch screen (or the closest you have), check each of these:

1. **Mission 1 table** fills with 0.5, 1, 1.5, 2 A for 3, 6, 9, 12 V, and the banner appears when the fourth is locked in.
2. **Mission 2 table** fills with 6, 4, 3, 2 A for 2, 3, 4, 6 Ω.
3. **Predict first:** the ammeter shows "?" until LOCK IN, and LOCK IN does nothing with an empty box.
4. **No formula anywhere,** and no hints after a wrong prediction.
5. **Free play:** 12 V and 6 Ω gives 2 A, 24 V at 6 Ω gives 4 A.
6. **Nothing is cut off or scrolls** in landscape and portrait.
7. **Twenty goes:** keep tapping through settings, predictions and Start again. It must never freeze. The Tiny AI Canva Code version froze after one click, so this is the one that matters.
8. **Wall screen:** open the public address on the big screen: it must look right at 1920 by 1080 with the room's projector.

If it misbehaves, tell me what you see and I can either tighten the prompt or build the lab inside the app instead (the Tiny AI way).
