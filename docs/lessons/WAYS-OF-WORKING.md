# Good ways of working

What we have learned makes a lesson work well in the Immersive Learning Room.
Each point came from building or running a real lesson. The story behind it is
in [WWW.md](WWW.md). Add to this whenever something proves itself.

The room is about new approaches to delivery and learning. A lesson here is as
much for the member of staff running it as for the learners in it.

## Before building: the brief

Get these agreed first. Building without them is what produced a quiz chain.

- **Length, level and a typical group size.**
- **What learners already know.**
- **The one idea the session is about.** If you cannot say it in a sentence, the session does not know what it is about yet.
- **The learning objectives, chosen by the person who asked for the lesson.** Offer a set to pick from.
- **What learners will make or do by the end** that proves the last objective.
- **Whiteboard tables: ask, every time.** "Do you want learners writing on the whiteboard tables in this lesson?" Never assume yes or no. The answer decides whether the table tasks below are written on the tables, done another way, or left out.
- **Printing: ask, every time.** "Do you want printed packs, or nothing printed?" A lesson built around envelopes is no use to someone who is not printing today.
- **Any other kit in the room:** pens, paper, anything else.
- **What must be kept** from any source material, and what can go.
- **What feedback should be collected** from learners along the way.

## The standard every lesson must meet

- **One thread.** Every clip, slide and task serves the one idea. If a video does not, drop it, however good it is.
- **Objectives climb Bloom's taxonomy,** with at least one at analyse or above. Identify, explain, analyse, create is a good ladder.
- **LEAD, properly.** Launch is a hook that opens a question. Establish builds understanding. Apply uses the new learning. Demonstrate is learners proving it, with a product tested against criteria, not a recall quiz.
- **At least two table tasks,** and at least a third of the time spent at the tables.
- **Everyone has a job.** Two touch screens cannot occupy a whole class. Table tasks can.
- **No activity twice in a row.** Mix watching, moving, writing, tapping, talking, making and judging.
- **Mix the question types.** True or false for pace. Best answer, where two options look right, for debate. Odd one out. Never two rounds of the same shape.
- **Do it before being told.** Learners predict, act out or attempt the task first, then see the explanation.
- **A stretch on every table task** for the groups who finish first or are working at a higher level.
- **Close the loop.** The question opened in Launch is answered in the last step.
- **Inclusive by design.** Pictures, names and examples reflect the college's learners, and nobody is left out by an activity that assumes money, a device, or a home set-up. See "Slides" for pictures.
- **Make personal topics a "dream" version.** For my home, my area or my family, ask about a dream home or a dream street. Everyone can join in, nobody has to describe a home or address they would rather keep private, and the answers are more fun.
- **A movement plan.** The whole class changes place as few times as possible, and every move is worth it. See "Where are the learners?" below.

## The design question

Ask this for every idea in the lesson:

> What tools have I got, and what is the most exciting way to get this across?

The tools: video, Canva slide, picture, vote, word cloud, shared board, question
round, buzzer quiz, whiteboard with send to big screen, wheel spinner, countdown,
rotation timer, hotspot picture, printed packs on the tables, Canva code activity.

## Where are the learners?

Learners are standing, at the tables or at the touch screens. Every step happens
somewhere, and getting sixteen people from one place to the other costs a minute
and breaks concentration. So plan the room, not only the content.

- **Write down where learners are for every step** before building. If the answer keeps changing, the order is wrong.
- **Ask of every move: is it worth it?** Walking the whole class to the touch screens for one vote or three taps is not.
- **Group the screen steps together.** One trip to the touch screens should cover several things: questions, a vote, a word cloud, the whiteboard. Then one trip back.
- **Aim for two whole-class moves in 45 minutes.** Tables, then screens, then tables.
- **Send a runner, not the room.** When only one answer per table is needed, one person goes to the screen.
- **Do quick checks where they stand.** Hands up, thumbs, or writing T or F on the table costs nothing. Save the touch screens for things worth saving or showing.
- **Slides and videos need no move.** Everyone can see the big screen from anywhere.
- **Tell the tutor.** Each step's note starts with where learners are, and says clearly when they move.

## Building a lesson end to end

What a finished build contains, so nothing is left for the next person. Each of
these was in the Us vs AI and Phantom of the Opera builds.

