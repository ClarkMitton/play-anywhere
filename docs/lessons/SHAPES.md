# Session shapes

What Create makes. The code is in `supabase/functions/_shared/sessionShapes.ts`
(the order) and `activityBank.ts` (the activities), which the AI prompt, the
Create page and the shapes test all read. **Change this page and the code
together.** Printed pieces follow [PRINT-STYLE.md](PRINT-STYLE.md).

## The mode screen on the Create page

Heading (Clark, 8 December 2026): **"What kind of session do you want to run?"**
Each card has the name, one sentence on what makes it different, and "Good for".

| Mode | What makes it different | Good for |
|---|---|---|
| Head to head | Two teams, one scoreboard and a winner by the end. | Recaps before an assessment, flat afternoons, and topics with clear right answers. |
| Talk it through | Learners argue it out, change their minds and explain why. | Care, ethics and customer situations, and building the confidence to speak up. |
| Make and prove it | One real case runs the whole session, and everyone leaves having made something. | Vocational skills, procedures and safety, and work you can keep as evidence. |

## Fixed, and chosen

The first test (8 December 2026) kept the order perfectly but gave every
subject the same activities: maths got "write three rules", ESOL got a ranking
task. So:

- **Fixed every time** (what makes a session good): the LEAD order, the
  bookends (starter, aims, opening question; the same question again with its
  answer, aims revisited), the teaching slides, the quick check, and the rules
  (teach before test, ask then reveal, half the time off screens).
- **Chosen per topic** (what makes it fit): each middle step is a job with a
  menu from the activity bank. The topic type narrows the menu, the shape
  orders it, and the AI picks the best fit for the subject.
- **Three to choose from:** every swap step is made with the activity used and
  two more from the same menu, ready to swap in with no waiting.

## The running order (60 minutes)

| Step | LEAD | Job | Minutes | |
|---|---|---|---|---|
| L1 | Launch | Starter | 3 | Chosen, 3 choices |
| L2 | Launch | Learning aims, with the setting's photo; learners say which aim they are least sure about | 2 | Fixed |
| L3 | Launch | Opening question | 3 | Fixed: a vote, answer hidden; D3 repeats its options exactly, in order |
| E1 | Establish | The way in | 5 | Chosen: a clip, a worked example, a model dialogue, a case read aloud or a marketplace |
| E2 | Establish | Talk about it | 4 | Fixed: the same questions as E1 |
| E3 | Establish | The key ideas | 5 | Fixed |
| E4 | Establish | Quick check | 4 | Fixed: 5 questions. Dropped at 45 minutes |
| A1 | Apply | Main task | 9 | Chosen, 3 choices |
| A2 | Apply | Second task | 6 | Chosen, 3 choices. Dropped at 45 minutes |
| A3 | Apply | The hard case | 5 | Chosen, 3 choices. Dropped at 30 |
| D1 | Demonstrate | Make it | 7 | Chosen, 3 choices |
| D2 | Demonstrate | Check it | 3 | Chosen |
| D3 | Demonstrate | Opening question again | 2 | Fixed: one question, with its answer, and exactly L3's options in L3's order, so the big screen shows before and after ("20% → 60%") |
| D4 | Demonstrate | Aims revisited | 2 | Fixed |

At 90 minutes a break comes after Establish and a second Apply round (A4,
3 choices) after the hard case. Other lengths stretch or squeeze the minutes.

## Topic types

The outline decides which one a topic is.

| Type | For example | What it needs |
|---|---|---|
| Method | Fractions, Ohm's law, mixing mortar | See it done, try it, practice that climbs |
| Language | ESOL, customer phrases | A model, then saying it out loud, many times |
| Judgement | Safeguarding, client care, pricing | Cases to weigh up, choices to defend |
| Knowledge | How something works, history, biology | Meet it, sort it, connect it, explain it |

## Every part of LEAD is covered

Checked against the college's LEAD poster (8 December 2026). Each example on
the poster has at least one activity in the bank.

