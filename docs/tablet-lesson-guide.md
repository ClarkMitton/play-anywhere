# Lessons for tablets and phones: ways of working

A lesson where every learner has their own screen and the class shares one big screen. This page has a short list of must-haves and nothing else: how the lesson feels, what it covers and which activities it uses are the tutor's choice.

The lesson builder (`/admin/agent`) follows the same list: it is written into `supabase/functions/lesson-agent/prompt.ts` (TABLET_RULES). Change both together.

## The must-haves

1. **A whole lesson, not an app tour.** About half the time is away from the screen: thinking in pairs, discussion prompts, ranking, role play, taking a side, paper. These get their own steps, with the prompt on the tablet and a timer on the big screen. A printed worksheet to finish is welcome. Every screen on such a step then carries a big "On paper", "Write it down" or "Talk it through" banner ("Have a go" for trying it at the tables). Sessions made on Create get it from the step's kind and activity; any other lesson only when the slide's words say so, so write them plainly: "on your card", "worksheet", "sort the cards" for printed paper; "write it on paper or a whiteboard" when nothing is printed; "talk to your partner", "discuss", "in your group" for talk.
2. **Every screen gives the learner something to do.** A vote, a word, an answer, a tap, a talk prompt. Never "look at the big screen".
3. **No duplicated activities.** Each app activity (vote, word cloud, matching game, wheel, question round...) appears once. Talk tasks take a different shape each time. The one allowed pair is the opening vote and the same question, with its answer, at the end.
4. **Tell them when they are right.** A question with a right answer has its answer set, so the learner sees "Correct" or the answer straight away. Use a plain vote only when there is no right answer, or when the answer must stay hidden for now (a prediction, the opening question).
5. **Ask, then reveal.** The answer is never on the big screen while the tablets are still asking. Ask on one step, show the answer on the next.
6. **Thinking that climbs.** The lesson moves from recognising, to analysing, to judging, to making. At least two steps ask "why?" or "which is best, and why?", and it ends with learners making something of their own and checking it against criteria.
7. **Hands-on in the first 10 minutes.** Nothing saved up for the end.
8. **No more than two read-only screens running.** A read-only screen always carries a talk prompt.
9. **Pictures on the tablets only when learners must look closely.** Every other picture is on the big screen only: 40 phones each download their own copy.
10. **Start and end with the same question.** A vote near the start with the answer hidden, the same question with its answer at the end. Give the two steps **exactly the same options in the same order** (the question's wording may change): the big screen then shows each option's share the first time and now ("20% → 60%") on its own. With the confidence question in the waiting room and at End, learners and the tutor see how far the class has come.
11. **The big screen shows what the class sent.** On a step where learners vote, answer, send words or draw, put the same activity on the big screen too, so it shows the live count and the reveal. If the big screen must show a slide instead (a picture to discuss), the tutor has to press "Show answers" to see the results, so say so in the tutor's notes.
12. **Plan the reveal.** Word clouds, single questions, true or false and tap-the-photo all gather out of sight and are revealed by the tutor. Give each a reveal moment in the tutor's notes: what to ask when it appears ("Why is *gloves* the biggest word?", "Why did so many of you look at the window?").

## What each activity is good for

| Activity | Tells learners if they are right? | Good for |
|---|---|---|
| Vote | No | Opinions, predictions, a hard case to argue over (the big screen shows the split live; asked again with the same options, it shows before and after) |
| Single question | Yes, at once | A quick check after teaching; the closing question. The big screen shows how many have answered, then the bars on Reveal |
| True or false | Yes, at once | A statement the whole class commits to. The big screen shows two big halves, True and False, with only the count until Reveal; then each fills to its share and the right one goes green |
| Question round | Yes, at their own pace, with a score | Three to five quick checks |
| Team quiz (Blue v Red) | Yes, when the tutor reveals | Energy, competition, applying to cases |
| Buzzer | The tutor judges | Fast recall, fun |
| Tap the photo (spot the hazard, spot the difference) | Yes: "you found 3 of 4" | Looking closely at a real scene. The big screen reveals in two steps: first a heat map of where the class tapped (talk about it), then the real spots with how many found each |
| Word cloud | No | One or two words from everyone; "the one change that matters most". The words stay hidden, with only the count showing, until the tutor reveals the cloud, so nobody copies the first few |
| Message wall | No | A sentence or two: reasons, a message, a plan |
| Drawing | No | Marking up a picture, a quick sketch (tablets, not small phones) |
| Drag and drop (match or sort) | Yes, at once, card by card | Words to meanings, problems to fixes, sorting into groups; the tutor shows the answers |
| Put in order | Yes: "4 of 6 in the right place" | A method, a dialogue, what to do first; only where the order has a reason |
| Closest answer wins | At the reveal | A number guess to open a topic or test a feel for size |
| Pairs | Yes, as the pairs are found | New words with pictures, key terms and meanings (low-stakes memory) |
| Anagrams | Yes, as each word is solved | Key words and spelling |
| Our own activity pages | Yes, built in | Sorting, ordering, matching, simulations; the tutor sees who has finished |
| Wheel | Not a question | Choosing who explains, or which case a group takes. The tutor spins it on the big screen |

The solo games (drag and drop: match, sort, fill in the blanks and label the photo; put in order, closest answer, pairs, anagrams) are thinking tasks that are not quizzes: each learner plays alone on their own device with the same definition the big screen has, so they work on tablets and phones as they do on the room's touch screens. Each is its own step, and a match and a sort count as different activities.

## Checking a lesson against the list

Play it once on a phone as a learner, with the Host open on a second screen, and ask at each step: what am I doing, do I find out if I was right, and have I just done this same thing? And on the Host: does the big screen show what the class sent, and is the reveal a moment worth stopping for?

Worked example: `docs/lessons/pws1-safeguarding-jigsaw.sql` and its notes in `docs/lessons/WWW.md`.