1. **The brief, agreed in chat first** (see "Before building"). Offer objectives to pick from. If Clark drops one, build to what was chosen and say what the lesson does not reach.
2. **`docs/lessons/<slug>.sql`.** Make it with a small script, not by hand: single quotes in the JSON are easy to break. Check every step against `contentSchema` in `src/lib/sessionSchema.ts` before saving. Tutor notes (`teacher_says`, `watch_for`) for every step, with the technique named.
3. **The pictures and sound, uploaded to the app's media storage** at `lesson-media/lessons/<slug>/`, and the lesson pointing at them by their full storage address. Check each one loads before handing over. Keep a copy in `public/lessons/<slug>/`, with `printables.html` if there are packs: one page per activity, cut-out cards learners handle (no staff guide or answer sheet: the answers go in the tutor notes in the app). **Shrink every picture first, by the same rules as the app's own uploads** (`PICTURE_RULES` in `src/lib/pictures.ts`): big screen only, longest side 1920 px at JPEG quality 0.8; anything a tablet, phone or touch screen shows, 1280 px at 0.75, because each of 40 devices downloads its own copy. A picture used on both sides at one address (a tap-the-photo step keys its results by the address) gets the learner size. Aim for under 150 KB on the learner side, and give each version a new file name: storage will not replace a file.
4. **Photos on the slides we write.** The photo search (Pexels, Pixabay, Openverse) runs only in the app, so a lesson built as SQL has none unless it asks. Put `"image_search": "three to six plain words"` on the big-screen cover and on a few picture-and-words or question slides (statement, steps and compare slides take no picture; on tablet lessons, big screen only). After running the SQL, open the lesson in the designer and press **Find photos**. Running the SQL again puts the requests back, so press it again.
5. **A WWW entry** in [WWW.md](WWW.md), "in the build" filled in, "in the room" blank.
6. **Commit and push** to the connected branch, additive only (see AGENTS.md).
7. **Tell Clark what to do:** run the SQL, press Find photos, push, print the packs, watch the clips.

## Escape-room lessons

The app has no locked doors, but it can feel like one.

- **The envelopes are the locks.** Each printed puzzle gives a code word. The last task only works with all of them, and one runner per table types the answer to a shared board. The tutor is the lock for anything else.
- **Each puzzle needs a different skill,** so it is not the same task three times. Phantom: tell an order from a fact, sequence orders, follow place words on a map.
- **Add a trap on purpose.** A decoy card, or "do not say FIVE" in the last note, makes learners read, not skim.
- **Clips do jobs:** a trailer as the hook on all screens, music to cover the walk to the touch screens, a big moment as the finale.
- **Cinematic on a budget.** Canva AI for about five picture slides in one style (parchment, candlelight, black and gold), real YouTube clips for video, never AI video. Say what the room should feel like in the brief, and ask for the exact words so there is no garbled text.
- **Entry level reading:** every card is two short sentences at most, one order per line, order words first (First, Next, Then, Finally), three options at most on any question.
- **Check the clips yourself.** Links found by search are not proof they play or cut well. Set `&end=` and `&start=` after watching.

## Table tasks

Only if the brief said yes to the whiteboard tables. Printed packs only if it said yes to printing.

- **Learners stand at the whiteboard tables and write on the table,** around the printed sheet. Nothing is written on the paper, so packs can be reused.
- **Print one pack per table, in an envelope,** opened on cue. Design it so it works with any number of tables.
- **Make the printouts feel like something:** a case file with evidence, cards to sort, a role card. Not a worksheet.
- **Print learning, not admin.** Clark, December 2026: a staff guide, answer sheet and scorecard were "rubbish" as printables. Print things learners do with their hands: a diamond nine to rank, cards to sort into groups, strips to put in order (with decoys to bin), plus a card to take away.
- **Give the tutor an answer sheet** as page one of the pack.
- **Use the rotation timer for two rounds:** do the task, then move and check or challenge another table's work.
- **Put the brief and the success criteria on the big screen** while tables work.
- **Say "paper" on the slide.** A table-task slide whose words say "on your card", "worksheet", "write" or "sort the cards" gets a big "On paper" banner on every screen; one that says "talk to your partner", "discuss" or "in your group" gets "Talk it through". Without those words the app cannot tell, and learners on tablets wait for their screen to do something.
- **No photos of tables' work.** Tablets do not photograph paper work for the big screen (built and taken out on 9 Dec 2026: a camera on a table catches faces and names). Share table work by talk, a gallery walk or the rotation timer.
- **Keep a picture on screen during a table task** by leaving the slide up and starting a timer over it from the remote (Timer, Add Timer). The rotation timer hides the slide, so use it only when the task does not need a picture.
- **A lesson can run with no printing.** Have the tutor write the model on the board, since a slide disappears when the timer starts, and swap picture cards for "draw it, your table says it".
- **Tutors value the independent time.** Feedback from Shamim's tutor (November 2026): the best parts are when learners work on their own at the tables. In a two-hour session plan two table tasks of about 20 minutes each.
- **Put support on the touch screens during a long table task:** a picture dictionary, a word bank or the model. Learners walk over to look something up while the timer runs on the big screen.
- **Capture the product at the end** on a shared board, so there is evidence of the learning.

