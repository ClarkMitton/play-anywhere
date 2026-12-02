# Ohm's Law, Level 1: plan (not built yet)

**Objective:** understand the mathematical relationship between voltage, current and resistance.

**By the end, learners can:**

1. Predict what the current does when voltage or resistance changes.
2. Calculate V, I or R from the other two.
3. Use the calculation to say whether a meter reading is right, and what could be wrong.

The third one is what should win the tutor over: it is why an electrician needs the sum.

**Assumed until you say otherwise:** 60 minutes, about 12 to 16 learners, whiteboard tables yes, nothing printed.

## Recommendation

| Activity | Use it? | Why |
|---|---|---|
| **A circuit lab on the touch screens** (new, built for this lesson) | **Yes, the centrepiece** | Learners change V and R, predict the current, then see it. They collect their own numbers and find the rule. |
| **Table drawing** (whiteboard tables) | **Yes, twice** | Results table and a V against I graph, drawn big. The straight line is the relationship. |
| **Drawing over a diagram** (touch-screen whiteboard) | **Yes, once** | Add the ammeter in series, the voltmeter in parallel, a current arrow and the working. Both screens' answers appear side by side. |
| **Hotspot** ("Spot the Hazard" in the designer) | **Yes, once** | "Find the wrong working": a race to tap four mistakes among correct answers. |
| Spot the difference | No | Comparing two pictures does not practise the maths. |
| Quiz buzzer, wheel, word cloud | No | Speed and opinions add little here. |
| Video | No, unless you have one you rate | A tutor who doubts the room will not be won by YouTube. |

## The lesson

Four whole-class moves (to the screens at steps 4 and 7, back to the tables at steps 5 and 9).

| # | Phase | Mins | Where | What happens |
|---|---|---|---|---|
| 1 | Launch | 3 | Tables | Big screen: a 12 V supply, a 6 Ω resistor, an ammeter with its reading hidden. "What will it read? Write your guess." |
| 2 | Launch | 4 | Tables | "Now I double the voltage. What happens to the current?" Write: doubles, halves, same. Left on the table. |
| 3 | Establish | 5 | Tables | Tutor drives the lab on the big screen: what V, I and R are, their units, where each meter goes. |
| 4 | Establish | 10 | **Screens** | Lab missions on both screens. A: keep R fixed, change V. B: keep V fixed, change R. Predict before each reading. |
| 5 | Establish | 10 | **Tables** | Copy the readings into a table, plot V against I, write the rule in words, then as symbols. Stretch: what does a steeper line mean? |
| 6 | Apply | 7 | Tables | Three jobs, one for each of V, I and R, worked on the table. Reveal on the next slide. |
| 7 | Apply | 6 | **Screens** | Draw over the circuit diagram and send it to the big screen. |
| 8 | Apply | 5 | Screens | Hotspot race: find the wrong working. |
| 9 | Demonstrate | 8 | **Tables** | Fault finder: "Should read 2 A, reads 1 A. What has changed? Prove it." Then each table writes one fault and passes it on. |
| 10 | Close | 2 | Tables | Back to the first guess. A runner types the table's one-line rule on the shared board. |

If the tutor can bring a bench kit (extra-low-voltage supply, meters, fixed resistors), replace step 6 with **predict, then measure**. Real meters agreeing with their sums is the strongest thing in the lesson. The tutor's own risk assessment applies.

## The lab

One new page inside the app (`public/ohms-lab/`), shown with the Embed activity, the same way Tiny AI was done. No change to the app itself. It appears once you publish.

- A series circuit with a supply, a resistor, an ammeter and a voltmeter, in UK symbols.
- Big buttons for V (3, 6, 9, 12 V) and R (2, 3, 4, 6 Ω), so every answer is a sensible number in amps.
- The ammeter stays hidden until the learner locks in a prediction.
- Moving dots speed up and slow down with the current.
- A results table that fills as they go, to copy onto the whiteboard table.
- A fault mode for step 9.

**Free alternative with nothing to build:** PhET's [Ohm's Law](https://phet.colorado.edu/sims/html/ohms-law/latest/ohms-law_all.html) simulation. It loads, but it shows current in mA, shows the formula from the start, and has no predict step, so learners can slide without thinking. I recommend building our own.

## Skeptic-proofing

- Use a **fixed resistor, not a lamp**: a lamp's resistance changes as it heats, so it does not give a straight line.
- Say "at constant temperature" once.
- Screen values (12 V across 6 Ω is 24 W) are for the simulation. A bench version needs much higher resistances and suitably rated parts.
- Diagrams use the rectangle resistor symbol and put the voltmeter across the component.
- Ask the tutor whether they teach I with the formula triangle or by rearranging, and match them.

## What exists today and what does not

**Exists**

- Drawing over any picture on a touch screen, with colours, rubber and undo, and "Send to big screen" (last four drawings shown).
- Hotspots on a picture: each screen plays separately, with Reveal all on the big screen.
- Spot the difference (set up in the designer).
- Embedded web pages on all three screens.
- Question round (multiple choice and true or false), vote, shared typed board, timers.

**Does not exist**

| Missing | What it means here | To build it |
|---|---|---|
| Drawing on the **big screen** | The tutor cannot annotate the projected diagram. They write on the physical board, or draw on a touch screen and send it. | Small to medium: put the existing drawing canvas over the big-screen slide. |
| One shared canvas across both touch screens | Each screen has its own drawing. | Medium to large. |
| Saving work from the whiteboard tables | Graphs are not captured. Photograph them. | Medium: a photo upload step. |
| Typed number answers with marking | Calculations are written on tables, or offered as multiple choice. | Medium: a new question type. |
| Pictures inside quiz questions | Show the diagram on a slide first. | Small. |
| Drag and drop | Not an app activity. | Can go inside the lab page. |
| Lab results on the big screen | Each screen's lab is on its own and saves nothing. | Medium: connect the page to the session. |
| Drawings carried to the next step | A drawing is cleared when the lesson moves on, so send it first. | Small. |

None of these is needed for the plan above.

Hotspots only ring and name what is tapped. Every circle counts as a correct find, so the wrong workings get circles and the right ones do not.

## To agree before building

1. Custom lab, or PhET?
2. 60 minutes, or longer? How many learners?
3. Whiteboard tables yes?
4. Anything printed? (Plan assumes nothing.)
5. Is there a bench kit?
6. What do learners already know: units, rearranging, series circuits?
