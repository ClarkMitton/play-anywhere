# SCREEN'D Create: handover for the build

Written 8 December 2026 from Clark's decisions that day. This is the plan for the
staff Create page: one box, three session shapes, a session drawn as a clock,
instant swaps. Read AGENTS.md first; every rule there still applies.

Mock-up of the looks (the Clock was chosen): https://claude.ai/artifact/PToqApW1ceW1gcq5drJywa

## 1. What is decided

- **Create replaces the lesson agent chat** (`/admin/agent`) as the way lessons are made, for staff and admins alike. Admins keep the designer (`/admin/designer/$lessonId`) to build or change anything by hand.
- **Staff get a Create page** once signed in. Today only admins can make lessons.
- **One box:** "What is the session about?" Then three session shapes to pick from. Then the session is made and shown.
- **Three shapes** (section 4): Head to head, Talk it through, Make and prove it.
- **Every session follows LEAD,** the college's model (section 3), and shows it.
- **The Clock** is the look of the finished session (section 7).
- **Swap:** each main activity has one other activity ready. Swapping is instant, with no AI call.
- **Length** is picked before the AI runs, and can be shortened afterwards without the AI.
- **Printed resources are made only when the session is finished,** by a button, never during the build.
- **Photos** arrive after the session is shown, not before.
- **Classroom learning only.** No workshop or practical mode.
- **Nothing is removed from the activity list.** Anything not on Clark's audit list is kept as it is (Vote, Message wall, YouTube, Embed, text slide, the timers, Team quiz).
- **LEAD colours:** the college poster's green, blue, purple and red on the Create page and tutor plan. On the big screen the lit letter is lightbulb yellow, so green never sits beside an answer.
- **LEAD on the big screen:** a small "L E A D" strip with the current letter lit, bottom-right, left of the SCREEN'D sticker. Big screen only. Not a button.
- **A session staff make is seen by its maker and by admins.** Nobody else until an admin publishes it.
- **The fixed running order is not yet proven.** It is tested across subjects and awkward cases before the page is built (section 5).

## 2. Still to confirm with Clark

Each has a default. Build to the default unless Clark has said otherwise.

| # | Question | Default |
|---|---|---|
| 1 | Building from a teacher's own files (PowerPoint, PDF), which the agent chat does today. | Create v1 is topic only. The agent page stays, admin only, labelled "Build from files", until Create can take files (package 9). Then it goes. |
| 2 | "Room or tablets?" as a question. | Not asked. Per the audit's core principle, Create builds sessions that run in both: it follows the tablet rules (which also work in the room) and never uses rotation_timer. |
| 3 | How many sessions a member of staff can make per day. | 5 each (admin setting), plus the existing daily cap and the ai_enabled switch. |
| 4 | Printed resources, which the ways of working say to ask every time. | A Yes or No button under the box. No means every paper task is written for plain paper or the learner's screen, and there is no pack. |

## 3. LEAD

Source: "LEAD v1.2" and "LEADing Learning in the Classroom" (college documents).

| Phase | What it is for | In a SCREEN'D session |
|---|---|---|
| **Launch** | Purposeful start, inspire curiosity, gauge starting points | A starter that needs no explaining, the learning aims, the opening question with its answer hidden |
| **Establish** | Engage with new learning, form concepts | Short input (video with a watching task, or slides), then talk about it, then a quick check |
| **Apply** | Move to long-term memory, higher thinking, stretch and challenge | Sorts, ranking, scenarios, team tasks, questions that get harder |
| **Demonstrate** | Assess progress, feed back and feed forward | A product or final round, peer or self check, the opening question again with its answer, the aims revisited |

What LEAD changes in the plan:

