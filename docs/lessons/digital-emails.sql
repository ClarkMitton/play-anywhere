-- ─────────────────────────────────────────────────────────────
-- DIGITAL SKILLS: EMAILS · 60 minutes · 18 steps · Entry 2 · room (touch screens)
-- Built on the Canva deck "Emails: send it!", two YouTube clips (New EdTech Classroom,
-- GCFGlobal), the Wordwall "Email vocabulary" and three solo games.
-- No printing: learners write on the whiteboard tables.
-- Generated: edit the lesson in the Stage Designer afterwards, not here.
--
-- Run once in the SQL editor. Re-running inserts a second copy.
-- Each row is: big screen, then touch screens. null means the touch screens
-- show the same as the big screen.
-- The pictures are in the app's own media storage (lesson-media/lessons/digital-emails/),
-- so they show straight away. Copies are kept in public/lessons/digital-emails/.
-- ─────────────────────────────────────────────────────────────

with new_lesson as (
  insert into lessons (title, description, estimated_duration_mins, featured, ai_generated, generated_at, ai_notes)
  values (
    'Digital Skills: Emails (Send It!)',
    'Digital skills for Entry 2: the email screen, reply / reply all / forward, safe or spam, and writing an email with an attachment. Amina is ill and must email her tutor her doctor''s note. Built on a Canva deck, two short videos, a Wordwall and three solo games, with two whiteboard table tasks. No printing needed.',
    60,
    false,
    true,
    now(),
    '{"rationale":"One story runs through the hour: Amina is ill and must email her tutor with her doctor''s note. Learners say if they could do it in minute one and again at the end. A Canva deck made for this lesson carries the teaching (the email screen, a good subject, reply / reply all / forward, five spam clues, the checklist for Amina''s email). Two short videos show it on a real screen, each with a watching task. The first table task judges six emails as safe or spam; one trip to the touch screens covers four solo games (label the email screen, a Wordwall match-up of ten email words, icon pairs, the steps to send a file in order); the last table task is writing Amina''s email on the table and checking another table''s against the checklist. Nothing is printed.","objectives":["Name the parts of an email screen and what they do: To, CC, Subject, Attach, Send, Inbox.","Choose reply, reply all, forward or attach for a job.","Decide if an email is safe or spam and say which clue shows it.","Write a short email with a clear subject, a greeting, a message and a sign-off, and say how to attach a file."],"run_sheet":[{"slot_index":0,"teacher_says":"Amina is ill today. She must email her tutor and send her doctor''s note. Can she do it? Can you? Thumbs up: I can send an email. Thumbs in the middle: a little. Thumbs down: not yet.","watch_for":"Learners: standing at the tables, each with a pen. Count the thumbs roughly and remember it: the same question ends the lesson. Ask two learners who they email (family, college, work, doctor). Technique: open a question now, answer it at the end."},{"slot_index":1,"teacher_says":"What email words do you know? Write them on your table. Any words: send, inbox, password, at. One minute.","watch_for":"Learners: at the tables, writing. Do it before teaching any word. Walk round and note which tables know attach, subject, reply. Read two tables'' lists aloud. Technique: find out what they know first."},{"slot_index":2,"teacher_says":"This is the email screen. Point and say with me: To. CC. Subject. Message. Attach (the paperclip). Send. Which words were on your table already? Tick them.","watch_for":"Learners: at the tables. To is who you write to, CC sends a copy, Subject is what it is about, Attach adds a file (a photo, a letter, a note). Mime a paperclip with your fingers for attach: learners copy it. Technique: name it, gesture it, then check their own lists."},{"slot_index":3,"teacher_says":"Say this BEFORE the clip starts: a teacher shows how to write an email. Listen for three things. What goes in ''To''? What is a good subject? How does he start the email? Write on your table.","watch_for":"Learners: at the tables, writing as they watch. ''How to Send an Email in Gmail'' (New EdTech Classroom), 1:13 to 3:39, then it moves on by itself. Answers: To is the email address of the person; the subject is short: ''Absent tomorrow'', not empty and not a whole sentence; he starts ''Dear Mr J,'' and signs off ''Thanks'' or ''Best''. American English and quite fast: pause once if needed. Technique: a watching task set before the clip."},{"slot_index":4,"teacher_says":"What did you hear? A good subject is short and clear. Now write a subject on your table for this: you are late for class. And this: you need a new timetable.","watch_for":"Learners: at the tables, writing. These are the questions they listened for. Good answers: ''Late today'', ''New timetable please''. Too long: ''Hello I am writing because...''. Technique: open the floor to the watching task, then use it straight away."},{"slot_index":5,"teacher_says":"Show me with fingers: one for reply, two for reply all, three for forward. Your tutor asks: are you coming tomorrow? Your friend sends a funny photo and your brother wants to see it. Your class group asks: who wants pizza on Friday, and everyone needs your answer.","watch_for":"Learners: at the tables, showing fingers. Answers: 1 reply, 3 forward, 2 reply all. Reply all by mistake is a real worry: everyone sees your answer. Technique: a quick check where they stand, with fingers."},{"slot_index":6,"teacher_says":"Say this BEFORE the clip starts: this is an inbox. Listen: what do new emails look like? Who gets a reply all? Why be careful with attachments? Write on your table.","watch_for":"Learners: at the tables, writing. ''Gmail: Responding to Email'' (GCFGlobal), 0:18 to 2:58, then it moves on by itself. Answers: unread emails are in bold, in a different colour; reply all goes to everyone who got the email; some attachments have viruses, so do not open one you are not sure about. It shows the sender, subject and date for each email. Technique: a watching task set before the clip."},{"slot_index":7,"teacher_says":"Why be careful? Some emails are spam: they want your money or your password. Five clues. Read them with me. Which clue is the worst?","watch_for":"Learners: at the tables. Spam can come from a name you know, so the clues matter more than the name. Never type a password or bank details because an email asks. If they are not sure, ask someone or delete it. Technique: open the floor to the last question, then name the clues."},{"slot_index":8,"teacher_says":"Six emails in an inbox. Write 1 to 6 on your table. Safe or spam? For each spam, write the clue number. You have six minutes.","watch_for":"Learners: at the tables. TABLE TASK 1. Keep this slide up and start a 6 minute timer over it from the remote (Timer, Add Timer). Answers on the next slide: 1 safe, 2 spam (clues 2, 5), 3 safe, 4 spam (clues 1, 2, 3, 4: ''deliverry'', ''wating''), 5 spam (clues 1, 2), 6 safe. Number 3 is a trap: it has an attachment, but it is from Mum and expected. Stretch: write your own spam email with three clues hidden in it, for another table to find. Technique: judge real examples against criteria."},{"slot_index":9,"teacher_says":"Check your table. Who got all six? Which clue helped most? Then: now walk to the touch screens.","watch_for":"Learners: at the tables, then MOVE. Ask about number 4: what is wrong with the spelling? (deliverry, wating). Then send the class to the touch screens, half at each. Technique: self-check against the answer."},{"slot_index":10,"teacher_says":"At your screen: drag each word to its place on the email screen. Take turns. Say the word before you drag it.","watch_for":"Learners: at the touch screens, half the class at each. This trip covers this step and the next three. The screen has no words on its parts, so learners must know them: the paperclip is Attach, the blue arrow button is Send. Waiting learners say what each part is for. Technique: label from memory, with instant feedback."},{"slot_index":11,"teacher_says":"Take turns. Drag one word each. Read the meaning out loud first.","watch_for":"Learners: at the touch screens. New words here: compose (write a new email), draft (an email you have not finished), recipient (who you are writing to). Act them when they come up. Technique: a game in learners'' hands, read aloud before it is tapped."},{"slot_index":12,"teacher_says":"Turn two cards. An icon and its word? A pair! Take turns. Say the word each time.","watch_for":"Learners: at the touch screens. Emails use icons more than words, so this is the skill they need at home. Star marks an important email to find it later. Technique: a memory game on the key icons."},{"slot_index":13,"teacher_says":"Amina wants to send her doctor''s note. Put her steps in order. Then say clearly: back to the tables.","watch_for":"Learners: at the touch screens. Several middle orders work in real life (you can attach before writing the message); the app wants this one, so say so if a screen argues. The point: Compose first, Send last, check before sending. Then MOVE back to the tables. Technique: sequence a real task."},{"slot_index":14,"teacher_says":"Now you write Amina''s email. Write it on your table like an email screen: To, Subject, Dear..., your message, Thank you, your name. Then draw the paperclip and write the file: doctors-note.jpg.","watch_for":"Learners: back at the tables. Draw an empty email screen on the board and write a model: To: sam.patel@college.ac.uk / Subject: Absent today / Dear Sam, / I am ill today and I can not come to class. I attach my doctor''s note. / Thank you, / Amina / 📎 doctors-note.jpg. Then rub out the message part so tables write their own. Technique: show a model and the success criteria before the task."},{"slot_index":15,"teacher_says":"Write the email on your table. Five minutes. Then you move to the next table, check their email against the six points, tick what is there and add one thing that is missing.","watch_for":"Learners: at the tables. TABLE TASK 2, and the proof of all four objectives. Keep this slide up and start a timer over it from the remote: 5 minutes, then 5 more after the move. Good email: an address in To, a short subject, Dear and a name, two or three sentences, Thank you and a name, the paperclip with a file name. Round 2: tables move one place, tick each of the six points and add one missing thing in a different colour. Stretch: write the tutor''s reply (''Get well soon, see you tomorrow''), or say who they would CC (a classmate, to take notes). Technique: create, then check another table''s work against the criteria."},{"slot_index":16,"teacher_says":"Go back to your own table and read the ticks. Then one person from each table: type your subject and your first sentence.","watch_for":"Learners: at the tables. One runner per table goes to a screen. Read each one out: is the subject short and clear? Would a tutor understand it? The board keeps exactly what was typed. Technique: capture the product, and send a runner, not the room."},{"slot_index":17,"teacher_says":"The first question again. Can Amina do it? Can you? Thumbs up, middle or down. Then: where is the paperclip on your phone? Show the person next to you.","watch_for":"Learners: at the tables. Compare the thumbs with minute one and say so. Learners with a phone can find the paperclip in their own email app; nobody has to open their real emails. Technique: close the loop on the opening question."}],"verify_before_teaching":["Nothing is printed. Learners write on the whiteboard tables at steps 2, 4, 5, 7, 9 and 16, so every learner needs a pen and the tables need wiping first.","Watch both clips. ''How to Send an Email in Gmail'' (New EdTech Classroom) plays 1:13 to 3:39: compose, To, a short subject (''Absent tomorrow''), Dear Mr J, signing off. ''Gmail: Responding to Email'' (GCFGlobal) plays 0:18 to 2:58: the inbox, unread in bold, reply / reply all / forward, attachments and viruses. Both are American English, quite fast, and show older Gmail screens. Their transcripts were read in full when the lesson was built.","Open the Wordwall ''Email vocabulary'' (step 12) on a touch screen once: 10 words and meanings.","Steps 9 and 16: keep the slide up and start a timer over it from the remote (Timer, Add Timer), so the inbox and the checklist stay on screen.","The six emails in step 9 are made up for the lesson: no real company, bank or delivery firm is named. Number 3 (Mum, with an attachment) is a deliberate trap: it is safe.","Step 11: check the six pins sit on the right parts of the email screen in the preview, and move any that miss.","The Canva deck (''Emails: send it!'', 8 slides, in Clark''s Canva) shows Amina (a woman in a hijab) on the cover and story slides, a young South Asian man and an older Black man. No wheelchair user, although the brief asked for one.","The whole class moves twice: to the touch screens after step 10, and back to the tables after step 14. At step 17 one person per table goes to a screen.","Nobody opens their own email account in the lesson. The last step only asks learners to find the paperclip in an email app if they want to."],"safety_note":null,"media_requests":[],"brief":{"topic":"Emails: key words, safe or spam, and sending a file","level":"Entry 2","department":"Science and Digital","three_screens":true}}'::jsonb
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
  -- 1 · Amina is ill (2 min)
  (0, 'Amina is ill', 'Launch', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-02-amina.jpg","file_name":"em-02-amina.jpg"}',
    null),

  -- 2 · Email words (2 min)
  (1, 'Email words', 'Launch', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-03-words.jpg","file_name":"em-03-words.jpg"}',
    null),

  -- 3 · The email screen (2 min)
  (2, 'The email screen', 'Establish', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-04-screen.jpg","file_name":"em-04-screen.jpg"}',
    null),

  -- 4 · Video: writing an email (4 min)
  (3, 'Video: writing an email', 'Establish', 4, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=zfuvY5HlztU&start=73&end=219"}',
    '{"type":"text_slide","text":"Listen for:\n1  What goes in ''To''?\n2  A good subject\n3  How does he start the email?","size":"lg"}'),

  -- 5 · A good subject (2 min)
  (4, 'A good subject', 'Establish', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-05-subject.jpg","file_name":"em-05-subject.jpg"}',
    null),

  -- 6 · Reply, reply all, forward (2 min)
  (5, 'Reply, reply all, forward', 'Establish', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-06-reply.jpg","file_name":"em-06-reply.jpg"}',
    null),

  -- 7 · Video: the inbox (4 min)
  (6, 'Video: the inbox', 'Establish', 4, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=a9e7XNo4agE&start=18&end=178"}',
    '{"type":"text_slide","text":"Listen for:\n1  New emails look ...?\n2  Reply all goes to ...?\n3  Why be careful with\n    attachments?","size":"lg"}'),

  -- 8 · Safe or spam? (2 min)
  (7, 'Safe or spam?', 'Establish', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-07-spam.jpg","file_name":"em-07-spam.jpg"}',
    null),

  -- 9 · Safe or spam? Six emails (7 min)
  (8, 'Safe or spam? Six emails', 'Apply', 7, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-spam-inbox-v2.jpg","file_name":"em-spam-inbox-v2.jpg"}',
    null),

  -- 10 · Safe or spam? Answers (2 min)
  (9, 'Safe or spam? Answers', 'Apply', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-spam-answers-v2.jpg","file_name":"em-spam-answers-v2.jpg"}',
    null),

  -- 11 · Label the email screen (4 min)
  (10, 'Label the email screen', 'Apply', 4, 'screen1_continue',
    '{"type":"match_sort","mode":"label","title":"Label the email screen","prompt":"Drag each word to its place.","image_url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-compose-label-v2.jpg","labels":[{"text":"To"},{"text":"CC"},{"text":"Subject"},{"text":"Message"},{"text":"Attach"},{"text":"Send"}],"label_at":[{"x":18.2,"y":23.6},{"x":18.2,"y":33.8},{"x":18.2,"y":44},{"x":60,"y":62},{"x":34.4,"y":85.2},{"x":21.9,"y":85.6}]}',
    null),

  -- 12 · Email words: match (4 min)
  (11, 'Email words: match', 'Apply', 4, 'screen1_continue',
    '{"type":"text_slide","text":"Match the word\nto what it means.","size":"lg"}',
    '{"type":"embed","url":"https://wordwall.net/embed/f1d40f61417649229917f1193900b17c?themeId=3","description":"Wordwall ''Email vocabulary'' (Match up). Drag 10 words to their meanings: subject, compose, attachment, inbox, CC, spam, draft, forward, reply, recipient."}'),

  -- 13 · Icon pairs (3 min)
  (12, 'Icon pairs', 'Apply', 3, 'screen1_continue',
    '{"type":"pairs_game","title":"Find the pairs","prompt":"Find the icon and its word.","pairs":[{"a":{"text":"📎"},"b":{"text":"Attach"}},{"a":{"text":"↩️"},"b":{"text":"Reply"}},{"a":{"text":"➡️"},"b":{"text":"Forward"}},{"a":{"text":"🗑️"},"b":{"text":"Delete"}},{"a":{"text":"📥"},"b":{"text":"Inbox"}},{"a":{"text":"✏️"},"b":{"text":"Compose"}},{"a":{"text":"⭐"},"b":{"text":"Star"}},{"a":{"text":"🚫"},"b":{"text":"Spam"}}],"moves":true}',
    null),

  -- 14 · Send a file: in order (3 min)
  (13, 'Send a file: in order', 'Apply', 3, 'screen1_continue',
    '{"type":"rank_order","title":"Send a file","prompt":"Put the steps in order.","items":[{"text":"Click Compose"},{"text":"Type the email address in To"},{"text":"Write a short subject"},{"text":"Write your message"},{"text":"Click the paperclip 📎"},{"text":"Choose your file"},{"text":"Check it"},{"text":"Click Send"}],"top_label":"First","bottom_label":"Last"}',
    null),

  -- 15 · Your turn: Amina's email (2 min)
  (14, 'Your turn: Amina''s email', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-08-your-turn.jpg","file_name":"em-08-your-turn.jpg"}',
    null),

  -- 16 · Write Amina's email (10 min)
  (15, 'Write Amina''s email', 'Demonstrate', 10, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-08-your-turn.jpg","file_name":"em-08-your-turn.jpg"}',
    null),

  -- 17 · Our subject lines (3 min)
  (16, 'Our subject lines', 'Demonstrate', 3, 'screen1_continue',
    '{"type":"padlet","title":"Amina''s email","question":"One person from each table: type your subject and your first sentence.\nExample: Absent today. I am ill and I can not come to class."}',
    null),

  -- 18 · Can you do it now? (2 min)
  (17, 'Can you do it now?', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"image","url":"https://c--83adc026-384c-46b1-b553-433912dce34c-prod.lovable.cloud/storage/v1/object/public/lesson-media/lessons/digital-emails/em-02-amina.jpg","file_name":"em-02-amina.jpg"}',
    null)
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, touch);