| LEAD | Poster example | In Create |
|---|---|---|
| Launch | Starter activity | Starter (L1): closest guess (the closest-answer game), unscramble the words, pairs, picture, odd one out, mystery object, true or myth, a real case |
| | Sharing learning aims | Learning aims (L2), always |
| | Questioning | Opening question (L3), always |
| | Student discussion and feedback | Picture talk, odd one out |
| | Practical demonstrations | What am I doing? |
| Establish | Video and questions | Watch with a task (with a clip) |
| | Finding out what they know | Sort what you know (drag into true and myth groups before E3); pairs and match them up for new words at Pre-Entry and Entry 1 |
| | Marketplace activity | Marketplace |
| | Structured reading activity | Read and find (worksheet) |
| | Guided research | Guided research |
| | Practical activity | Have a go first, Watch me do it |
| Apply | Card sorts | Drag into groups, match them up and put it in order (on screen, each learner alone, told at once), or on paper: diamond nine, sort into piles, card match race, put it in order |
| | Questions of increasing challenge | Challenge ladder, Practice that climbs (worksheet) |
| | Scenario-based activities | Case file, Case study (worksheet), role play, the hard case |
| | Collaborative activities | Team whiteboard, team huddle, message wall |
| | Graphic organisers | Graphic organiser |
| Demonstrate | MCQs | Opening question again (D3), quick check |
| | Exam questions | Exam-style questions (worksheet), write the exam question |
| | Self and peer assessment | Mark it against the scheme, partner ticks it, score the other team, gallery walk |
| | Mini whiteboards quiz | Mini whiteboards quiz, match check, key word check (the solo games as a quick check at the end) |
| | Targeted questioning | The wheel picks your case (the table it lands on explains and defends its answer) |
| | Feeding back and feeding forward | Aims revisited (D4), always |

Worksheets are printed in the print style (a worked example, text or case at
the top, then questions that climb, with room for working) and are used where
LEAD puts them: reading in Establish, practice and case studies in Apply, exam
questions in Demonstrate. Every printed piece has a minimum number of items
(a ladder has three questions a level plus boss questions), checked before the
session is shown.

## The activity bank

67 activities, 15 of them printed in the print style. Most printed ones also have a version for when nothing is printed. The full list, with what each level is offered and how, is the [activity map](ACTIVITY-MAP.md) (written from the bank by `bun run activity-map`).

| Job | Activities |
|---|---|
| Starter | Closest guess wins (the closest-answer game) · Pairs (Pre-Entry and Entry 1 words) · Unscramble the words · What's going on here? · Odd one out · Name one · A real case · Mystery object · True or myth? |
| The way in | Watch with a task (only with a clip) · Worked example · Model dialogue · A case read aloud · Marketplace (paper) · Sort what you know (on screen) · Match them up and Pairs (Pre-Entry and Entry 1) |
| Main and second task | **Diamond nine** · **Sort into piles** · **Card match race** · **Put it in order** (with a trap) · **Case file** · **Challenge ladder** (bronze to boss) · **Role play** · **Spot the fakes** · **Graphic organiser** · Buzzer round · Team whiteboard · Circle it on the photo · The wheel picks your case · Spin and say · Draw what you hear · Ask three people · Act it, guess it · Message wall · 30-second explain · **On screen, each learner alone:** Match them up · Drag into groups · Put it in order (on screen) · What comes first? (ranking a judgement) · Pairs · Unscramble the words |
| The hard case | What comes first? (ranking a judgement) · Stop me when it goes wrong · Take a side · Spot the mistake · Best answer · What would you do next? · Team huddle · Role play · 30-second explain |
| Make it | Match check · Key word check (quick checks, on screen) · **Take-away card** · Three rules · 30-second briefing · Write the exam question · Team product · Write and perform · Team whiteboard · Message wall |
| Check it | Partner ticks it · Score the other team · Gallery walk |

Bold: printed pieces.

## The solo thinking games

Added 9 December 2026 (Clark: "good solo activities that aren't just quizzes... integral to teaching and learning"). Five content types (`src/lib/games.ts`): drag and drop (`match_sort`, a match or a sort), put in order (`rank_order`), closest answer (`closest_number`), pairs (`pairs_game`) and anagrams (`anagram`). One identical payload goes on the big screen and both learner screens; each learner plays alone with an instant right or wrong, and the Host shows progress and "Show the answers". They run in the room and on tablets. In the bank:

| Activity | Game | At | For | Levels |
|---|---|---|---|---|
| Closest guess wins | closest answer | L1 starter | method, knowledge, judgement | Entry 2 up |
| Match them up | drag and drop (match) | A1, A2 (and E1 at Pre-Entry and Entry 1) | knowledge, language, method | all: picture to word at Pre-Entry, case to rule at Level 2 and 3 |
| Drag into groups | drag and drop (sort) | A1, A2 | all | all: 2 groups at Pre-Entry, 4 at Level 2 and 3 |
| Sort what you know | drag and drop (sort) | E1 | knowledge, judgement, method | Entry 2 up |
| Put it in order (on screen) | put in order | A1, A2 | method, language | all: 3 steps at Pre-Entry, 8 at Level 2 and 3 |
| What comes first? | put in order | A2, A3 (A1 at Level 1 up) | judgement, knowledge | Entry 2 up |
| Pairs | pairs | A1, A2 (L1 and E1 at Pre-Entry and Entry 1) | language, knowledge | Pre-Entry to Level 1 (emoji pairs for the youngest) |
| Unscramble the words | anagrams | L1, A2 | language, knowledge, method | Entry 1 up |
| Match check | drag and drop (match) | D1 | knowledge, language, method | Pre-Entry to Entry 2 and 3 |
| Key word check | anagrams | D1 | language, knowledge | Entry 2 and 3 up |

