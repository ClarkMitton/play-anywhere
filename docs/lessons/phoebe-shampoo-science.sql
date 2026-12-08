-- ─────────────────────────────────────────────────────────────
-- THE SCIENCE OF SHAMPOOING (Phoebe) · 60 minutes · 17 steps · Level 1 hairdressing
-- Blue (Touch Screen 1) v Red (Touch Screen 2) all the way through, after her
-- feedback on Hair, Skin and pH. Core room features only. Nothing printed.
-- Generated: edit the lesson in the Stage Designer afterwards, not here.
--
-- Run once in the SQL editor. Re-running inserts a second copy.
-- Each row is: big screen, Touch Screen 1, Touch Screen 2. null means "the same
-- as the screen before it".
-- Pictures are in the app's media storage (lesson-media/lessons/phoebe-shampoo-science/).
-- ─────────────────────────────────────────────────────────────

with new_lesson as (
  insert into lessons (title, description, estimated_duration_mins, featured, ai_generated, generated_at, ai_notes)
  values (
    'The Science of Shampooing (Blue v Red)',
    'Phoebe''s Level 1 hairdressing lesson: how shampoo cleans, what''s in the bottle, and how pH and water temperature affect the cuticle. Blue v Red all lesson: label races, team rounds, ordering and sorting on the touch-screen whiteboards, and a final quiz race. No printing.',
    60, false, true, now(),
    '{"rationale":"Phoebe''s next session, built from her deck ''The Science of Shampooing'' and her feedback on Hair, Skin and pH: engagement and recall improved, the class loved competing, and they switched off whenever she delivered anything; Family Fortunes did not land. So the whole hour is Blue (Touch Screen 1) against Red (Touch Screen 2), every step is a round with a winner, a learner scorekeeper keeps the leader board on a whiteboard table, and nothing is taught from the front: the clip plays on each team''s own screen, the pH facts are read as a team, and each input is followed straight away by a scored round. Hair and skin are recapped first as two Wordwall label races. The final assessment is the race she asked for: nine multiple-choice questions on one sheet, a team cannot finish without every right answer, and the big screen shows Blue against Red live. Core room features only. Nothing is printed.","objectives":["Identify the main ingredients in salon shampoo and their jobs.","Explain how detergent molecules lift sebum and debris from hair.","Describe how pH and water temperature affect the hair cuticle."],"run_sheet":[{"slot_index":0,"teacher_says":"Today is Blue against Red, all the way through. Screen 1 is Blue, Screen 2 is Red. Every round has a winner, and every win is a point towards the reward. Choose a captain for your screen, and one scorekeeper for the leader board.","watch_for":"Learners: splitting into two teams, one at each touch screen. Pick a scorekeeper (a confident learner who will enjoy the job) and give them a whiteboard table near the big screen: they draw BLUE | RED and add a point after each round. The tutor notes in every round say when. Points feed your reward system. Technique: competition from the first minute."},{"slot_index":1,"teacher_says":"Race one, a recap from last time. Same skin diagram on both screens. Tap Start, drag every label onto its pin, then press Submit. First team with every label right wins the point. Go!","watch_for":"Learners: at the touch screens, one team at each, racing. Wordwall shows each team its score and time when they submit; if a team is not 100 percent, they press Start again and go again. The first team to show all correct wins. Scorekeeper: 1 point to the round winner on the leader board table. Technique: retrieval as a race."},{"slot_index":2,"teacher_says":"Race two. The hair shaft: cuticle, cortex, medulla. Fastest team with all three right wins. Remember the cuticle: it comes back all lesson.","watch_for":"Learners: at the touch screens, racing. Quick one. Scorekeeper: 1 point to the round winner on the leader board table. Technique: retrieval as a race."},{"slot_index":3,"teacher_says":"Round three: five questions on oil, water and the scalp. Talk as a team, then your captain taps one answer each time.","watch_for":"Learners: at the touch screens, deciding as a team. Press ''Next Question'' on the big screen after both teams answer each one, then ''Show final results''. Point from question 1: sebum is waterproof, so we need chemistry to lift it away. Questions 2 to 5 recap last lesson''s hair and skin. Scorekeeper: 1 point to the round winner on the leader board table. Technique: a hook question, then quick recall, both teams answering."},{"slot_index":4,"teacher_says":"The clip is on your own screen, not up here. Tap the speaker to hear it. Watch it twice. Find the head and the tail: which end grabs the grease? The next round is all about it.","watch_for":"Learners: at the touch screens, watching the clip (0:51 to 1:21 of ''How Soaps and Detergents Work'', Quizlet, the clip from Phoebe''s slide 8). It starts muted on the touch screens: tap the speaker icon on the video. To watch again, tap the play button. Technique: learners take in the content themselves, as a team, with a question to answer."},{"slot_index":5,"teacher_says":"Round four: five questions on the clip and the key words. Talk, agree, then your captain taps. Remember: phobic means fear of water, so the tail runs to the oil.","watch_for":"Learners: at the touch screens. Press ''Next Question'' on the big screen after both teams have answered each one. Watch for confusion between hydrophilic and hydrophobic; Phoebe''s prompt: ''phobic tails seek out oil''. Scorekeeper: 1 point to the round winner on the leader board table. Technique: a scored check straight after the input."},{"slot_index":6,"teacher_says":"Round five. Four cards, in the wrong order. Number them 1 to 4: what happens first when shampoo washes hair? Write in the circles, then send it.","watch_for":"Learners: at the touch screens, writing 1 to 4 with a finger. Both teams'' boards appear on the big screen when sent. Right order: B (tail locks to oil), D (head stays in water), C (forms an emulsion), A (rinses away). Technique: sequence the process."},{"slot_index":7,"teacher_says":"Your boards are up here; the right order is on your screen. Which team got all four? If you got one wrong, which one, and why?","watch_for":"Learners: at the touch screens, comparing the answer on their screen with their board on the big screen. A team needs all four right for the point; if both did, the first to send wins. Phoebe''s note: massage at the basin is what rolls the oil off into the water. Scorekeeper: 1 point to the round winner on the leader board table. Technique: check against the answer, explain the mistake."},{"slot_index":8,"teacher_says":"Round six: what''s inside the shampoo bottle. Six ingredients. Circle each one in its colour: blue for cleanser, green for targeted treatment, orange for condition regulator. Send it when you''re sure.","watch_for":"Learners: at the touch screens, circling in the three pen colours. Answers: cleansers sodium lauryl sulphate and sodium laureth sulphate; treatments tea tree oil and almond oil; regulators citric acid and sodium citrate (together they help control the pH). Pass round the clean bottles from Phoebe''s slide 7 if you have them, so they can find SLS and citric acid on a real label. Technique: classify."},{"slot_index":9,"teacher_says":"Your boards are up here, the answers are on your screen. How many did you get? Which two control the pH?","watch_for":"Learners: at the touch screens, comparing. Most correct wins the point; a tie goes to the team that sent first. Scorekeeper: 1 point to the round winner on the leader board table. Technique: check and correct."},{"slot_index":10,"teacher_says":"Two minutes. Read the four facts on your screen together. Test each other. The next round is on exactly these.","watch_for":"Learners: at the touch screens, reading together (Phoebe''s slides 10 and 11). The big screen shows her pH chart. Don''t teach it: let them read; the round does the checking. Technique: read, then retrieve."},{"slot_index":11,"teacher_says":"Round seven: six questions on what you just read. Talk, agree, tap.","watch_for":"Learners: at the touch screens. Press ''Next Question'' on the big screen after each pair of answers. Scorekeeper: 1 point to the round winner on the leader board table. Technique: retrieval straight after reading."},{"slot_index":12,"teacher_says":"Listen to Mark washing an oily scalp. Three statements: decide as a team, true or false. The next round scores it.","watch_for":"Learners: at the touch screens, listening. Press ''Play the audio'' on the big screen: it opens Phoebe''s Chalkie audio in a new tab (the player cannot be shown inside the app). Play it, then close the tab to come back. Answers: 1 true, 2 true, 3 false (pores cannot open or close; cool water smooths the cuticle). Technique: listen with a purpose."},{"slot_index":13,"teacher_says":"Round eight: the three statements from the audio, and two more. True or false?","watch_for":"Learners: at the touch screens. Press ''Next Question'' on the big screen each time. On question 3, ask the team that got it wrong: what DOES cool water do? (Smooths the cuticle; pores cannot open or close.) Scorekeeper: 1 point to the round winner on the leader board table. Technique: a scored check on the listening."},{"slot_index":14,"teacher_says":"The final. Nine questions on one sheet. Tap the right answer to every question: a wrong tap just flashes a cross and you try again. The big screen shows Blue against Red as you go. First team to nine out of nine, then press Finish. One tap per question: no tapping everything!","watch_for":"Learners: at the touch screens, racing. Each correct tap ticks a question off; a wrong tap flashes a cross; the big screen shows Screen 1 (Blue) and Screen 2 (Red) out of 9 live, and turns green at 9/9. The first team to 9/9 wins. Wrong taps are not counted by the app, so watch for a team tapping every box: that team loses the round. Press Reveal all on the big screen when both have finished. Answers: 1 hydrophilic, 2 the tail, 3 pH 4.5 to 5.5, 4 lift and swell, 5 sodium lauryl sulphate, 6 adjusts the pH, 7 emulsion, 8 sebaceous gland, 9 warm. This final is worth 3 points. Technique: the final assessment as a timed race."},{"slot_index":15,"teacher_says":"Scorekeeper, the final scores please. Winners get the reward points. Which round was hardest, and why?","watch_for":"Learners: at the touch screens, counting up. Award the reward points. The hardest round tells you what to revisit before the practical. Technique: close the competition fairly."},{"slot_index":16,"teacher_says":"Last one, everyone: what does the tail of a shampoo molecule do? One or two words each.","watch_for":"Learners: at the touch screens, taking turns to type. Expect ''grabs oil'', ''locks to grease''. The cloud is saved. Technique: a one-line exit check on the lesson''s hardest idea."}],"verify_before_teaching":["Before the lesson: put a whiteboard table by the big screen for the scorekeeper, headed BLUE | RED. There is no lesson-long scoreboard in the app; each round shows its own result.","Steps 2 and 3 are Wordwalls (checked for her last lesson). Each team presses Start on its own screen.","Step 5''s clip starts muted on the touch screens: learners tap the speaker icon on the video.","Steps 4, 6, 12 and 14 are Questions & Answers rounds: press ''Next Question'' on the big screen after both teams answer, then ''Show final results''.","Step 13''s audio is Phoebe''s Chalkie player, which cannot be shown inside the app: the ''Play the audio'' button on the big screen opens it in a new tab. Check it plays before the lesson.","Step 15, the final race: wrong taps are not counted by the app, so tell teams one tap per question and watch for a team tapping every box.","Nothing is printed."],"safety_note":null,"media_requests":[],"brief":{"topic":"The science of shampooing","level":"Level 1","department":"Hairdressing","three_screens":true}}'::jsonb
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
  -- 1 · Blue v Red (2 min)
  (0, 'Blue v Red', 'Launch', 2, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"steps","kicker":"The Science of Shampooing","title":"Blue v Red","points":["Touch Screen 1 is the BLUE team. Touch Screen 2 is the RED team.","Every round has a winner. Win a round, win a point.","One scorekeeper keeps the leader board on the table by the big screen.","Most points at the end wins the reward."],"chip":"NOW: go to your team''s screen and choose a captain"}',
    '{"type":"text_slide","title":"BLUE team","text":"This is your screen.\n\nChoose a captain:\nthey press the buttons.\n\nEveryone else: tell them\nthe answer.","size":"md"}',
    '{"type":"text_slide","title":"RED team","text":"This is your screen.\n\nChoose a captain:\nthey press the buttons.\n\nEveryone else: tell them\nthe answer.","size":"md"}'),

  -- 2 · Race 1: label the skin (4 min)
  (1, 'Race 1: label the skin', 'Launch', 4, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"statement","kicker":"Race 1 · recap","title":"Label the skin","text":"Both teams have the same diagram. Tap Start. Drag every label onto its pin.","chip":"First team with EVERY label right wins the point"}',
    '{"type":"embed","url":"https://wordwall.net/embed/d5f60cd0bc9c4e0d86fc3a4319a8c853?themeId=1","description":"Wordwall labelled diagram ''Hair and Skin Structure'': a skin section with eight labels to drag onto pins (epidermis, dermis, hair follicle, sebaceous gland, sweat gland, dermal papilla, blood vessels and one more). Tap Start, drag, then Submit answers."}',
    null),

  -- 3 · Race 2: label the hair (3 min)
  (2, 'Race 2: label the hair', 'Launch', 3, 'screen1_continue',
    '{"type":"designed_slide","look":"bold","layout":"statement","kicker":"Race 2 · recap","title":"Label the hair shaft","text":"Cuticle, cortex, medulla. Tap Start and drag them on.","chip":"First team with all three right wins the point"}',
    '{"type":"embed","url":"https://wordwall.net/embed/e6b1e88f21eb469597f2044a581a63d6?themeId=1","description":"Wordwall labelled diagram ''The structure of a hair shaft'': three labels, cuticle, cortex and medulla, to drag onto pins. Tap Start, drag, then Submit answers."}',
    null),

  -- 4 · Round 3: oil, water and the scalp (4 min)
  (3, 'Round 3: oil, water and the scalp', 'Establish', 4, 'screen1_continue',
    '{"type":"questions_answers","title":"Round 3: oil, water and the scalp","questions":[{"id":"pan","kind":"multiple_choice","prompt":"You try to wash a greasy frying pan with only cold water.\nWater alone won''t clean greasy hair either. Why?","options":["The water is too cold","Sebum is waterproof: oil and water don''t mix","Hair pushes all water away","Sebum dissolves too fast"],"correct_index":1},{"id":"gland","kind":"multiple_choice","prompt":"Which gland makes sebum?","options":["Sweat gland","Hair follicle","Arrector pili muscle","Sebaceous gland"],"correct_index":3},{"id":"sebum","kind":"multiple_choice","prompt":"Sebum is...","options":["The scalp''s natural, waterproof oil","Sweat","Dead skin","A hair colour"],"correct_index":0},{"id":"grows","kind":"multiple_choice","prompt":"A hair grows from the...","options":["Sweat gland","Hair follicle","Cuticle","Medulla"],"correct_index":1},{"id":"outer","kind":"multiple_choice","prompt":"The outer layer of the hair shaft is the...","options":["Medulla","Cortex","Cuticle","Follicle"],"correct_index":2}]}',
    null,
    null),

  -- 5 · Watch it on your screen (3 min)
  (4, 'Watch it on your screen', 'Establish', 3, 'screen1_continue',
    '{"type":"designed_slide","look":"calm","layout":"steps","kicker":"Watch it as a team","title":"How shampoo cleans hair","points":["The clip is on YOUR team''s screen.","Tap the speaker on the video for sound.","Watch it twice.","Look for the head and the tail. Which end grabs the grease?"],"chip":"The next round is about this clip"}',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=52uTnq2u1Fs&start=51&end=81"}',
    null),

  -- 6 · Round 4: head or tail? (5 min)
  (5, 'Round 4: head or tail?', 'Establish', 5, 'screen1_continue',
    '{"type":"questions_answers","title":"Round 4: head or tail?","questions":[{"id":"head","kind":"multiple_choice","prompt":"The water-loving HEAD of a detergent is called...","options":["Hydrophobic","Emulsion","Hydrophilic","Cuticle"],"correct_index":2},{"id":"tail","kind":"multiple_choice","prompt":"The water-hating TAIL grabs onto...","options":["Oil, grease and dirt","Water","The cuticle","Citric acid"],"correct_index":0},{"id":"point","kind":"multiple_choice","prompt":"In the clip, the tail points...","options":["Into the water","Into the grease","Up to the ceiling","Into the hair shaft"],"correct_index":1},{"id":"emulsion","kind":"multiple_choice","prompt":"An emulsion is...","options":["A type of conditioner","The outer layer of hair","A hair colour","Tiny oil droplets spread through water"],"correct_index":3},{"id":"cuticle","kind":"multiple_choice","prompt":"The cuticle is...","options":["The outer layer of overlapping scales","The root of the hair","A gland that makes oil","A detergent"],"correct_index":0}]}',
    null,
    null),

  -- 7 · Round 5: put the wash in order (4 min)
  (6, 'Round 5: put the wash in order', 'Establish', 4, 'screen1_continue',
    '{"type":"whiteboard","title":"Write 1, 2, 3 or 4 in each circle. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/wash-order.png","file_name":"wash-order.png"}',
    null,
    null),

  -- 8 · Reveal: the right order (2 min)
  (7, 'Reveal: the right order', 'Establish', 2, 'screen1_continue',
    '{"type":"whiteboard","title":"Write 1, 2, 3 or 4 in each circle. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/wash-order.png","file_name":"wash-order.png"}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/wash-order-answer.png","file_name":"wash-order-answer.png","title":"The right order. Check your team''s board on the big screen."}',
    null),

  -- 9 · Round 6: sort the bottle (5 min)
  (8, 'Round 6: sort the bottle', 'Apply', 5, 'screen1_continue',
    '{"type":"whiteboard","title":"Circle each ingredient in its colour. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/sort-bottle.png","file_name":"sort-bottle.png"}',
    null,
    null),

  -- 10 · Reveal: inside the bottle (2 min)
  (9, 'Reveal: inside the bottle', 'Apply', 2, 'screen1_continue',
    '{"type":"whiteboard","title":"Circle each ingredient in its colour. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/sort-bottle.png","file_name":"sort-bottle.png"}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/sort-bottle-answer.png","file_name":"sort-bottle-answer.png","title":"The answers. Check your team''s board on the big screen."}',
    null),

  -- 11 · Read it as a team: pH and heat (2 min)
  (10, 'Read it as a team: pH and heat', 'Apply', 2, 'screen1_continue',
    '{"type":"designed_slide","look":"calm","layout":"split","kicker":"Read it as a team","title":"pH and water temperature","text":"Read the four facts on your screen together. The next round is on them.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/ph-chart.jpg"}',
    '{"type":"designed_slide","look":"calm","layout":"steps","kicker":"Read these together. Next round is on them!","title":"pH and heat","points":["The scalp is slightly acidic: about pH 4.5 to 5.5. Pure water is neutral: pH 7.","Mildly acidic products help the cuticle scales lie flat.","Alkaline products can swell the hair and raise the cuticle.","Warm water loosens sebum. Cool water does NOT close pores. Never scalding: it burns."]}',
    null),

  -- 12 · Round 7: pH and heat (5 min)
  (11, 'Round 7: pH and heat', 'Apply', 5, 'screen1_continue',
    '{"type":"questions_answers","title":"Round 7: pH and heat","questions":[{"id":"scalp","kind":"multiple_choice","prompt":"The scalp is naturally...","options":["Neutral, pH 7","Slightly acidic, about pH 4.5 to 5.5","Strongly alkaline, pH 12","Strongly acidic, pH 1"],"correct_index":1},{"id":"water","kind":"multiple_choice","prompt":"Pure water at room temperature has a pH of...","options":["4","10","14","7"],"correct_index":3},{"id":"acid","kind":"multiple_choice","prompt":"Mildly acidic products help the cuticle scales...","options":["Lie flat","Swell","Lift up","Fall out"],"correct_index":0},{"id":"alkaline","kind":"multiple_choice","prompt":"Alkaline products can...","options":["Close the pores","Make lather","Swell the hair and raise the cuticle","Stop oil being made"],"correct_index":2},{"id":"warm","kind":"multiple_choice","prompt":"Warm water at the basin...","options":["Closes the pores","Helps loosen sebum and rinse shampoo away","Stops oil being made","Turns shampoo alkaline"],"correct_index":1},{"id":"scald","kind":"multiple_choice","prompt":"Why never use scalding hot water?","options":["It makes too much lather","It turns the shampoo alkaline","It closes the cuticle","It can burn or irritate the client''s skin"],"correct_index":3}]}',
    null,
    null),

  -- 13 · Listen: salon wash science (3 min)
  (12, 'Listen: salon wash science', 'Apply', 3, 'screen1_continue',
    '{"type":"text_slide","title":"Listen: washing oily hair at the basin","text":"Mark is washing an oily scalp.\nListen, then decide: TRUE or FALSE?\n\n1  A deep-cleansing shampoo suits an oily scalp.\n2  Tails bind to oil; heads face the water.\n3  Cold water makes scalp pores close tightly.","size":"md","link":{"url":"https://app.chalkie.ai/player/a3536f0c-fe77-4b58-bea6-8e99fcc4c87c/2adfbe16-b330-440a-8221-442b5dcaac5c?source=exported_presentation&exportFormat=powerpoint","label":"Play the audio"}}',
    '{"type":"text_slide","title":"Listen carefully","text":"TRUE or FALSE?\n\n1  A deep-cleansing shampoo\n    suits an oily scalp.\n2  Tails bind to oil;\n    heads face the water.\n3  Cold water makes scalp\n    pores close tightly.\n\nDecide as a team while it plays.","size":"md"}',
    null),

  -- 14 · Round 8: true or false? (4 min)
  (13, 'Round 8: true or false?', 'Apply', 4, 'screen1_continue',
    '{"type":"questions_answers","title":"Round 8: true or false?","questions":[{"id":"deep","kind":"multiple_choice","prompt":"A deep-cleansing shampoo is suitable for washing an oily scalp.","options":["True","False"],"correct_index":0},{"id":"bind","kind":"multiple_choice","prompt":"In an emulsion, detergent tails bind to oil while the heads face the water.","options":["True","False"],"correct_index":0},{"id":"pores","kind":"multiple_choice","prompt":"Rinsing with cold water causes scalp pores to close tightly.","options":["True","False"],"correct_index":1},{"id":"swell","kind":"multiple_choice","prompt":"Alkaline products can swell the hair and raise the cuticle.","options":["True","False"],"correct_index":0},{"id":"lift","kind":"multiple_choice","prompt":"Mildly acidic products make the cuticle scales lift up.","options":["True","False"],"correct_index":1}]}',
    null,
    null),

  -- 15 · FINAL: quiz race (8 min)
  (14, 'FINAL: quiz race', 'Demonstrate', 8, 'screen1_continue',
    '{"type":"hazard_hotspots","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-shampoo-science/quiz-race-v2.png","title":"FINAL QUIZ RACE: first team to 9 / 9 wins","hotspots":[{"id":"q1","x":37.31,"y":21.04,"r":4,"label":"1 ✓"},{"id":"q2","x":84.72,"y":29.9,"r":4,"label":"2 ✓"},{"id":"q3","x":13.61,"y":38.75,"r":4,"label":"3 ✓"},{"id":"q4","x":61.02,"y":47.6,"r":4,"label":"4 ✓"},{"id":"q5","x":61.02,"y":56.46,"r":4,"label":"5 ✓"},{"id":"q6","x":13.61,"y":65.31,"r":4,"label":"6 ✓"},{"id":"q7","x":84.72,"y":74.17,"r":4,"label":"7 ✓"},{"id":"q8","x":37.31,"y":83.02,"r":4,"label":"8 ✓"},{"id":"q9","x":61.02,"y":91.88,"r":4,"label":"9 ✓"}]}',
    null,
    null),

  -- 16 · Who won? (2 min)
  (15, 'Who won?', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"designed_slide","look":"night","layout":"statement","kicker":"Leader board","title":"And the winners are...","text":"Scorekeeper: read out the final points. The final race was worth 3.","chip":"Reward points to the winning team"}',
    '{"type":"text_slide","title":"Count up","text":"How many rounds did\nyour team win?\n\nWhich round was the\nhardest? Why?","size":"md"}',
    null),

  -- 17 · One last thing (2 min)
  (16, 'One last thing', 'Demonstrate', 2, 'screen2_submit',
    '{"type":"word_cloud","title":"What does the tail of a shampoo molecule do?","prompt":"Answer in one or two words: what does the tail do?","max_words":2}',
    null,
    null)
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, touch, touch2);