## Slides

- **Make real slides in Canva** for the teaching points, so the lesson does not look like an app.
- **Brief Canva's AI precisely:** who it is for, that it is read from across a room, very few words, the exact wording per slide, the style wanted and the style to avoid, what each picture must show, and who should be in it.
- **Export the slides as pictures** and add them as picture slides. An embedded Canva loads slowly and shows Canva's own toolbar.
- **Make the people in the pictures look like the people in the room.** Across a deck, show a real mix: women and men, different ethnicities, visible faith dress such as a hijab or turban, disabled people, and a range of ages and body types. AI picture tools default to the same face again and again, so ask for the mix in the brief, slide by slide. Do not leave it to chance.
- **Avoid stereotypes in who does what.** Vary who is shown as the expert, the one using the technology, the one in charge. Show disabled people as ordinary participants, not as the subject of the picture.
- **Review the finished deck as a set,** not slide by slide. Count who appears. If one group dominates or is missing, regenerate before it goes in a lesson.
- **For a picture prompt, ask Canva for a photo with no words at all** and put any words on in the lesson. Nothing to garble, and the teacher's own slides stay theirs.
- **Check every stock photo by eye, including any writing in it.** A search for "shower" returned a man showering, "television" a screen showing a foreign-language headline about selling drugs, "doctor's surgery" an operating theatre.
- **Check every AI picture for garbled words.** They are common. Fix them, or use them as a teaching point if the lesson is about AI.
- **Keep on-screen text short.** The detail belongs in what the tutor says.

## Videos

Nobody should be a passenger during a video. Decide which of two ways it is being used.

- **Full focus: the video on all three screens.** Use this when the clip is the event and you want every eye on it, wherever learners are standing.
- **Watching task: the video on the big screen, questions on the touch screens.** Use this when you want learners thinking while they watch. Give two or three real questions, in large text, not one line in small print.
- **Set the questions before the clip starts.** The tutor says them out loud first, so learners know what to look for from the first second.
- **Get learners writing while they watch** when they are at the tables: answers go on the table as the clip plays.
- **The next step opens the floor to those same questions.** A talk slide carrying the questions they just answered, never straight into a quiz, and never a new question they were not watching for.
- **Choose by where learners are.** At the tables, a writing task works. At the touch screens, questions on the touch screens work. If they cannot see the touch screens from where they stand, put the task in what the tutor says.
- **The lesson moves on by itself when a video ends,** so the step after it must be the one you want next.
- **Videos start conversations.** Use them to open a debate or to bust a myth, not to deliver facts a slide could give.
- **Trim a long video to the part that matters.** Add `&end=460` to a YouTube link to stop it at 7 minutes 40 seconds.
- **Use a video file for anything that must loop.** A Canva video cannot loop or start itself as an embed. Download it as an MP4 and add it as "Video file (loops)".
- **Check every link is a different video** before building around them.
- **One video can do two jobs.** Split it with `&end=` on one step and `&start=` on a later one. A clip's own practice section makes a good race at the tables, with the tutor pausing it.
- **Read the transcript before building.** If YouTube's transcript panel will not load, the captions the player fetched can be read from the browser. Read silent sections from still frames.

## Listening

- **Use "Audio (listening)" for a sound file.** It plays on the big screen only, with Play, Pause and Play again. It does not move the lesson on, because a class needs more than one listen.
- **Audio never starts by itself.** An activity always needs explaining first, so the tutor sets the task and then presses Play.
- **Give each listen a narrower job:** just listen, then listen for names, then write the numbers.
- **Put the task on the touch screens** in large text while the sound plays.
- **Listen to the track yourself and note the answers.** The lesson cannot hear it for you.
- **Sound files go in the media storage** next to the slides (`lesson-media/lessons/<slug>/`), or are uploaded in the designer.

## Hotspots and drawing on a picture

- **Hotspot: tap to find.** Learners tap an object on a photo and a green ring and its name appear. Each touch screen finds every hotspot for itself, and a wrong tap shows a cross. Good for naming things: "tap what you find in the living room", "tap only what we clean with".
- **Put circles where you can check them.** Lay circles on the photo before building and look at them. Keep them from overlapping, and keep the radius under the size of the object.
- **Use odd-ones-out among the targets.** A cupboard of nine with four cleaning things makes learners decide, not just tap.
- **Draw the circles onto the picture and look** before building: a quick script that rings each hotspot shows overlaps and misses at once.
- **Two hotspots must not use the same picture,** because the found state is shared by picture address.
- **Whiteboard over a picture.** Learners draw on top of a photo and send it to the big screen. Use it for matching (draw a line from a picture to its room), for "what is missing? draw it in", and for floor plans. Drawing counts as writing, so it works for Entry 1 and Pre-Entry.
- **Make the picture yourself when the lesson needs a shape the source does not have:** a floor plan, a matching board, a cupboard grid. It costs no Canva credits. Put words on in the lesson, big, with a dark bar and white text.
- **Tables as stations.** Write a different room name on each whiteboard table in marker, rotate the tables with the rotation timer, and have each group add to the last group's work in a different colour. Set the rounds to the number of tables.