Checks (`shapedSession.ts`): the game is the same on all three screens (the big screen is made the same if the AI wrote it differently), card pictures the AI invented are taken out (emoji go in the words), each game has its minimum cards (a match has 3 to 10 pairs, a sort 2 to 4 groups and 4 to 16 cards, a ranking 3 to 8, pairs 4 to 16, anagrams 1 to 8 words), no two pairs start with the same card, no card is in two places, and the closest answer is a number. A match and a sort count as different activities, so a session may have one of each, but not the same one twice. A ranking is only for a thing with a right order (a method, what to do first); an order that is a matter of opinion stays a diamond nine to argue over. These games are not counted as practice items for rule 3: a game never fills a long step alone, so the step's stretch task still applies.

## How the course is assessed, and conversation skills

Added 9 December 2026 after "Dealing with Customer Complaints in
Hairdressing" (Level 2): twelve cards to read, an eight-question case study
and eight silent exam questions worth 20 marks in 7 minutes, with the role
play squeezed into 5 minutes. The core skill, talking to an upset client,
was barely practised, and hairdressing is not assessed by essays.

- **The outline says how the course assesses the topic:** exam (written
  exams and tests), practical (observed or signed off) or mixed. A practical
  course is never offered exam-style questions; an examined course at Level 1
  and above has them near the top of the last step.
- **The outline says whether the skill is a conversation** (a complaint, a
  consultation, an interview). Then role play leads the main task and the
  session ends with "Do it, partner observes": each learner does the
  conversation with a new case card while a partner ticks the criteria.
- **About a mark a minute:** a printed piece's marks may not exceed its
  step's minutes (checked).

## The learners' level changes the menus

Added 8 December 2026. Before this, level changed only the wording: a
Pre-Entry handwashing session was offered "Write the exam question", and an
ESOL Entry 1 session a 150-word case study.

- **Five bands:** Pre-Entry, Entry 1, Entry 2 and 3, Level 1, Level 2 and 3
  (`bandOf` in `activityBank.ts`; "ESOL Entry 2" is Entry 2 and 3, "ESOL Level 1"
  is Level 1 with its own ESOL wording in `sessionShapes.ts`).
- **Each activity says, per band,** whether it is offered and how it is done
  with those learners (`at`), and whether it is used at a different moment
  (`jobsAt`). The AI is given the "how" with the activity.
- **Below Level 1,** an activity with a way of working written for the band
  comes before one that merely is not ruled out.
- **Where it comes from:** the reading rules in `WAYS-OF-WORKING.md`, the 30
  lessons in `WWW.md` and the levelled lessons in the library. Five activities
  came out of those lessons and were missing: Spin and say, Act it and guess
  it, Draw what you hear, Ask three people, Stop me when it goes wrong.
- **Mostly the same moment, done more simply.** The lessons show few
  activities moving to a different moment by level. The clear ones: drawing
  (Pre-Entry draws what the tutor says; Level 2 writes instructions for another
  pair to draw from), circling a photo (also the hard case at Entry), and odd
  one out (a starter, but "with a reason" it was the harder task at Level 1).
- **Pre-Entry** has 32 of the 67, Entry 1 44, Entry 2 and 3 63, Level 1 66 and
  Level 2 and 3 64.

## What each shape favours

| | Head to head | Talk it through | Make and prove it |
|---|---|---|---|
| Feel | Blue v Red all session, the tutor keeps score | Pairs and the room talking | One realistic case runs through it; learners make something |
| Leans to | Closest guess, card match race, buzzer, spot the fakes, team huddle, team product, score the other team | Picture talk, odd one out, diamond nine, role play, the wheel, take a side, three rules, briefing | A real case, case file, challenge ladder, circle it on the photo, what next, take-away card, partner ticks it |

## Ten rules for every session, whatever the subject

Added 8 December 2026 after reviewing a saved "Adding and Subtracting
Fractions" session: every sum was right and the LEAD order held, but it was
abstract (no real setting, nothing to see or hold), had four sums for nine
minutes of practice, a mood word as a starter, the aims copied onto the learner
screens, a nonsense vote option and no photos at all. None of that is about
maths, so the rules are for every subject. The AI is given them
(`SESSION_RULES` in `sessionShapes.ts`) and the app checks what it can
(`checkShapedSession`); a break shows on the Create page under "things to look
at before you teach it".

