-- ─────────────────────────────────────────────────────────────
-- CUT IT IN HALF: INSTRUCTIONS AI CAN'T GET WRONG · 60 minutes · 18 steps · Level 2
-- Built from the 'Me vs ChatGPT' sandwich sketch. Core room features only.
-- Every screen says what to do at every step, for people new to the room.
-- No printing: learners write on the whiteboard tables.
-- Generated: edit the lesson in the Stage Designer afterwards, not here.
--
-- Run once in the SQL editor. Re-running inserts a second copy.
-- Each row is: big screen, Touch Screen 1, Touch Screen 2. null means "the same
-- as the screen before it".
-- The pictures are in the app's media storage (lesson-media/lessons/ai-cut-it-in-half/).
-- ─────────────────────────────────────────────────────────────

with new_lesson as (
  insert into lessons (title, description, estimated_duration_mins, featured, ai_generated, generated_at, ai_notes)
  values (
    'Cut It in Half: Instructions AI Can''t Get Wrong',
    'Level 2 IT. Built from the ''Me vs ChatGPT'' sandwich sketch: AI does what you say, not what you mean. Draw every way to cut a sandwich in half, list what an AI picture tool guessed from one line of prompt, then describe-and-draw with secret pictures, being the AI, and fixing the gaps. No printing needed.',
    60,
    false,
    true,
    now(),
    '{"rationale":"Rebuilt from the ''Me vs ChatGPT'' sketch, which is about instructions: the customer says ''cut it in half'', means one thing and never says it, and the worker (playing ChatGPT) fills the gap with a guess every time. Launch: the sketch, then each touch screen draws six different ways to cut a sandwich in half. Establish: each learner draws the picture they see from one line of prompt (''a person working at a desk''), then compares it with the real AI picture, see the same scene from a precise prompt, and learn three words (prompt, ambiguous, assumption). Apply: describe and draw: each team writes words-only instructions for a secret picture on its touch screen, the other team draws exactly what it says (being the AI), then the class draws from a modelled, specific instruction for a new picture and each team fixes its own. Demonstrate: ''Spot the gap'', a Screen 1 v Screen 2 Questions & Answers game on prompts and the guesses AI makes, then a word cloud. Core room features only. Every screen says what to do at every step, for people new to the room. Nothing is printed.","objectives":["Write an instruction an AI cannot get wrong: say exactly what you mean, because an AI fills every gap with its most likely guess."],"run_sheet":[{"slot_index":0,"teacher_says":"Welcome. This room has three places to work. The big screen always tells you what to do. You write on the tables with these pens. When the big screen says MOVE, you go to the touch screens. Stand at a table and pick up a pen.","watch_for":"Learners: arriving, then standing at the whiteboard tables, writing one thing they have asked an AI to do. Read two or three out: did it get it right? Press Next on the big screen to move through the lesson. Hand out pens. Groups of three to five per table, and an even number of tables if you can (the Apply phase pairs them up). Technique: set the routines of the room before the content."},{"slot_index":1,"teacher_says":"A comedy sketch, about a minute and a half. The worker is playing ChatGPT. Watch for three things.","watch_for":"Learners: at the tables. Read the three questions aloud before pressing Next. Technique: set the watching task before the clip."},{"slot_index":2,"teacher_says":"Watch.","watch_for":"Learners: at the tables, watching. The sketch (87 seconds): a customer asks ''can you cut it in half, please?''; the worker, playing ChatGPT, keeps cutting it a different way, politely and confidently (''I''m trying my best, man''); the customer gets angrier and reveals he is a secret shopper and fires him. The video moves the lesson on by itself when it ends. Technique: a short, funny hook with a question to answer."},{"slot_index":3,"teacher_says":"Everyone up, half of you to each touch screen. Six sandwiches. Cut each one in half, a DIFFERENT way each time. Then press Send to big screen. Which screen finds more ways?","watch_for":"Learners: MOVE to the touch screens and take turns drawing with a finger. Both screens'' drawings appear side by side on the big screen. Expect: straight down, straight across, both diagonals, then the clever ones (a wavy line, a circle in the middle, slicing it through the filling so the bread comes apart: the worker''s cut). Count the different ways on each screen. Every one of them is ''in half''. Then say clearly: back to your tables. Technique: experience the ambiguity before it is named."},{"slot_index":4,"teacher_says":"Back to your tables. So who got it wrong? The worker did everything he was asked. Every one of your cuts was ''in half''. The customer knew what he meant and never said it. On your table: what should he have said? One sentence, two minutes.","watch_for":"Learners: MOVE back to the tables, writing. Hear two or three. Good answers name the direction and where: ''Cut it corner to corner, from top left to bottom right, through both slices.'' Keep them on the tables: they come back in step 16. Technique: answer the video''s question, then turn it into a task."},{"slot_index":5,"teacher_says":"We typed one line into an AI picture tool: a person working at a desk. That''s all we gave it. Now you be the AI. Draw the picture you see, on your table. Everyone draws their own, and don''t look at anyone else''s yet. Stick people are fine. Three minutes.","watch_for":"Learners: at the tables, each drawing their own picture on the whiteboard table. Give no hints: what to include is exactly what they must decide for themselves. A 3 minute timer runs in the corner of the big screen; it does not move the lesson on. When it ends, before pressing Next: ''Now look at each other''s. How many different pictures on your table?'' Expect a mix: different people, a laptop or a computer, an office or a bedroom, day or night. Technique: learners make the assumptions themselves before seeing the AI''s."},{"slot_index":6,"teacher_says":"Here is what the AI drew. Tick everything in your own drawing that the AI chose too: a woman? a laptop? daytime? a plant? Count your ticks. Who got the most? And what did the AI choose that nobody drew? Now, everything you had to decide, so did the AI: who it is, how old, man or woman, what''s on the desk, what room, what time of day. None of that was in the prompt. You each guessed differently. The AI picked the most typical picture: the one that turns up most in what it learned from.","watch_for":"Learners: at the tables, comparing their drawings with the big screen. This picture was really made by an AI picture tool (Canva) from that exact line, in December 2026. What it decided: a young woman with dark hair in a bun, a dark jumper, a laptop (not a computer), a bright tidy room, daytime by a window, a plant, a white mug, a notebook and pen, a poster, a shelf of books. Ask for the highest tick count, then the things nobody drew. Build the list of gaps from their drawings (''who drew a man? a laptop? night time?''). Point: the most ticks go to whoever drew the most typical picture, because that is what the AI does. Ask: is that what YOU pictured? Whose picture did it leave out? Technique: test the drawings against the evidence."},{"slot_index":7,"teacher_says":"Then we filled the gaps. Older man, grey beard, glasses, green jumper, two screens, a messy desk, night, a yellow lamp, a red mug, rain on the window. Check it. Did it do what we said? The more you say, the less it has to guess.","watch_for":"Learners: at the tables, looking at the big screen. Also a real result from the same tool, December 2026. Go through the prompt one detail at a time and let the room check each one. If any detail is wrong, even better: it shows it still guesses when a request is unusual. Technique: the same task with the gaps filled."},{"slot_index":8,"teacher_says":"Three words that IT people use for this. A prompt is the instruction you give an AI. ''Cut it in half'' is ambiguous: it can mean more than one thing. And every gap gets filled with an assumption: the most common thing in what it has learned from. That''s why the person at the desk was young, with a laptop, in a tidy room. Now use them. On your table: circle three assumptions you made in your own drawing. Then write one ambiguous instruction you''ve actually been given, at work, at college or at home, and what went wrong. Three minutes.","watch_for":"Learners: at the tables, circling and writing. A 3 minute timer runs in the corner of the big screen; it does not move the lesson on. Hear two or three real ambiguous instructions (expect ''make it look professional'', ''just send it over'', ''tidy this up'', ''do it like last time''). For each, ask the room: what would you have to assume? Then: ''now you are going to be the AI.'' Technique: apply new words to their own drawing and their own life."},{"slot_index":9,"teacher_says":"Half of you to each touch screen. Each screen has a different secret picture. Don''t let the other team see yours. At the table nearest your screen, write an instruction to draw it. Words only: no drawing, no pointing. The other team is going to follow it exactly, like an AI. Four minutes.","watch_for":"Learners: MOVE to the touch screens, then write on the table nearest their screen. Touch Screen 1 and Touch Screen 2 show DIFFERENT pictures in this step. Keep the teams apart. A 4 minute timer runs in the corner of the big screen and does not move on by itself. Do not help yet: first drafts should leave gaps (size, colour, where, which way up, how many). Technique: write a prompt for someone who cannot ask questions."},{"slot_index":10,"teacher_says":"Swap. Go to the other team''s table and their touch screen. Read their instruction and draw exactly what it says, on the screen. You are the AI now: don''t ask, don''t help. Where it doesn''t say, you guess. Then press Send to big screen.","watch_for":"Learners: MOVE to the other team''s table and screen, then draw on the touch screen. The writers must stay silent. Both drawings appear on the big screen. Watch for learners making the ''most likely'' guess, just like the AI did (a circle drawn in the middle, a triangle pointing up). Technique: experience being the AI."},{"slot_index":11,"teacher_says":"Here are the real pictures, on the touch screen each one was drawn on, and your drawings are on the big screen. Compare them. Writers: which of your words caused a wrong guess? Drawers: where did you have to guess?","watch_for":"Learners: at the touch screens, comparing the real picture on the screen in front of them with the drawing of it on the big screen (the big screen shows the round 1 drawings again, labelled Screen 1 and Screen 2). Touch Screen 1 shows Screen 1''s real picture and Touch Screen 2 shows Screen 2''s. Usual gaps: size (''a circle'' but how big?), position (''top'' but left or right?), which way a triangle or arrow points, colours, how many dots. Technique: find the gaps from the evidence."},{"slot_index":12,"teacher_says":"Now a new picture that nobody has seen. Here is our instruction for it. Both screens: draw exactly what it says, nothing more, then press Send to big screen. Read it out loud as you go.","watch_for":"Learners: at the touch screens, drawing. Both screens show the same instruction and an empty box. Before they draw, read the instruction aloud and point out what makes it work: WHERE (top-right corner, exact middle, left half), HOW BIG (a quarter of the box, a third), WHICH WAY (pointing down), WHAT COLOUR, and ''nothing else'', which stops the AI adding things. Both drawings appear side by side on the big screen. Technique: model a good prompt, then test it."},{"slot_index":13,"teacher_says":"Here is the real picture, on your screen, and your drawings are on the big screen. How close? Both screens got nearly the same picture. Which words made that happen?","watch_for":"Learners: at the touch screens, comparing the real picture with both drawings on the big screen. Expect both drawings to be close to each other and to the real one. Ask for the words that did the work: ''top-right'', ''a quarter of the box'', ''pointing down'', ''nothing else''. Then say clearly: back to your own table. Technique: see a good prompt work."},{"slot_index":14,"teacher_says":"Back to your own table. Rewrite your round 1 instruction using what made ours work: where, how big, which way, what colour, and nothing else. Three minutes. Then swap tables and check the other team''s: could any word still mean two things?","watch_for":"Learners: MOVE back to their own table, rewriting. A 3 minute timer runs in the corner. When it ends, tables swap and hunt for any word that could still mean two things, then swap back. Technique: improve your own prompt against a model."},{"slot_index":15,"teacher_says":"Everyone to the touch screens: Screen 1 against Screen 2. Eight questions. Talk as a team, then tap ONE answer. Once both screens have answered, the big screen shows who got it right. Last one standing at the end wins.","watch_for":"Learners: MOVE to the touch screens, one team at each, deciding together and tapping one answer per question. The big screen reveals both answers once both screens have answered; press ''Next Question'' ON THE BIG SCREEN for each question, then ''Show final results''. After each reveal, ask the losing team why the right answer works (it names WHERE, HOW BIG, WHAT, or it explains the most likely guess). Question 4 opens a fair question: whose picture did the AI leave out? The last question is typed: ''guess'', ''assumption'' or ''prediction'' all count. Technique: a team quiz that checks the objective."},{"slot_index":16,"teacher_says":"Stay at the touch screens. Finish the sentence: next time I ask AI for something, I will... One or two words each.","watch_for":"Learners: at the touch screens, taking turns to type. The cloud builds on the big screen and is saved as feedback. Read the biggest words aloud. Technique: a one-line exit reflection."},{"slot_index":17,"teacher_says":"Remember the sandwich. AI does what you say, not what you mean. Every gap you leave, it fills with its most likely guess. So say exactly what you mean, and check what you get.","watch_for":"Learners: at the touch screens. Ask one learner to say the rule back in their own words. Technique: close with the one idea."}],"verify_before_teaching":["Watch the sketch (step 3) before teaching. It moves on by itself when it ends.","Steps 10 and 12 show a DIFFERENT picture on each touch screen. Keep the two teams apart in step 10 so they cannot see each other''s.","The Apply phase pairs the two touch-screen teams up: each team uses the table nearest its own screen. Decide which tables before the lesson.","Both desk pictures (steps 7 and 8) were really made by an AI picture tool (Canva) for this lesson in December 2026.","Nothing is printed. Learners write and draw on the whiteboard tables (step 6 is a drawing) and draw on the touch-screen whiteboards at steps 4, 11 and 13.","Steps 6, 9, 10, 15 and 16 start a timer in the corner of the big screen. It does not move the lesson on: press Next when the tables are done."],"safety_note":null,"media_requests":[],"brief":{"topic":"Writing instructions AI can''t get wrong","level":"Level 2","department":"IT","three_screens":true}}'::jsonb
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
  v.host::jsonb, coalesce(v.touch, v.host)::jsonb, coalesce(v.touch2, v.touch, v.host)::jsonb
from new_lesson nl, (values
  -- 1 · How this room works (2 min)
  (0, 'How this room works', 'Launch', 2, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"steps","kicker":"Welcome to the Immersive Room","title":"Three places to work","points":["Big screen: watch here. It always tells you what to do next.","Tables: you write ON them with the pens.","Touch screens: go to them only when the big screen says MOVE."],"chip":"NOW: stand at a table and pick up a pen"}',
    '{"type":"text_slide","title":"Pick up a pen","text":"Stand at a table.\n\nOn the table, write one thing\nyou''ve asked an AI to do.\nDid it get it right?","size":"lg"}',
    null),

  -- 2 · Watch for (1 min)
  (1, 'Watch for', 'Launch', 1, 'screen1_continue',
    '{"type":"text_slide","title":"Watch for","text":"1  What did the customer ask for?\n2  What did the worker do?\n3  Who got it wrong:\n   the worker, or the customer?","size":"md"}',
    '{"type":"text_slide","title":"Watch for","text":"1  What did the customer ask for?\n2  What did the worker do?\n3  Who got it wrong:\n   the worker, or the customer?","size":"md"}',
    null),

  -- 3 · Video: Me vs ChatGPT (2 min)
  (2, 'Video: Me vs ChatGPT', 'Launch', 2, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=83cDUAJnyR4"}',
    '{"type":"text_slide","title":"Watch for","text":"1  What did the customer ask for?\n2  What did the worker do?\n3  Who got it wrong?","size":"md"}',
    null),

  -- 4 · MOVE: every way to cut it in half (5 min)
  (3, 'MOVE: every way to cut it in half', 'Launch', 5, 'screen1_continue',
    '{"type":"whiteboard","title":"MOVE to a touch screen. Draw a DIFFERENT cut on each sandwich, then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/cut-it-in-half.png","file_name":"cut-it-in-half.png"}',
    null,
    null),

  -- 5 · MOVE: whose fault was it? (3 min)
  (4, 'MOVE: whose fault was it?', 'Establish', 3, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"statement","kicker":"MOVE: back to your table","title":"Every one of those cuts is ''in half''.","text":"The customer knew what he meant. He never said it. So the worker filled the gap with a guess. AI does exactly the same.","chip":"On your table: what should the customer have said? One sentence. 2 minutes."}',
    '{"type":"text_slide","title":"Back to your table","text":"On your table, write:\n\nWhat should the customer\nhave said?","size":"lg"}',
    null),

  -- 6 · Draw it: one line of prompt (4 min)
  (5, 'Draw it: one line of prompt', 'Establish', 4, 'screen1_continue',
    '{"type":"designed_slide","look":"clean","layout":"question","kicker":"We typed ONE line into an AI picture tool","title":"\"A person working at a desk.\"","text":"Draw the picture YOU see, on your table. Everyone draws their own. Don''t look at anyone else''s yet.","chip":"3 minutes. Then you see what the AI drew.","timer_secs":180}',
    '{"type":"text_slide","title":"On your table","text":"Draw the picture you see:\n\n\"A person working at\na desk.\"\n\nEveryone draws their own.","size":"lg"}',
    null),

  -- 7 · Reveal: what the AI drew (4 min)
  (6, 'Reveal: what the AI drew', 'Establish', 4, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/desk-vague.jpg","file_name":"desk-vague.jpg","title":"We typed: \"A person working at a desk.\"  Tick everything in your drawing that the AI chose too."}',
    '{"type":"text_slide","title":"Tick your drawing","text":"Tick everything in YOUR drawing\nthat the AI chose too.\n\nCount your ticks.\nWhat did the AI choose\nthat nobody drew?","size":"md"}',
    null),

  -- 8 · Reveal: fill the gaps (3 min)
  (7, 'Reveal: fill the gaps', 'Establish', 3, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/desk-precise.jpg","file_name":"desk-precise.jpg","title":"We typed: older man, grey beard, glasses, green jumper, two screens, messy desk, night, yellow lamp, red mug, rain on the window."}',
    '{"type":"text_slide","title":"Check every detail","text":"Older man? Grey beard? Glasses?\nGreen jumper? Two screens?\nMessy desk? Night? Yellow lamp?\nRed mug? Rain?\n\nDid it get them all?\nWhat did it STILL decide\nby itself?","size":"md"}',
    null),

  -- 9 · The words for it (4 min)
  (8, 'The words for it', 'Establish', 4, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"What IT people call this","title":"Three words","points":["PROMPT: the instruction you give an AI.","AMBIGUOUS: an instruction that can mean more than one thing. \"Cut it in half.\"","ASSUMPTION: what the AI fills a gap with: the most common thing in what it learned from."],"chip":"On your table: circle 3 ASSUMPTIONS in your drawing, then write one AMBIGUOUS instruction you''ve been given. 3 minutes.","timer_secs":180}',
    '{"type":"text_slide","title":"On your table","text":"1  Circle 3 ASSUMPTIONS\n    in your drawing.\n\n2  Write one AMBIGUOUS instruction\n    you''ve been given at work\n    or college. What went wrong?","size":"md"}',
    null),

  -- 10 · MOVE: your secret picture (6 min)
  (9, 'MOVE: your secret picture', 'Apply', 6, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"MOVE: half of you to each touch screen","title":"Your secret picture","points":["Look at the picture on YOUR touch screen. Don''t let the other team see it.","At the table nearest your screen, write an instruction to draw it.","Words only. No drawing, no pointing.","The other team will follow it exactly, like an AI."],"chip":"4 minutes. Every person adds at least one line.","timer_secs":240}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/secret-a.png","file_name":"secret-a.png","title":"Screen 1''s secret picture"}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/secret-b.png","file_name":"secret-b.png","title":"Screen 2''s secret picture"}'),

  -- 11 · SWAP: be the AI (5 min)
  (10, 'SWAP: be the AI', 'Apply', 5, 'screen1_continue',
    '{"type":"whiteboard","title":"SWAP to the OTHER team''s table and screen. Be the AI: draw EXACTLY what their instruction says. Then press Send to big screen."}',
    null,
    null),

  -- 12 · Reveal: round 1 (3 min)
  (11, 'Reveal: round 1', 'Apply', 3, 'screen1_continue',
    '{"type":"whiteboard","title":"SWAP to the OTHER team''s table and screen. Be the AI: draw EXACTLY what their instruction says. Then press Send to big screen."}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/real-a.png","file_name":"real-a.png","title":"Screen 1''s REAL picture. Writers: which of your words caused a wrong guess?"}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/real-b.png","file_name":"real-b.png","title":"Screen 2''s REAL picture. Writers: which of your words caused a wrong guess?"}'),

  -- 13 · Our instruction: draw it (4 min)
  (12, 'Our instruction: draw it', 'Apply', 4, 'screen1_continue',
    '{"type":"whiteboard","title":"Draw EXACTLY what our instruction says, in the box. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/model-c.png","file_name":"model-c.png"}',
    null,
    null),

  -- 14 · Reveal: our picture (2 min)
  (13, 'Reveal: our picture', 'Apply', 2, 'screen1_continue',
    '{"type":"whiteboard","title":"Draw EXACTLY what our instruction says, in the box. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/model-c.png","file_name":"model-c.png"}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/real-c.png","file_name":"real-c.png","title":"The REAL picture. How close did you get? Which words made it work?"}',
    null),

  -- 15 · Fix yours (4 min)
  (14, 'Fix yours', 'Apply', 4, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"MOVE: back to YOUR table","title":"Fix your instruction like ours","points":["WHERE: which corner, which half, the exact middle?","HOW BIG: a quarter of the box, a third?","WHICH WAY and WHAT COLOUR?","NOTHING ELSE: so nothing gets added."],"chip":"Rewrite your round 1 instruction. 3 minutes. Then swap tables and check theirs.","timer_secs":180}',
    '{"type":"text_slide","title":"Fix yours","text":"Rewrite your instruction:\n\nWHERE?  HOW BIG?\nWHICH WAY?  WHAT COLOUR?\nNOTHING ELSE.","size":"md"}',
    null),

  -- 16 · MOVE: Spot the gap, Screen 1 v Screen 2 (6 min)
  (15, 'MOVE: Spot the gap, Screen 1 v Screen 2', 'Demonstrate', 6, 'screen1_continue',
    '{"type":"questions_answers","title":"Spot the gap: Screen 1 v Screen 2","questions":[{"id":"poster","kind":"multiple_choice","prompt":"Asked: \"Make a poster for our bake sale.\"\nIt made a pink poster with cupcakes, but no date and no place.\nWhat did the prompt leave out?","options":["The date, time and place","The word please","A bigger font","More cupcakes"],"correct_index":0},{"id":"dog","kind":"multiple_choice","prompt":"Which prompt gets the picture you actually want?","options":["A dog","A cute dog","A black labrador puppy asleep on a red sofa, photo taken from above","A really good dog picture"],"correct_index":2},{"id":"half","kind":"multiple_choice","prompt":"Which one makes \"cut it in half\" impossible to get wrong?","options":["Cut it in half carefully","Cut it in half from the top-left corner to the bottom-right corner","Cut it in half properly","Cut it in half now, please"],"correct_index":1},{"id":"nurse","kind":"multiple_choice","prompt":"Asked for \"a picture of a nurse\", the AI drew a young woman in blue scrubs.\nWhy?","options":["It knows your nurse","Nurses have to be women","It''s the most common nurse picture in what it learned from","It picked at random"],"correct_index":2},{"id":"vague","kind":"multiple_choice","prompt":"Which instruction is the most AMBIGUOUS?","options":["Change the font to Arial, size 12","Make it look more professional","Make the title bold","Put today''s date at the top"],"correct_index":1},{"id":"late","kind":"multiple_choice","prompt":"Asked: \"Write an email to my boss saying I''ll be late.\"\nWhat will the AI have to guess?","options":["How late, and why","How to spell boss","Which alphabet to use","Nothing: it''s clear"],"correct_index":0},{"id":"table","kind":"multiple_choice","prompt":"Asked for \"a table for my report\", it drew a dining table.\nWhich prompt fixes it?","options":["A better table","A table, please","A table with 3 columns: name, date and score","A report table thing"],"correct_index":2},{"id":"guess","kind":"typed","prompt":"Finish it in ONE word:\nAI fills every gap with its most likely ...","answer":"guess","alternatives":["assumption","prediction"]}]}',
    null,
    null),

  -- 17 · Next time I ask AI... (1 min)
  (16, 'Next time I ask AI...', 'Demonstrate', 1, 'screen2_submit',
    '{"type":"word_cloud","title":"Next time I ask AI for something, I will...","prompt":"Next time I ask AI for something, I will... (one or two words)","max_words":2}',
    null,
    null),

  -- 18 · It does what you say (1 min)
  (17, 'It does what you say', 'Demonstrate', 1, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"statement","kicker":"Remember the sandwich","title":"AI does what you SAY, not what you MEAN.","text":"Every gap you leave, it fills with its most likely guess. So say exactly what you mean, then check what you get.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/desk-vague.jpg"}',
    '{"type":"text_slide","title":"Before you go","text":"Say one thing you will put\nin a prompt next time\nthat you never said before.","size":"md"}',
    null)
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, touch, touch2);