- **Learning aims are a step in every session,** straight after the starter. Three aims, climbing Bloom's, not task based ("Explain why..." not "Complete the sheet"). Staff see and can edit them before the build.
- **The starter needs no tutor instruction.** It is on the screens as learners arrive: visual, one tap or one word.
- **Demonstrate ends by going back to the aims:** each aim shown again, learners say which they can now do, the tutor's note says what to feed forward.
- **The four columns are named Launch, Establish, Apply, Demonstrate** everywhere. `lead_phase` already exists on every slot and never goes backwards.
- **Rewrite `LEAD_BLOCK`** in `supabase/functions/_shared/lessonPromptBlocks.ts`: it still says "a confidence baseline" and "this room cannot produce artefacts", both now wrong. Keep the canonical generator copy identical (AGENTS.md).

## 4. The three shapes

A shape is a fixed running order. The topic changes; the order does not, so staff learn it. Steps marked (swap) are generated with two activities. Steps marked (short) are dropped for a 45 minute session.

Every shape:

| | Step | Notes |
|---|---|---|
| L1 | Starter (swap) | No instruction needed |
| L2 | Learning aims | Designed slide, three aims |
| L3 | Opening question | Vote, answer hidden. Asked again at D3 |
| E1 | Input: video with a watching task, or slides | Big screen; the task on learner screens |
| E2 | Talk about it | The same watching questions, never a new one |
| E3 | Input: slides | One point per slide, at most three |
| E4 | Quick check (short) | Question round, own pace on tablets |
| A1 | Main task (swap) | Shape decides |
| A2 | Second task (swap, short) | Shape decides |
| A3 | The hard case (swap) | "Which is best, and why?" |
| D1 | Product or final (swap) | Shape decides |
| D2 | Check it | Peer check against criteria, or scores |
| D3 | Opening question again | Multiple choice with the answer |
| D4 | Aims revisited | Feed back, feed forward |

What each shape puts in the swap steps (first is the default, second is the swap):

| Step | Head to head (Blue v Red all session) | Talk it through | Make and prove it |
|---|---|---|---|
| L1 | Closest answer wins / word cloud | Picture talk / word cloud | A real case clip / spot the hazard |
| A1 | Team quiz / drag and drop race | Ranking (diamond nine) on paper / ranking on screen | Case file mark-up on paper / spot the hazard |
| A2 | Table race with cards / buzzer round | Wheel picks a pair to defend / message wall | Quick check / drag and drop sort |
| A3 | Team huddle on a hard case / take a side | Take a side / role play | Second case: would your work have held up? / vote |
| D1 | Team product scored by the other team / final quiz | Write three rules, partner checks / 30 second briefing | Make it (plan, sheet, or the practical piece) / another product |

Until the new activities exist (section 10), use the nearest existing one: vote for closest answer, question round for drag and drop, paper for ranking.

Rules that apply to all three, already in `prompt.ts` (WAYS, CHECKLIST, TABLET_RULES): teach before test, ask then reveal, no activity twice, hands-on in the first 10 minutes, about half the time away from screens, every screen gives the learner something to do.

**Superseded on 8 December 2026:** the swap steps now choose from an activity bank by topic type, with three choices each. See `docs/lessons/SHAPES.md` and, for printed pieces, `docs/lessons/PRINT-STYLE.md`.

## 5. Is one running order fit for every class? Test first

Clark's open worry: the same order every time may not suit every class, and some steps may have nothing to fill them (no video, no debate, no right answer). So package 1 is a test, not a page. No page is built until it passes.

**What the order does when a step cannot be filled.** These go in the prompt and in the code checks. The order holds; the step changes form.

