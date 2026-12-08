-- ─────────────────────────────────────────────────────────────
-- OUR FLAT: CLEAN AND SAFE · cleaning, chemicals and emergencies
-- 61 minutes · 17 steps · Preparing for Adulthood · Entry 1
-- The follow-on to Our First Flat (kim-first-flat.sql), same group and level.
-- Built from Kim's Skills Flat Preparing for Adulthood, Book 3 (Staying Safe in the home:
-- cleaning products, candles, Safe and Unsafe electrics, Who's at the door?) and Book 4
-- (I know how to store chemicals).
-- Immersive room: big screen, two touch screens, whiteboard tables. No printing.
-- Generated: edit the lesson in the Stage Designer afterwards, not here.
--
-- Run once in the SQL editor. Re-running inserts a second copy.
-- Each row is: big screen, then touch screens. null means the touch screens
-- show the same as the big screen.
-- The pictures are in the app's media storage (lesson-media/lessons/kim-flat-clean-safe/),
-- so they show straight away. Copies are kept in public/lessons/kim-flat-clean-safe/.
-- ─────────────────────────────────────────────────────────────

with new_lesson as (
  insert into lessons (title, description, estimated_duration_mins, featured, ai_generated, generated_at, ai_notes)
  values (
    'Our Flat: Clean and Safe',
    'Preparing for adulthood, Entry 1, the follow-on to Our First Flat: danger signs on cleaning bottles, how to clean and store chemicals safely, and the first thing to do in a fire, a leak or a break-in. Built from Kim''s Skills Flat Books 3 and 4. Learners find five dangers in a kitchen, turn the tables into rooms, sort and judge on the touch screens, play Screen 1 v Screen 2, then make and act out an emergency card. No printing needed.',
    61,
    false,
    true,
    now(),
    '{"rationale":"One idea runs through the hour: every job and every emergency in a flat has a safe first thing to do. It follows Our First Flat (same group, same level, same shape): the hook is an ordinary kitchen with five hidden dangers, opened in the first step and fixed in the last. Learners guess three danger signs before they are named (plain names, not corrosive, harmful, flammable), judge Kim''s thumbs up / thumbs down statements, then turn the tables back into the four rooms to write what they clean, with what, and one safe rule. One trip to the touch screens covers four steps: tap the five dangers, draw where cleaning things are stored, tick or cross Kim''s own safe and unsafe electrics photos, and a Screen 1 v Screen 2 game on what to do first in a fire, a leak, a break-in, a broken lock and a stranger at the door. Back at the tables each table spins an emergency (Fire, Leak, Break-in), sees a model card, makes its own card on the table (drawing, first thing, who to call), checks another table''s card, then acts it out when the tutor shouts the emergency. Nothing is printed and everything is read aloud.","objectives":["Name the danger signs on cleaning products and say one rule for using them.","Say where and how to store chemicals safely.","Choose the right first thing to do in a fire, a leak or a break-in.","Make an emergency card and test it."],"run_sheet":[{"slot_index":0,"teacher_says":"Look at this kitchen. Would you live here? Thumbs up for yes. Thumbs down for no. Now look again. Is it safe? Find one danger. Write it or draw it on your table.","watch_for":"Learners: at the tables, looking at the big screen. Do not give the answers. There are five dangers: bleach in a drink bottle, spray next to the bread, a bottle with the lid off, a candle by the curtain, plug on plug on plug. Accept a drawing or pointing. We come back to this kitchen in the last steps. Technique: a hook that opens a question the end answers (is this flat safe?). Read everything aloud, nobody has to read."},{"slot_index":1,"teacher_says":"These signs are on cleaning bottles. Sign 1. Sign 2. Sign 3. What could it do to you? Guess. Show me with your hands.","watch_for":"Learners: at the tables. Let them guess before you say anything: they act it out (rubbing skin, feeling sick, fire). Bring a real bottle from the flat if you can and find the sign on it. Technique: predict before reveal."},{"slot_index":2,"teacher_says":"Sign 1: burns skin. Sign 2: can make you ill. Sign 3: catches fire. Say it with me. Four rules: read the label, gloves on, window open, never mix.","watch_for":"Learners: at the tables. Say each name, learners repeat, then point at a sign and they call its name. Never mix: bleach and other cleaners together make a gas that hurts your chest. The words corrosive, harmful and flammable are left out on purpose (Entry 1); use them only as a stretch. The signs are drawn simply here; the real ones are on every bottle. Technique: choral repetition, then quick fire."},{"slot_index":3,"teacher_says":"I read it. You show me. Thumbs up or thumbs down? Put bleach in a drink bottle...","watch_for":"Learners: at the tables. Read each line aloud. Answers: down, up, down, up, down, up. Ask ''Why?'' after each thumbs down. This is Kim''s own thumbs up / thumbs down format from Book 3. Technique: quick check where they stand, no writing."},{"slot_index":4,"teacher_says":"Each table is a room again: kitchen, bathroom, bedroom, living room. Write what you clean in that room. Write what you clean it with. Write one safe rule. When the bell goes, move. Add what they forgot.","watch_for":"Learners: at the tables, standing. SET UP BEFORE: write KITCHEN, BATHROOM, BEDROOM, LIVING ROOM in a corner of four tables (as in Our First Flat). The touch screens show a picture dictionary (cleaning words); learners can walk over and look. Good answers: bathroom: toilet, sink, toilet brush, toilet cleaner, gloves on. Kitchen: worktop, floor, spray, cloth, keep away from food. Pre-entry friendly: drawing counts as writing. Stretch: which danger sign is on that bottle? With fewer than 4 tables, set rounds to the number of tables. Technique: station rotation, then add to another group''s work in a different colour."},{"slot_index":5,"teacher_says":"Everybody to a touch screen. Half here, half there. Find the five dangers in the kitchen. Tap them. Say what is wrong.","watch_for":"Learners: MOVE to the touch screens now (move one of two). Screen 1 v Screen 2 race on the big screen. A right tap shows a green ring and the danger. Ask ''How do we fix it?'' for each one, but keep the full answers for the ''Fix it'' step at the end. This is the first of four screen steps in a row. Technique: tap to find, then say why."},{"slot_index":6,"teacher_says":"Put the cleaning things away. Which cupboard is safe? 1, 2 or 3? Draw a line with your finger. Then press Send to big screen.","watch_for":"Learners: at the touch screens. The answer is 1: high up, door shut. Not 2: never with the food. Not 3: on the floor with the door open, a child or a pet could get them. Also say: keep them in their own bottle with the lid on. Put two drawings on the big screen and ask ''Why?'' Kim''s Book 4 checklist: I know how to store chemicals. Technique: choose, then justify."},{"slot_index":7,"teacher_says":"Look at each picture. Is it safe? Draw a tick. Is it not safe? Draw a cross. Then press Send to big screen.","watch_for":"Learners: at the touch screens. This is Kim''s Book 3 ''Safe and Unsafe'' page with her photos, plus her candles. Answers: broken plug, cross; plug on plug on plug, cross; one plug in the wall, tick; light with wires out, cross (Kim''s photo shows a ceiling with open wiring); phone charger, tick (unplug it when it is full); candles left burning, cross. Link it: these start fires. Technique: judge, then say why."},{"slot_index":8,"teacher_says":"Last one at the screens. A game: Screen 1 against Screen 2. I read the problem. Choose what you do FIRST.","watch_for":"Learners: at the touch screens, one team per screen. Read every question and both answers aloud. Let them choose before teaching: the reveal IS the teaching. After each reveal, act out the right answer together (mime shutting the door, opening the window). Facts (UK fire and gas advice): never throw water on a pan fire; with a gas smell do not use switches or flames, open windows, go out and call 0800 111 999; the stop tap is often under the kitchen sink; if your door has been broken open, do not go in, the person may still be inside. The last question is Kim''s ''Who''s at the door?'' tips. Technique: predict, then reveal, then act it out."},{"slot_index":9,"teacher_says":"Back to your tables. Spin the wheel. This is your emergency.","watch_for":"Learners: MOVE back to the tables (move two of two). Spin once for each table. With four tables, two tables share an emergency; they compare cards at the check step. Leak means water OR gas: let the table choose. Technique: a wheel gives every table a job without the tutor choosing."},{"slot_index":10,"teacher_says":"Here is a card for fire. A drawing. 1: the first thing you do. 2: who you call. Now you make one for your emergency.","watch_for":"Learners: at the tables. Draw this fire card on the whiteboard too, because the next slide replaces it. Say what good looks like: a drawing, the first thing you do, who you call. The ''Never'' line is the stretch. Technique: model before the task."},{"slot_index":11,"teacher_says":"Write your emergency at the top. Draw it. Write the first thing you do. Write who you call. You have eight minutes.","watch_for":"Learners: at the tables, writing or drawing on the table. The touch screens show ''Who do I call?'': learners walk over to copy the number; nobody has to remember 0800 111 999. Success criteria: a drawing, the right first thing, the right person to call. Good first things: fire, get out and shut the door; leak, stop tap or windows open; break-in, do not go in. Stretch: a Never line (never go back in; never use a switch if you smell gas; never go in on your own). Technique: create a product tested against criteria."},{"slot_index":12,"teacher_says":"Move to the next table. Read their card. Is the first thing right? Tick it. Fix it. Add one thing.","watch_for":"Learners: at the tables, moving once between tables. Tables that had the same emergency: send them to each other first and ask what is different. Listen for ''first you...''. Technique: create, then judge each other''s work against the criteria."},{"slot_index":13,"teacher_says":"Back to your own card. I shout an emergency. That table acts it out. ''I can smell gas!'' Go!","watch_for":"Learners: at the tables, standing. Shout each emergency in turn (fire, gas, water, break-in) and the matching table mimes its card: walking out and shutting the door, opening windows, turning the stop tap. The room gives thumbs. This is the pay-off: the tutor tests the learners'' own cards live. Technique: rehearse the action, not just the words."},{"slot_index":14,"teacher_says":"One person from each table, go to a touch screen. Type your card. Everyone else, read your card again together.","watch_for":"Learners: one runner per table at the touch screens. The cards are saved as evidence. Read two out loud. Technique: capture the product."},{"slot_index":15,"teacher_says":"Remember this kitchen? Is it safe now? No! Fix it. Number 1: what do we do? Number 2?","watch_for":"Learners: at the tables. Close the loop opened in the first step. Good answers: 1 pour it back into its own bottle, or throw it away safely; 2 put the spray away from food; 3 put the lid back on and put it away; 4 blow out the candle or move it away from the curtain; 5 one plug in each socket. Technique: return to the opening question."},{"slot_index":16,"teacher_says":"Last thing. How sure are you? Pick a face. Happy face means very sure.","watch_for":"Learners: one runner per table at a touch screen, or everyone in turn if there is time. Faces, no numbers. Ask two learners which emergency they know best. Technique: self-assessment with faces."}],"verify_before_teaching":["NO PRINTING. Pictures are on the screens and learners write on the whiteboard tables.","BEFORE learners arrive, write KITCHEN, BATHROOM, BEDROOM and LIVING ROOM in marker in a corner of four tables (step 5), as in Our First Flat.","Draw the model FIRE card (step 11) on a whiteboard, because the next slide replaces it.","Pens: two colours per learner (the stations and the card check add in a different colour).","Check the ''Who do I call?'' card matches your college''s advice: some learners will call a support worker or key worker before the landlord. Gas emergency 0800 111 999 is the UK national number.","Bring one real cleaning bottle with a danger sign on it for step 2, if you can.","The danger-hunt circles were checked on the picture. Tap each of the five once in the preview.","The whole class moves twice: to the touch screens at step 6, and back to the tables at step 10. At steps 15 and 17 only one person per table goes to a screen.","With fewer than four tables, set the station rounds to the number of tables in the designer.","Pictures: the kitchen is a Canva AI picture (checked: no words, five clear dangers). The electrics, candles, cleaning basket, food and people pictures are Kim''s own, from Books 3 and 4. All are in the app''s media storage."],"safety_note":"Fire, gas and break-in advice follows standard UK guidance (fire services, National Gas Emergency Service, police): get out and call 999; never throw water on a pan fire; with a gas smell no switches or flames, windows open, go out, call 0800 111 999; do not go into a home that has been broken into.","brief":{"topic":"Our flat: cleaning, chemicals and emergencies","level":"Entry 1","department":"Adult Skills","three_screens":true}}'::jsonb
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
  -- 1 · Is it safe? (3 min)
  (0, 'Is it safe?', 'Launch', 3, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/kitchen-hook.jpg","file_name":"kitchen-hook.jpg"}',
    null),

  -- 2 · Guess the sign (2 min)
  (1, 'Guess the sign', 'Establish', 2, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/signs-guess.jpg","file_name":"signs-guess.jpg"}',
    null),

  -- 3 · Danger signs (2 min)
  (2, 'Danger signs', 'Establish', 2, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/signs-named.jpg","file_name":"signs-named.jpg"}',
    null),

  -- 4 · Thumbs up, thumbs down (2 min)
  (3, 'Thumbs up, thumbs down', 'Establish', 2, 'screen1_continue',
    '{"type":"designed_slide","layout":"steps","look":"calm","kicker":"Thumbs up or thumbs down?","title":"Cleaning products","points":["Put bleach in a drink bottle.","Wear gloves when you clean.","Mix two cleaners to make it stronger.","Open a window when you clean.","Keep cleaners next to the food.","Put the lid back on."],"chip":"Show me your thumbs"}',
    null),

  -- 5 · Cleaning stations (11 min)
  (4, 'Cleaning stations', 'Establish', 11, 'screen1_continue',
    '{"type":"rotation_timer","label":"Your table is a room. What do you clean? What do you clean it with? Write one safe rule.","details":"Round 1: write or draw it.\nRounds 2 to 4: move on. Add what they missed, in a different colour.","rounds":4,"round_secs":140,"move_secs":20,"move_text":"Move to the next room. Take your pen."}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/cleaning-words.jpg","file_name":"cleaning-words.jpg"}'),

  -- 6 · Danger hunt (4 min)
  (5, 'Danger hunt', 'Apply', 4, 'screen1_continue',
    '{"type":"hazard_hotspots","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/kitchen-dangers.jpg","title":"Tap the 5 dangers!","hotspots":[{"id":"bottle","x":19.7,"y":47,"r":5,"label":"bleach in a drink bottle"},{"id":"spray","x":42,"y":49,"r":4.5,"label":"spray by the bread"},{"id":"lid","x":57.5,"y":59,"r":5,"label":"lid off"},{"id":"candle","x":58.7,"y":32,"r":4,"label":"candle by curtain"},{"id":"plugs","x":86.7,"y":56,"r":7,"label":"plug on plug"}]}',
    null),

  -- 7 · Which cupboard? (4 min)
  (6, 'Which cupboard?', 'Apply', 4, 'screen1_continue',
    '{"type":"whiteboard","title":"Which cupboard? Draw a line.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/wb-put-away.jpg"}',
    null),

  -- 8 · Safe or not? (4 min)
  (7, 'Safe or not?', 'Apply', 4, 'screen1_continue',
    '{"type":"whiteboard","title":"Safe? Draw a tick or a cross.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/wb-safe-unsafe.jpg"}',
    null),

  -- 9 · What do you do first? (5 min)
  (8, 'What do you do first?', 'Apply', 5, 'screen1_continue',
    '{"type":"questions_answers","title":"What do you do first? Screen 1 v Screen 2","questions":[{"id":"smoke","kind":"multiple_choice","prompt":"The smoke alarm is beeping. There is smoke in the kitchen.","options":["Get out. Shut the door. Call 999.","Get your phone charger and your bag."],"correct_index":0},{"id":"pan","kind":"multiple_choice","prompt":"A pan of oil is on fire.","options":["Throw water on it.","Turn off the heat if it is safe. Get out. Call 999."],"correct_index":1},{"id":"gas","kind":"multiple_choice","prompt":"You can smell gas.","options":["Turn on the light to look.","Open the windows. Do not touch switches. Go out. Call the gas number."],"correct_index":1},{"id":"water","kind":"multiple_choice","prompt":"Water is pouring from under the sink.","options":["Turn off the water at the stop tap. Tell your landlord.","Put a towel on it and go to bed."],"correct_index":0},{"id":"breakin","kind":"multiple_choice","prompt":"You come home. Your front door is broken open.","options":["Go in and look.","Do not go in. Go somewhere safe. Call 999."],"correct_index":1},{"id":"lock","kind":"multiple_choice","prompt":"Your door lock is broken. It will not lock.","options":["Tell your landlord today.","Leave it. It is fine."],"correct_index":0},{"id":"stranger","kind":"multiple_choice","prompt":"A man knocks. He says he is from the gas. He has no badge.","options":["Let him in.","Ask for ID. Say come back later. Call someone you trust."],"correct_index":1}]}',
    null),

  -- 10 · Spin for your emergency (2 min)
  (9, 'Spin for your emergency', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"wheel_spinner","prompt":"Spin for your table''s emergency","items":["Fire","Leak","Break-in"]}',
    null),

  -- 11 · A good card (1 min)
  (10, 'A good card', 'Demonstrate', 1, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/card-model.jpg","file_name":"card-model.jpg"}',
    null),

  -- 12 · Make your card (8 min)
  (11, 'Make your card', 'Demonstrate', 8, 'screen1_continue',
    '{"type":"designed_slide","layout":"steps","look":"calm","kicker":"On your table","title":"Make an emergency card","points":["Draw it.","1. The first thing you do.","2. Who you call.","Stretch: one thing you must NEVER do."],"chip":"Who do I call? It is on the touch screen.","timer_secs":480}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/who-to-call.jpg","file_name":"who-to-call.jpg"}'),

  -- 13 · Check another card (4 min)
  (12, 'Check another card', 'Demonstrate', 4, 'screen1_continue',
    '{"type":"rotation_timer","label":"Read their card. Is the first thing right? Tick it, fix it, add one thing.","details":"Rounds 1 and 2: move on. Use a different colour.","rounds":2,"round_secs":90,"move_secs":20,"move_text":"Move to the next table. Take your pen."}',
    null),

  -- 14 · Test your card (2 min)
  (13, 'Test your card', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"designed_slide","layout":"statement","look":"bold","kicker":"Test it!","title":"When I shout your emergency, act out your card.","text":"Everyone else: is it right? Thumbs up or thumbs down."}',
    null),

  -- 15 · Our emergency cards (3 min)
  (14, 'Our emergency cards', 'Demonstrate', 3, 'screen1_continue',
    '{"type":"padlet","title":"Our emergency cards","question":"One person from each table: type your emergency, the first thing you do, and who you call."}',
    null),

  -- 16 · Fix it! (2 min)
  (15, 'Fix it!', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/kim-flat-clean-safe/kitchen-fix.jpg","file_name":"kitchen-fix.jpg"}',
    null),

  -- 17 · How sure are you? (2 min)
  (16, 'How sure are you?', 'Demonstrate', 2, 'screen2_submit',
    '{"type":"confidence_checker","prompt":"How sure are you that you know what to do in an emergency in your flat?","scale_mode":"emoji","max":5}',
    null)
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, touch);
