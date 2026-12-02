-- ─────────────────────────────────────────────────────────────
-- CHILL CAFÉ · 60 minutes · 6 steps · Skills for Life, Entry 1 and 2
-- A lunchtime wind-down, not a lesson. Free choice, drop in and out.
-- Big screen: soft café music and rain (YouTube, about 8 hours).
-- Touch screens: café words Wordwall, tap-what-you-like menu board, draw-your-order
-- whiteboard, and a Spot the Difference (five differences). Tutor presses Next about every 12 to 14 minutes.
-- Tables: doodling or writing a favourite order on the whiteboard tables. No printing.
-- Generated: edit the lesson in the Stage Designer afterwards, not here.
--
-- Run once in the SQL editor. Re-running inserts a second copy.
-- Each row is: big screen, then touch screens. null means the touch screens
-- show the same as the big screen.
-- The pictures are in the app's media storage (lesson-media/lessons/chill-cafe/),
-- so they show straight away. Copies are kept in public/lessons/chill-cafe/.
-- ─────────────────────────────────────────────────────────────

with new_lesson as (
  insert into lessons (title, description, estimated_duration_mins, featured, ai_generated, generated_at, ai_notes, category)
  values (
    'Chill Café: lunchtime wind-down',
    '60 minutes, Skills for Life Entry 1 and 2. A rainy-day café for lunch: soft café music and rain on the big screen, café words, a tap-what-you-like menu, a draw-your-order whiteboard and a Spot the Difference on the touch screens, and doodling at the whiteboard tables. Drop in and out. No scores, no timers, nothing printed. Light café vocabulary, never taught.',
    60, false, true, now(),
    '{"rationale":"A lunchtime wind-down, not a lesson. There is no objective to hit. The room is a rainy-day café with three things always going: the big screen plays soft café music and rain, the touch screens carry calm games that change when the tutor presses Next, and the whiteboard tables are open for doodling, writing a favourite order or table games. Learners can sit, eat, drift between activities or do nothing at all. Light café vocabulary (tea, coffee, juice, cake, sandwich, soup, Can I have..., How much is it?) is hidden in the games and pictures and is never taught. Entry 1 and Entry 2 together, so nothing needs reading beyond single words. Nothing is printed; whiteboards and pens only.","objectives":[],"run_sheet":[{"slot_index":0,"teacher_says":"Welcome to the Chill Café. Sit where you like. Eat, chat, play a game on the screens, doodle on the tables, or just rest. Nothing is marked and there are no scores.","watch_for":"Learners: arriving over several minutes, sitting where they like, eating. Press Play on the big screen if the music has not started (browsers sometimes block autoplay). Touch screens show what is on. You are the host, not the teacher. Technique: set a calm tone and a no-pressure invitation."},{"slot_index":1,"teacher_says":"If you fancy a game, the screens have a café words match. Drag the word to its meaning. Take as long as you like.","watch_for":"Learners: at the tables or at the touch screens, as they choose. Wordwall Match up, At the café - Vocabulary. Text matches (white coffee, black coffee, espresso, cappuccino, sparkling water, still water, tea, egg sandwich, white bread, brown bread), so sit with anyone who struggles to read and say the words aloud. Wordwall plays on its own on each screen and saves nothing. Advance when the screens go quiet, about 14 minutes. Technique: choice, low stakes, vocabulary as play."},{"slot_index":2,"teacher_says":"On the screens, tap what you would like. Tea, coffee, juice, cake, a sandwich, soup. Tap one and its name appears.","watch_for":"Learners: at the touch screens or watching from the tables. Each screen finds the hotspots for itself; a wrong tap shows a cross. Say the names back to anyone who taps: ''Would you like tea?'' ''Yes please.'' No one has to answer in full sentences. Technique: modelling language naturally in conversation, never drilling."},{"slot_index":3,"teacher_says":"Draw what you would order at a café. A drink, a snack, anything. If you fancy, show the person next to you.","watch_for":"Learners: at the touch screens drawing with a finger; at the tables learners can draw or write their favourite order on the whiteboard table with the pens. The big screen stays on the music. Drawings are only shown on the big screen if you switch the host to the whiteboard; leave them private unless a learner wants to share. If someone shows you, ask: ''Can I have a ...?'' ''How much is it?'' Technique: drawing counts as writing; ask for a real order."},{"slot_index":4,"teacher_says":"Last game: two café pictures, five differences. Work together if you like. Tap the difference.","watch_for":"Learners: at the touch screens, in pairs or small groups, or watching the big screen. The big screen shows the same puzzle, so the music from the video pauses while it is open; play a playlist on a speaker if you want music throughout. The five differences: the lamp on the left is red (not yellow); the poster is missing; the plant on the shelf is missing; the cherry on the cake is missing; the mug on the left table is orange (not blue). Progress is saved by session and slot. Technique: shared looking, no reading, easy to join and leave."},{"slot_index":5,"teacher_says":"The Chill Café is closing in five minutes. Finish your game, tidy your plates and wipe the screens.","watch_for":"Learners: wherever they are. Wipe the touch screens and the whiteboard tables (food and pens). Say thank you to everyone as they leave. No round of feedback, no closing question. Technique: a gentle close with nothing to perform."}],"verify_before_teaching":["Play the big screen music before the session. The ambience is Calmed By Nature, ''Fall Coffee Shop Bookstore Ambience with Relaxing Jazz Music & Rain Sounds [No Mid Roll Ads]'', about 8 hours. It was chosen from the title and description and has not been listened to. Check it plays and suits the room.","If the video ever ends the lesson moves on by itself; this one is long enough for the session. Browsers sometimes block autoplay with sound: press Play on the big screen.","The Wordwall (step 2) is At the café - Vocabulary, a text Match up by another teacher (white coffee, black coffee, espresso, cappuccino, sparkling water, still water, tea, egg sandwich, white bread, brown bread). It could not be played from here (the page would not finish loading in the pane): open it in Preview and drag one item first.","Spot the Difference (step 5) replaces the big-screen music while it is open because it uses one shared screen for all three roles. Count: five differences, checked on the pictures.","The welcome and closing stills are Canva AI photos with no writing. Together they show eight adults: women and men, a mix of ethnicities, a turban, a hijab, a wheelchair user and a walking cane, and ages from the twenties to the sixties. Look at both once in Preview.","Food and drink are expected. Wipe the touch screens and whiteboard tables at the end.","Nothing is printed. Whiteboard tables and pens only."],"safety_note":null,"brief":{"topic":"Chill Café: a lunchtime wind-down with light café vocabulary","level":"Entry 1 and Entry 2","department":"Skills for Life","three_screens":true}}'::jsonb,
    'Other'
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
  (0, 'Welcome to the Chill Café', 'Launch', 3, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=c18WZZa4KIA"}',
    '{"type":"designed_slide","layout":"cover","look":"calm","kicker":"The Chill Café is open","title":"Do what you fancy","text":"Sit, eat and chill. Games here. Doodles on the tables. No scores, no rush.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/chill-cafe/welcome.jpg"}'),

  (1, 'Café words', 'Establish', 14, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=c18WZZa4KIA"}',
    '{"type":"embed","url":"https://wordwall.net/embed/7b9b605f5c794ca59c218ecd6f9c4c29?themeId=1&templateId=3&fontStackId=0","description":"Wordwall Match up, At the café - Vocabulary: café words to drag onto their meanings (white coffee, black coffee, espresso, cappuccino, sparkling water, still water, tea, egg sandwich, white bread, brown bread). Plays on its own on each screen and saves nothing."}'),

  (2, 'Tap what you would like', 'Establish', 12, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=c18WZZa4KIA"}',
    '{"type":"hazard_hotspots","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/chill-cafe/menu-board.png","title":"Tap what you would like","hotspots":[{"id":"tea","x":18.75,"y":28.6,"r":12,"label":"tea"},{"id":"coffee","x":50.0,"y":28.6,"r":12,"label":"coffee"},{"id":"juice","x":81.25,"y":28.6,"r":12,"label":"juice"},{"id":"cake","x":18.75,"y":72.6,"r":12,"label":"cake"},{"id":"sandwich","x":50.0,"y":72.6,"r":12,"label":"sandwich"},{"id":"soup","x":81.25,"y":72.6,"r":12,"label":"soup"}]}'),

  (3, 'Draw what you would order', 'Apply', 14, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=c18WZZa4KIA"}',
    '{"type":"whiteboard","title":"Draw what you would order","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/chill-cafe/order-table.png","file_name":"order-table.png"}'),

  (4, 'Spot the difference', 'Apply', 12, 'screen1_continue',
    '{"type":"spot_difference","reference_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/chill-cafe/cafe-a.png","comparison_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/chill-cafe/cafe-b.png","total_differences":5,"hotspots":[{"id":"poster","x":71.88,"y":27.0,"r":8,"label":"poster"},{"id":"lamp","x":20.62,"y":6.5,"r":5.5,"label":"lamp colour"},{"id":"cake","x":62.88,"y":73.2,"r":4.5,"label":"cherry on the cake"},{"id":"mug","x":24.81,"y":74.8,"r":4.5,"label":"mug colour"},{"id":"plant","x":39.69,"y":27.5,"r":6,"label":"plant"}],"title":"Spot the 5 differences"}',
    null),

  (5, 'The café is closing', 'Demonstrate', 5, 'screen1_continue',
    '{"type":"youtube","url":"https://www.youtube.com/watch?v=c18WZZa4KIA"}',
    '{"type":"designed_slide","layout":"cover","look":"calm","kicker":"The Chill Café is closing","title":"Thank you for coming","text":"See you next time.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/chill-cafe/closing.jpg"}')
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, touch);