| Problem | What happens |
|---|---|
| No suitable video (nothing found, no transcript, wrong country, unsuitable) | E1 becomes a picture and a short real case the tutor reads out, with the same watching questions. Never an invented link. The clock shows it as a slide, not a video. |
| No photo found | The slide uses a layout with no picture. Already handled. |
| No right answers (an opinion topic) | Checks become votes; D3 is the opening vote again: "who changed their mind?" |
| Nothing to argue about (pure facts, a method, maths) | A3 becomes "spot the mistake in a worked example"; Talk it through is marked "not the best fit" on its card. |
| Sensitive topic (safeguarding, bereavement, abuse) | Call 1 flags it. Head to head is marked "not recommended"; one made-up person, a step-out rule and a helpline at the start, as in the Jigsaw lesson. |
| Low reading level (Pre-Entry, Entry) | Fewer, longer steps; three options at most; the reading rules in CHECKLIST. The aims slide uses "I can..." in six words or fewer. |
| Safety-critical topic | SAFETY_BLOCK: no figures or legal claims, and a "check before teaching" list on the result. |
| 30 minutes | Short steps dropped, E3 and E4 merged, A3 dropped. |
| 90 minutes | A break after Establish and a second Apply round. |
| Printed resources: no | Paper tasks are written for plain paper or the learner's screen. |

**The test.** A script (no page) builds every shape for eight topics, 24 sessions, at 60 minutes:

