-- ─────────────────────────────────────────────────────────────
-- AI PREDICTS, IT DOESN'T THINK · 60 minutes · 23 steps · Level 2
-- One objective. Tiny AI (built into the app) trained live on the class, the sandwich
-- clip, draw-what-the-AI-drew whiteboards with real AI pictures, set a trap for AI.
-- Every screen says what to do at every step, for people new to the room.
-- No printing: learners write on the whiteboard tables.
-- Generated: edit the lesson in the Stage Designer afterwards, not here.
--
-- Run once in the SQL editor. Re-running inserts a second copy.
-- Each row is: big screen, then touch screens. null means the touch screens
-- show the same as the big screen.
-- The pictures are in the app's media storage (lesson-media/lessons/ai-predicts/).
-- ─────────────────────────────────────────────────────────────

with new_lesson as (
  insert into lessons (title, description, estimated_duration_mins, featured, ai_generated, generated_at, ai_notes)
  values (
    'AI Predicts, It Doesn''t Think',
    'Level 2, any course. One idea: AI predicts from patterns, it does not think. Tiny AI learns the class''s own sentences live, the sandwich clip, draw-what-the-AI-drew rounds with real AI picture reveals, a tap race and a circle-the-fakes whiteboard, then each table sets a trap for AI. Ends with learners'' views of AI. No printing needed.',
    60,
    false,
    true,
    now(),
    '{"rationale":"Rebuilt after a play-through: the Canva Code pieces were unreliable and the middle was too passive. One idea only: AI does not think, it predicts from the patterns it has learned. Launch: Tiny AI (built into the app) with a three-sentence pool, then the class types weekend sentences on the touch screens and Tiny AI learns them live and mixes their weekends into confident nonsense. Establish: the sandwich clip, the idea named, Tiny AI with a bigger pool. Apply: two ''draw what the AI drew'' rounds on the touch-screen whiteboards, each followed by the real AI picture; a tap race on four real AI mistakes; circling right and wrong in a café picture; then explaining two mistakes at the tables with a sentence frame. Demonstrate: each table sets a trap for AI and says why it will work, our own trap is revealed, then feedback on the touch screens. Every screen says what to do at every step, for staff and learners who are new to the room. Nothing is printed.","objectives":["Explain why AI gets things confidently wrong: it predicts from the patterns it has learned; it does not think."],"run_sheet":[{"slot_index":0,"teacher_says":"Welcome. This room has three places to work. The big screen always tells you what to do. You write on the tables with these pens. When the big screen says MOVE, you go to the touch screens. Stand at a table and pick up a pen.","watch_for":"Learners: arriving, then standing at the whiteboard tables. Press Next on the big screen to move through the lesson. Hand out pens. Groups of three to five per table. Technique: set the routines of the room before the content."},{"slot_index":1,"teacher_says":"First question. Is AI clever, or is it just guessing? Write CLEVER or GUESSING on your table, and one reason why. Thirty seconds.","watch_for":"Learners: at the tables, writing. Count the tables out loud: how many clever, how many guessing. Do not answer it. Leave it on the tables: the last step comes back to it. Technique: open a question and close it at the end."},{"slot_index":2,"teacher_says":"This is Tiny AI. It has only read three sentences: I like chips. I like my dog. My dog likes chips. I will start a sentence. Before I click, shout out the word you think it will pick next.","watch_for":"Learners: at the tables, facing the big screen. Tiny AI opens on the SMALL POOL. Press the starter I: the only possible next word, like, is at 100%. Ask the room to shout the next word before every click, then click the top bar. Press Start again, then My weekend was: it says it has never seen ''was'' and has nothing to predict. Ask: why can it only talk about chips and dogs? Answer: they are all it has ever read. Technique: predict, then watch the machine predict."},{"slot_index":3,"teacher_says":"Everyone up. Half of you to each touch screen. We are going to train our own AI, and you are what it reads. Type one sentence about your weekend, start it with I or My, and press Post. Everybody does one, so take turns.","watch_for":"Learners: MOVE to the touch screens, half the class at each, taking turns to type. The sentences fill the big screen as they are posted. Push for one each: the more sentences, the better the next step. Short, ordinary sentences work best (''I went to the shops with my mum''). Technique: learners become the training data."},{"slot_index":4,"teacher_says":"Tiny AI has just read your sentences, and nothing else. Let''s see what it has learned. Shout what you think comes next. Does it sound like you? Has it been anywhere at the weekend?","watch_for":"Learners: at the touch screens, facing the big screen. Tiny AI opens on OUR CLASS and says how many sentences it has learned; late posts are picked up every few seconds. The starters are the class''s own openings. Press one, then Auto reply, three or four times. It will mix two people''s weekends into one sentence (''I went to the gym with my nan''s birthday''). Ask: whose weekend is that? Nobody''s: it has joined words that came next to each other in your sentences. It sounds like you, and it is not true. If it says it has learned nothing, press Next and come back: check the posts are on the big screen in the previous step. Technique: the wow moment: the machine copies the room."},{"slot_index":5,"teacher_says":"Back to your tables. A real person asks ChatGPT how to make a sandwich and follows it exactly. Watch for three things, and write as you go.","watch_for":"Learners: MOVE back to the tables. Read the three questions aloud before pressing Next. Technique: set the watching task before the clip."},{"slot_index":6,"teacher_says":"Watch, and write on your table as you go.","watch_for":"Learners: at the tables, writing while they watch. The video plays on the big screen with sound, and the lesson moves on by itself when it ends. Technique: a watching task with a written output."},{"slot_index":7,"teacher_says":"What was it asked to do? What did it do? And the big one: whose mistake was it, the AI''s or the person giving the instruction?","watch_for":"Learners: at the tables. Take the first two quickly, then let the room argue the third. Do NOT settle it: say ''we come back to this at the end''. Technique: discuss the questions set before the clip."},{"slot_index":8,"teacher_says":"A chatbot does exactly what our Tiny AI did. It looks at the words so far and picks the most likely next word. Then the next. Then the next. The cat sat on the... mat. You all knew it, because you have heard it hundreds of times. A real chatbot has read more than you could read in thousands of lifetimes. Same trick, a much bigger pool.","watch_for":"Learners: at the tables. Ask the room ''The cat sat on the...'' before you say it: they will shout ''mat''. That is prediction from patterns. Technique: name the idea after learners have done it."},{"slot_index":9,"teacher_says":"Now Tiny AI has read thirty sentences. Same starter as before: My weekend was. Shout the next word before I click. Is it cleverer now?","watch_for":"Learners: at the tables, facing the big screen. Tiny AI opens on the BIG POOL (30 sentences). Press My weekend was: now it has an answer. Press Auto reply and let it run: ''My weekend was boring because I went to the weekend.'' Pause on that: it sounds confident and fluent, and it is nonsense. Point: more reading gives better guesses, but they are still guesses. That is how a real chatbot can be confidently wrong. Technique: the same test with one thing changed."},{"slot_index":10,"teacher_says":"Picture AIs work the same way: they predict the most likely picture. Everyone up, half to each touch screen. We asked an AI for a clock showing twenty to seven. Don''t draw the right time: draw what you think the AI drew. Then press Send to big screen.","watch_for":"Learners: MOVE to the touch screens. Each screen shows a blank clock; learners draw with a finger and press ''Send to big screen''. Both drawings appear side by side on the big screen. Ask each screen why they drew what they drew. Technique: predict the machine''s prediction."},{"slot_index":11,"teacher_says":"Here is what it really drew. Three hands, all bunched up near the seven and eight. It knows what a kitchen clock LOOKS like. It has no idea how a clock WORKS. Which screen was closer?","watch_for":"Learners: at the touch screens, looking at the big screen. This picture was really made by an AI picture tool for this lesson (December 2026), from the exact request ''twenty to seven''. Give the screen that was closer a cheer. Technique: the reveal."},{"slot_index":12,"teacher_says":"Round two. We asked for someone writing a shopping list with their LEFT hand. Which hand did the AI put the pen in? Draw the pen, then send it.","watch_for":"Learners: at the touch screens. The screen shows a table from the writer''s view, with a LEFT and a RIGHT hand. Most screens will guess right-handed by now: ask why. Technique: predict the machine''s prediction, round 2."},{"slot_index":13,"teacher_says":"Right hand. We said LEFT, in capitals. But nearly every photo of someone writing shows a right hand, so that is the most likely picture. It did not ignore us. It predicted.","watch_for":"Learners: at the touch screens, looking at the big screen. Real result from the AI picture tool. Push the word ''predicted'', not ''ignored'' or ''forgot'': it never understood the request in the first place. Technique: name the cause."},{"slot_index":14,"teacher_says":"Now a race. We asked for a classroom with a clock at half past three, a left-handed student and a glass of water full to the brim. Tap everything it got wrong. There are four. Which screen finds all four first? Careful: a wrong tap shows a red cross.","watch_for":"Learners: at the touch screens. A correct tap circles the mistake; a wrong tap shows a red cross. Each touch screen plays on its own, and the big screen shows Screen 1 against Screen 2, out of 4. The four: the clock says about half past ten; the pen is in her right hand; the glass is about three-quarters full; the notebook writing is scribble. Trap: WEDNESDAY on the board is spelled right. Press Reveal all on the big screen when they stall. Technique: spot the pattern in someone else''s mistakes."},{"slot_index":15,"teacher_says":"Harder one. We asked for six things in a café. Circle what it got wrong, tick what it got right, then send it. Then we compare the two screens.","watch_for":"Learners: at the touch screens, drawing on the café picture. The list of six requests is under the picture. WRONG: the clock (about ten past ten, the time most clocks in adverts show, not quarter past two); she pours with her RIGHT hand; the juice is about two-thirds full. RIGHT: the menu prices, the tattoos on both arms, the two customers and the baby. Point: it gets the common things right and the unusual details wrong. Then say clearly: back to your tables. Technique: transfer to a new picture, with things right as well as wrong."},{"slot_index":16,"teacher_says":"Back to your tables. Pick two of the AI''s mistakes, from the pictures or from Tiny AI. For each, write: We asked for... It gave us... because most of what it learned from shows... Four minutes.","watch_for":"Learners: MOVE back to the tables. The sentence frame stays on the big screen and a 4 minute timer counts down in its corner; it does not move the lesson on, so press Next when tables are done. Good answer: ''We asked for a left-handed writer. It gave us a right-handed one, because most of what it learned from shows right-handed people.'' Stretch: who could this be unfair to? Hear two tables. Technique: explain cause and effect with a frame: this is the objective."},{"slot_index":17,"teacher_says":"Back to the sandwich. Whose mistake was it? The AI did not know what a sandwich is. It predicted the most likely meaning of the words. A clearer instruction gives it less to guess.","watch_for":"Learners: at the tables. Let two tables answer using today''s words: predict, pattern, learned from. Both answers are partly right: the AI guessed, and the instruction left room to guess. Technique: answer the question opened at the start of Establish."},{"slot_index":18,"teacher_says":"Your turn to set a trap. Think of a picture an AI will probably get wrong. Write what you would ask for, what it will give you, and why. Four minutes, then each table reads out its best.","watch_for":"Learners: at the tables, writing. Push for the ''because'': that is the objective. Ideas if a table is stuck: a left-handed guitarist, a wine glass full to the very top, a clock at 4:50, a person with six fingers on purpose, an old man with no wrinkles. Hear one line per table when the timer ends. Technique: create a test that shows understanding."},{"slot_index":19,"teacher_says":"We set one too. We asked for a left-handed guitarist, and said which hand goes where. It gave us a right-handed one. Which of your traps do you think would work? Thumbs up if yours would.","watch_for":"Learners: at the tables. Real result from the AI picture tool (December 2026). Tutors can try the best table''s trap in any AI picture tool after the lesson and show the class next time. Then say clearly: everyone to the touch screens. Technique: confirm the prediction with evidence."},{"slot_index":20,"teacher_says":"Everyone to the touch screens. Each person taps an answer: has today changed how much you trust what AI tells you?","watch_for":"Learners: MOVE to the touch screens, half the class at each. Each person taps once. The results build on the big screen and are saved. Technique: real opinions, recorded."},{"slot_index":21,"teacher_says":"Last one. Finish the sentence: AI is... One or two words each.","watch_for":"Learners: at the touch screens, taking turns to type. The cloud builds on the big screen and is saved. Read the biggest words aloud. Technique: a one-word exit reflection."},{"slot_index":22,"teacher_says":"Back to the first question. Clever, or guessing? It is guessing, very well, from a huge pool. It is not thinking. So you check what it gives you. If you have a minute, try the quiz on the touch screens: can you tell an artist''s picture from an AI one?","watch_for":"Learners: at the touch screens. Look back at CLEVER or GUESSING on the tables: how many would change their answer now? The touch screens show a 12-picture Wordwall quiz (artist or AI?) for anyone who stays on. Technique: close the loop."}],"verify_before_teaching":["Tiny AI (steps 3, 5 and 10) is built into the app at /tiny-ai/ and only appears once the app is published. Play it once before teaching.","Step 5 (OUR CLASS) learns from the sentences posted in step 4 of the same session. If nobody posts, it says it has learned nothing yet.","Watch the sandwich clip (step 7) before teaching. It moves on by itself when it ends.","Every AI picture (steps 12, 14, 15, 16 and 20) was really made by an AI picture tool for this lesson in November and December 2026, so the mistakes are real. Results change as the tools improve.","Nothing is printed. Learners write on the whiteboard tables, and draw on the touch-screen whiteboards at steps 11, 13 and 16.","The class moves five times, each announced on the big screen with MOVE: to the touch screens at 4, tables at 6, touch screens at 11, tables at 17, touch screens at 21.","Steps 17 and 19 start a timer in the corner of the big screen. It does not move the lesson on: press Next when the tables are done.","The last step puts a Wordwall quiz (artist or AI?) on the touch screens for anyone who stays on."],"safety_note":null,"media_requests":[],"brief":{"topic":"AI predicts, it doesn''t think","level":"Level 2","department":"Science and Digital","three_screens":true}}'::jsonb
  )
  returning id
)
insert into slots (
  lesson_id, session_id, order_index, name, lead_phase,
  duration_mins, end_behaviour, pause_before_advance, screen_delay_secs,
  host_content, screen1_content, screen2_content
)
select
  nl.id, null, v.order_index, v.name, v.lead_phase,
  v.duration_mins, v.end_behaviour, false, 0,
  v.host::jsonb, coalesce(v.touch, v.host)::jsonb, coalesce(v.touch, v.host)::jsonb
