-- ─────────────────────────────────────────────────────────────
-- FIX: whiteboard drawings not reaching the big screen (3 lessons)
-- The big screen only shows drawings whose whiteboard wording and picture
-- match the touch screens exactly. In these three steps the big screen had
-- different wording, so nothing sent from a touch screen ever appeared.
-- This gives all three screens the same whiteboard: the touch screens' picture,
-- with the instruction (including MOVE where learners move) as its title.
-- Safe to run more than once. Changes every copy of each lesson with that title.
-- ─────────────────────────────────────────────────────────────

-- Basic Engines, Level 1: What Each Part Does · step 12 · MOVE: label the engine
update slots
set host_content = '{"type": "whiteboard", "title": "MOVE to a touch screen. Name parts 1 to 8. Blue arrow: air and fuel in. Grey arrow: burnt gas out. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/engines-level-1/engine-blank-portrait.png", "file_name": "engine-blank-portrait.png"}'::jsonb,
    screen1_content = '{"type": "whiteboard", "title": "MOVE to a touch screen. Name parts 1 to 8. Blue arrow: air and fuel in. Grey arrow: burnt gas out. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/engines-level-1/engine-blank-portrait.png", "file_name": "engine-blank-portrait.png"}'::jsonb,
    screen2_content = '{"type": "whiteboard", "title": "MOVE to a touch screen. Name parts 1 to 8. Blue arrow: air and fuel in. Grey arrow: burnt gas out. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/engines-level-1/engine-blank-portrait.png", "file_name": "engine-blank-portrait.png"}'::jsonb
where order_index = 11
  and host_content->>'type' = 'whiteboard'
  and lesson_id in (select id from lessons where title = 'Basic Engines, Level 1: What Each Part Does');

-- Ohm's Law, Level 1: Voltage, Current and Resistance · step 17 · MOVE: draw on the circuit
update slots
set host_content = '{"type": "whiteboard", "title": "MOVE to a touch screen. Add an ammeter and a voltmeter. Draw the current arrow. Work out I. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ohms-law/circuit-blank-portrait.png", "file_name": "circuit-blank-portrait.png"}'::jsonb,
    screen1_content = '{"type": "whiteboard", "title": "MOVE to a touch screen. Add an ammeter and a voltmeter. Draw the current arrow. Work out I. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ohms-law/circuit-blank-portrait.png", "file_name": "circuit-blank-portrait.png"}'::jsonb,
    screen2_content = '{"type": "whiteboard", "title": "MOVE to a touch screen. Add an ammeter and a voltmeter. Draw the current arrow. Work out I. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/ohms-law/circuit-blank-portrait.png", "file_name": "circuit-blank-portrait.png"}'::jsonb
where order_index = 16
  and host_content->>'type' = 'whiteboard'
  and lesson_id in (select id from lessons where title = 'Ohm''s Law, Level 1: Voltage, Current and Resistance');

-- Hair, Skin and pH · step 6 · Place the products
update slots
set host_content = '{"type": "whiteboard", "title": "Where do these go on the pH scale? Write: conditioner, shampoo, water, bleach, hair colour. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-hair-skin-ph/ph-scale-blank.png", "file_name": "ph-scale-blank.png"}'::jsonb,
    screen1_content = '{"type": "whiteboard", "title": "Where do these go on the pH scale? Write: conditioner, shampoo, water, bleach, hair colour. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-hair-skin-ph/ph-scale-blank.png", "file_name": "ph-scale-blank.png"}'::jsonb,
    screen2_content = '{"type": "whiteboard", "title": "Where do these go on the pH scale? Write: conditioner, shampoo, water, bleach, hair colour. Then press Send to big screen.", "image_url": "https://sxrhecwyhqwdwwfawojn.supabase.co/storage/v1/object/public/lesson-media/lessons/phoebe-hair-skin-ph/ph-scale-blank.png", "file_name": "ph-scale-blank.png"}'::jsonb
where order_index = 5
  and host_content->>'type' = 'whiteboard'
  and lesson_id in (select id from lessons where title = 'Hair, Skin and pH');

-- Check: each lesson should show its step with the same title on all three screens.
select l.title, s.order_index + 1 as step, s.name,
       s.host_content->>'title' = s.screen1_content->>'title'
   and s.host_content->>'title' = s.screen2_content->>'title' as screens_match
from slots s join lessons l on l.id = s.lesson_id
where s.host_content->>'type' = 'whiteboard'
  and l.title in ('Basic Engines, Level 1: What Each Part Does', 'Ohm''s Law, Level 1: Voltage, Current and Resistance', 'Hair, Skin and pH')
order by l.title, s.order_index;