| # | Rule | Maths | Engineering | Childcare | Checked by the app |
|---|---|---|---|---|---|
| 1 | **One real setting** runs through the session: the aims photo, the example, the main task and the thing made | a joiner cutting skirting board | one job sheet in a workshop | one morning in a nursery room | The aims slide has the setting's photo |
| 2 | **Show it before you explain it:** a photo of the real thing, the clip, something the tutor brings (the slot's `bring`), or a printed piece to handle, by E3 | fold paper strips into thirds and quarters | the real component | real nursery items to sort | Yes |
| 3 | **Enough practice for the time:** about one item a minute in Apply, getting harder; every task done on paper has its paper (a case, roles, cards) | 9 minutes, 9 or 10 sums | 8 readings | 8 scenarios | Yes, for ladders, worksheets and quizzes; every printed activity needs its printed piece ("Do it, partner observes" now prints its case cards) |
| 4 | **Every wrong answer is a real mistake** learners at this level make | adds the bottom numbers | misreads the scale | "babies sleep best on their front" | Partly: the outline gives three mistakes and the AI is told to use them; the app flags a multiple choice wrong option made mostly of words the session never uses and that shares none with its question, the right answer or those mistakes (9 Dec 2026, after "residents will refuse to drink their prescribed fluids" for a walking frame). It is worded "check it", because 2 of 12 saved sessions had real misconceptions flagged ("antibiotics straight away", "the first jab never works") |
| 5 | **The starter uses the topic itself**, in the mode's feel | closest guess | mystery object | a real case | "Name one" (was "One word") is off the method menu and asks for a thing from the topic |
| 6 | **Learner screens never just repeat the big screen** with nothing to do | "Which aim are you least sure about?" | | | Yes |
| 7 | **Photos earn their place**, on the big screen; on learner screens only when the task is on the photo. How many depends on the level (below) | | | | Yes; photos elsewhere are taken off automatically |
| 8 | **What is said matches what is shown**; the topic is named on the aims or key ideas slide; nothing local is made up (no room numbers, staff or college policies); no step lengths in the words (the timer shows them); learners' words carry no labels ("Card 1:") or placeholders | "line 3" needs numbered lines | | "score out of 5" needs 5 criteria | Yes, for "line N", "out of N", D1 against D2, the topic's name (by its stem or initials, e.g. GP), room and block numbers, "you have 9 minutes" when that is the step's length, "Card 1:"-style labels and placeholders |
| 9 | **One thread:** E1 shows the key ideas, E2 checks exactly what E1 showed, Apply practises them, D1 uses them | | | | Yes: most of E2's questions must share a word of substance with E1 and E3 |
| 10 | **One solo game:** at least one step is a game each learner works through alone on their own screen, at their own pace, told at once when right (match, sort, fill in the blanks, label the photo, put in order, pairs, unscramble), made for the level and never a race | fill in the blanks on the method's steps | label the engine | sort the toys by age | Yes; `planSession` puts the best game for the level first on one step (`game`), `tidyPlan` gives that step its game when the plan chose none |

Rule 10 was added on 9 December 2026 (Clark): the Wordwall kinds of activity
(drag, match, sort, order, pairs, fill in the blanks, label) are thinking tasks
that are not timed like a quiz, a buzzer or a vote, so they work at every
level. Which game suits which learners is `GAME_RANK` in `activityBank.ts`:
label the photo and matching lead from Pre-Entry, fill in the blanks at Entry 1
to 3, matching and sorting at Level 1, and labelling stays high at Level 2 and
3 too, because it is made harder with the course's terms (a motor vehicle class
labels an engine). The game goes on the second task (A2) where one of the
learners' top four games fits it, so the main task stays the main task, and
never on A1 for a conversation skill. Label the photo's numbers are placed by
the same photo check that judges the photo (`check_photo` with `labels`, no
extra call); a photo where fewer than three of the labels can be seen is passed
over.

Rules 3 (paper), 8 (the four additions) and 9 were added on 9 December 2026
from the Prevent and cross-contamination test builds: "Prevent" was never
said, a room number was invented, the check asked about things never shown,
role cards began "Card 1:", the watch-and-score task had no case card, and
tutor notes said "you have nine minutes", which goes wrong once a tutor moves
the minutes.

The outline (call 1) now also returns the **setting** and three **mistakes**;
staff can change both on the mode screen before building.

