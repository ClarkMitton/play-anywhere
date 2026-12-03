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
    '{"rationale":"Rebuilt from the ''Me vs ChatGPT'' sketch, which is about instructions: the customer says ''cut it in half'', means one thing and never says it, and the worker (playing ChatGPT) fills the gap with a guess every time. Launch: the sketch, then each touch screen draws six different ways to cut a sandwich in half. Establish: each learner draws the picture they see from one line of prompt (''a person working at a desk''), then compares it with the real AI picture, see the same scene from a precise prompt, and learn three words (prompt, ambiguous, assumption). Apply: describe and draw: each team writes words-only instructions for a secret picture on its touch screen, the other team draws exactly what it says (being the AI), then they fix the gaps and go again. Demonstrate: tables rewrite ''cut it in half'' and the desk prompt so no AI could get them wrong, then a word cloud. Core room features only. Every screen says what to do at every step, for people new to the room. Nothing is printed.","objectives":["Write an instruction an AI cannot get wrong: say exactly what you mean, because an AI fills every gap with its most likely guess."],"run_sheet":[{"slot_index":0,"teacher_says":"Welcome. This room has three places to work. The big screen always tells you what to do. You write on the tables with these pens. When the big screen says MOVE, you go to the touch screens. Stand at a table and pick up a pen.","watch_for":"Learners: arriving, then standing at the whiteboard tables. Press Next on the big screen to move through the lesson. Hand out pens. Groups of three to five per table, and an even number of tables if you can (the Apply phase pairs them up). Technique: set the routines of the room before the content."},{"slot_index":1,"teacher_says":"A comedy sketch, about a minute and a half. The worker is playing ChatGPT. Watch for three things.","watch_for":"Learners: at the tables. Read the three questions aloud before pressing Next. Technique: set the watching task before the clip."},{"slot_index":2,"teacher_says":"Watch.","watch_for":"Learners: at the tables, watching. The sketch (87 seconds): a customer asks ''can you cut it in half, please?''; the worker, playing ChatGPT, keeps cutting it a different way, politely and confidently (''I''m trying my best, man''); the customer gets angrier and reveals he is a secret shopper and fires him. The video moves the lesson on by itself when it ends. Technique: a short, funny hook with a question to answer."},{"slot_index":3,"teacher_says":"Everyone up, half of you to each touch screen. Six sandwiches. Cut each one in half, a DIFFERENT way each time. Then press Send to big screen. Which screen finds more ways?","watch_for":"Learners: MOVE to the touch screens and take turns drawing with a finger. Both screens'' drawings appear side by side on the big screen. Expect: straight down, straight across, both diagonals, then the clever ones (a wavy line, a circle in the middle, slicing it through the filling so the bread comes apart: the worker''s cut). Count the different ways on each screen. Every one of them is ''in half''. Then say clearly: back to your tables. Technique: experience the ambiguity before it is named."},{"slot_index":4,"teacher_says":"Back to your tables. So who got it wrong? The worker did everything he was asked. Every one of your cuts was ''in half''. The customer knew what he meant and never said it. On your table: what should he have said? One sentence, two minutes.","watch_for":"Learners: MOVE back to the tables, writing. Hear two or three. Good answers name the direction and where: ''Cut it corner to corner, from top left to bottom right, through both slices.'' Keep them on the tables: they come back in step 16. Technique: answer the video''s question, then turn it into a task."},{"slot_index":5,"teacher_says":"We typed one line into an AI picture tool: a person working at a desk. That''s all we gave it. Now you be the AI. Draw the picture you see, on your table. Everyone draws their own, and don''t look at anyone else''s yet. Stick people are fine. Three minutes.","watch_for":"Learners: at the tables, each drawing their own picture on the whiteboard table. Give no hints: what to include is exactly what they must decide for themselves. A 3 minute timer runs in the corner of the big screen; it does not move the lesson on. When it ends, before pressing Next: ''Now look at each other''s. How many different pictures on your table?'' Expect a mix: different people, a laptop or a computer, an office or a bedroom, day or night. Technique: learners make the assumptions themselves before seeing the AI''s."},{"slot_index":6,"teacher_says":"Here is what the AI drew. Whose drawing is closest? Now, everything you had to decide, so did the AI: who it is, how old, man or woman, what''s on the desk, what room, what time of day. None of that was in the prompt. You each guessed differently. The AI picked the most typical picture: the one that turns up most in what it learned from.","watch_for":"Learners: at the tables, comparing their drawings with the big screen. This picture was really made by an AI picture tool (Canva) from that exact line, in December 2026. What it decided: a young woman with dark hair in a bun, a dark jumper, a laptop (not a computer), a bright tidy room, daytime by a window, a plant, a white mug, a notebook and pen, a poster, a shelf of books. Build the list of gaps from their drawings (''who drew a man? a laptop? night time?''). Ask: is that what YOU pictured? Whose picture did it leave out? Technique: test the drawings against the evidence."},{"slot_index":7,"teacher_says":"Then we filled the gaps. Older man, grey beard, glasses, green jumper, two screens, a messy desk, night, a yellow lamp, a red mug, rain on the window. Check it. Did it do what we said? The more you say, the less it has to guess.","watch_for":"Learners: at the tables, looking at the big screen. Also a real result from the same tool, December 2026. Go through the prompt one detail at a time and let the room check each one. If any detail is wrong, even better: it shows it still guesses when a request is unusual. Technique: the same task with the gaps filled."},{"slot_index":8,"teacher_says":"Three words that IT people use for this. A prompt is the instruction you give an AI. ''Cut it in half'' is ambiguous: it can mean more than one thing. And every gap gets filled with an assumption: the most common thing in what it has learned from. That''s why the person at the desk was young, with a laptop, in a tidy room. Now you are going to be the AI.","watch_for":"Learners: at the tables. Link each word to something they did: prompt (the desk line), ambiguous (six sandwiches), assumption (everything they had to decide in their drawing). Technique: name the ideas after learners have met them."},{"slot_index":9,"teacher_says":"Half of you to each touch screen. Each screen has a different secret picture. Don''t let the other team see yours. At the table nearest your screen, write an instruction to draw it. Words only: no drawing, no pointing. The other team is going to follow it exactly, like an AI. Four minutes.","watch_for":"Learners: MOVE to the touch screens, then write on the table nearest their screen. Touch Screen 1 and Touch Screen 2 show DIFFERENT pictures in this step. Keep the teams apart. A 4 minute timer runs in the corner of the big screen and does not move on by itself. Do not help yet: first drafts should leave gaps (size, colour, where, which way up, how many). Technique: write a prompt for someone who cannot ask questions."},{"slot_index":10,"teacher_says":"Swap. Go to the other team''s table and their touch screen. Read their instruction and draw exactly what it says, on the screen. You are the AI now: don''t ask, don''t help. Where it doesn''t say, you guess. Then press Send to big screen.","watch_for":"Learners: MOVE to the other team''s table and screen, then draw on the touch screen. The writers must stay silent. Both drawings appear on the big screen. Watch for learners making the ''most likely'' guess, just like the AI did (a circle drawn in the middle, a triangle pointing up). Technique: experience being the AI."},{"slot_index":11,"teacher_says":"Here are the real pictures. Compare them with what you drew. Writers: which of your words caused a wrong guess? Drawers: where did you have to guess?","watch_for":"Learners: at the touch screens, looking at the big screen. Press Back to put both drawings up again to compare, then Next. Usual gaps: size (''a circle'' but how big?), position (''top'' but left or right?), which way a triangle or arrow points, colours, how many dots. Technique: find the gaps from the evidence."},{"slot_index":12,"teacher_says":"Back to your own table. Fix your instruction. Where did they guess wrong? Add the words that stop the guess. Cross out anything that could mean two things. Three minutes, then they draw it again.","watch_for":"Learners: MOVE back to their own table, rewriting. A 3 minute timer runs in the corner. Push for measurements and positions (''a blue circle about a quarter of the width, touching the top left corner''). Technique: improve the prompt using feedback."},{"slot_index":13,"teacher_says":"Swap again. Same rule: you are the AI. Draw exactly what the new instruction says. Then press Send to big screen. Is it closer this time?","watch_for":"Learners: MOVE to the other team''s table and screen again, drawing. The board starts clean for round 2. Technique: test the improved prompt."},{"slot_index":14,"teacher_says":"Compare again. Closer? What made the difference? Which one word fixed the most?","watch_for":"Learners: at the touch screens, looking at the big screen. Press Back to show the round 2 drawings, then Back twice more for round 1, to compare. Ask each team for the single word or phrase that fixed the most. Then say clearly: back to your tables. Technique: see the improvement and name what caused it."},{"slot_index":15,"teacher_says":"Back to your tables. Last challenge. Rewrite ''cut it in half'' so no AI could get it wrong. Then rewrite ''a person working at a desk'' for the picture you actually want. Check every word: could it mean two things? Four minutes, then read out your best.","watch_for":"Learners: MOVE back to the tables, writing. Hear one prompt per table and let the room hunt for a gap (''which corner?''). That hunt is the objective in action. Technique: show the skill on a new prompt."},{"slot_index":16,"teacher_says":"Everyone to the touch screens. Finish the sentence: next time I ask AI for something, I will... One or two words each.","watch_for":"Learners: MOVE to the touch screens, taking turns to type. The cloud builds on the big screen and is saved as feedback. Read the biggest words aloud. Technique: a one-line exit reflection."},{"slot_index":17,"teacher_says":"Remember the sandwich. AI does what you say, not what you mean. Every gap you leave, it fills with its most likely guess. So say exactly what you mean, and check what you get.","watch_for":"Learners: at the touch screens. Ask one learner to say the rule back in their own words. Technique: close with the one idea."}],"verify_before_teaching":["Watch the sketch (step 3) before teaching. It moves on by itself when it ends.","Step 10 shows a DIFFERENT secret picture on each touch screen. Keep the two teams apart so they cannot see each other''s.","The Apply phase pairs the two touch-screen teams up: each team uses the table nearest its own screen. Decide which tables before the lesson.","Both desk pictures (steps 7 and 8) were really made by an AI picture tool (Canva) for this lesson in December 2026.","Nothing is printed. Learners write and draw on the whiteboard tables (step 6 is a drawing) and draw on the touch-screen whiteboards at steps 4, 11 and 14.","Steps 6, 10, 13 and 16 start a timer in the corner of the big screen. It does not move the lesson on: press Next when the tables are done."],"safety_note":null,"media_requests":[],"brief":{"topic":"Writing instructions AI can''t get wrong","level":"Level 2","department":"IT","three_screens":true}}'::jsonb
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
    '{"type":"text_slide","title":"Not yet!","text":"Stand at a table\nand pick up a pen.\n\nThe big screen will say\nMOVE when it is time\nto come here.","size":"lg"}',
    null),

  -- 2 · Watch for (1 min)
  (1, 'Watch for', 'Launch', 1, 'screen1_continue',
    '{"type":"text_slide","title":"Watch for","text":"1  What did the customer ask for?\n2  What did the worker do?\n3  Who got it wrong:\n   the worker, or the customer?","size":"md"}',
    '{"type":"text_slide","title":"Not now","text":"Stay at your table.\nWatch the big screen.","size":"lg"}',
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
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/desk-vague.jpg","file_name":"desk-vague.jpg","title":"We typed: \"A person working at a desk.\"  Whose drawing is closest?"}',
    '{"type":"text_slide","title":"Look at the big screen","text":"The answer is\non the big screen.","size":"lg"}',
    null),

  -- 8 · Reveal: fill the gaps (3 min)
  (7, 'Reveal: fill the gaps', 'Establish', 3, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/desk-precise.jpg","file_name":"desk-precise.jpg","title":"We typed: older man, grey beard, glasses, green jumper, two screens, messy desk, night, yellow lamp, red mug, rain on the window."}',
    '{"type":"text_slide","title":"Look at the big screen","text":"The answer is\non the big screen.","size":"lg"}',
    null),

  -- 9 · The words for it (2 min)
  (8, 'The words for it', 'Establish', 2, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"What IT people call this","title":"Three words","points":["PROMPT: the instruction you give an AI.","AMBIGUOUS: an instruction that can mean more than one thing. \"Cut it in half.\"","ASSUMPTION: what the AI fills a gap with: the most common thing in what it learned from."],"chip":"Every gap you leave, it fills with a guess."}',
    '{"type":"text_slide","title":"Not now","text":"Stay at your table.\nWatch the big screen.","size":"lg"}',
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
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/secret-reveal.jpg","file_name":"secret-reveal.jpg","title":"The real pictures"}',
    '{"type":"text_slide","title":"Look at the big screen","text":"The answer is\non the big screen.","size":"lg"}',
    null),

  -- 13 · Fix the gaps (4 min)
  (12, 'Fix the gaps', 'Apply', 4, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"Go back to YOUR table","title":"Fix every gap","points":["Where did they guess wrong?","Add the words that stop the guess: size, colour, where, which way, how many.","Cross out anything that could mean two things."],"chip":"3 minutes. Then they draw it again.","timer_secs":180}',
    '{"type":"text_slide","title":"Go back to your own table","text":"Fix your instruction.\n\nSize, colour, where,\nwhich way, how many.","size":"lg"}',
    null),

  -- 14 · SWAP: round 2 (5 min)
  (13, 'SWAP: round 2', 'Apply', 5, 'screen1_continue',
    '{"type":"whiteboard","title":"Round 2. SWAP again. Draw EXACTLY what the NEW instruction says, then press Send to big screen."}',
    null,
    null),

  -- 15 · Reveal: round 2 (3 min)
  (14, 'Reveal: round 2', 'Apply', 3, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/secret-reveal.jpg","file_name":"secret-reveal.jpg","title":"The real pictures: round 2"}',
    '{"type":"text_slide","title":"Look at the big screen","text":"The answer is\non the big screen.","size":"lg"}',
    null),

  -- 16 · MOVE: write a prompt AI can't get wrong (5 min)
  (15, 'MOVE: write a prompt AI can''t get wrong', 'Demonstrate', 5, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"MOVE: back to your table","title":"Write a prompt AI can''t get wrong","points":["Rewrite \"Cut it in half\" so nobody, and no AI, could get it wrong.","Then rewrite \"A person working at a desk\" for the picture YOU want.","Check it: could any word mean two things? Have you left a gap?"],"chip":"4 minutes. Then read out your best.","timer_secs":240}',
    '{"type":"text_slide","title":"Back to your table","text":"Rewrite:\n\"Cut it in half\"\n\"A person working at a desk\"\n\nso no AI could\nget them wrong.","size":"lg"}',
    null),

  -- 17 · MOVE: next time I ask AI... (2 min)
  (16, 'MOVE: next time I ask AI...', 'Demonstrate', 2, 'screen2_submit',
    '{"type":"word_cloud","title":"MOVE to the touch screens. Next time I ask AI for something, I will...","prompt":"Next time I ask AI for something, I will... (one or two words)","max_words":2}',
    null,
    null),

  -- 18 · It does what you say (1 min)
  (17, 'It does what you say', 'Demonstrate', 1, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"statement","kicker":"Remember the sandwich","title":"AI does what you SAY, not what you MEAN.","text":"Every gap you leave, it fills with its most likely guess. So say exactly what you mean, then check what you get.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ai-cut-it-in-half/desk-vague.jpg"}',
    '{"type":"text_slide","title":"Thank you!","text":"AI does what you SAY,\nnot what you MEAN.","size":"lg"}',
    null)
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, touch, touch2);