childcare (safeguarding, sensitive) · bricklaying theory (mortar and site safety) · engineering (Ohm's law, a method) · esports (team roles) · ESOL Entry 1 (low reading) · GCSE maths (facts, nothing to argue) · Level 3 business (higher level) · hair and beauty (client care)

Plus six awkward runs: 30 minutes, 90 minutes, video search switched off, printed resources off, a sensitive topic in Head to head, a topic of three words with nothing else given.

Each session is checked two ways:

- **By code:** steps in the shape's order, aims present, minutes add up, no activity twice, ask then reveal, about half the time away from screens, every swap step has a valid second activity, reading load for the level.
- **By reading:** Clark, and one tutor from two of the departments, read their subject's three sessions and answer: would you teach this tomorrow? What would you change first?

**Pass:** at least 20 of the 24 need no change to the order, and every awkward run produces a session that can be taught. Write the results into `docs/lessons/SHAPES-TEST.md`.

**If it does not pass:** do not free the whole order. Find the step that fails across subjects and give that one step two or three allowed forms the AI picks between (as the table above does for E1 and A3). Test again.

## 6. The flow and the AI calls

1. **Box.** "What is the session about?" with three or four example chips. Under it, buttons that cost nothing: Level, Length (30, 45, 60, 90), Printed resources yes or no. Remember each person's last choices.
2. **Call 1, "outline"** (fast model, a few seconds): returns a tidy title, three learning aims, one line per shape saying what this topic would look like in it, and whether the topic is safety-critical (SAFETY_BLOCK).
3. **Pick.** Three shape cards with those lines. Staff can edit the aims. Pick a shape.
4. **Call 2, "create"** (build model, streamed): the whole session in the shape's order, with the second activity for every swap step, tutor notes for both, `kind` and `optional` on each step. No chat, no review pass: the code checks in `src/lib/lessonAgent.ts` (repair) run on the result, and on every alternative.
5. **Show** the session on the Clock as steps arrive. Then fill photos in the background (`fillStockPhotos`), with a shimmer where each will go.
6. **Change:** swap, shorten, rename. No AI.
7. **Finish:** Save to My sessions. Then Preview, Run, and "Make the printed resources".

**Ten rules (8 and 9 Dec 2026; rules 9 and 10 and four parts of rule 8 on 9 Dec).** Call 1 also returns a real `setting` and three common `mistakes`, shown and editable on the mode screen and sent to call 2. Every session follows the eight rules in `docs/lessons/SHAPES.md` (one setting, show it first, enough practice, real mistakes, a topic starter, learner screens with a job, 3 to 6 photos, what is said matches what is shown); `checkShapedSession` checks them. Photos are found straight after the build (`fillPhotos` on the chosen steps), each judged from its thumbnail before it is stored.

**Speed (8 Dec 2026).** The clip search starts as soon as the outline arrives (mode "clips"), while staff choose the kind of session. The build is then asked for the session without its swaps, which are about a third of what the model writes, so the clock appears sooner; a second call (mode "swaps") writes both swaps for every swap step, and their printed pieces, while the tutor looks at the clock. The swap buttons say "Getting the two swaps ready…" until then, and Save waits. Photos are found three at a time.

**Plan first (8 Dec 2026, Clark's idea).** The build starts with a short plan
(lesson-agent mode "plan"): each step's activity, name and one line of what
happens, the two swaps for each swap step, the made-up people and their story,
the ideas taught at E3 and the opening question. The clock is drawn from it at
once, with "Writing this step…" on each card. Then the slides ("create") and
the swaps ("swaps") are written at the same time, both following the plan, so
they fit together. `_shared/sessionPlan.ts` holds the plan's shape, the repair
of a plan that strays from the menus, and the text both writers are given.
**Straight to the clock (9 Dec 2026, Clark: "go around the clock so we can
click as it goes").** Pressing Build opens the clock at once with every step
at its size, thin and grey. As the plan is written, each step is sent to the
page the moment it is complete and its slice grows into place in its colour,
like a bar on a chart; staff can click any slice while it fills. There is no
separate building screen in a live build.

**One call, rescued by step (9 Dec 2026).** Clark could not afford the extra input of parallel batches, so the page sends one batch holding every step (`batches: [order]`, `inFlight: 1`); the time limit grows with the steps (hardLimitFor). A call that stalls (40 s with no slide) or comes back short is asked again for only the missing steps. The batch machinery below stays for later.

**Slides in batches (9 Dec 2026).** One "create" call for every slide took over a
minute (often much longer), the slides came in the model's order, and a stuck
provider (the function's pings hid it) restarted everything. Now, once the plan
is in, the page splits the plan's steps in clock order (`src/lib/slideBatches.ts`
splitBatches: the first 2, then about 3 each) and sends "create" with
`only: [step ids]` plus the plan, at most 4 calls at once. The function
(`_shared/partialSlots.ts`) writes only those steps, checks only that each is
present with three screens (never the whole-session checks), streams each
`slot:` line as before, and the batch holding the first step (L1) also returns
the tutor notes (`teaching_notes`); the page fills the lesson title, aims and
level from the plan and request (`withBatchFields`), so a saved session has the
same shape as before. Each batch is its own call and never resent whole:
`writeSlideBatch` stops it after 75 s in all, or 40 s with no slide after its
first words, and `writeSlides` asks again (3 calls in all) for only the steps
still missing. A slide is held until every earlier step's is shown
(`revealable`), then shown with the pop and selected, so slides appear round the
clock. A step that never writes says "This step did not write" with Try again
(that step only, `retryStep`), Save is blocked until every step is in, and the
header says "Writing slides: 5 of 14". Staff limit: only the batch with L1 is
recorded as mode "create"; the rest are "create_part" (capped at 20 a day per
allowed session), so one build still counts once. The timings key `slides` is
now when the last slide was written. Redeploy lesson-agent for this to work; an
older function ignores `only` and writes the whole session in each call, which
the page would accept but pay for several times.

Not yet measured live: time a build before and after.

**Tutors' own changes (9 Dec 2026).** Under each step: Use my own link (a YouTube clip or a Wordwall), My own photo,
and Remove step (with Undo). A step of your own is added with the small "+" in
each gap of the clock: it opens a link box (only with a link, so never an empty
slide; 5 minutes, no box to choose). The AI's version of a
step stays as a swap. The session keeps its length: minutes for an added step
come from the longest tasks, a removed step's minutes are spread over the
shortest steps in that part, and the big-screen timers follow. The aims, the
opening question, the same question at the end and the look back are never
removed or replaced.

Two calls per session, plus one small picture check per photo. Going longer after the build (45 to 60) is the only change that needs another call.

Both modes go in `supabase/functions/lesson-agent` beside the existing ones, keep the NDJSON reply shape (one `result` line; no `result` means failure), and are allowed for staff as well as admins with the per-person daily limit.

Each step from call 2:

```json
{ "name": "...", "lead_phase": "Apply", "duration_mins": 8,
  "kind": "slide|talk|paper|video|activity|check",
  "optional": false,
  "host": {}, "screen1": {}, "screen2": {},
  "alternative": { "name": "...", "kind": "...", "host": {}, "screen1": {}, "screen2": {},
                   "teacher_says": "...", "watch_for": "..." } }
```

## 7. The finished session: the Clock

Staff must be able to read the whole session without clicking. The clock alone does not do that, so it sits beside a running order.

- **Left: the clock.** Inner ring, one slice per step, slice size is minutes, colour is the step's kind. Outer thin ring, four arcs for L, E, A, D with their letters. Centre: total minutes, and the selected step.
- **Right: the running order,** grouped under Launch, Establish, Apply, Demonstrate. Each row: number, two real thumbnails (big screen and learner screen, drawn by `SlotThumbnail`, no AI), the step name, one line of what learners do, minutes, and a Swap button where there is one.
- **Click a slice or a row:** larger thumbnails, big screen, learners, where they are, the tutor note, Swap.
- **Kinds and border colours:** slide (blue), discussion (magenta), worksheet or paper (amber), video (yellow), activity on screens (flame), check (white). Key along the bottom.
- **Arriving:** slices draw round the ring and rows drop in, in order, as the steps arrive. **Swap:** the row and thumbnail flip, the slice changes colour.
- **Length switch:** 45 drops the (short) steps at once; the ring redraws.
- On a phone the clock sits above the list. Respect reduced motion.

## 8. Printed resources

A button, shown only once the session is saved: "Make the printed resources". One AI call that reads the final steps (after swaps) and writes a print page: page one the tutor's answer sheet, then one page per paper task (cards to cut, the sheet, the checklist). Saved with the lesson (`ai_notes.printables`). If a paper step is swapped afterwards, mark the pack "out of date" and offer to make it again.

## 9. Access and data (SQL script 12, with a rollback)

- Lessons and slots are admin-write today (script 04a). Add: staff may add, change and delete lessons they made, and those lessons' slots. Check whether `lessons.owner_id` exists; if not, add it.
- A staff-made lesson is visible only to its maker and admins until an admin publishes it. `can_run_lesson` returns true for the maker.
- New slot columns: `kind text`, `optional boolean`, `alt jsonb` (the other activity: its three contents, name and notes). Swap exchanges the slot's contents with `alt`.
- `app_settings`: creates per person per day (default 5). Count through the existing AI event log.
- Clark runs SQL and pushes; Lovable syncs. Additive commits only, never force-push (see memory: Lovable workflow).

## 10. The activity list (Clark's audit, "DLP V2 Activity Types")

Core principle from the audit: every activity works in the room and on tablets, the same lesson runs in both unchanged, big buttons, no scrolling, results on the big screen, editable in the designer.

| Activity | Status | Work |
|---|---|---|
| Designed slide, Audio, Waiting, Wheel, Confidence check, Word cloud, Whiteboard, Spot the hazard, Spot the difference | Keep | None |
| Image | Change | Optional sound file attached |
| Video | Change | Loop on or off |
| Question round | Change | One question or many; multiple choice or typed answers; replaces single multiple choice |
| True or false | Change | One or several in a row |
| Quiz buzzer | Change | "Get ready" screen; tutor marks right or wrong; scores add up; score values |
| Closest answer wins | **New** | Number answers, revealed closest first |
| Drag and drop matching and categorising | **New** | Text or picture cards; item to item or item to category; reveal |
| Ranking and sorting | **New** | One list, drag up and down, reveal the right order |
| Pairs game | **New** | 10, 12 or 16 pairs; text, picture or emoji; optional timer and move count |
| Anagrams | **New** | Word, two clues, drag letters |
| Vote, Message wall, YouTube, Embed, text slide, countdown, host and rotation timers, Team quiz (questions_answers) | Keep | None. Not on the audit list, kept by Clark's decision |

Add a registry (`src/lib/activityRegistry.ts`): one entry per activity with its name, kind, which LEAD phases and shapes it suits, and whether it runs in the room, on tablets or both. The prompt catalogue, the Create key and the designer's menu read from it, so a new activity is switched on in one place.

Each new activity needs: schema (`sessionSchema.ts`), designer editor, big-screen results, room touch-screen version, tablet version through `submitResponse` and `latestPerLearner`, a thumbnail, and a prompt card. Check learner screens with `/tablet-demo?audit=WxH`.

## 11. The library (staff home), redesigned

Mock-up: https://claude.ai/artifact/QzRXyaHNCaZ5Wn9xUAALEx

The library is `/staff` (what tutors see) and the Lessons tab of `/admin`. Both become one page, the same for everyone, with extra controls for admins. It should feel like shelves of things worth picking, not a list to scroll.

### What is wrong today (audit, 8 December 2026)

| Where | Problem |
|---|---|
| `/staff` background | `bg-immersive` puts the full room art behind see-through cards, so the amber and flame shapes show through as muddy brown and the words are hard to read. The brand kit keeps that ground for waiting and ending screens only. |
| `/staff` cards | One full-width row per lesson: title, two lines, two small links. No picture, no click, no way to look inside before running. |
| `/admin` Lessons cards | A different card again: eleven buttons in a row (Feature, Files, Card, File, Stop files, Plan, Agent, Edit, Archive, Delete, Rename) and four inline pickers. |
| `/card/$lessonId` and `/admin/plan/$lessonId` | White pages in the old cyan. Not the brand, and a separate place to learn. |
| Filters | Hidden on `/staff` until there are more than six lessons; no search anywhere; subjects are ESOL, SEND, Library, Tutorials, Other, which does not fit a college. |
| "Full list" | Clark reports the full list is not working. Not reproduced (it needs a sign-in). Ask Clark which page and button before starting; the new "See all" replaces it either way. |
| Printed resources | Only a file path in `ai_notes.printables` pointing inside the app (`/lessons/...`), which breaks the "pictures that always load" rule and cannot be opened from the library, card or plan. |

### Buttons: keep, move or remove

| Today | Decision |
|---|---|
| Run, Run with tablets | Keep. The main button on the details sheet. |
| Try it first (preview) | Keep, on the details sheet. |
| Teacher plan / Plan | **Remove as a separate page.** The details sheet's Running order tab replaces it, with a Print button. |
| Card (lesson card page) | **Remove the button.** The details sheet is the card. Keep `/card/$lessonId` working as the link sent to tutors, restyled in the brand, showing the same content. |
| File, Stop files (.dlp) | **Remove from the library.** `/load` keeps opening files already emailed (AGENTS.md). |
| Agent, "Build with the agent" | **Remove.** Replaced by Create. |
| Files (resource upload) | Remove from the card. Uploads happen in the designer. |
| Edit, Send, Feature, Rename, Subject and level, Link a form, Archive, Delete | Keep, admins only, in a Manage tab on the details sheet. |
| "Made for room / tablets / both" picker | Goes once sessions run in both. Until then, in Manage. |
| + New Lesson (blank) | Keep for admins as "Blank session" beside Create. |
| How it works, Plan the day, room picker, Your day | Keep, above the shelves. |

### The page

Clark's notes on the first mock-up (8 December 2026): it was too much on the eyes. Keep it calm: flat midnight, no blob art, one accent colour, no coloured tags or bars on the cards.

- **Everyone sees the same library.** No "Made by you" or "Sent to you" shelves for now. (Who may run what is still decided by the access rules; this is only what the page shows.)
- **Ground:** flat midnight (`bg-stage` without competing art behind the cards). Solid, never see-through.
- **One tool row:** SCREEN'D logo, search box, a **Subject dropdown**, a **Length dropdown**, and one flame "Create a session" button. Subjects are a dropdown, not chips to press.
- **Shelves:** Featured (the sessions admins feature), Most run this term, then All sessions A to Z as a grid. A shelf row scrolls sideways and "See all N" opens it into a grid. Searching or choosing a subject or length swaps the shelves for one grid of results.
- **Card: a thumbnail of the session's first slide,** then the title and one quiet line: minutes, level, subject. Nothing else. Draw the thumbnail from the first slot's big-screen content with `SlotThumbnail` / `DesignedSlideCard` (a picture slide shows the picture; a designed cover is drawn as the slide; a video first slide shows the video's still). Hover or focus lifts it slightly with a yellow outline. The whole card is one button.
- **Details sheet** (Clark likes this; opens over the page, Escape closes):
  - Header: the first-slide thumbnail, subject, level and minutes, the title, and the actions: Run it, Try it first, Printed resources. No "Make a copy" for now.
  - **Overview:** what it is, the learning aims, what you need, the LEAD ring.
  - **Running order:** grouped under Launch, Establish, Apply, Demonstrate, each row with the real thumbnails, a kind dot, minutes and tutor note. Print button.
  - **Printed resources:** every page as a thumbnail, a viewer to page through them, Print all, Print this page.
  - **Manage** (admins only): Edit in the designer, Feature, Rename, Subject and level, Link a form, Archive, Delete.

Patterns taken from Kahoot's Discover page (looked at 8 December 2026): shelves with a title and "View all", counts on the cover, a details drawer over the list with the actions grouped beside a preview of the contents, and one search across everything.

### Printed resources, stored properly

- Stored with the lesson as a list: title, file address in `lesson-media` (never a path inside the app), page count, and a small picture of each page for the thumbnails.
- Shown in three places from that one list: the library details sheet, the restyled `/card/$lessonId`, and the printed plan (as a "Printed resources" section with page names and a QR code to the file).
- Hand-built lessons (SQL) fill the same list; move the existing `ai_notes.printables` paths over (Jigsaw, Duty Day).
- Subjects: replace the fixed category list with one admins can edit, shown as the Subject dropdown (open point for Clark: the starting list of departments).

## 12. Build order

1. **Shapes and LEAD in the prompt.** `SHAPES.md`, new `SHAPES` and `LEAD_BLOCK`, modes "outline" and "create". Then run the test in section 5. Done when it passes. Nothing below starts before that.
2. **SQL script 12** and staff access to the two modes.
3. **`/create` page:** box, buttons, shape cards, aims.
4. **The Clock view** with streaming, real thumbnails, key, photos after.
5. **Swap, length switch, save,** preview and run.
5a. **The library** (section 11): new `/staff`, admin Lessons tab folded in, details sheet, printed resources list and viewer, restyled card page. Can be built alongside packages 2 to 4: it does not depend on Create.
6. **LEAD strip on the big screen** (`host.tsx`, beside `ScreendCorner`) and LEAD headings in the tutor plan.
7. **Printed resources.**
8. **New activities,** one at a time, in this order: drag and drop, ranking, closest answer, pairs, anagrams. Then the changes to existing ones.
9. **Files in Create** (reuse the agent's describe step), then retire `/admin/agent`.

## 13. Read first

- `AGENTS.md`, `docs/lessons/WAYS-OF-WORKING.md`, `docs/tablet-lesson-guide.md`
- `supabase/functions/lesson-agent/prompt.ts` and `index.ts` (modes, streaming, limits)
- `src/lib/lessonAgent.ts` (repair checks, `fillStockPhotos`, `saveAgentLesson`)
- `src/components/SlotThumbnail.tsx`, `src/components/BrandKit.tsx`, `src/components/DesignedSlide.tsx`
- `src/routes/staff.tsx`, `src/lib/account.ts`, `src/components/RequireAccess.tsx`
- `docs/sql/phase2/04a-*.sql` (access rules) and `docs/phase-2-handover.md`
- Worked example of the standard: `docs/lessons/pws1-safeguarding-jigsaw.sql`