from new_lesson nl, (values
  -- 1 · How this room works (2 min)
  (0, 'How this room works', 'Launch', 2, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"steps","kicker":"Welcome to the Immersive Room","title":"Three places to work","points":["Big screen: watch here. It always tells you what to do next.","Tables: you write ON them with the pens.","Touch screens: go to them only when the big screen says MOVE."],"chip":"NOW: stand at a table and pick up a pen"}',
    '{"type":"text_slide","title":"Not yet!","text":"Stand at a table\nand pick up a pen.\n\nThe big screen will say\nMOVE when it is time\nto come here.","size":"lg"}'),

  -- 2 · Is AI clever, or just guessing? (1 min)
  (1, 'Is AI clever, or just guessing?', 'Launch', 1, 'screen1_continue',
    '{"type":"designed_slide","look":"clean","layout":"question","kicker":"First question","title":"Is AI clever, or is it just guessing?","text":"Write CLEVER or GUESSING on your table, and one reason.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/students.jpg"}',
    '{"type":"text_slide","title":"On your table","text":"Write:\nCLEVER or GUESSING\n\nand one reason.","size":"lg"}'),

  -- 3 · Tiny AI: the small pool (3 min)
  (2, 'Tiny AI: the small pool', 'Launch', 3, 'screen1_continue',
    '{"type":"embed","url":"/tiny-ai/index.html","description":"Tiny AI, built into the app: a next-word predictor. SMALL pool = 3 sentences, BIG pool = 30 sentences, OUR CLASS = the sentences learners typed on the touch screens in this session (it learns them live). Opens on the SMALL pool. The tutor clicks a starter, then clicks a word bar or presses Auto reply."}',
    '{"type":"text_slide","title":"Shout it out!","text":"What word\ncomes next?\n\nWatch the big screen.","size":"lg"}'),

  -- 4 · MOVE: train an AI on you (3 min)
  (3, 'MOVE: train an AI on you', 'Launch', 3, 'screen1_continue',
    '{"type":"padlet","title":"We are training an AI on YOU","question":"MOVE: half of you to each touch screen.\nType one sentence about your weekend.\nStart with I or My, then press Post. Everyone posts one."}',
    null),

  -- 5 · We trained an AI on you (4 min)
  (4, 'We trained an AI on you', 'Launch', 4, 'screen1_continue',
    '{"type":"embed","url":"/tiny-ai/index.html?pool=class","description":"Tiny AI, built into the app: a next-word predictor. SMALL pool = 3 sentences, BIG pool = 30 sentences, OUR CLASS = the sentences learners typed on the touch screens in this session (it learns them live). Opens on the CLASS pool. The tutor clicks a starter, then clicks a word bar or presses Auto reply."}',
    '{"type":"text_slide","title":"Look at the big screen","text":"Tiny AI has just read\nYOUR sentences.\n\nShout out what you\nthink it will say next.","size":"lg"}'),

  -- 6 · MOVE: back to tables, watch for (1 min)
  (5, 'MOVE: back to tables, watch for', 'Establish', 1, 'screen1_continue',
    '{"type":"text_slide","title":"MOVE: back to your table","text":"Watch for:\n1  What was the AI asked to do?\n2  What did it do instead?\n3  Whose mistake was it?","size":"md"}',
    '{"type":"text_slide","title":"Back to your table","text":"Go back to your table.\nWatch the big screen.","size":"lg"}'),

  -- 7 · Video: Me vs ChatGPT (3 min)
  (6, 'Video: Me vs ChatGPT', 'Establish', 3, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=83cDUAJnyR4"}',
    '{"type":"text_slide","title":"Watch for","text":"1  What was it asked to do?\n2  What did it do instead?\n3  Whose mistake was it?","size":"md"}'),

  -- 8 · Who got it wrong? (2 min)
  (7, 'Who got it wrong?', 'Establish', 2, 'screen1_continue',
    '{"type":"text_slide","title":"Talk at your table","text":"1  What was it asked to do?\n2  What did it do instead?\n3  Whose mistake was it:\n   the AI''s, or the instruction''s?","size":"md"}',
    '{"type":"text_slide","title":"Not now","text":"Stay at your table.\nWatch the big screen.","size":"lg"}'),

  -- 9 · It predicts the next word (2 min)
  (8, 'It predicts the next word', 'Establish', 2, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/us-vs-ai/slide-04.jpg","file_name":"slide-04.jpg"}',
    '{"type":"text_slide","title":"Not now","text":"Stay at your table.\nWatch the big screen.","size":"lg"}'),

  -- 10 · Tiny AI: the big pool (4 min)
  (9, 'Tiny AI: the big pool', 'Establish', 4, 'screen1_continue',
    '{"type":"embed","url":"/tiny-ai/index.html?pool=big","description":"Tiny AI, built into the app: a next-word predictor. SMALL pool = 3 sentences, BIG pool = 30 sentences, OUR CLASS = the sentences learners typed on the touch screens in this session (it learns them live). Opens on the BIG pool. The tutor clicks a starter, then clicks a word bar or presses Auto reply."}',
    '{"type":"text_slide","title":"Shout it out!","text":"What word\ncomes next?\n\nWatch the big screen.","size":"lg"}'),

  -- 11 · MOVE: draw what the AI drew (clock) (3 min)
  (10, 'MOVE: draw what the AI drew (clock)', 'Apply', 3, 'screen1_continue',
    '{"type":"whiteboard","title":"MOVE: half of you to each touch screen. Draw the clock hands you think the AI drew, then press Send to big screen."}',
    '{"type":"whiteboard","title":"Draw the hands you think the AI drew","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/draw-the-clock.png","file_name":"draw-the-clock.png"}'),

  -- 12 · Reveal: the clock (1 min)
  (11, 'Reveal: the clock', 'Apply', 1, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"split","kicker":"We asked for: twenty to seven","title":"It drew THREE hands, and no real time","text":"It knows what a kitchen clock looks like. It does not know how a clock works.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/trap-clock.jpg"}',
    '{"type":"text_slide","title":"Look at the big screen","text":"The answer is\non the big screen.","size":"lg"}'),

  -- 13 · Draw what the AI drew (left hand) (2 min)
  (12, 'Draw what the AI drew (left hand)', 'Apply', 2, 'screen1_continue',
    '{"type":"whiteboard","title":"Round 2: draw the pen in the hand you think the AI used. Then press Send to big screen."}',
    '{"type":"whiteboard","title":"Draw the pen in the hand you think the AI used","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/draw-the-writer.png","file_name":"draw-the-writer.png"}'),

  -- 14 · Reveal: the left hand (1 min)
  (13, 'Reveal: the left hand', 'Apply', 1, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"split","kicker":"We asked for: writing with the LEFT hand","title":"It used the RIGHT hand","text":"Nearly every photo of writing it learned from shows a right hand. So that is what it predicts.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/trap-writing.jpg"}',
    '{"type":"text_slide","title":"Look at the big screen","text":"The answer is\non the big screen.","size":"lg"}'),

  -- 15 · Race: catch the AI's guesses (5 min)
  (14, 'Race: catch the AI''s guesses', 'Apply', 5, 'screen1_continue',
    '{"type":"hazard_hotspots","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/classroom.jpg","title":"Asked: 3:30 · LEFT hand · full glass","hotspots":[{"id":"clock","x":90.7,"y":10,"r":7,"label":"Clock says 10:30"},{"id":"hand","x":22.4,"y":75.9,"r":6,"label":"RIGHT hand"},{"id":"glass","x":68.9,"y":77.8,"r":6,"label":"Glass not full"},{"id":"writing","x":43.2,"y":85.2,"r":7,"label":"Scribble, not words"}]}',
    null),

  -- 16 · Circle the fakes: the café (4 min)
  (15, 'Circle the fakes: the café', 'Apply', 4, 'screen1_continue',
    '{"type":"whiteboard","title":"Circle what the AI got WRONG, tick what it got RIGHT. Then press Send to big screen."}',
    '{"type":"whiteboard","title":"Circle what it got WRONG. Tick what it got RIGHT.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/circle-the-cafe.png","file_name":"circle-the-cafe.png"}'),

  -- 17 · MOVE: why did it guess wrong? (5 min)
  (16, 'MOVE: why did it guess wrong?', 'Apply', 5, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"MOVE: back to your table","title":"Why did the AI guess wrong?","points":["Pick 2 of the AI''s mistakes","We asked for ...","It gave us ...","because most of what it learned from shows ..."],"chip":"Write it on your table. 4 minutes.","timer_secs":240}',
    '{"type":"text_slide","title":"Back to your table","text":"Pick 2 of the AI''s mistakes.\nFor each, write:\n\nWe asked for...\nIt gave us...\nbecause most of what it\nlearned from shows...","size":"md"}'),

  -- 18 · Back to the sandwich (2 min)
  (17, 'Back to the sandwich', 'Apply', 2, 'screen1_continue',
    '{"type":"text_slide","title":"Back to the sandwich","text":"Whose mistake was it?\n\nThe AI predicted the most likely\nmeaning of the words it was given.","size":"md"}',
    '{"type":"text_slide","title":"Not now","text":"Stay at your table.\nWatch the big screen.","size":"lg"}'),

  -- 19 · Set a trap for AI (5 min)
  (18, 'Set a trap for AI', 'Demonstrate', 5, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"Your challenge","title":"Set a trap for AI","points":["Think of a picture an AI will probably get WRONG","We ask for ___","It will give us ___","because most of what it learned from shows ___"],"chip":"Everyone writes one. Pick your table''s best. 4 minutes.","timer_secs":240}',
    '{"type":"text_slide","title":"On your table","text":"Set a trap for AI:\n\nWe ask for ___\nIt will give us ___\nbecause most of what it\nlearned from shows ___","size":"md"}'),

  -- 20 · Reveal: we set one too (2 min)
  (19, 'Reveal: we set one too', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"split","kicker":"Our trap: a LEFT-handed guitarist","title":"It played right-handed","text":"Almost every guitar photo it learned from shows a right-handed player. Would your trap have worked?","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/trap-guitar.jpg"}',
    '{"type":"text_slide","title":"Look at the big screen","text":"Did your trap\nwork like ours?","size":"lg"}'),

  -- 21 · MOVE: has today changed your mind? (2 min)
  (20, 'MOVE: has today changed your mind?', 'Demonstrate', 2, 'screen2_submit',
    '{"type":"voting","question":"Has today changed how much you trust AI''s answers?","options":["Yes, a lot","A bit","No","Not sure"]}',
    null),

  -- 22 · AI is... (2 min)
  (21, 'AI is...', 'Demonstrate', 2, 'screen2_submit',
    '{"type":"word_cloud","title":"AI is...","prompt":"Finish the sentence in one or two words: AI is...","max_words":2}',
    null),

  -- 23 · Clever, or guessing? (1 min)
  (22, 'Clever, or guessing?', 'Demonstrate', 1, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"statement","kicker":"Back to the first question","title":"AI is not thinking. It is predicting.","text":"It picks the most likely next word, or the most likely picture, from everything it has learned. So you check it.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-predicts/students.jpg"}',
    '{"type":"embed","url":"https://wordwall.net/embed/8b3f4cebc95e4e538886b5ae0a6a6087?themeId=1&ref=oembed","description":"Wordwall quiz ''Digital illustration or AI generated image?'': 12 pictures, tap digital illustration or AI generated. For anyone who stays on after the lesson."}')
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, touch);
