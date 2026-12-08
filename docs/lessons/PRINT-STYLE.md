# Printed resources: the style guide

Everything SCREEN'D prints is built from this page and from one stylesheet,
[`public/print-kit/print-kit.css`](../../public/print-kit/print-kit.css). The
sample sheet [`public/print-kit/sample.html`](../../public/print-kit/sample.html)
(and its PDF) shows every piece. The model pack is Camera On's
(`public/lessons/camera-on/printables.html`): Clark, 8 December 2026, "diamond
nine with engaging colours and images".

## The rule that matters most

**Paper is for learners to handle, never for the tutor to read.** Cut, sort,
rank, order, match, examine, act, make. No tutor sheet, answer page, run sheet
or "how to use this pack": those live in the app's tutor notes, which the tutor
already has. (The first Camera On pack and the Jigsaw pack both opened with a
tutor page. Clark: pointless.)

## The look

- **The brand, always.** Midnight `#021841`, royal blue `#1b4fb5`, flame
  `#f44614`, amber `#fd9404`, magenta `#c4307d`, lightbulb `#ffd30c`. Lexend
  only. Never plain Arial, never black on white with grey boxes.
- **Every card has a picture.** One emoji icon above the words, chosen for what
  the card says. A learner who cannot read the words should still get a clue
  from the picture.
- **Big words, few of them.** One idea per card, ten words at most. 18pt on a
  big card, 14pt on a small one, 12pt for evidence and role cards. Bold.
- **Light faces, strong edges.** A pale tint on the card with a thick brand
  colour border (inset), so a page is colourful without a solid block of ink.
- **One colour per set.** When a pack has two card sets, they are different
  colours (blue for the ranking cards, orange for the sort cards), so mixed
  sets can be sorted back after class. Headings are midnight with lightbulb
  yellow words.
- **A set label on every card** (`.tag`): the topic and the job, e.g.
  "FIRE SAFETY · RANK". Small, top of the card.
- **Fill the page.** Choose the grid that fits the number of cards, or put
  two sets on one page. Half a page of white is wasted paper.
- **Works in grey.** Colour helps, but a set must still be tellable apart by
  its label when printed in black and white.

## Every page

One line at the top, small (`.cut`): **what it is** · how many to print · how
to cut. For example: "**Diamond nine** · one set per pair · cut on the dashes".
That line is the only instruction on the page; the task itself is on the big
screen.

A4, 12 mm margins, dashed cut lines. Print in colour. Learners write on the
take-away card only; everything else is reused, so nothing else asks them to
write on it.

## The pieces

| Piece | Class | Use it for | Per page |
|---|---|---|---|
| Big cards | `.grid.g9` | Diamond nine, ranking, odd one out | 9 |
| Cards | `.grid.g12` | Matching pairs, a challenge ladder | 12 |
| Small cards with headings | `.grid.g18` + `.c.head` | Sort into piles, sort into a sequence of times | 18 |
| Challenge ladder | `.g12` with `.lvl l1/l2/l3` | Questions that get harder: bronze, silver, gold, then boss cards for fast finishers | 12 |
| Strips | `.set` `.sethead` `.strip` | Put it in order: a dialogue, a method, an answer. Always with a trap: one or two strips to bin, said in the header ("bin 2") | 2 sets |
| Case file | `.evidence` `.ev` | Exhibits to examine: a log, a message, a record, a photo description. One file per table, opened on cue | 4 |
| Role cards | `.roles` `.role` | A scene with two to four people. Each has a goal and a secret only they know | 4 |
| Mat | `.mat` + `.diamond` or `.cols2/3/4` | Where cards go: the diamond, sorting columns, a Venn or a cause and effect | 1 |
| Take-away card | `.card` | What each learner makes and keeps: numbered sections with write-on lines and starters, and an amber checklist of the criteria. "Take a photo of this card." | 2 |

## What makes it exciting

- **A trap on purpose:** a decoy card, a strip to bin, an exhibit that is a red
  herring. Learners read instead of skimming.
- **A story:** names, a place, a time ("Thursday, 1.15pm, the dining hall").
  Made-up people, never a real one, with names that reflect the room (Amina,
  Ravi, Jess, Dev, Leah, Sam).
- **Something to open:** a case file in an envelope, opened when the timer
  starts.
- **A challenge that climbs:** bronze to boss, so the fast pair always has
  somewhere to go (the stretch our ways of working ask for).
- **Disagreement built in:** for ranking and sorting, the cards should have no
  single right answer, so pairs have to argue.
- **Something kept:** the take-away card leaves the room with them.

## How a pack is made

The session lists what it needs (`printables`: the piece, its title, the step
it is for, who gets one). "Make the printed resources" turns that list into
one HTML page with `print-kit.css` and saves it as a PDF in lesson media.
Pages run in the order of the session. Every card's words come from the
session itself, so the paper and the screens always agree.