**Photos by level** (8 December 2026, after "Anglo-Saxons at the Museum", an
Entry 2 session, came out with one photo). `PHOTOS_BY_BAND` in
`sessionShapes.ts`:

| Level | Photos | Why |
|---|---|---|
| Pre-Entry | A photo on nearly every big-screen slide (at least 8 in 10), up to 12 | Nobody has to read to take part; one picture per thing taught |
| Entry 1 | Most slides (at least 6 in 10), up to 10 | Picture-led, everything read aloud |
| Entry 2 and 3 | 4 to 8 | Real Entry lessons are about a third picture slides |
| Level 1 to 3 | 3 to 6 | As before |

Below Level 1 the teaching and task slides use split or question layouts, which
can show a photo. A short list slide (four points or fewer) that asks for a
photo is made a split instead of losing it.

**Searching.** The three libraries are asked at once and the results ranked
together. Stock libraries match every word, so a long description often finds
nothing ("Anglo-Saxon museum display UK": none; "Anglo-Saxon": twenty). Each
photo now tries shorter words in turn (`searchLadder` in `photoRank.ts`):
the words as asked, then the first four, then the first two. "UK" is added
only for people and places. Up to six photos are judged per step before it
gives up.

**Museums.** For an object or a piece of history (anything that is not a
person or a place), the search also asks two museums' open-access
collections, public domain and with no key: the Metropolitan Museum of Art and
the Cleveland Museum of Art. For "Anglo-Saxon" the stock libraries had nothing
useful; the Met had 21 objects (coins, brooches) and Cleveland 7. Only objects
come back: paintings, prints, drawings, photographs and sculpture are left out,
which keeps the picture on the thing itself and nudes off college screens.
Their picture servers refuse the browser, so `fetch-image` mode "peek" passes
a copy through for the usual photo check; a museum picture that cannot be
checked is not used.

**On the Create page** a step waiting for its photo says "Finding a photo…",
one that found none says "No photo found" with Try again, and a found one has
Try another photo, which skips every photo already looked at. What was searched
for, and what came back, is kept in `ai_notes.create.photos`.

**Photos.** Found as soon as the session is drawn (and again after a swap), so
they are on the clock before saving. Each one is judged from the library's
small copy before anything is stored, and `fetch-image` refuses a stock file
over 1.5 MB (Pexels sends about 1880 px, Pixabay 1280 px; a huge Openverse
original is skipped and the next photo tried). Activities whose task is on the
photo, so it goes to the learner screens too: What's going on here?, Mystery
object, Circle it on the photo, A real case, and a Team whiteboard drawn on a
photo. Picture story now keeps its photo to the big screen.


### The big screen (9 December 2026)

Rule 8 also covers what the big screen does during a step (the live Host
features of 9 Dec 2026, see AGENTS.md "Answers and away-from-screen steps"):

- **The big screen shows what the class sends.** When learners vote, answer,
  send words or draw, the host runs the same activity. Only when a picture
  must stay up does it keep a slide, and the tutor note says to press
  "Show answers".
- **Plan each reveal.** Word clouds, single questions, true or false and
  tap-the-photo gather out of sight until the tutor reveals them (tap-the-photo
  shows where the class tapped first). The tutor note gives the question to ask.
- **Before and after.** D3 has exactly L3's options in L3's order. The check
  puts the same options back in order (the right answer moves with them) and
  fails different options.
- **Kinds are honest.** A paper or talk step gets a banner on every screen from
  its kind and activity: "On paper" for printed pieces, "Write it down" (paper or
  a mini whiteboard) when nothing is printed (Three rules, Write the exam
  question, Team product), "Have a go" for Have a go first, "Talk it through"
  for talk.
- **No photos of learners' work.** Table photos were built and removed (data
  protection); never a camera step.

## When something is missing

| Problem | What happens |
|---|---|
| No clip found | "Watch with a task" leaves the E1 menu; a worked example, model dialogue or case read aloud takes its place |
| Opinion topic | The opening and closing questions become the same vote: who changed their mind? |
| Nothing to argue | The hard case chooses from the method menu: spot the mistake first |
| Sensitive topic | One made-up person, nothing about learners' own lives, a step-out rule; Head to head is not recommended |
| Low reading | Short titles, three options at most, a picture on every card, the tutor reads aloud |
| Safety-critical | No figures or legal claims stated as fact; a check-before-teaching list |
| No printed resources | Printed activities use their paperless version, or are left out |

## Is it working?

`bun run shapes-test` builds 24 sessions and six awkward runs and writes
[SHAPES-TEST.md](SHAPES-TEST.md).
