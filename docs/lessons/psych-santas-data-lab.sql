-- ─────────────────────────────────────────────────────────────
-- SANTA'S DATA LAB · correlations · GCSE psychology · 60 minutes · 22 steps
-- The last lesson before Christmas. One idea: correlation is not causation.
-- Corners game (feet vote), festive scattergraph reveals, Plot it, elf! (Canva Code),
-- a whiteboard prediction shown beside the real data, invent-and-crack at the tables,
-- a Correlation or Cause? game show (Screen 1 v Screen 2), then Sort the sleigh
-- (strengths and weaknesses, Canva Code). No printing.
-- Run once in the SQL editor. Re-running inserts a second copy.
-- Pictures: lesson-media/lessons/psych-santas-data-lab/
-- ─────────────────────────────────────────────────────────────

with new_lesson as (
  insert into lessons (title, description, estimated_duration_mins, featured, ai_generated, generated_at, ai_notes)
  values (
    'Santa''s Data Lab: Correlation or Cause?',
    'GCSE psychology, the last lesson before Christmas. The class are Santa''s new data analysts: a corners game on festive correlations, plotting elf data on the touch screens, drawing a prediction beside the real graph, inventing tricky correlations at the tables, and a Correlation or Cause? game show. No printing.',
    60,
    false,
    true,
    now(),
    '{"rationale":"A last-lesson-before-Christmas session for GCSE psychology, built on Santa''s Data Lab: the class are the new analysts. One idea: a correlation shows two things are related, but not that one causes the other. Learners draw the three types from memory, then vote with their feet in the corners game before each festive scattergraph is revealed. A trip to the touch screens has them plot elf data point by point (Canva Code) and draw their prediction over blank axes, with their drawings shown beside the real data. Back at the tables, they invent their own festive correlations, ideally tricks, and crack each other''s. A lights-and-cats graph sets up the third variable, and the Correlation or Cause? game show (Screen 1 v Screen 2) lands the key weakness; teams then sort the strengths and weaknesses of correlations onto festive explanations (Canva Code), before an exam answer is captured on the shared board and the term ends on a word cloud.","objectives":["Identify positive, negative and no correlation on a scattergraph.","Plot data on a scattergraph and describe the relationship in a sentence.","Explain why a correlation cannot show cause and effect, using a third variable.","Create a festive correlation and judge whether another team''s shows cause or coincidence."],"run_sheet":[{"slot_index":0,"teacher_says":"Urgent message from the North Pole. Santa''s data team has gone home and the elves have a pile of Christmas data nobody can read. You are the new Data Lab. First job: at your table, list three things that go up at Christmas.","watch_for":"Learners: at the tables. Get the room festive from the first minute (music if you like). Expect: stress, spending, weight, hot chocolate, TV. Keep the lists: some come back later. Technique: a hook that gives them a role."},{"slot_index":1,"teacher_says":"Training first. On your table, draw three scattergraphs: positive, negative and no correlation. Label the axes with things from your list.","watch_for":"Learners: at the tables, drawing. Look for points scattered round a line, not a drawn line. Stretch: which of yours is the strongest correlation, and why? Technique: retrieval before the reveal."},{"slot_index":2,"teacher_says":"Check yours against these. Tick, fix, then tell me the best axes in the room.","watch_for":"Learners: at the tables. Ask two tables for their axes: laugh at the good ones. Technique: self-check against a model."},{"slot_index":3,"teacher_says":"Everyone up. Corner 1 is positive, corner 2 negative, corner 3 no correlation. I show you two Christmas things, you walk to your corner, then the data decides.","watch_for":"Learners: standing. Point to each corner as you say it (write POSITIVE, NEGATIVE, NONE on the nearest whiteboard table in each corner before the lesson). Technique: physical vote, everyone commits."},{"slot_index":4,"teacher_says":"Round one. Hours spent Christmas shopping, and stress. Twenty seconds: go to your corner. Then agree one reason.","watch_for":"Learners: moving to corners. Most will go positive. Ask one corner for its reason. Technique: predict before the reveal."},{"slot_index":5,"teacher_says":"Positive: more hours, more stress. Corner 1, take a bow. Now: is everyone on that line?","watch_for":"Learners: in corners. The point is the scatter, not a perfect line. Ask about outliers: a shopper who loves it? Technique: interpret the data, not just the label."},{"slot_index":6,"teacher_says":"Round two. The temperature outside, and hot chocolate sales. Go.","watch_for":"Learners: moving. Watch for a split between negative and positive: people read the axis the wrong way round. Technique: physical vote."},{"slot_index":7,"teacher_says":"Negative: as the temperature goes up, sales go down. Anyone in corner 1, how were you reading it?","watch_for":"Learners: in corners. Get one person to say the sentence frame out loud. Technique: say it as a sentence."},{"slot_index":8,"teacher_says":"Round three. The number of presents you get, and how happy you are. Choose carefully.","watch_for":"Learners: moving. Most go positive: that is the trap. Technique: physical vote."},{"slot_index":9,"teacher_says":"No correlation. More presents does not mean more happiness. So what does make Christmas happy?","watch_for":"Learners: in corners, then back towards the screens. A nice festive moment: let a few people answer. Then: half of you to each touch screen. Technique: a surprise that sticks."},{"slot_index":10,"teacher_says":"Half of you to each touch screen. The elves'' data is waiting: plot it point by point, then name the correlation. Take turns: a different person taps each point.","watch_for":"Learners: WHOLE-CLASS MOVE to the touch screens, half at each. Watch that everyone gets a turn. The cause bonus is the bridge to the game show. Technique: plot it yourself."},{"slot_index":11,"teacher_says":"Stay at your screen. Christmas jumper brightness, and exam grades. Draw the scatter your team predicts, then press Send to big screen.","watch_for":"Learners: at the touch screens, one or two drawing, the team deciding. Expect jokes: let them. Technique: predict by drawing."},{"slot_index":12,"teacher_says":"Your drawings are on the big screen. The real data is on your touch screen. How close were you?","watch_for":"Learners: at the touch screens. No correlation. Ask the team that drew a positive line to defend it. Then: back to your tables. Technique: your work beside the real thing."},{"slot_index":13,"teacher_says":"Back to your tables. Invent your own Christmas correlation and plot it on the table. Keep the type secret. Stretch: make it a trick, where two things are correlated but one does not cause the other.","watch_for":"Learners: WHOLE-CLASS MOVE back to the tables. Push for real-feeling data and labelled axes. The tricks are the gold: give them a nudge (sprouts eaten and winter coats bought?). Technique: create, then test on someone else."},{"slot_index":14,"teacher_says":"Move to the next table. Crack their correlation and write your verdict: cause, or something else behind both? Then move again.","watch_for":"Learners: moving round the tables twice. Look for verdicts that name a third variable. Technique: peer challenge."},{"slot_index":15,"teacher_says":"Back to your own table. Did they crack it? Hands up if your trick fooled someone.","watch_for":"Learners: at their own tables. Celebrate the best trick: it sets up the game show."},{"slot_index":16,"teacher_says":"A strong positive correlation: streets with more lights have more cats. So do Christmas lights attract cats?","watch_for":"Learners: at the tables. The answer is a third variable: longer streets have more houses, so more lights and more cats. Name it: a third variable, or extraneous variable. Technique: the trap before the rule."},{"slot_index":17,"teacher_says":"Game show time. Half of you to each touch screen. Screen 1 against Screen 2: correlation, or cause? Agree as a team before you tap.","watch_for":"Learners: WHOLE-CLASS MOVE to the touch screens. The big screen reveals both answers and keeps score. After each question, ask the winning team for the third variable. Technique: team game with explanation."},{"slot_index":18,"teacher_says":"Stay at your screen. Strengths and weaknesses of correlations: drag each label onto the explanation it matches, then check. Take turns.","watch_for":"Learners: at the touch screens, the same teams as the game show. Strengths: shows direction and strength; can study things that would be unethical to change; quick and cheap with existing data. Weaknesses: cannot show cause and effect; a third variable; easy to misreport. Ask the first team done which weakness the game show was about. Technique: match, then explain in the exam answer next."},{"slot_index":19,"teacher_says":"Back to your tables. Exam question: one weakness of correlational research, with a festive example. Write it on the table, then one person types your best version on a touch screen.","watch_for":"Learners: back at the tables, then one runner per table. Good looks like: a correlation cannot show cause and effect (1), because a third variable could explain it, for example lights and cats both rise with longer streets (1). Technique: exam practice, captured as evidence."},{"slot_index":20,"teacher_says":"Last one. One word: your highlight of this term.","watch_for":"Learners: one runner per table, or everyone on the way out. End on a high."},{"slot_index":21,"teacher_says":"Case closed. Correlation is not causation. Merry Christmas, data team.","watch_for":"Learners: leaving. Music on."}],"verify_before_teaching":["Before the lesson, write POSITIVE, NEGATIVE and NONE on a whiteboard table in three corners of the room for the corners game (steps 4 to 10).","Play Plot it, elf! (Canva Code, step 11) through once on a touch screen.","Play Sort the sleigh (Canva Code, step 19) through once on a touch screen.","The scattergraph data is invented for the lesson. The jumper and cats graphs are deliberately silly.","Whiteboard tables yes, nothing printed. Learners need whiteboard pens at every table.","Optional: Christmas music for the start, the moves and the end.","Click through the preview: all three screens, every step."],"safety_note":null}'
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
  v.host::jsonb, v.t1::jsonb, v.t2::jsonb
from new_lesson nl, (values
  -- 1 · Urgent from the North Pole (2 min)
  (0, 'Urgent from the North Pole', 'Launch', 2, 'screen1_continue',
    '{"type":"designed_slide","layout":"cover","look":"night","kicker":"URGENT · FROM THE NORTH POLE","title":"Santa''s Data Lab needs you","text":"The elves have collected the Christmas data. Santa''s data team has gone home for the holidays. You are the new analysts.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/data-lab.jpg"}',
    '{"type":"text_slide","title":"Before we start","text":"Data Lab sign-in:\nAt your table, list THREE things\nthat go UP at Christmas.\nWrite them on the table.","size":"lg"}',
    '{"type":"text_slide","title":"Before we start","text":"Data Lab sign-in:\nAt your table, list THREE things\nthat go UP at Christmas.\nWrite them on the table.","size":"lg"}'),

  -- 2 · Warm-up: draw the three (2.5 min)
  (1, 'Warm-up: draw the three', 'Launch', 2.5, 'screen1_continue',
    '{"type":"designed_slide","layout":"question","look":"paper","kicker":"Data Lab training","title":"Draw three scattergraphs on your table","text":"One POSITIVE, one NEGATIVE, one with NO CORRELATION. Label both axes with something festive from your list.","chip":"2 minutes","timer_secs":120}',
    '{"type":"text_slide","title":"On your table","text":"Draw all three on your table:\npositive, negative, none.\nLabel the axes with something\nfrom your Christmas list.","size":"lg"}',
    '{"type":"text_slide","title":"On your table","text":"Draw all three on your table:\npositive, negative, none.\nLabel the axes with something\nfrom your Christmas list.","size":"lg"}'),

  -- 3 · Check the three (1 min)
  (2, 'Check the three', 'Launch', 1, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/three-correlations.png","file_name":"three-correlations.png","title":"Tick each of yours that matches. Fix any that don''t."}',
    '{"type":"text_slide","title":"Check yours","text":"Tick each one you got right.\nWhich one was hardest to draw?\nWhich table had the funniest axes?","size":"lg"}',
    '{"type":"text_slide","title":"Check yours","text":"Tick each one you got right.\nWhich one was hardest to draw?\nWhich table had the funniest axes?","size":"lg"}'),

  -- 4 · How the corners work (1 min)
  (3, 'How the corners work', 'Establish', 1, 'screen1_continue',
    '{"type":"designed_slide","layout":"steps","look":"bold","kicker":"Everyone up","title":"The corners game","points":["Corner 1 · POSITIVE","Corner 2 · NEGATIVE","Corner 3 · NO CORRELATION","You get 20 seconds to choose. Then the data decides."],"chip":"Stand up. Push your chairs in."}',
    '{"type":"text_slide","title":"The corners","text":"Corner 1 · POSITIVE\nCorner 2 · NEGATIVE\nCorner 3 · NO CORRELATION\n\nFind your three corners now.","size":"lg"}',
    '{"type":"text_slide","title":"The corners","text":"Corner 1 · POSITIVE\nCorner 2 · NEGATIVE\nCorner 3 · NO CORRELATION\n\nFind your three corners now.","size":"lg"}'),

  -- 5 · Corners 1: shopping vs stress (2 min)
  (4, 'Corners 1: shopping vs stress', 'Establish', 2, 'screen1_continue',
    '{"type":"designed_slide","layout":"question","look":"bold","kicker":"Corners · round 1","title":"Hours Christmas shopping vs stress","text":"Positive, negative or no correlation?\nWalk to your corner. You have 20 seconds.","chip":"Corner 1 POSITIVE · Corner 2 NEGATIVE · Corner 3 NONE"}',
    '{"type":"text_slide","title":"In your corner","text":"Agree ONE reason with the people in your corner.\nPick who will say it.\nCan you think of a real person who breaks the pattern?","size":"lg"}',
    '{"type":"text_slide","title":"In your corner","text":"Agree ONE reason with the people in your corner.\nPick who will say it.\nCan you think of a real person who breaks the pattern?","size":"lg"}'),

  -- 6 · Reveal 1 (1.5 min)
  (5, 'Reveal 1', 'Establish', 1.5, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/g-shopping-stress.png","file_name":"g-shopping-stress.png","title":"POSITIVE. Which corner had it?"}',
    '{"type":"text_slide","title":"Talk about it","text":"Who got it?\nFind the shopper in the bottom left:\nlots of hours, still calm.\nWhat could explain THEM?","size":"lg"}',
    '{"type":"text_slide","title":"Talk about it","text":"Who got it?\nFind the shopper in the bottom left:\nlots of hours, still calm.\nWhat could explain THEM?","size":"lg"}'),

  -- 7 · Corners 2: temperature vs hot chocolate (1.5 min)
  (6, 'Corners 2: temperature vs hot chocolate', 'Establish', 1.5, 'screen1_continue',
    '{"type":"designed_slide","layout":"question","look":"bold","kicker":"Corners · round 2","title":"Temperature outside vs hot chocolate sales","text":"Positive, negative or no correlation?\nWalk to your corner. You have 20 seconds.","chip":"Corner 1 POSITIVE · Corner 2 NEGATIVE · Corner 3 NONE"}',
    '{"type":"text_slide","title":"In your corner","text":"Agree ONE reason with the people in your corner.\nPick who will say it.\nCan you think of a real person who breaks the pattern?","size":"lg"}',
    '{"type":"text_slide","title":"In your corner","text":"Agree ONE reason with the people in your corner.\nPick who will say it.\nCan you think of a real person who breaks the pattern?","size":"lg"}'),

  -- 8 · Reveal 2 (1.5 min)
  (7, 'Reveal 2', 'Establish', 1.5, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/g-temp-chocolate.png","file_name":"g-temp-chocolate.png","title":"NEGATIVE. Warmer days, fewer hot chocolates."}',
    '{"type":"text_slide","title":"Talk about it","text":"If you chose POSITIVE:\nwhich way did you read it?\nSay it as a sentence:\n\"As ___ goes up, ___ goes ___.\"","size":"lg"}',
    '{"type":"text_slide","title":"Talk about it","text":"If you chose POSITIVE:\nwhich way did you read it?\nSay it as a sentence:\n\"As ___ goes up, ___ goes ___.\"","size":"lg"}'),

  -- 9 · Corners 3: presents vs happiness (1.5 min)
  (8, 'Corners 3: presents vs happiness', 'Establish', 1.5, 'screen1_continue',
    '{"type":"designed_slide","layout":"question","look":"bold","kicker":"Corners · round 3","title":"Number of presents vs happiness","text":"Positive, negative or no correlation?\nWalk to your corner. You have 20 seconds.","chip":"Corner 1 POSITIVE · Corner 2 NEGATIVE · Corner 3 NONE"}',
    '{"type":"text_slide","title":"In your corner","text":"Agree ONE reason with the people in your corner.\nPick who will say it.\nCan you think of a real person who breaks the pattern?","size":"lg"}',
    '{"type":"text_slide","title":"In your corner","text":"Agree ONE reason with the people in your corner.\nPick who will say it.\nCan you think of a real person who breaks the pattern?","size":"lg"}'),

  -- 10 · Reveal 3 (1.5 min)
  (9, 'Reveal 3', 'Establish', 1.5, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/g-presents-happiness.png","file_name":"g-presents-happiness.png","title":"NO CORRELATION. More presents, not more happiness."}',
    '{"type":"text_slide","title":"Talk about it","text":"Why might more presents\nNOT mean more happiness?\nWhat DOES make Christmas happy?","size":"lg"}',
    '{"type":"text_slide","title":"Talk about it","text":"Why might more presents\nNOT mean more happiness?\nWhat DOES make Christmas happy?","size":"lg"}'),

  -- 11 · MOVE: Plot it, elf! (6 min)
  (10, 'MOVE: Plot it, elf!', 'Apply', 6, 'screen1_continue',
    '{"type":"designed_slide","layout":"steps","look":"paper","kicker":"MOVE: half to each touch screen","title":"Plot it, elf!","points":["Plot each row of the elves'' data, one bauble at a time.","Name the correlation.","Bonus: does one CAUSE the other?"],"chip":"Take turns: a different person taps each point."}',
    '{"type":"embed","url":"https://www.canva.com/design/DAHcqzvF5_Y/gijPsuCkyucEXS1T_qe2mQ/view?embed","description":"Plot it, elf! (Canva Code): three festive data tables to plot point by point, name the correlation, then decide if one causes the other."}',
    '{"type":"embed","url":"https://www.canva.com/design/DAHcqzvF5_Y/gijPsuCkyucEXS1T_qe2mQ/view?embed","description":"Plot it, elf! (Canva Code): three festive data tables to plot point by point, name the correlation, then decide if one causes the other."}'),

  -- 12 · Draw it: jumpers vs grades (3 min)
  (11, 'Draw it: jumpers vs grades', 'Apply', 3, 'screen1_continue',
    '{"type":"whiteboard","title":"MOVE: half to each touch screen. Draw the scatter your team predicts: jumper brightness vs exam grade. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/axes-jumper-grades.png","file_name":"axes-jumper-grades.png"}',
    '{"type":"whiteboard","title":"MOVE: half to each touch screen. Draw the scatter your team predicts: jumper brightness vs exam grade. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/axes-jumper-grades.png","file_name":"axes-jumper-grades.png"}',
    '{"type":"whiteboard","title":"MOVE: half to each touch screen. Draw the scatter your team predicts: jumper brightness vs exam grade. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/axes-jumper-grades.png","file_name":"axes-jumper-grades.png"}'),

  -- 13 · Reveal: jumpers vs grades (2 min)
  (12, 'Reveal: jumpers vs grades', 'Apply', 2, 'screen1_continue',
    '{"type":"whiteboard","title":"MOVE: half to each touch screen. Draw the scatter your team predicts: jumper brightness vs exam grade. Then press Send to big screen.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/axes-jumper-grades.png","file_name":"axes-jumper-grades.png"}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/g-jumper-grades.png","file_name":"g-jumper-grades.png","title":"The REAL data. How close was your team?"}',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/g-jumper-grades.png","file_name":"g-jumper-grades.png","title":"The REAL data. How close was your team?"}'),

  -- 14 · Invent a Christmas correlation (7 min)
  (13, 'Invent a Christmas correlation', 'Apply', 7, 'screen1_continue',
    '{"type":"designed_slide","layout":"steps","look":"bold","kicker":"MOVE: back to your table","title":"Invent a Christmas correlation","points":["Choose two festive variables.","Label both axes.","Plot at least 10 points on your table.","Keep the type SECRET.","Stretch: make it a TRICK. Correlated, but one does not cause the other."],"chip":"5 minutes. Then another team has to crack it.","timer_secs":300}',
    '{"type":"text_slide","title":"Invent one","text":"Two festive variables.\nLabel the axes.\n10 points.\nKeep it secret.\n\nStretch: make it a TRICK.","size":"lg"}',
    '{"type":"text_slide","title":"Invent one","text":"Two festive variables.\nLabel the axes.\n10 points.\nKeep it secret.\n\nStretch: make it a TRICK.","size":"lg"}'),

  -- 15 · Swap and crack it (5 min)
  (14, 'Swap and crack it', 'Apply', 5, 'screen1_continue',
    '{"type":"rotation_timer","label":"Crack their correlation: positive, negative or none? Write it on their table.","details":"Then: does one CAUSE the other, or is something else behind both? Write your verdict.","rounds":2,"round_secs":110,"move_secs":20,"move_text":"Move to the next table. Take your pen."}',
    '{"type":"text_slide","title":"Crack it","text":"Name it: positive, negative or none?\nThen the verdict:\nCAUSE, or something else\nbehind both?","size":"lg"}',
    '{"type":"text_slide","title":"Crack it","text":"Name it: positive, negative or none?\nThen the verdict:\nCAUSE, or something else\nbehind both?","size":"lg"}'),

  -- 16 · Did they crack it? (1 min)
  (15, 'Did they crack it?', 'Apply', 1, 'screen1_continue',
    '{"type":"designed_slide","layout":"question","look":"paper","kicker":"Back to your own table","title":"Did they crack it?","text":"Read their verdicts. Who spotted your trick?"}',
    '{"type":"text_slide","title":"Your table","text":"Read what the other teams wrote.\nDid anyone spot your trick?\nWhat gave it away?","size":"lg"}',
    '{"type":"text_slide","title":"Your table","text":"Read what the other teams wrote.\nDid anyone spot your trick?\nWhat gave it away?","size":"lg"}'),

  -- 17 · Do lights attract cats? (2 min)
  (16, 'Do lights attract cats?', 'Apply', 2, 'screen1_continue',
    '{"type":"image","url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/g-lights-cats.png","file_name":"g-lights-cats.png","title":"A strong POSITIVE correlation. So do Christmas lights attract cats?"}',
    '{"type":"text_slide","title":"Talk about it","text":"Do the lights ATTRACT the cats?\nWhat else could explain it?\nHint: think about the street.","size":"lg"}',
    '{"type":"text_slide","title":"Talk about it","text":"Do the lights ATTRACT the cats?\nWhat else could explain it?\nHint: think about the street.","size":"lg"}'),

  -- 18 · MOVE: Correlation or Cause? (8 min)
  (17, 'MOVE: Correlation or Cause?', 'Demonstrate', 8, 'screen1_continue',
    '{"type":"questions_answers","title":"Correlation or Cause? Screen 1 v Screen 2","questions":[{"id":"cocoa","kind":"multiple_choice","prompt":"The colder it gets, the more hot chocolate a café sells.\nDoes the cold CAUSE the sales?","options":["Yes, probably: cold weather makes people want a hot drink","No: it is pure coincidence","No: hot chocolate makes the weather colder"],"correct_index":0},{"id":"cats","kind":"multiple_choice","prompt":"Streets with more Christmas lights have more cats.\nDo the lights CAUSE the cats?","options":["Yes: cats are drawn to the lights","No: longer streets have more houses, so more lights AND more cats","There is no correlation at all"],"correct_index":1},{"id":"pies","kind":"multiple_choice","prompt":"People who eat more mince pies watch more Christmas films.\nWhat is the best explanation?","options":["Mince pies make you want to watch films","Films make you hungry for mince pies","Time off over the holidays means more of both"],"correct_index":2},{"id":"heating","kind":"multiple_choice","prompt":"Homes with more presents under the tree have bigger heating bills.\nWhat is going on?","options":["Presents make houses colder","Bigger homes, and more money, mean more of both","Wrapping paper uses up the heat"],"correct_index":1},{"id":"revise","kind":"multiple_choice","prompt":"Students who revise over Christmas get higher mock grades.\nCan we say revising CAUSES higher grades?","options":["Yes, definitely","Not from a correlation alone: motivated students might revise more AND do better anyway","No: revision lowers grades"],"correct_index":1},{"id":"weakness","kind":"multiple_choice","prompt":"So what is the KEY weakness of correlational research?","options":["It needs too many participants","It cannot show cause and effect","Scattergraphs are hard to draw"],"correct_index":1}]}',
    '{"type":"questions_answers","title":"Correlation or Cause? Screen 1 v Screen 2","questions":[{"id":"cocoa","kind":"multiple_choice","prompt":"The colder it gets, the more hot chocolate a café sells.\nDoes the cold CAUSE the sales?","options":["Yes, probably: cold weather makes people want a hot drink","No: it is pure coincidence","No: hot chocolate makes the weather colder"],"correct_index":0},{"id":"cats","kind":"multiple_choice","prompt":"Streets with more Christmas lights have more cats.\nDo the lights CAUSE the cats?","options":["Yes: cats are drawn to the lights","No: longer streets have more houses, so more lights AND more cats","There is no correlation at all"],"correct_index":1},{"id":"pies","kind":"multiple_choice","prompt":"People who eat more mince pies watch more Christmas films.\nWhat is the best explanation?","options":["Mince pies make you want to watch films","Films make you hungry for mince pies","Time off over the holidays means more of both"],"correct_index":2},{"id":"heating","kind":"multiple_choice","prompt":"Homes with more presents under the tree have bigger heating bills.\nWhat is going on?","options":["Presents make houses colder","Bigger homes, and more money, mean more of both","Wrapping paper uses up the heat"],"correct_index":1},{"id":"revise","kind":"multiple_choice","prompt":"Students who revise over Christmas get higher mock grades.\nCan we say revising CAUSES higher grades?","options":["Yes, definitely","Not from a correlation alone: motivated students might revise more AND do better anyway","No: revision lowers grades"],"correct_index":1},{"id":"weakness","kind":"multiple_choice","prompt":"So what is the KEY weakness of correlational research?","options":["It needs too many participants","It cannot show cause and effect","Scattergraphs are hard to draw"],"correct_index":1}]}',
    '{"type":"questions_answers","title":"Correlation or Cause? Screen 1 v Screen 2","questions":[{"id":"cocoa","kind":"multiple_choice","prompt":"The colder it gets, the more hot chocolate a café sells.\nDoes the cold CAUSE the sales?","options":["Yes, probably: cold weather makes people want a hot drink","No: it is pure coincidence","No: hot chocolate makes the weather colder"],"correct_index":0},{"id":"cats","kind":"multiple_choice","prompt":"Streets with more Christmas lights have more cats.\nDo the lights CAUSE the cats?","options":["Yes: cats are drawn to the lights","No: longer streets have more houses, so more lights AND more cats","There is no correlation at all"],"correct_index":1},{"id":"pies","kind":"multiple_choice","prompt":"People who eat more mince pies watch more Christmas films.\nWhat is the best explanation?","options":["Mince pies make you want to watch films","Films make you hungry for mince pies","Time off over the holidays means more of both"],"correct_index":2},{"id":"heating","kind":"multiple_choice","prompt":"Homes with more presents under the tree have bigger heating bills.\nWhat is going on?","options":["Presents make houses colder","Bigger homes, and more money, mean more of both","Wrapping paper uses up the heat"],"correct_index":1},{"id":"revise","kind":"multiple_choice","prompt":"Students who revise over Christmas get higher mock grades.\nCan we say revising CAUSES higher grades?","options":["Yes, definitely","Not from a correlation alone: motivated students might revise more AND do better anyway","No: revision lowers grades"],"correct_index":1},{"id":"weakness","kind":"multiple_choice","prompt":"So what is the KEY weakness of correlational research?","options":["It needs too many participants","It cannot show cause and effect","Scattergraphs are hard to draw"],"correct_index":1}]}'),

  -- 19 · Sort the sleigh: strengths and weaknesses (3.5 min)
  (18, 'Sort the sleigh: strengths and weaknesses', 'Demonstrate', 3.5, 'screen1_continue',
    '{"type":"designed_slide","layout":"steps","look":"paper","kicker":"Stay at your touch screen","title":"Sort the sleigh","text":"Strengths and weaknesses of correlations.","points":["Drag each label onto the explanation it matches.","Press Check our sleigh.","Fix any that bounce back."],"chip":"Take turns: a different person moves each label."}',
    '{"type":"embed","url":"https://www.canva.com/design/DAHcrPZBEIA/wgtwmRmVL2h4iIY08lf9Lg/view?embed","description":"Sort the sleigh (Canva Code): drag six labels, three strengths and three weaknesses of correlations, onto the festive explanation each matches."}',
    '{"type":"embed","url":"https://www.canva.com/design/DAHcrPZBEIA/wgtwmRmVL2h4iIY08lf9Lg/view?embed","description":"Sort the sleigh (Canva Code): drag six labels, three strengths and three weaknesses of correlations, onto the festive explanation each matches."}'),

  -- 20 · The exam answer (4 min)
  (19, 'The exam answer', 'Demonstrate', 4, 'screen1_continue',
    '{"type":"padlet","title":"Our best answers","question":"Exam question: explain one weakness of correlational research. Use a festive example. (2 marks)"}',
    '{"type":"padlet","title":"Our best answers","question":"Exam question: explain one weakness of correlational research. Use a festive example. (2 marks)"}',
    '{"type":"padlet","title":"Our best answers","question":"Exam question: explain one weakness of correlational research. Use a festive example. (2 marks)"}'),

  -- 21 · Highlight of the term (2 min)
  (20, 'Highlight of the term', 'Demonstrate', 2, 'screen1_continue',
    '{"type":"word_cloud","prompt":"One word: your highlight of this term","title":"Our term","max_words":1}',
    '{"type":"word_cloud","prompt":"One word: your highlight of this term","title":"Our term","max_words":1}',
    '{"type":"word_cloud","prompt":"One word: your highlight of this term","title":"Our term","max_words":1}'),

  -- 22 · Case closed (0.5 min)
  (21, 'Case closed', 'Demonstrate', 0.5, 'screen1_continue',
    '{"type":"designed_slide","layout":"cover","look":"night","kicker":"Santa''s Data Lab","title":"Case closed. Merry Christmas!","text":"Correlation is not causation. Have a brilliant break.","image_url":"https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/psych-santas-data-lab/data-lab.jpg"}',
    '{"type":"text_slide","title":"On your way out","text":"Before you go:\ntell one person what a\nthird variable is.\n\nMerry Christmas!","size":"lg"}',
    '{"type":"text_slide","title":"On your way out","text":"Before you go:\ntell one person what a\nthird variable is.\n\nMerry Christmas!","size":"lg"}')
) as v(order_index, name, lead_phase, duration_mins, end_behaviour, host, t1, t2);
