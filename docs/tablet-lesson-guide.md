# Lessons for tablets and phones: ways of working

A lesson where every learner has their own screen and the class shares one big screen. This page has a short list of must-haves and nothing else: how the lesson feels, what it covers and which activities it uses are the tutor's choice.

The lesson builder (`/admin/agent`) follows the same list: it is written into `supabase/functions/lesson-agent/prompt.ts` (TABLET_RULES). Change both together.

## The must-haves

1. **Every screen gives the learner something to do.** A vote, a word, an answer, a tap, a talk prompt. Never "look at the big screen".
2. **Variety.** No activity type more than three times in a lesson, and never the same type on two steps running. Different activities on one of our own activity pages count separately.
3. **Tell them when they are right.** A question with a right answer has its answer set, so the learner sees "Correct" or the answer straight away. Use a plain vote only when there is no right answer, or when the answer must stay hidden for now (a prediction, the opening question).
4. **Ask, then reveal.** The answer is never on the big screen while the tablets are still asking. Ask on one step, show the answer on the next.
5. **Thinking, not only remembering.** At least two steps ask "why?" or "which is best, and why?", and at least one step has learners make something of their own and then judge examples of it.
6. **Hands-on in the first 10 minutes.** Nothing saved up for the end.
7. **No more than two read-only screens running.** A read-only screen always carries a talk prompt.
8. **Pictures on the tablets only when learners must look closely.** Every other picture is on the big screen only: 40 phones each download their own copy.
9. **Start and end with the same question.** A vote near the start with the answer hidden, the same question with its answer at the end. With the confidence question in the waiting room and at End, learners and the tutor see how far the class has come.

## What each activity is good for

| Activity | Tells learners if they are right? | Good for |
|---|---|---|
| Vote | No | Opinions, predictions, a hard case to argue over (the big screen shows the split) |
| Single question, true or false | Yes, at once | A quick check after teaching; the closing question |
| Question round | Yes, at their own pace, with a score | Three to five quick checks |
| Team quiz (Blue v Red) | Yes, when the tutor reveals | Energy, competition, applying to cases |
| Buzzer | The tutor judges | Fast recall, fun |
| Tap the photo (spot the hazard, spot the difference) | Yes: "you found 3 of 4" | Looking closely at a real scene |
| Word cloud | No | One or two words from everyone; "the one change that matters most" |
| Message wall | No | A sentence or two: reasons, a message, a plan |
| Drawing | No | Marking up a picture, a quick sketch (tablets, not small phones) |
| Our own activity pages | Yes, built in | Sorting, ordering, matching, simulations; the tutor sees who has finished |
| Wheel | Not a question | Choosing who explains |

## Checking a lesson against the list

Play it once on a phone as a learner, with the Host open on a second screen, and ask at each step: what am I doing, do I find out if I was right, and have I just done this same thing?

Worked example: `docs/lessons/pws1-duty-day.sql` (version 2) and its notes in `docs/lessons/WWW.md`.