## Pre-Entry lessons

- **Nobody should have to read to take part.** Model it, act it out, use fingers and gestures, and read every question and option aloud.
- **Show a personal picture to the whole deck's audience in mind.** A photo of someone in the shower is fine in a textbook and wrong on a big screen in this room. Use an object, not a person, for washing and dressing.
- **Give waiting learners something to say.** A queue at a touch screen is speaking practice: ask the person next to you.

## Pictures that always load

- **Never point a lesson at a file inside the app** (`/lessons/...`). It only exists after a publish, and five lessons in a row showed broken pictures because of it.
- **Upload to the media storage and use the full address.** It works the moment it is uploaded, on every screen, published or not.
- **Open one picture address in a browser** before handing the lesson over. If it does not load there, it will not load in the room.
- **[fix-picture-links.sql](fix-picture-links.sql)** repoints any lesson or session still using the old addresses. Safe to run again.

## Screens

- **Both touch screens show the same activity.** Half the class is standing at each one.
- **A Wordwall always goes on the touch screens, never the big screen.** It is an activity, so it belongs in learners' hands. The same goes for any embedded game learners tap. The big screen carries the instruction in a few large words.
- **Count a Wordwall as a trip to the touch screens** when planning where learners stand. Put it next to another screen step, or straight after an activity where learners are already on their feet.
- **Put the whiteboard on the big screen too,** or the drawings learners send have nowhere to appear.
- **The same goes for every answer activity:** a vote, single question, true or false, question round, word cloud or message wall on the touch screens or tablets should be on the big screen too, so it shows the live count and the reveal. If the big screen must show a slide instead, the tutor has to press "Show answers" on the slide bar, so say so in the tutor note.
- **Hotspot activities are set up once, on any screen.** The other two follow.
- **Give text slides a title** when the text needs context. It sits in a box at the top.

## Activities

- **Explain before it starts.** Nothing a learner has to do something with should begin on its own. Set the task, then start it.
- **Teach before you test.** A question should follow the slide or task that answers it.
- **Pick the tool for the job.** Word cloud for many short answers. Shared board when the exact wording matters. Vote for opinions. Question round for right answers. Buzzer for fast recall of things already taught.
- **Use the word cloud to act things out.** "Finish this sentence" shows how a chatbot works better than any slide.
- **Ask for real opinions as part of the lesson.** Votes, word clouds and shared boards save what learners say.
- **Write the reveal into the tutor note.** Word clouds, single questions, true or false and tap-the-photo gather out of sight until the tutor reveals them: the word cloud shows only how many words are in, true or false only the count, tap-the-photo first a heat map of where the class tapped and then the real spots. Say what to ask at that moment ("Why is that the biggest word?", "Why did so many of you look there?").
- **Ask the opening vote again at the end with exactly the same options, in the same order.** The big screen then shows "before → after" for each option by itself. The question's wording may change; the options may not.

## For the staff member

- **Name the technique in the tutor note** for each step: "predict before reveal", "best-answer question", "create, then test each other's work". The tutor leaves with approaches they can reuse.
- **Say what a good answer looks like,** not only what to say.

## Other people's material

- **Keep a teacher's slides recognisably theirs:** their order, their words, their pictures.
- **Find Wordwalls through Google, not Wordwall's own search.** Search Google for, say, "pre entry jobs wordwall": it finds far better matches. Open and play each one before using it, and check every item suits the level.
- **Describe every embedded page.** The lesson plan cannot see inside a Canva or a Wordwall, so write one line saying what it shows.
- **Paste the address, not the share snippet,** when embedding.
- **Tell the teacher what you changed,** even a corrected spelling.

## Before it is taught

- **Send the lesson card, not a long plan.** One page, with a button into the preview.
- **Click through the preview yourself.** It shows all three screens with the notes for each step, and needs no sign-in.
- **Print and cut the table packs.**
- **Watch every video to the end.**
- **Check anything that could have changed,** such as what an AI tool does today, or your course's rules.

## After it is taught

- **Fill in "WWW in the room"** for that lesson in [WWW.md](WWW.md) while it is fresh.
- **Bring what proved itself back to this page.**
