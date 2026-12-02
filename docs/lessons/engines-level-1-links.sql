-- Puts the published Canva Code links into the Basic Engines lesson (Engine Explorer: steps 3 and 7, Engine Detective: step 17).
-- 1. Publish both pages in Canva Code and copy each page's address.
-- 2. Replace https://YOUR-EXPLORER-LINK-HERE and https://YOUR-DETECTIVE-LINK-HERE below (keep the quotes), then run once.
update slots
set host_content    = replace(replace(host_content::text, 'PASTE-CANVA-EXPLORER-LINK-HERE', 'https://YOUR-EXPLORER-LINK-HERE'), 'PASTE-CANVA-DETECTIVE-LINK-HERE', 'https://YOUR-DETECTIVE-LINK-HERE')::jsonb,
    screen1_content = replace(replace(screen1_content::text, 'PASTE-CANVA-EXPLORER-LINK-HERE', 'https://YOUR-EXPLORER-LINK-HERE'), 'PASTE-CANVA-DETECTIVE-LINK-HERE', 'https://YOUR-DETECTIVE-LINK-HERE')::jsonb,
    screen2_content = replace(replace(screen2_content::text, 'PASTE-CANVA-EXPLORER-LINK-HERE', 'https://YOUR-EXPLORER-LINK-HERE'), 'PASTE-CANVA-DETECTIVE-LINK-HERE', 'https://YOUR-DETECTIVE-LINK-HERE')::jsonb
where lesson_id in (select id from lessons where title = 'Basic Engines, Level 1: What Each Part Does')
  and (host_content::text like '%PASTE-CANVA-%' or screen1_content::text like '%PASTE-CANVA-%');
