# Phase 2 handover: many rooms, tablets, staff accounts, control room

Written 3 December 2026 from an audit of branch `GameShow` at commit `97b4dae`, plus a read-only audit of the sister app at `C:\Users\clark\Desktop\Projects\scene-weaver` (Clark calls it Screen Weaver).

This document is for the model that builds phase 2. It tells you what Clark has decided, what the code does today (with file references so you can check), what will break and why, the design to build, and the order to build it in. Where something is an estimate or could not be verified, it says so. Check the code before relying on any line number: Lovable edits this repo too.

---

## 1. Read this first

### 1.1 What the app is

Digital Learning Portal (repo name play-anywhere) runs a lesson across three browser screens in one immersive room: a Host screen on a 300 inch wall and two touch screens that learners walk up to. A lesson is a list of slots (slides); each slot has three content boxes: `host_content`, `screen1_content`, `screen2_content`. The Host moves the lesson on and the touch screens follow.

Phase 1 proved it works in one room. Phase 2 spreads it across the college:

1. Several rooms run different lessons at the same time.
2. A tablet mode: up to 40 learners each on a Samsung Android tablet join with a class code, like Kahoot.
3. Staff accounts, so each tutor runs the lessons sent to them. Tutors do not build lessons.
4. An admin "control room" for Clark's team, who own lessons, scheduling, usage and cost.
5. Storage and cost stay flat however many classes run.

The core design must not change: one Host screen that drives, learner screens that follow, a lesson made of slots with content boxes, a small set of core activity types, and anything bespoke made outside the app and embedded: either a Canva Code page or a self-made activity page (section 6.10).

### 1.2 How work is delivered here (do not skip)

- **Lovable owns the deploy.** Code reaches users by pushing to GitHub; Lovable syncs both ways and can rewrite branches. Never force-push. Make additive commits. Check `git status` and `HEAD` before every edit session; Lovable may have changed files you edited earlier.
- **Clark has no Supabase dashboard.** He can run SQL that you hand him, and that is all. Nothing in this plan may depend on a dashboard toggle. Where a platform setting is unavoidable it is listed in section 9 as a question for Lovable or IT.
- **SQL rules.** Every script is safe to run twice (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP POLICY IF EXISTS` then create). Put each script in `docs/sql/phase2/NN-name.sql` for Clark to paste, and mirror it in `supabase/migrations/`. Every script that removes access comes with a matching rollback script. Hand Clark one script at a time and say what to check afterwards.
- **Generated files.** Do not edit `src/integrations/supabase/client.ts` or `types.ts`. New tables will not be in `types.ts` until Lovable regenerates it; the code already uses `as never` casts for this, follow that pattern or add small typed helpers in `src/lib/`.
- **Edge functions** deploy one folder at a time and cannot import from sibling function folders. Shared code goes in `supabase/functions/_shared/`. See the `lessonPromptBlocks` rule in `AGENTS.md`.
- **`AGENTS.md` is the rule book.** Each feature has one paragraph there. Add one paragraph per package you ship, in the same style. Do not break the existing rules.
- **Uncommitted work.** `docs/lessons/` has Clark's uncommitted lesson edits. Leave them alone. Untracked folders (`Dentistry/`, `Hayley/`, `Kim/` and so on) are teacher source material. Leave them alone.
- **Tests.** There are `*.test.ts` files and a `bunfig.toml`; run the existing tests before and after each package and add tests for new pure logic (code generation, name picking, grouping, summaries).
- **Wording.** British English, plain words, no em dashes, in everything a learner or tutor reads.
- **No one-off tools in the app.** Do not add single-lesson features to the app's code. A lesson uses the core activity types plus embeds. An embed may be a Canva Code page or a self-made activity page, which is a single file kept outside the app's code under the limits in section 6.10.
- **Stack.** TanStack Start 1.168 (SSR on Cloudflare Workers through Lovable's Vite config), React 19, Tailwind 4, supabase-js 2. Tailwind 4 needs a browser engine of about Chrome 111 or newer. That matters for the tablets (section 6.9).

### 1.3 Decisions Clark has made (3 December 2026)

| Topic | Decision |
|---|---|
| Parallel rooms | Yes, completely separate sessions at the same time. Expect 4 to 8 rooms at the busiest moment; some are the immersive room layout (Host plus two touch screens), some are tablet classes. |
| Tablet model | A tablet lesson has two surfaces: the delivery screen (Host) and the tablet. Not three. Lessons for tablets are built with that in mind. |
| Groupings | Teams (Blue v Red), pairs, and "one learner has the information, the other does the task" are extra, tablet-only elements added on top to make it playful. The tablet says "You are on the Blue team" only when a slide uses it. |
| One design skill | Clark asked whether this needs two different ways of designing lessons. It must not. One lesson format, one designer, one agent (section 6.5). |
| Joining | Learner types a class code. The tablet gives them a friendly name with a picture straight away; they may type their own first name instead. |
| Class size | Up to 40 tablets in one class. |
| Tablets | Samsung, Android, managed by college IT. No browser use: it must be an installed app that IT pushes out. Model and Android version not yet known (section 9). |
| Front of tablet rooms | A PC with a projector or board showing the Host page in a normal browser. |
| Staff sign-in | Accounts that Clark's team create, for now. Microsoft Entra single sign-on later. Build so the switch is easy. |
| Who builds lessons | Admins only. Tutors are sent lessons and run them. |
| Keeping answers | Individual answers and drawings are deleted after 7 days. A small summary of each session is kept for good. |
| Canva Code pages | Keep using them as embeds. They are an addition, not the core. |
| Self-made activity pages | Allowed (decided later on 3 December, replacing the earlier "Canva only" rule). One small self-contained page per activity, kept in one folder, tied to its lesson and deleted with it. Use Canva Code when Clark wants to edit the activity himself; use a self-made page when it is for tablets, because it loads faster and needs no outside site. Limits in section 6.10. |

### 1.4 Further decisions (confirmed by Clark on 3 December 2026)

These started as audit recommendations; Clark agreed to all five.

- Tutors do not see the control room. They see only their own lessons, their own schedule and their own past sessions.
- The phone remote will need the tutor to be signed in on that phone (once). Today anyone who scans the QR can drive the lesson.
- The class code is 6 digits, numbers only, so tablets can show a big number pad.
- The public lesson launcher at `/` goes away. `/` becomes "Join a class" and "Staff sign in".
- The old one-shot AI generator is switched off (section 8).

---

## 2. How it works today (verified in code)

| Piece | Where | What it does |
|---|---|---|
| Tables | `supabase/migrations/20260514123919_*.sql` | `lessons`, `slots`, `sessions`, `responses`, later `usage_events`. Every table except `usage_events` has policies `USING (true)` for read, insert, update and delete for anyone. |
| Lesson content | `slots` rows with `session_id IS NULL` | One row per slide: `host_content`, `screen1_content`, `screen2_content` (jsonb), `order_index`, `name`, `screen_delay_secs`. `lessons.slots` (jsonb) is a dead column. |
| Launch | `src/routes/index.tsx:61` | Anyone can insert a `sessions` row with three random codes and go to `/host?session=<id>`. |
| Host | `src/routes/host.tsx` | Loads the lesson's slots, and on Next writes `current_slot_index` and `state` (the full content of the current slot for all three screens) to the session row (`pushSlot`, line 469). Subscribes to `postgres_changes` on its session row and also polls `select *` every 2 seconds (line 325). Opening `/host` with no session creates a new empty session every time (line 236). |
| Touch screens | `src/routes/screen.1.tsx` (`ScreenJoin`, shared with `screen.2.tsx`) | Finds the session by `screen1_code` or `screen2_code`, then subscribes to `postgres_changes` on the session row, polls `select *` every 2 seconds (line 158), and writes `screenN_connected = true` to the session row every 4 seconds (line 175). Nothing ever sets it back to false. |
| Sync channel | `src/lib/realtime.ts` | Channel `session:<sessionId>`. Each activity type opens its own extra channel (`quiz:`, `timer:`, `qround:`, `hotspots:`, `rotation:`, `qa:`, `differences:`, `whl:`). |
| Answers | `src/components/SlotRenderer.tsx` | Confidence, voting, word cloud, shared board (padlet), questions and whiteboards insert a row into `responses` straight from the learner screen. The Host listens to `postgres_changes` INSERT on `responses`. `slot_id` is null in practice; rows are matched by keys made from the content (`voteKey`, `cloudKey`, `padKey`, `boardKey`). |
| Shared-state activities | same file, plus `HazardHotspots.tsx`, `SpotDifference.tsx`, `QuestionsAnswers.tsx`, `RotationTimer.tsx` | Buzzer, question round, countdown, rotation timer, hotspots, spot the difference and Questions & Answers keep their state in broadcast messages. A screen that joins sends a `*_sync_request` and the Host replies with the whole state. |
| Whiteboard | `SlotRenderer.tsx:2805` | Each "Send to big screen" uploads a JPEG (up to 1600 px, quality 0.85) to the public `lesson-media` bucket at `whiteboards/<sessionId>/` and inserts a `responses` row with its address. Nothing ever deletes these. |
| Remote | `src/routes/remote.$sessionId.tsx` | A phone page that anyone with the link can use to move slides. |
| Day plan | `src/routes/day.tsx`, `src/components/SessionHandover.tsx` | One session whose lesson changes at set times. The plan is in the Host browser's `localStorage` (`handover:<sessionId>`). The Host page is the clock. |
| Admin | `src/routes/admin.tsx` | Gate is a PIN, `ADMIN_PIN = "4158"`, in the shipped JavaScript (line 34). Lessons, Data and Settings tabs. |
| AI | `supabase/functions/lesson-agent`, `generate-session`, `fetch-image` | Callable by anyone who has the public key. Protected only by daily caps (400 agent calls, 150 generations) recorded in `usage_events`. `supabase/functions/_shared/rateLimit.ts` says this in its own comments. |
| Storage | bucket `lesson-media` | Public read, and public insert, update and delete. 500 MB per file. Allowed types include `text/html` and video. |

---

## 3. Audit: what happens with more than one room

Parallel sessions already work. Each session is its own row and its own channels keyed by session id, and nothing in the sync code is global. Two rooms running at once do not see each other.

What does not hold up when it is not just Clark's team in one room:

1. **Anyone can do anything.** The lesson list at `/` is public, the Build button leads to a PIN that is readable in the page source, and the database accepts inserts, edits and deletes from anyone holding the public key. A learner could delete every lesson. This is the largest risk in phase 2 and it is fixed in packages 2 and 4.
2. **No owner, no room.** A session does not record who launched it or where. The control room and "my sessions" need both.
3. **Reports silently lose data.** `admin.tsx:955-959` loads every session and every response with one unbounded select. The API returns at most 1,000 rows, newest first, so once there are more than 1,000 responses the older sessions drop out of the confidence report without any error. The lesson run counts (`admin.tsx:301`) have the same limit. With several rooms a day this happens within days. It may already be happening.
4. **Test and preview runs count as real sessions.** `admin.test.tsx:102` and `preview.$lessonId.tsx:87` insert ordinary session rows. They inflate run counts and reports and are never deleted. Bare `/host` visits add empty sessions too.
5. **Polling is heavier than it needs to be.** Every Host and touch screen fetches the whole session row, including the full content of the current slide for all three screens, every 2 seconds. With 8 rooms that is roughly 12 requests a second all day, each carrying several kilobytes. It works, but it is paid-for network traffic for nothing. Poll a tiny version number instead (package 1).
6. **The day plan lives in one browser.** The control room cannot see or change a room's plan because it is in that Host PC's `localStorage`.
7. **The remote is open.** Any learner who photographs the QR on the lobby screen can drive the lesson.

---

## 4. Audit: what breaks with 40 tablets

Do not point 40 tablets at the existing `/screen/1` page. The touch-screen code is correct for two screens and wrong for forty, for these reasons.

### 4.1 Things that would fail outright

1. **The write storm.** Each touch screen rewrites the session row every 4 seconds. Forty tablets make 10 writes a second to one row. Every write is pushed by `postgres_changes` to every subscriber (the tables are `REPLICA IDENTITY FULL`, so each push carries the whole row, slide content included), and the database checks access once per subscriber per change. That is about 400 pushes a second in one class, for a flag that never changes. Supabase's published realtime limits are 100 messages a second on its free tier and 500 on Pro; over the limit, connections are dropped. Tablets must never write to `sessions` and must not use `postgres_changes` at all.
2. **Connection limits.** Each device holds one websocket. Eight tablet rooms is about 330 connections. Supabase's published caps are 200 (free) and 500 (Pro). The cap on Clark's Lovable Cloud project is not published; it must be asked (section 9). The design below keeps working, slightly slower, if the websocket is refused.
3. **Polling traffic.** Forty tablets polling the whole session row every 2 seconds is 20 requests a second and, at several kilobytes each, hundreds of megabytes an hour for one class.
4. **Sync-request bursts.** On a shared-state slide every screen sends a sync request about 200 ms after it subscribes and the Host answers each one with the full state to everyone. Forty tablets means forty replies to forty-one listeners inside a second, about 1,600 messages, on every such slide.
5. **Last writer wins.** The buzzer (`SlotRenderer.tsx:1992`) lets each screen decide for itself that it buzzed first, then broadcasts the whole state including the scores. With two screens a clash is rare. With forty, several tablets will each believe they won and scores will be overwritten. Hotspots, spot the difference and Questions & Answers share state the same way.
6. **Multiple choice and true or false show nothing on Screen 1.** `SlotRenderer.tsx:286-294` gives the answer buttons to `screen2` only; `screen1` gets the waiting screen. Tablets that take the Screen 1 content would sit on "waiting" for every question slide.

### 4.2 Things that would work but badly

- **Whiteboard:** works, but 40 drawings at about 100 to 300 KB each is 6 to 12 MB per whiteboard slide per class, kept for ever today. The Host gallery is laid out for two pictures, not forty.
- **Video, YouTube and audio on the tablet side:** 40 streams at once is tens of megabits on the classroom wifi and 40 speakers. Sound is already off on learner screens by default. Lessons should not put video on the tablet side (the lesson check in package 5 warns about it).
- **Embeds (Wordwall, Canva Code):** each tablet loads its own copy from Wordwall or Canva. No load on our backend, but 40 copies of a heavy page over wifi is slow to start, nothing comes back to the Host, and college filtering must allow those sites. Test with a full class before relying on it.
- **Names:** the profanity filter (`src/lib/profanity.ts`) exists and is reused. There is no way today for a tutor to remove a learner or a name.

### 4.3 Slide type by slide type

"Tablet" below means a tablet session after package 5. "Room only" means keep it for the immersive room and have the lesson check stop it being used in a tablet lesson until package 9.

| Slide type | Room (2 touch screens) | 40 tablets | What must change for tablets |
|---|---|---|---|
| Text slide, image, designed slide | Works | Works | `DesignedSlide` picks the tall layout by role; pick it by screen shape instead. |
| Confidence checker | Works | Works well | Count each learner once (latest answer). |
| Voting | Works | Works well | Count each learner once. |
| Word cloud | Works | Works well | Cap entries per learner per slide. |
| Shared board (padlet) | Works | Works | Host view must scroll or page with 40 or more posts. |
| Multiple choice, true or false | Screen 2 answers only | Broken until fixed | Tablets always get the answer buttons. Results show one combined set, or Blue v Red. |
| Question round | Works | Works after fix | Throttle Host sync replies. Count each learner once per question. |
| Whiteboard | Works | Works after fix | Smaller upload, separate temporary bucket, Host gallery as a grid of up to 40 with tap to enlarge. |
| Countdown timer | Works, any screen can control | View only | Tablets cannot start, pause or reset. Throttle sync replies. |
| Wheel spinner | Works, any screen can spin | View only | Only the Host spins. |
| Host timer | Host only | Host only | None. |
| Embed (Wordwall, Canva Code) | Works | Works, each tablet alone | Nothing in our code. Needs wifi and filtering checks. |
| Embed (self-made activity page, section 6.10) | Works | Works, each tablet alone, light to load | Nothing in our code. No outside site needed. |
| YouTube, video, audio, audio and image | Works | Avoid on tablets | Lesson check warns. Host side is fine. |
| Quiz buzzer | Works (Team 1 v Team 2) | Room only, then package 9 | Host decides who buzzed first; teams become Blue and Red; show the learner's name. |
| Rotation timer | Works | Room only | It times groups walking between the two touch screens. On tablets show a plain countdown. |
| Hazard hotspots | Works | Room only, then package 9 | Each tablet plays alone and reports only its finished result. |
| Spot the difference | Works | Room only, then package 9 | Same: per tablet, report on completion. |
| Questions & Answers | Works (Next unlocks when both screens answer) | Room only, then package 9 | Unlock on "everyone present has answered" or Host override; 40 answers on reveal. |
| One-screen mode, day plan, remote | Works | Not used in tablet sessions (remote and day plan still work for the Host) | None. |

---

## 5. Audit: storage, cost and billing

Figures are estimates from the files in this repo. The only numbers Clark can see for real are in Lovable under Cloud usage; package 3 adds a usage page so he does not have to guess.

### 5.1 What takes space

| Thing | Size | Grows with | Verdict |
|---|---|---|---|
| A lesson's rows (`lessons` + `slots`) | About 20 to 40 KB | Number of lessons | Negligible. 1,000 lessons is about 40 MB. |
| A lesson's pictures and sound in `lesson-media` | About 2 to 5 MB (361 files, 96 MB for the lessons so far; some single PNGs are over 1 MB) | Number of lessons | The long-term grower. 200 lessons is about 1 GB. One-off lessons should be archived or deleted; `deleteLessonCompletely` in `src/lib/lessonCleanup.ts` already removes a lesson's files safely. |
| A session row | About 5 to 10 KB while live (because `state` holds slide content), under 1 KB once `state` is cleared | Sessions run | Negligible once cleared. |
| Answers (`responses`) | About 300 to 400 bytes a row. A class of 40 over a lesson is roughly 500 rows, about 170 KB | Learners x slides x sessions | 20 tablet classes a day with no clean-up is about 3.5 MB a day, 250 MB a term. With 7-day deletion it settles at about 25 MB. |
| Whiteboard drawings | 100 to 300 KB each today | Learners x whiteboard slides x sessions | **The real risk.** 5 tablet classes x 4 periods x 2 whiteboard slides x 40 learners is about 240 MB a day. With smaller uploads and 7-day deletion it settles at around 0.5 to 1 GB. With no deletion it is over 15 GB a term. |
| Canva Code pages, Wordwall | One web address, about 100 bytes | Nothing | Zero storage and zero traffic on our side. Canva and Wordwall host them. |
| Self-made activity pages | About 30 to 60 KB each (the three preview pages in `docs/lessons/` are 34, 46 and 57 KB) | Number of activities | Negligible, and not in the database or billed storage: they ship with the app's own files. A class of 40 loading one is about 2 MB of traffic in total. |
| Learner accounts | None, by design (section 6.2) | Nothing | Using anonymous sign-in per tablet would add a permanent user row per device per class. Do not do that. |

### 5.2 What costs money besides storage

- **Lovable Cloud** bills by usage: database instance size by the hour, storage (8 GB minimum), network traffic, edge function time, realtime and AI. Free projects run on the smallest instance (Tiny); a larger instance needs a paid plan. Lovable shows an estimated monthly cost for each size before you change it. Source: Lovable's usage and costs documentation.
- **AI.** The lesson agent and image generation are the only AI costs. They are currently callable by anyone with the public key, bounded by daily caps. After package 4 only signed-in admins can call them.
- **Abuse.** Today anyone can upload 500 MB files to `lesson-media` or insert unlimited rows. That is an open-ended bill. Package 4 closes it.

### 5.3 How cost is kept under control (built in packages 1, 3 and 4)

1. Answers and drawings deleted after 7 days; a small summary kept.
2. Hard limits enforced in the database: answer size, answers per session, learners per session, live sessions at once.
3. One settings row that an admin can change to switch off tablet joining, realtime for tablets, or AI, without a code change.
4. A usage page: sessions per day, learners, database size, storage used per bucket, AI calls.
5. Only admins can write lessons, upload lesson media or call AI.

---

## 6. The design to build

### 6.1 Principles

- The Host drives; learner screens follow. Unchanged.
- The immersive-room path (`/host`, `/screen/1`, `/screen/2`) keeps working exactly as now. Change it only where this document says so, and test it after every package. It is the proven product.
- Tablets get their own client and their own lighter sync. They share the session row, the slide content, the renderer components and the `responses` table with the room path.
- A tablet must keep working if the websocket is refused or drops. The websocket makes slide changes instant; a slow poll makes them certain.
- Learners never get an account. Staff always do.

### 6.2 Who can do what

| Who | How they are known | Can do |
|---|---|---|
| Admin (Clark's team) | Supabase Auth account with role `admin` | Everything: build and edit lessons, send lessons to tutors, manage people and rooms, control room, usage, settings. |
| Staff (tutors) | Supabase Auth account with role `staff` | See lessons sent to them, launch and run them, use the remote, see their own past session summaries. Cannot build, edit, see other tutors' sessions or the control room. |
| Room touch screens | Not signed in; a screen code | Read their session; mark themselves connected through one function; insert answers for a live session. |
| Tablets | Not signed in; a class code, then a private token from the join function | Join through a function; read their slide through a function; insert answers for a live session. Nothing else. |

Accounts now, Entra later: keep roles in `user_roles` keyed by the auth user id and match people by email in `profiles`. Nothing outside the sign-in page may assume a password exists. When Entra arrives it is a second button on the sign-in page plus a platform setting; roles and assignments carry over by email.

### 6.3 Data model changes

All additive first. Policies are tightened later in a separate script (package 4).

**New tables**

| Table | Columns | Notes |
|---|---|---|
| `profiles` | `id` (uuid, = auth user id, cascade), `email`, `display_name`, `active` (bool, default true), `must_change_password` (bool), `created_at` | Users may read their own row; admins read all. Users must not be able to change `active` or `must_change_password` directly (Screen Weaver allows this; do not copy that policy). Clearing the flag goes through a function. |
| `user_roles` | `user_id`, `role` (`admin` or `staff`), primary key on both | Plus `has_role(user, role)` as a `SECURITY DEFINER` function, the pattern in Screen Weaver's migrations. All policies use it. |
| `rooms` | `id`, `name`, `kind` (`immersive` or `tablet`), `active` | Managed by admins. A session records its room so the control room can list by room. |
| `lesson_assignments` | `lesson_id`, `user_id`, `assigned_by`, `created_at`, primary key (`lesson_id`, `user_id`) | "We send it to them." Staff see a lesson only if a row exists. |
| `session_join` | `session_id` (pk, cascade), `class_code` (text, 6 digits), `locked` (bool, default false), `max_participants` (int, default 45) | Unique index on `class_code`. Kept out of `sessions` so the code cannot be read with the public key. Only staff can select; tablets reach it through `join_session`. Deleted when the session ends so codes are reused. |
| `participants` | `id` (uuid), `session_id` (cascade), `device_id` (uuid made on the tablet), `secret` (uuid, returned once by `join_session`), `name`, `icon`, `join_no` (int), `team` (`blue` or `red`), `pair_no` (int), `pair_role` (`a` or `b`), `removed` (bool), `joined_at`, `last_seen_at` | Unique (`session_id`, `device_id`) so a refresh or rejoin returns the same learner. Not in the realtime publication. Staff who own the session and admins can select and update; nobody else. |
| `session_plans` | `session_id` (pk, cascade), `plan` (jsonb, the existing `DayPlan` shape), `updated_at`, `updated_by` | Package 8. Replaces `localStorage` as the home of the day plan. |
| `session_heartbeats` | `session_id` (pk, cascade), `host_seen_at` | The Host page upserts every 30 seconds so the control room can show "Host page closed". Separate table on purpose: it must not be in the realtime publication and must not touch the session row. |
| `app_settings` | single row: `tablet_join_enabled`, `tablet_realtime_enabled`, `ai_enabled`, `max_live_sessions` (default 12), `max_participants` (default 45), `max_responses_per_session` (default 5000), `keep_days` (default 7) | Admin can update; everyone can read. |

**New columns**

| Table | Column | Notes |
|---|---|---|
| `sessions` | `owner_id` (uuid), `room_id` (uuid), `mode` (`room` or `tablet`, default `room`), `kind` (`live`, `preview` or `test`, default `live`), `rev` (bigint, default 0), `summary` (jsonb) | `rev` goes up by one in a `BEFORE UPDATE` trigger whenever `status`, `current_slot_index`, `state` or `lesson_id` changes. Polls compare `rev`. |
| `lessons` | `delivery` (`room`, `tablet` or `both`, default `room`), `archived` (bool, default false) | |
| `slots` | `tablet_grouping` (`everyone`, `teams` or `pairs`, default `everyone`) | Stamped into `sessions.state` by the Host with the slide content. |
| `responses` | `participant_id` (uuid, nullable), `team` (text, nullable) | Null for room screens. Add `CHECK (octet_length(response_data::text) <= 4000)`. Add an index on `created_at` for the purge. |

**New storage bucket:** `session-uploads`. Public read, anyone may insert, 1 MB per file, `image/jpeg` only. Whiteboard drawings go here at `<sessionId>/<participant or screen>-<time>.jpg`. `lesson-media` becomes admin-write only and loses `text/html` from its allowed types.

**Functions (all `SECURITY DEFINER`, `search_path` fixed to `public`)**

| Function | Called by | Contract |
|---|---|---|
| `create_session(lesson_id, mode, room_id, kind)` | Signed-in staff or admin | Checks the caller may run the lesson (admin, or an assignment exists), checks `max_live_sessions`, creates the session with screen codes, and for tablet mode a `session_join` row with a fresh 6-digit code (retry on clash). Returns the session id. Replaces the four client-side inserts in `index.tsx`, `day.tsx`, `preview.$lessonId.tsx`, `admin.test.tsx`. |
| `screen_connect(code, role)` | Room touch screens | Finds the live session by screen code, sets `screenN_connected`, returns the session id and status. Replaces the select-by-code and the update in `ScreenJoin.join`. |
| `join_session(code, device_id, name)` | Tablets | Finds the live tablet session by class code. Fails with a clear reason if not found, locked, full, or `tablet_join_enabled` is false. Inserts or returns the participant for that device. On insert: picks the next `join_no`, alternates `team`, sets `pair_no = floor(join_no / 2)` and `pair_role`, and picks a name and icon not already used in that session. Returns participant id, secret, name, icon, team, pair fields, session id, and the current play state. |
| `play_state(secret)` | Tablets | Returns `rev`, `status`, `current_slot_index`, the slide content this learner should see (section 6.6), `tablet_grouping`, `screen_delay_secs`, and whether the learner was removed. Updates `last_seen_at` only if it is more than 60 seconds old. |
| `play_rev(session_id)` | Tablets, room screens, Host | Returns only `rev` and `status`. This is the poll. |
| `rename_participant(secret, name)` | Tablets | Trims, limits to 20 characters, rejects empty and blocked words (keep a short blocklist in SQL as a backstop; the client runs `checkProfanity` first). |
| `remove_participant(participant_id)`, `lock_session(session_id, locked)` | Session owner or admin | Host roster controls. |
| `admin_usage()` | Admin | Counts and sizes for the usage page: sessions and learners by day, rows in `responses`, `pg_database_size`, bytes per bucket from `storage.objects`. |

A trigger on `responses` rejects an insert when the session is not `active`, or when the session already has `max_responses_per_session` rows.

### 6.4 Tablet joining and sync

Routes: `/join` (code entry and name) and `/play` (the lesson). Keep the join token in `localStorage` so a refresh or an app restart resumes, and clear it when the session ends or the learner is removed.

1. **Join.** Big number pad, 6 digits. On submit call `join_session` with a `device_id` made once per tablet and kept in `localStorage`. Show the result: "You are Blue Fox" with the icon, a "Change my name" button, and "Waiting for your tutor". Do not remember a typed name between sessions; tablets are shared.
2. **Live updates.** Subscribe to the broadcast channel `session:<id>`. The Host sends one `slide` broadcast on every change, carrying `rev`, `status`, `current_slot_index`, both learner contents, `tablet_grouping` and `screen_delay_secs`. A tablet that receives it renders from the payload with no database call.
3. **Certainty.** Poll `play_rev` every 10 seconds while the channel is subscribed and every 3 seconds while it is not. Add up to 2 seconds of random delay per tablet so 40 tablets do not fire together. When `rev` is newer than what is shown, call `play_state`. Also call `play_state` on first load, on reconnect, and when the app comes back to the foreground.
4. **No presence, no `postgres_changes`, no writes to `sessions`** from tablets. If `app_settings.tablet_realtime_enabled` is false the tablet skips the websocket entirely and polls every 3 seconds.
5. **Roster.** The Host reads `participants` for its session every 3 seconds in the lobby and every 15 seconds during the lesson. "Here now" means `last_seen_at` within the last 90 seconds. Names appear as chips; tapping one offers Remove. A Lock button stops new joiners.
6. **Late joiners** land on the current slide. **Removed** learners see "Ask your tutor" and cannot rejoin from that tablet in that session.
7. **Host lobby in tablet mode:** the class code very large, the number joined, the name chips, Start. No QR (the tablets have no camera access and need none). No "waiting for both screens" countdown.

### 6.5 One lesson format for both kinds of room

This answers Clark's question about needing two design skills. There is one format, one designer and one agent. A lesson has a "Made for" setting (`lessons.delivery`).

- **Storage does not change.** In a tablet lesson `screen1_content` is "the tablet". `screen2_content` is the second side, used only when a slide's grouping needs one; otherwise it mirrors `screen1_content`, so a tablet lesson still runs in the immersive room.
- **Designer** (`src/routes/admin.designer.$lessonId.tsx`): for a tablet lesson show two boxes per slide, Host and Tablet, plus a Grouping picker: Everyone, Blue v Red, Pairs. The second learner box appears only for Blue v Red ("Red team sees") and Pairs ("Partner 2 sees"). Saving a slide with grouping Everyone writes the tablet content to both learner columns.
- **Existing lessons.** Most mirror the two touch screens already and can be marked `both` once they pass the tablet check.
- **Tablet check** (a pure function with tests, shown in the designer and enforced at launch): lists slides that would not work on tablets today, using the table in section 4.3: room-only types, video or audio on the learner side, and slides whose two learner sides differ while grouping is Everyone.
- **Lesson agent** (`supabase/functions/lesson-agent/prompt.ts`): add the question "immersive room or tablets" to the page's opening questions and a tablet variant of the screen rules. Keep `_shared/lessonPromptBlocks.ts` identical to the canonical blocks, as `AGENTS.md` requires. The memory rule "every screen does something" still applies to the tablet: it always carries a prompt or a task, never "look at the big screen".

### 6.6 Groupings (the playful layer)

Every learner gets `team`, `pair_no` and `pair_role` at join, whether or not the lesson uses them. A slide's `tablet_grouping` decides what a tablet shows:

| Grouping | Tablet shows | Tablet says |
|---|---|---|
| `everyone` | `screen1_content` | Nothing extra. |
| `teams` | Blue: `screen1_content`. Red: `screen2_content` | A coloured banner: "You are on the Blue team". |
| `pairs` | Partner 1: `screen1_content`. Partner 2: `screen2_content` | Each learner presses "I'm 1" or "I'm 2" for the person they sit with (changeable), then sees their own side. This is the "one has the information, one does the task" pattern. |

Render through the existing `SlotRenderer` by passing `screen="screen1"` or `screen="screen2"` to match the side shown, and give tablet-only facts (participant id, name, team, session mode) through a React context. That way every existing component keeps working and only the ones in section 4.3 need tablet branches.

Build order: `everyone` in package 5; `teams` with the buzzer and team scores, then `pairs`, in package 9. Pairs are chosen on the tablets by seating, not fixed at join (changed in package 9a); a group of three has two learners choosing the same number.

### 6.7 Answers

Add one helper, `submitResponse()` in `src/lib/`, and make every learner input component use it in place of its own `supabase.from("responses").insert(...)` (there are seven; search `SlotRenderer.tsx` for `from("responses").insert`). It adds `participant_id` and `team` when the tablet context is present.

On the Host, in tablet sessions:

- For one-answer activities (confidence, voting, multiple choice, true or false, question round) count the latest row per `participant_id`.
- Replace "Touch Screen 1 / Touch Screen 2" labels with one combined result when grouping is `everyone`, and "Blue team / Red team" when it is `teams`.
- Show "27 of 31 answered" using the roster.

Host components that answer `*_sync_request` must reply at most once every 500 ms however many requests arrive. Write one small shared helper and use it in the buzzer, question round, countdown, rotation timer, hotspots, spot the difference and Questions & Answers.

### 6.8 Staff pages, admin pages, control room

- **Sign-in** (`/sign-in`): email and password. First sign-in with a temporary password forces a new one. Idle sign-out is not wanted on a Host PC that runs all day; do not copy Screen Weaver's 2-hour idle sign-out to the Host page.
- **Staff home** (`/staff`): "My lessons" (those assigned), each with "Run in the immersive room" or "Run with tablets" as the lesson allows, a room picker (remember the last room on that PC), today's planned sessions for that tutor, and their past session summaries.
- **Admin** (`/admin`, role `admin`, PIN removed): the existing Lessons, Data and Settings tabs, plus People (create an account, reset a password, deactivate, set role), Send (assign lessons to tutors), Rooms, Usage, and the control room.
- **Creating accounts** needs the service key, so it is an edge function, `admin-users`, that first checks the caller's token has the `admin` role. It creates the user as already confirmed with a random temporary password and sets `must_change_password`. Never one shared password. The very first admin is created by a SQL script; Screen Weaver's `db/add-english-teachers.sql` and `db/set-admins.sql` show an approach that works on this platform. Read them before writing it.
- **Control room** (`/control`, admin only): one row per room with a live session: lesson, tutor, slide 7 of 18, started at, learners here, Host page last seen. Refresh by polling every 10 seconds; no realtime needed. Actions: end a session, lock joining, and edit that room's day plan. Tutors do not see this page.
- **Day plans in the database** (package 8): the plan moves from `localStorage` to `session_plans`. The Host page still acts as the clock (the `AGENTS.md` rule stands) and re-reads the plan every 60 seconds so a change made in the control room takes effect. Keep reading the old `localStorage` plan as a fallback for one release.
- **Remote:** after package 4 the remote page needs the tutor signed in on the phone. The QR still opens `/remote/<sessionId>`; if not signed in, sign in and return. Confirm this with Clark first (section 1.4).

### 6.8b The web address

Since 3 December 2026 the app's address is **https://digitallearningportal.online**; learners join at `digitallearningportal.online/join`. Every link, QR code and address shown to people (tablet lobby QR and "…/join" text, touch-screen and remote QR codes on the Host, lesson cards, teacher plan links, the password-reset email) uses `publicOrigin()` from `src/lib/siteAddress.ts`, which gives that address except on a developer's machine or Lovable's editor preview. The Android app's built-in address is the same (`gradle.properties` in `play-anywhere-android`). For password-reset emails to land there, the address must be in the auth settings' allowed redirect URLs (Lovable Cloud).

### 6.8c Lesson files (.dlp) and Load your session

Clark, 4 Dec 2026: tutors may run a lesson from a file instead of the staff page, with **no account** ("staff don't need to be signed in for the file upload"), typing their name instead.
- **Making:** Admin page, Lessons tab, "↓ File" on a lesson: `lesson_file_make()` returns a secret ticket and the browser saves `<title>.dlp` (JSON under 1 KB, `src/lib/lessonFile.ts`). The lesson and its pictures stay in the database and storage; the file only points at them. "Stop files" (`lesson_file_stop()`) switches off every file made for that lesson.
- **Loading:** front page, "Load your session" (`/load`): drag the file in or pick it. Without an account the page signs the browser in anonymously (Supabase **anonymous sign-ins must be switched on** in Lovable's auth settings) and asks for the tutor's name (kept on that PC). `lesson_file_open(ticket, name)` then makes them a **file runner** for that lesson (`file_runners`); a tutor who is already signed in gets the lesson sent to them instead. The page shows the lesson (title, description, minutes, steps, category, level, outcomes, "What happens", Try it first) and how it runs, drawn (big screen + 2 touch screens, or big screen + tablets), with a big Start button per way it can run and a room picker. Nothing can be edited.
- **Running:** Start calls `create_session` as usual, so sessions, reports, retention and the control room are unchanged; the control room names a file runner by the typed name (`runner_name_for`). `can_run_lesson` and `can_drive_session` (and the sessions update rule, also in 04b) allow a file runner to run that lesson and drive only the sessions they started. `RequireAccess allowFileRunner` lets them onto the Host and preview pages only; any other staff page sends them to sign in. The phone remote needs a staff sign-in, so the Host hides the remote QR code for file runners.
- **Risk Clark accepted:** whoever has the file can run that lesson. Stop the files if one is forwarded.
- **Department and course code, not a name (Clark, 4 Dec 2026):** the Load page asks "Which class is this?": department (required) and course code (optional: "Don't know it? Leave it blank. We'll email you for it later."). Both are kept on that PC. The department is the file runner's `runner_name`; at Start, `set_session_course()` puts both on the session (`sessions.department`, `sessions.course_code`, script `10-session-course.sql`). The control room names a file runner by department. Admin, Data tab, **Course codes to chase** lists file sessions with no code (last 90 days) with a box to type it in once the tutor replies; the Impact report shows department and course code and adds both to the CSV.
- SQL: `docs/sql/phase2/08-lesson-files.sql` (+ rollback, mirrored in migrations).

### 6.8d Waiting room, confidence and sessions that end themselves (4 Dec 2026)

- **Confidence first (required, Clark):** every learner answers "How confident do you feel about <lesson title>?" (1-5) before any game; a learner who joins after Start answers it first thing. It is asked again in the end-of-class questions, so the summary records distance travelled (`summary.distance`: start and end averages, how many went up, same, down). Named `distance` because `summary.confidence` is already the lesson's own confidence slides. Shown on the Host's end screen ("2.8 → 3.9") and in the Impact report (tiles, table, CSV).
- **Games (optional for learners, chosen and changed by the tutor in the lobby):** ⭐ Tap the star, 🤔 This or that (12 neutral picks; the big screen cycles the room's split), 🐍 Snake, 🦖 Dino jump, 🐤 Flappy, or ⏸ No game. Arcade games run on the device and only send a best score when a round ends. **Reset scores** clears scores and picks (not confidence) and bumps `state.lobby_round` so tablets start again. Code: `src/components/LobbyGames.tsx`, `TabletLobby` in `TabletRoster.tsx`.
- **Storage:** `participants.lobby` (jsonb: conf, tot, snake, dino, flappy), written only by `send_lobby()` (known keys, small numbers, scores only go up, two writes a second at most), cleared by `reset_lobby_scores()`. The game choice is `sessions.state.lobby_game`, sent to tablets in the `slide` broadcast and `play_state`.
- **Sessions end themselves:** (1) a Host page left open with nothing pressed and no slide change for 45 minutes shows "Still teaching?" for 2 minutes, then ends (a tablet class gets its end questions for 3 minutes first); skipped while a day plan is running and in previews. (2) A Host page that is closed, or a PC that is off or asleep, stops its 30-second heartbeat; 30 minutes later `end_if_host_gone()` ends the session, called from every screen's poll (`play_rev`), `play_state` and, one time in ten, any open Host's heartbeat. The 14-hour housekeeping rule stays as the last resort.
- **End is the last press:** on the last slide the Host's Next button becomes "End the session".
- SQL: `docs/sql/phase2/09-lobby-games-and-auto-end.sql` (+ rollback restoring 01, 06 and 07's versions; mirrored in migrations). Without it the games still show but scores do not reach the big screen, and nothing ends itself.

### 6.9 The Android app

The tablets cannot use a browser, so the app is a thin Android shell that shows the tablet pages of the web app. All lesson features stay in the web app and update without reinstalling.

Decisions and reasons:

- **Not a home-screen web app and not a Trusted Web Activity.** Both depend on Chrome being present and allowed on the tablet.
- **A separate repository**, not inside this one. Lovable manages this repo and its build; an Android project here risks being damaged or breaking the web build.
- **Plain Kotlin, one Activity with a WebView.** Small, nothing to keep in step with the web app's packages.
- **Built by GitHub Actions** into a signed APK. This PC has Java but no Android SDK. The signing key is created once, stored as a GitHub secret, and a copy given to Clark to keep safe. If it is lost, every tablet needs the app removed and reinstalled.
- **IT pushes the APK** through their device management as a private app, and can lock the tablets to it (kiosk mode). Sideloading by hand is the fallback and needs "install unknown apps" allowed.

What the shell must do:

1. Open `https://<app address>/join?app=1` full screen, immersive, screen kept awake while the app is in front.
2. Read the app address from managed configuration if IT set one, otherwise use the built-in default.
3. WebView settings: JavaScript on, DOM storage on, media may start without a tap, third-party cookies allowed (Wordwall and Canva embeds need them), mixed content blocked.
4. Top-level navigation stays on the app's own address; links elsewhere are ignored. Content inside iframes is not restricted.
5. Support video going full screen inside a slide (`WebChromeClient.onShowCustomView`).
6. The back button does nothing during a lesson.
7. If the page fails to load, show a plain "No connection. Trying again" screen and retry every 5 seconds. Reload if the page has been in the background for more than 5 minutes.
8. Handle rotation without reloading the page.
9. Ask for no permissions beyond internet.
10. `minSdk` 26. Target the current SDK.

What the web app must do for it: when `?app=1` is present, hide anything that leads out of the learner flow. On `/join`, detect an engine older than Chrome 111 and show "This tablet needs updating. Tell your tutor." in place of a broken page. The rendering engine on Samsung tablets is "Android System WebView", updated through the Play Store; if IT blocks Play Store updates the engine can be years old. This is the most likely reason for the app to fail on real tablets and is the first question for IT (section 9).

### 6.10 Self-made activity pages

**Completion reporting (4 Dec 2026, Clark: "so the tutor can track a bit").** A page of ours can tell the app when a learner finishes something: it posts `{ dlp: "activity", activity, label, score?, of?, kept?, habits?, goes? }` to `window.parent` (`report()` in `public/activities/pws1-duty-day/on-duty.html`, which also ticks the finished tile on its own menu). `EmbedFrame` in `SlotRenderer.tsx` accepts it only from that frame, on this site, for pages under `/activities/`, cleans it (`cleanReport`, `src/lib/activityReport.ts`) and sends it as a normal answer (`submit_response`, type `activity`, `key` = the page's address; a double tap within 3 s is ignored). On the Host, a tablet-class step whose learner side is such a page shows `ActivityProgress` (bottom-left): "9 of 14 finished one", then per activity how many finished and either the average score or (outbreak) how many stopped it; each learner counts once per activity, using their latest go. Counts only, no names. No SQL change: `submit_response` already accepts the type. A Canva Code page cannot do this (it runs on Canva's site). New pages should call the same `report()` shape. Not in the kept session summary yet (the answers count in `answers_per_learner`).

Clark allowed these on 3 December 2026. Earlier the same day he had a bespoke page (Tiny AI, in `public/tiny-ai/`) removed because he did not want single-use things piling up in the app, so the limits below are the condition for allowing them. They are lesson content, like a picture, not app features.

- **Where:** `public/activities/<lesson-slug>/<activity-name>.html`. One folder per lesson, the same slug as the lesson's file in `docs/lessons/`. Nowhere else.
- **What:** one self-contained file. Styles and script inline. No outside libraries, fonts or images by address, no network calls, no saving, no sign-in, no sound unless the lesson needs it. Aim for under 150 KB.
- **Not part of the app:** it imports nothing from `src/`, never talks to the database, and never needs a change to `SlotRenderer` or any other app code. If an idea needs the app to change, it is a core feature request for Clark, not an activity page.
- **How it is shown:** through the existing `embed` slide type, on the learner side (the same rule as Wordwall: activities go in learners' hands). Check `normalizeEmbedUrl` in `src/components/SlotRenderer.tsx` before deciding whether the lesson stores a full address or a path starting `/activities/`; the page must load on whichever address the app is published at.
- **Screens:** it must work in portrait and landscape, by touch only, on a touch screen and on a tablet, with British English and no em dashes. Nothing comes back to the Host, as with Canva.
- **Going live:** a file in `public/` exists in the running app only after a Lovable publish. Push, publish, open the page's address and confirm it loads before handing Clark the lesson SQL. (Lesson pictures failed this way before; see the memory note on lesson media.)
- **Record:** name each activity page in the header comment of its lesson's SQL file and in that lesson's entry in `docs/lessons/WWW.md`.
- **Removal:** when a lesson is deleted or archived, delete its `public/activities/<lesson-slug>/` folder in the same piece of work. `deleteLessonCompletely` cannot do this because the files are in the repository, not in storage, so the admin delete confirmation should remind the admin when a lesson's slides point at `/activities/`.
- **Which to choose:** Canva Code when Clark wants to open and edit the activity himself, or wants it live without a publish. A self-made page when it is for tablets (40 copies of a 50 KB page is far lighter than 40 copies of Canva's viewer, and it is one less site for IT to allow) or must not depend on Canva staying published.
- **Tablet check:** an embed that points at `/activities/` counts as fine on tablets. The lesson agent does not make these pages; they are made in a Claude Code session.

### 6.11 Stopping misuse on tablets, and finding it

Clark asked for this on 3 December 2026: learners must not be able to write swear words or mess about on tablets, and staff must be able to find out who did. With 40 tablets and a big screen everyone can see, the aim is that nothing rude reaches the big screen, that silly behaviour is cheap for the tutor to stop, and that the tutor can always tell which tablet did it.

**What exists today:** `src/lib/profanity.ts`, a short word list with common letter swaps, run in the browser on word cloud, shared board and team names. It blocks the send and shows "That word isn't allowed". Anything run only in the browser can be got round, and nothing records an attempt. Its list also contains "gay", which blocks ordinary sentences in, for example, an equality lesson. Ask Clark whether to keep it.

**Stop it in the app (layers, cheapest first)**

1. **One word list, in the database.** A `blocked_words` table (`word`, `match`: `whole` or `inside`), seeded from `profanity.ts`, edited by admins on the Settings tab. The browser loads it once per session and keeps using `checkProfanity` with it, so the learner gets an instant "Try something else". The same list is used on the server by the next layer.
2. **The server checks too.** A `BEFORE INSERT` trigger on `responses` runs the same check (shared SQL function `text_is_blocked(text)`, letter swaps normalised as in `profanity.ts`) on every text field of free-text answers (word cloud, shared board, typed Questions & Answers). A blocked answer is not saved; the trigger writes a row to `moderation_events` instead (section below) and returns an error the tablet shows as "That word isn't allowed". `rename_participant` and `join_session` use the same function for names.
3. **Names.** The default is the auto name, so most learners never type one. A per-session setting on the Host lobby, "Names: auto only", turns off typed names for a class that is known to misuse them. Names are limited to 20 letters, spaces and hyphens.
4. **Limits on how much one learner can send.** Enforced by the trigger: free text at most 40 characters for a word cloud entry and 200 for a shared board post; at most 3 word cloud entries and 2 board posts per learner per slide; no links (anything containing `http`, `www.` or a domain-like `word.word`); and at least 5 seconds between sends from one learner. The tablet shows a calm message ("Wait a moment") rather than an error.
5. **The tutor controls what shows.** On every Host view of learner text or drawings each item has a Hide control. Hiding sets `hidden = true` on that `responses` row and every Host view filters hidden rows out at once (broadcast `moderation` event plus the normal reload). A "Pause sending" button on the Host stops all learner input for the current slide (a flag in `sessions.state`, checked by the trigger).
6. **Drawings are held.** Words can be filtered; pictures cannot. In tablet sessions a whiteboard drawing arrives on the big screen as a tile with the learner's name and a blurred preview. The tutor checks it on the phone remote (which is private), and taps Show for one drawing or Show all. Room sessions keep today's behaviour, since there are only two screens and the tutor stands beside them.
7. **Remove a learner.** Tapping a name on the roster offers Remove (already in section 6.4). A removed learner's posts are hidden, their tablet shows "Ask your tutor", and that tablet cannot rejoin the session. "Rename" gives them a new auto name.
8. **Tell learners.** The join screen says, in plain words: "Your tutor can see who sends what." Being known is the strongest deterrent, so it must be true (next part).

**Find it (staff)**

- **Every answer has an owner.** In tablet sessions each `responses` row carries `participant_id`, so the tutor can tap any word, post or drawing on the remote and see the name and tablet label that sent it.
- **Tablet labels.** The Android shell reads a label IT sets per device through managed configuration (for example "Tablet 12") and passes it to the web app at join. The roster and every "who sent this" show "Blue Fox, Tablet 12", so the tutor can walk to the device even when names are auto. Add `participants.device_label` and a `label` field to the shell's managed configuration (package 7).
- **`moderation_events` table:** `id`, `session_id`, `participant_id`, `kind` (`blocked_word`, `rate_limited`, `link`, `hidden_by_tutor`, `removed_by_tutor`), `text` (the attempted text, at most 200 characters), `created_at`. Inserted only by the trigger and the Host functions; readable by the session owner and admins. Not in the realtime publication.
- **On the Host and remote:** a small counter, "2 blocked", next to the roster. Tapping it on the remote lists who and what. Learners and the big screen never see the attempted text.
- **After the class:** the tutor's past-session page on `/staff` lists blocked attempts, hidden items and removals with names and tablet labels. Admins see the same for any session, and a per-room count in the control room.
- **Retention:** `moderation_events` and the answers they refer to are deleted with the rest after 7 days (package 3 clean-up). The kept session summary records only counts (blocked attempts, items hidden, learners removed). If a safeguarding matter needs keeping longer, the tutor exports it before then and follows the college's safeguarding procedure. The app is not the record. Confirm this with Clark.

**What this does not catch:** rude drawings until a tutor looks (hence held drawings), misspellings the word list does not know (admins add them), and rude but clean-worded sentences (only the tutor can judge those; Hide and Remove cover it). An AI check on every answer could catch more but costs per answer; do not add it unless Clark asks.

**When to build:** layers 1, 2, 4, 5, 7 and 8 and the `moderation_events` table go into package 5; tablet mode must not reach a class without them. Held drawings and the remote moderation list go into package 5 as well. Tablet labels go into package 7. The staff after-class view goes into package 8 with `/staff` past sessions.

---

### 6.12 One join code (8 December 2026)

Clark asked for room touch-screen codes and class codes to be the same kind, so he could pick up a side screen on his phone. Script `docs/sql/phase2/11-one-join-code.sql` (+ rollback; mirrored in `supabase/migrations/20261208100000_one_join_code.sql`):

- Every new code (host, Touch Screen 1 and 2, class) is a 6-digit number from one pool, picked by `new_join_code()`, which skips any code a session or live class already uses.
- `/join` takes every code. `resolve_code()` says what it is: a class makes the device a learner; a touch-screen code opens `/screen/1` or `/screen/2` with that code. The Host's touch-screen cards now point at `/join`; bookmarks of `/screen/1` and `/screen/2` still work.
- Sessions not ended when the script runs get number codes at once (Clark: "give old sessions new codes too"). A screen already connected with the old letter code keeps working: the old code is kept in `screen1_code_was` / `screen2_code_was`.
- Numbers are easier to guess than letters, so wrong codes are counted per address (`code_guesses`): after 100 in 10 minutes, `/join`, `join_session` and `screen_connect` refuse that address for a while. A classroom shares one address, so the limit is generous.
- Found while testing: the router turns `?code=482913` into a number, so the class QR link (`/join?code=`) and touch-screen links dropped number codes. Pages read the code with `lib/codeParam.ts`.

## 7. Work packages, in order

Each package ships by itself and leaves the immersive room working. After each one, run the room regression check in section 7.11.

### Package 1: stop the leaks (no visible change). BUILT 3 December 2026, not yet pushed

Built in this session: `docs/sql/phase2/01-session-rev-and-kind.sql` (plus rollback, mirrored in `supabase/migrations/20261203100000_session_rev_and_kind.sql`), `src/lib/sessionSync.ts` (rev poller with fallback to the whole row when the SQL has not been run), `src/lib/sessions.ts` (`insertSession` with `kind`, `fetchLiveSessions`, `fetchAllResponses`), `src/lib/paging.ts` with tests. Host and touch screens use the poller; touch screens mark connected on channel join and on wake instead of every 4 seconds; preview and test sessions are tagged; Data tab and run counts page past 1,000 rows and count live sessions only; bare `/host` goes to `/`; whiteboard uploads are 1280 px at quality 0.7. Checked in the browser before the SQL was run: test session, Next moves both screens, the touch screen tries `play_rev` once and falls back, no repeating connected writes, Data tab shows 617 sessions and reads all 1,078 answers (the old single read dropped 78). Not yet checked: behaviour after the SQL is run (polls should become `play_rev` calls, with a whole-row read only when a slide changes), and the whiteboard file size. Past previews and tests cannot be told apart from real classes; only new ones are tagged.

Original scope:

- Add `sessions.rev` and its trigger, `sessions.kind`, `play_rev`.
- Host and touch screens poll `play_rev` (every 2 seconds, as now) and fetch the row only when `rev` changed. Keep `postgres_changes` as it is.
- Touch screens: remove the 4-second `markConnected` interval; mark connected once on join and once on reconnect.
- Preview and test sessions set `kind`. Data tab, confidence report and lesson run counts ignore anything that is not `live`.
- `/host` with no `session` no longer creates a session; it goes to `/`.
- Fix the 1,000-row cut-off in the Data tab and run counts now, by paging, until package 3 replaces it with summaries.
- Whiteboard: upload at 1280 px and quality 0.7.

Done when: the room works as before; the network panel on a touch screen shows small `play_rev` calls and no repeated writes; the Data tab shows sessions older than the newest 1,000 responses.

### Package 2: accounts and roles (additive, nothing locked yet). BUILT 3 December 2026, not yet pushed

Built in this session:
- **SQL:** `docs/sql/phase2/02-accounts-and-rooms.sql` (plus rollback, mirrored in `supabase/migrations/20261203110000_accounts_and_rooms.sql`) and `docs/sql/phase2/02b-first-admins.sql`. The first-admin script makes the three admins with random temporary passwords shown once in the result grid; no password is in the repo.
- **Edge function:** `supabase/functions/admin-users` (create, reset_password, set_active, set_role; refuses anyone without the admin role).
- **Code:** `src/lib/account.ts` (`useAccount`, `db()`, `startSession`, `adminUsers`, `safeNext`) and `src/components/RequireAccess.tsx`.
- **Pages:** `/sign-in`, `/change-password`, `/staff` (assigned lessons, room picker, Run / Teacher plan / Try it first, recent sessions), and the admin People, Send and Rooms tabs (`src/components/admin/`).
- **Changed:** `/admin` uses the admin role instead of the PIN (a tutor may open `/admin/plan/$lessonId`). `/day` and `/preview/$lessonId` need sign-in. Every session now starts through `create_session`: staff home, day plan, preview and Test Mode. `useLessons` shows staff only their lessons. `/` is now a front door: Staff sign in, plus the two touch-screen links.
- **Added later on 3 December:**
- Staff accounts must be `@bradfordcollege.ac.uk` (checked on the People tab and in `admin-users`).
- `/sign-in` has "Forgotten your password?", which emails a link through `resetPasswordForEmail` that opens `/change-password`. This needs Lovable Cloud's sign-in emails, and the app's address allowed as a redirect. If no email arrives, an admin resets the password on People.

**Decision:** there is no trigger on `auth.users`. `my_account()` makes a missing profile on first sign-in, so Entra later needs no auth trigger. An account with no role (for example one someone signs up for themselves through the API) can see nothing.

Checked in the browser, before the SQL was run: the front door, the redirect to sign-in from `/admin`, `/admin/test`, `/day` and `/preview/...`, the wrong-password message, and that touch screens still open with no sign-in. Not checked, because it needs the SQL and the edge function live: signing in, the forced password change, the People, Send and Rooms tabs, and running a lesson from `/staff`.

Deploy order: run 02 then 02b, pass the passwords on, then push. Pushing removes the public launcher, so until an admin has signed in nobody can start a lesson. If the People tab fails with "Failed to send a request to the Edge Function", ask Lovable to deploy `admin-users`.

Original scope:

- `profiles`, `user_roles`, `has_role`, first-admin SQL, `/sign-in`, forced password change, the `admin-users` edge function, the People tab.
- `/admin` requires the `admin` role. Remove `ADMIN_PIN`.
- `sessions.owner_id`, `sessions.room_id`, `rooms`, `lesson_assignments`, `create_session`. `/staff` page. Send tab.
- `/` becomes Join a class / Staff sign in.

Done when: an admin can create a tutor, send them a lesson, and that tutor can sign in on a room PC, launch it and run it with both touch screens; a tutor cannot open `/admin`; a signed-out visitor sees no lesson list.

### Package 3: clean-up, summaries, usage, limits. BUILT 3 December 2026, not yet pushed

Built:
- **SQL:** `docs/sql/phase2/03-cleanup-summaries-usage.sql` (plus rollback, mirrored in `supabase/migrations/20261203120000_cleanup_summaries_usage.sql`). It adds `app_settings`, `sessions.summary` and `cleared_at`, and `lessons.archived`. It adds the `responses_guard` trigger (answers only while a session is active, capped per class) and a 4,000-byte size check (NOT VALID, so it applies to new rows only). It re-creates `create_session` with the "most lessons at once" limit and `can_run_lesson`, which now ignores archived lessons. It adds `session_summary()`, which uses the same rules as `buildConfidenceReport`, plus `housekeeping_prepare` and `housekeeping_finish` (service role only) and `admin_usage()`. A trigger drops a session's summary if a day plan reopens it.
- **Edge functions:** `supabase/functions/housekeeping` (admin only; skips if it ran in the last hour unless forced; deletes drawings through the Storage API) and `_shared/requireAdmin.ts`, which `admin-users` now uses too. `lesson-agent` and AI pictures in `fetch-image` check `app_settings.ai_enabled`.
- **App:** the Usage tab (`src/components/admin/UsageTab.tsx`, helpers in `src/lib/usage.ts`) replaces the empty Settings tab. Opening `/admin` triggers housekeeping. The Data tab and confidence report read `summary` when present (tests in `src/lib/confidenceReport.test.ts`). Lesson cards show the date last run and an Archive button. Archived lessons are hidden from `/staff`, Send and day plans.

Safety: answers are deleted only for live sessions that already have a summary. Practice runs (`preview`, `test`) older than a day are removed. Sessions left `waiting` or `active` for 14 hours are ended. Nothing is deleted when the SQL runs; deletion happens only when housekeeping runs.

Not checked here (needs the SQL, the function and a signed-in admin): the Usage tab, a clean-up run, Archive, and that a summarised class shows the same figures in the report before and after its answers are cleared. pg_cron was not used, because opening the admin page is enough at current use.

Original scope:

- Edge function `housekeeping` (service key; callable by admins, and safe to call often): end sessions left `waiting` or `active` for over 12 hours; write `sessions.summary` for ended sessions that lack one (learners joined, answers by type, confidence before and after averages on the percentage scale used in `src/lib/confidenceReport.ts`, slides reached, start and end times, lesson title, tutor); for sessions ended more than `keep_days` ago delete their `responses`, `participants` and files under `session-uploads/<sessionId>/` and `lesson-media/whiteboards/<sessionId>/`, and set `state` to `{}`; delete `preview` and `test` sessions after one day.
- Delete files through the Storage API, never by deleting rows from `storage.objects`; that leaves the files behind.
- Call it when an admin opens `/admin` or `/control`, at most once an hour. If `pg_cron` can be enabled on this project by SQL, schedule it nightly as well; if not, the page-open trigger is enough.
- Data tab and confidence report read `sessions.summary`. Keep the CSV export.
- `app_settings`, the `responses` size check and per-session cap, `admin_usage()`, the Usage tab with the switches.
- Lessons tab: show "last run" and an Archive action; archived lessons are hidden from sending and launching. Deleting stays as it is.

Done when: a session ended 8 days ago has no answers or drawings left but still appears in the report with correct figures; the Usage tab shows database size and storage per bucket.

### Package 4: lock the doors. BUILT 3 December 2026, not yet pushed

Built in two SQL steps, so nothing breaks in between:
- **`04a-prepare-for-lock.sql`** (additive; run before the push) adds `screen_connect(code, role)`, `can_drive_session(id)` and the `session-uploads` bucket (1 MB JPEGs, only into the folder of an active session).
- **`04b-lock-the-doors.sql`** (run after the push and a successful lesson) locks the database. Lessons and slots: admin write. Sessions: update by owner or admin, delete by admin, no insert policy. Responses: read by owner or admin. `lesson-media`: admin manages; anyone may only add picture or sound files under `lessons/` (Clark's decision, so lesson building from Claude Code keeps working; there is no upsert, so use new file names); `text/html` is removed from the allowed types. `04b-lock-the-doors-rollback.sql` re-opens everything in an emergency. Both are mirrored in `supabase/migrations/20261203130000_lock_the_doors.sql`.

Code changes:
- Touch screens join through `screen_connect`, falling back to the old way if the function is missing.
- Whiteboards upload to `session-uploads/<session>/`, falling back to `lesson-media/whiteboards/` if the bucket is missing. Housekeeping deletes drawings from both places.
- `/host` and `/remote/$sessionId` need sign-in and show "started by someone else" to a tutor who is not the owner (admins are always allowed).
- `lesson-agent` (except mode `embed`, which the screens use for Wordwall links) and `fetch-image` require an admin token; `src/lib/lessonAgent.ts` sends the signed-in token.
- `generate-session` answers 410 unless `GENERATE_SESSION_ENABLED=true`. `admin.generate.tsx`, `generateSession.ts`, `GeneratedSessionReview.tsx` and `sessionWriter.ts` are removed; `generate-session/prompt.ts` and `recipes.ts` stay.

Checked in the browser before 04a: `/host` asks for sign-in, and a touch screen with a wrong code says "Code not recognised" through the fallback. Not checked: anything after 04a and 04b, which needs the SQL run and a real lesson.

Known edge: sessions started before package 2 have no `owner_id`, so after 04b only an admin can move them on. Start a fresh session instead.

Original scope:

One SQL script with a rollback script, run after packages 1 to 3 are live and checked.

- `lessons`, `slots`: read stays open (learner screens need slide content and it is not secret); insert, update, delete for admins only.
- `sessions`: read stays open for now; insert only through `create_session`; update and delete for the owner or an admin. Touch screens use `screen_connect`.
- `responses`: insert open but only for a live session (the trigger); read for staff and for the Host of that session. Check how the room's Host reads responses before choosing the read policy: the Host is signed in after package 2, so "owner or admin" works, but confirm nothing on a touch screen reads `responses`.
- `lesson-media`: public read; write for admins only; remove `text/html` from allowed types. Create `session-uploads` and point the whiteboard at it.
- `lesson-agent`, `fetch-image`: require a signed-in admin. `generate-session`: see section 8.
- Remote requires sign-in.

Done when: with only the public key, a script cannot delete or edit a lesson, cannot create a session, cannot upload to `lesson-media`, and cannot call the lesson agent; the room, the remote and the day plan all still work for a signed-in tutor.

### Package 5: tablet mode, core. 5a BUILT and pushed 3 December 2026 (`129c433`); 5b BUILT, not yet pushed

Clark has not run 04b (the lock) yet; 5a works with or without it.

**5a, built:**
- **SQL:** `docs/sql/phase2/05-tablet-mode.sql` (plus rollback, mirrored in `supabase/migrations/20261203140000_tablet_mode.sql`).
  - New columns: `sessions.mode`, `lessons.delivery`, `slots.tablet_grouping` (only `everyone` is used yet), and `responses.participant_id`, `team` and `hidden`.
  - New tables: `session_join` (6-digit numeric code, freed when the session ends; `locked`; `names_mode` `choose` or `auto`), `participants`, `blocked_words` (seeded from `profanity.ts`) and `moderation_events`.
  - New functions: `text_is_blocked`, `pick_name` (48 x 48 words; the animal is the picture), and `create_session(lesson, kind, room, mode)`, which now returns `class_code` (the 3-argument version is dropped). Also `join_session`, `play_state`, `submit_response` (checks words, links, length, 5 s pace, and the per-learner caps of 3 words and 2 posts), `rename_participant`, `remove_participant`, `reset_participant_name`, `lock_session`, `set_names_mode` and `hide_response`.
  - `responses_guard` refuses answers without a learner in tablet sessions. Housekeeping also clears participants and misuse records, and summaries add learners joined, removed, blocked and hidden.
- **Tablet pages:** `/join` (number pad; a tablet that already joined goes straight back) and `/play` (lobby with the name, picture and "Use my first name instead"; the lesson; a name badge; "Sending is paused"; "Lesson finished").
  - Sync is the Host `slide` broadcast with `rev`, plus a `play_rev` poll every 10 s (3 s with no channel) with up to 2 s of random delay, plus a reload on wake. Tablets never write to sessions.
  - If the engine is older than Chrome 111 the page shows "This tablet needs updating". `?label=` (from the Android app) is remembered as the device label.
- **Activities:**
  - All seven answer inserts go through `submitResponse` (`src/lib/tablet.ts`).
  - Multiple choice and true or false work on Screen 1 on tablets. The Host shows a class bar chart with % correct when answers come from tablets.
  - Voting, confidence and questions count each learner once (`latestPerLearner`).
  - Tablets watch the wheel. Sync replies to `qround` and `timer` are coalesced (`coalesce` in `lib/realtime.ts`).
  - Room-only types (buzzer, rotation timer, hotspots, spot the difference, Questions & Answers) show "Your tutor is running this one at the front" on tablets.
  - Designed slides follow the tablet's orientation.
- **Host:**
  - A tablet lobby (`src/components/TabletRoster.tsx`): a huge class code, name chips with New name and Remove, Close to new joiners, the names setting, and Start.
  - A running panel: here/joined count, blocked count, Pause sending.
  - Word cloud words (click), board posts (✕) and drawings can be hidden. Tablet drawings arrive blurred in a grid with the learner's name until Show or Show all; tap to enlarge.
- **Phone remote:** the learner list with New name and Remove, and "who sent what" for blocked attempts, kept off the big screen on purpose.
- **Staff and admin:** "Run with tablets" on `/staff` for lessons made for tablets or both, and a "Made for" select on each admin lesson card. The front door has "Join a class".

**Checked:** type check, build, 32 tests, and in the browser the `/join` keypad at tablet size, `/play` without a class going back to `/join`, and a code failing politely before the SQL. **Not checked:** a real tablet class, which needs the SQL and a signed-in tutor; nothing after joining has been seen working.

**5b, built 3 December 2026 (no new SQL):**
- **Tablet check.** `src/lib/tabletCheck.ts`, with tests, is the one set of rules.
  - "Stop" for room-only types on any side tablets see, or on the Host (hotspots, spot the difference and Q&A drive the screens from the Host).
  - "Warn" for video or sound on the tablet side.
  - "Warn" for different Screen 1 and Screen 2 content with grouping `everyone`.
  - It is used by a banner in the Stage Designer for lessons made for tablets or both, and by a confirm box on "Run with tablets". `/play` uses its `ROOM_ONLY_TYPES`.
- **Designer.** The banner says every tablet shows the Touch Screen 1 box. Design Screen 1 as the tablet and mirror it to Screen 2. A separate two-box editor was not built: the existing three boxes plus the banner do the job without restructuring a 3,200-line file.
- **Lesson agent.**
  - The page asks "Where will it run?" (room, tablets or both) with the other essentials. `deliveryFromChat` sets `lessons.delivery` on save.
  - The agent prompt has `TABLET_RULES`: screen1 is the tablet, screen2 is the same, no room-only types, media on the Host only, and no pairs or teams yet. It is agent-only and kept out of `_shared/lessonPromptBlocks.ts`, which must stay identical to the canonical blocks.
- **Drawings on the phone.** During a whiteboard slide in a tablet class, the remote shows every drawing unblurred with the learner's name. Show (one or all) and Hide act on the Host grid through broadcasts on `board-control:<session>` (`src/components/DrawingsRemote.tsx`, with the listener in `WhiteboardHost`).

**Not checked** (needs sign-in and a live class): the designer banner, the Run warning, the agent question, and the remote drawings.

### Package 5c: tablet and phone polish, waiting room, feedback. BUILT 3 December 2026, not yet committed

Done in one unattended pass after Clark's review list. SQL: `docs/sql/phase2/06-waiting-room-and-feedback.sql` (plus rollback; mirrored in `supabase/migrations/20261203150000_waiting_room_and_feedback.sql`). Run it before pushing 5c; the code also works without it (the tap game and feedback just do nothing).

**What changed**
- **Every learner screen now fits without scrolling** on phones held upright, small and large tablets, portrait and landscape. `TabletStage` (`src/components/TabletScreens.tsx`) wraps a slide in `.tablet-fit` (`src/styles.css`: 100dvh, overflow hidden, and `h-screen`/`min-h-screen` inside it mean "fit the container"). A phone held sideways (under 480 px high) cannot fit most activities, so it shows "Turn your phone upright". Tablets are never that short.
- **Checked with a layout audit** on `/tablet-demo` (development only; it shows "Not available" in the published app): `?audit=WxH` loads every learner screen in a frame of that size and reports clipping. All screens pass at 375x667, 600x960, 800x1280, 960x600 and 1280x800. At 812x375 (phone sideways) several fail, hence the upright notice.
- **Tablet-only answer flow.** The confidence check and voting were built for the room's shared touch screens ("Person 1", "Next Person", "That's Everyone"). On a tablet they now show "Thank you" with a "Change my answer" link (the Host counts each tablet's latest answer). Multiple choice and true/false use big colour-coded tiles on tablets (`OptionButtons`, `TrueFalseButtons` in `SlotRenderer.tsx`); the room keeps its original buttons.
- **Waiting room** (`WaitingRoom` on the tablet; `TabletLobby` on the big screen): the learner sees their name and a tap-the-star game. Each tablet reports taps every 4 s through `send_lobby_taps` (the database caps growth at 80 per call and counts only before Start). The big screen shows a QR code (`/join?code=<code>` joins in one scan), "First in" (top five by arrival time after the code appeared), "Star tappers" (top five), a class goal bar (30 taps per learner, minimum 150), the names, Lock / names controls, and four plain steps for the tutor.
- **End of session feedback.** In a tablet class End opens two questions on every tablet: how much did you learn (1-5, faces) and how was it (1-3). The big screen shows live counts and "Finish the session" or "Back to the lesson". Answers are stored as `response_type 'end_check'` (once per learner, only while the tutor has it open, validated in `submit_response`) and are folded into the kept session summary (`session_summary_extra`: end_check averages and counts, `median_join_secs`, `answers_per_learner`, learners joined/removed, blocked, hidden).
- **Impact report for SLT** (admin Data tab, `src/components/admin/ImpactReport.tsx`, logic and tests in `src/lib/impactReport.ts`): classes, learners, % who learned a lot (4 or 5), % who said Great, % who answered the questions, answers per learner, typical arrival time, a per-class table and a CSV. It reads the summaries, so it keeps working after the 7-day clean-up.
- **Host display for big classes:** drawings show 6 at a time (or one at a time, or all), still blurred until shown; shared-board notes show the latest 12 with Latest / A few at a time / One at a time / All (`ShowControls` in `SlotRenderer.tsx`). Word clouds pack by word frequency so 30+ learners are fine.
- **Tutor support:** `/staff` opens with "Your first lesson: 4 steps" until a tutor has run one (then it tucks into "How it works"). The tablet waiting room repeats the steps on the big screen.
- **Data use:** tablet and phone drawings are sent at 1024 px, quality 0.6 (room: 1280 px, 0.7). The tablet check has a new `info` level that tips off the designer when a picture is on the tablet side; the Run warning leaves tips out.

**Design guide: tablets and phones**
- **Orientation: support both.** Tablets are used in either way up and every screen fits both. Phones are portrait only (a notice asks for it). Kahoot-style apps do the same: portrait on phones, responsive on tablets. The Android shell must not lock orientation. (This comparison is from general knowledge of those products, not checked today.)
- **Phones work.** A learner on a phone goes to `<app address>/join` and types the code, or scans the QR code on the big screen. There is no app to install and nothing else differs. The device label is empty on phones, so use names. Mention the short address on the big screen (`origin/join`); if the college wants a shorter one it needs a custom domain in Lovable.
- **Keep off tablets and phones:** video, audio and anything noisy (40 streams; sound is unmuted); the room-only activities (buzzer, rotation timer, hotspots, spot the difference, Questions & Answers) until package 9; table tasks and printing; large pictures (each tablet downloads its own copy: about 250 KB each, around 10 MB per slide for a class of 40). Pictures and video belong on the big screen. Drawing on a phone is cramped but works.
- **Whiteboards.** Size only matters for storage and bandwidth, not performance: one tablet drawing is roughly 50-120 KB (an estimate; measure real ones), so 40 is about 2-5 MB, deleted after 7 days. Fine to keep them fairly large. What matters is how they are shown: never all 30 at once by default. Never "the latest few" either: the fastest learners would be on the wall every time and the slowest never seen. The Host's default is **Reveal one by one**: the screen starts empty, the tutor presses Reveal next (or Reveal 3), each pick is random among those not yet shown, and revealing a drawing also un-blurs it, so arrival order does not matter and nobody races. "A few at a time" and "One at a time" use a shuffled order that stays put (a new arrival lands at a random place). "All" is arrival order. Shared-board notes use the same controls and start in Reveal once there are more than 12 (all shown while there are fewer). See `useReveal`, `useShuffled` and `ShowControls` in `SlotRenderer.tsx`.
- **What 30 learners do to each activity:** confidence, voting, questions and word clouds are fine. The shared board needs paging (done). Drawings need paging (done). The wheel and timers are watch-only. The buzzer and Q&A would need their own design (package 9). The word cloud layout with 100+ distinct words was not tested.

**Not checked** (needs sign-in and a live class): the Host lobby and end flow against real learners, the tap game's reporting, the Impact report with real summaries, and the phone remote with the new modes. Pages were checked at several sizes on the demo page with made-up data. The demo page and layout audit are development-only.

**Still to do after 5b:**
- A grouping picker in the designer (only useful once package 9 brings teams and pairs).
- The package 6 load test, before any real class.

Original scope:

- `session_join`, `participants`, `join_session`, `play_state`, `rename_participant`, `remove_participant`, `lock_session`; `lessons.delivery`, `slots.tablet_grouping`, `responses.participant_id` and `team`.
- `/join` and `/play`, the tablet context, `submitResponse()`, the Host lobby and roster for tablet sessions, the Host `slide` broadcast.
- Fixes from section 4.3 for: multiple choice and true or false, question round, whiteboard gallery, countdown and wheel view-only, throttled sync replies, designed slide layout by screen shape, one-count-per-learner results.
- Tablet check, designer two-box view, launch choice on `/staff`.
- Grouping `everyone` only.
- Misuse controls from section 6.11: `blocked_words`, the server check and limits on `responses`, `moderation_events`, Hide and Pause sending on the Host, held drawings, Remove and Rename, the "Your tutor can see who sends what" line, and the blocked counter with the who-and-what list on the remote.

Done when: section 7.10's load test passes; a swear word typed on a tablet (including with letter swaps such as `sh1t`) never reaches the big screen and appears in the tutor's blocked list with the learner's name; a learner sending repeatedly is slowed; a hidden item disappears from the big screen within 2 seconds; and a real lesson marked for tablets runs end to end with at least 10 real devices.

### Package 6: load test. SCRIPT BUILT 3 December 2026, not yet run

`scripts/loadtest.ts` (`bun run loadtest -- ...`) plays whole tablet classes against the live database, the way the app does.
- **The Host side** signs in as an admin and starts `kind 'test'`, `mode 'tablet'` sessions. It launches and moves slides with the same write plus `slide` broadcast as `host.tsx`.
- **The tablets** join with the class code over about 10 s. They listen on `session:<id>`, poll `play_rev` with jitter like `/play`, and answer each core activity through `submit_response`.
- **The report** covers join time, slide delay (median, 95th percentile, worst, missed), dropped connections, answer results and errors, each judged against the pass marks below. The exit code is 0 for a pass, 1 for a fail, 2 if it could not run.

It asks for an admin's college email and password when it starts. The password is hidden as it is typed and never saved; `LOADTEST_EMAIL` and `LOADTEST_PASSWORD` can be set instead for unattended runs. Clark runs it himself: Claude must not sign in with anyone's password. Run it outside class hours. Checked here: it type-checks, asks for the sign-in, and stops with a clear message when the lesson or password is missing. It has not yet been run against the database.

To run it (PowerShell, in the project folder):

    bun run loadtest -- --lesson "Cut It in Half"
    bun run loadtest -- --lesson "Cut It in Half" --classes 5
    bun run loadtest -- --lesson "Cut It in Half" --no-realtime

Pick a lesson whose first slides include votes, word clouds or questions. The script answers those; other slides only measure the slide delay.

Original scope:

A script in `scripts/` that acts as N tablets against a real session: join, subscribe, poll, and on each slide submit an answer of the right type, with realistic think time. Report join failures, slide-change delay (median and worst), dropped connections and errors. Run at 40 tablets in one session, then at 5 sessions of 40 at once, then the same with `tablet_realtime_enabled` off. Use `kind = 'test'` sessions so nothing reaches reports. Fix what it finds before any class uses tablets.

Pass marks: every tablet joins; worst slide-change delay under 3 seconds with realtime on and under 6 with it off; no dropped connections; no errors.

### Package 7: Android shell and the IT pack

The separate repository, the GitHub Actions build, and a short document for IT: what the app is, the one web address it needs plus the sites lessons embed (Canva, Wordwall, YouTube, the storage address), the WebView version it needs, how to push it and how to lock a tablet to it.

**Status (written, not yet built or run).** The project is the sibling folder `play-anywhere-android` (own git repository, files staged, not committed or pushed): `MainActivity.kt` implements section 6.9 points 1 to 10; managed configuration keys `app_url` and `label` (the label is passed to the web app as `?label=`, already remembered by `deviceLabel()`); `.github/workflows/build.yml` builds the signed APK and needs secrets `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD` and variable `APP_URL`; `tools/make-signing-key.ps1` makes the key; `docs/IT-pack.md` is the document for IT. Nothing in the web app needed to change: the only outward link on a learner side is already Host-only. The code has not been compiled (no Android SDK on this PC), so the first GitHub build is its first test. `participants.device_label` already exists from package 5a. Still open: the real published address (`gradle.properties` holds a placeholder that the workflow overrides), and IT's answers in section 9.

Done when: the APK installed on a real college tablet joins a class, survives the screen being switched off and on, survives wifi dropping for 30 seconds, and plays a Wordwall and a Canva Code slide.

### Package 8: control room and shared day plans

`/control`, `session_heartbeats`, `session_plans`, Host reads the plan from the database. Confirm with Clark first whether tutors should see their own room's plan on `/staff` (recommended) and that they should not see other rooms (recommended).

**Status (built, not yet run against the database).** Script `docs/sql/phase2/07-control-room.sql` (+ rollback, mirrored in `supabase/migrations/20261203180000_control_room.sql`) adds `session_plans` (with a `version` that rises on every save), `session_heartbeats`, `save_session_plan()`, `host_heartbeat()`, `control_room()` and `control_end_session()`. `/control` (admin only, linked from the Admin header) shows each active room's live sessions: lesson, tutor, slide, start time, learners, class code and lock, blocked attempts, Host page open or last heard, next turnover. Actions: Day plan (edit), Lock or Open joining (existing `lock_session`), End (`control_end_session`; a tablet class then skips its two feedback questions, and the confirm box says so). Opening it runs housekeeping like `/admin`. The Host still runs from its browser copy of the plan: every save also goes to the database, and every 60 seconds the Host takes the database copy only if its version is newer than the one it last saved or took, dropping steps already past, so a failed save can never make it run a step twice. Plans made before this release are sent up once. Previews and tests are left out of the control room, as are sessions older than 18 hours. Checked: type check, 40 tests, the page and the plan editor rendered with sample data (sign-in was not used). Not checked: anything against the real database. Tutors' own day (3 Dec 2026, Clark: "just tutors seeing their own day plan"): `/staff` shows **Your day** for the tutor's own live sessions from the last 18 hours: what is on now (or when it starts), the turnovers still to come from `session_plans`, and Open the Host page. Read-only; changes are made from the Host's ⏭ button or the control room. Other rooms and other tutors' plans are never shown (RLS on `session_plans` already limits it to the session's tutor and admins). Not built: the staff after-class moderation view.

### Package 9: groupings and the room-only activities

Blue v Red with the buzzer (Host decides the winner from `buzz` messages; tablets never broadcast state), team scores and the team banner; then pairs. Then per-tablet versions of hotspots, spot the difference and Questions & Answers. Each one moves from "room only" to allowed in the tablet check as it lands.

**Status: 9a built (teams, buzzer, pairs). 9b built (per-tablet spot the hazard, spot the difference, Questions & Answers); not yet run in a class.**

9b design (`src/components/TabletActivities.tsx`, chosen in `SlotRenderer` when the screen is a tablet or the Host of a tablet class):
- Each learner works alone on their tablet. Finds are checked locally (`hitTest`, fingertip-widened); "Finish" sends one `hotspots` or `difference` response {key, found} through `submit_response`. Spot the difference on tablets may be finished early (the room rule "find them all before sending" does not apply to a class of 30); the tablet shows the ones they missed once they finish.
- Q&A: each answer is one `qa` response {key, q, answer, text for typed answers so the database screens it}. The Host shows "23 answered", then Reveal (correct option highlighted with counts, % right) and Next; the end shows % right per question, the most missed question and Blue v Red totals. No names on the big screen.
- The Host steps these on through `live` (reveal, question index) written into both learner sides of the current slide (`setLive` in `host.tsx`, `HostClassContext`). Tablets receive it with the slide (broadcast or poll), so all three work with realtime off and tablets never write shared state. A new slide resets it.
- `ROOM_ONLY_TYPES` is now only `rotation_timer`. Agent TABLET_RULES updated (needs a redeploy).
- Pictures fit their box by measuring it (`FitPicture`), so nothing scrolls at any size; checked at 800x1280, 1280x800 and 390x844 for tablet and Host views.
- Designer: right-click a slide, "On tablets": Everyone, Blue v Red, Pairs (lessons made for tablets or both). Saved as `slots.tablet_grouping` on every row of the batch (a batch with the column missing on some rows would write NULL).
- Tablets (`/play`): a Blue v Red slide shows a team strip ("You are on the Blue team") and the Red team gets the Screen 2 box. Team strip colours are `TEAM` in `lib/tablet.ts`.
- Pairs (Clark, 3 Dec 2026): pairs are NOT assigned by join order, because learners do not sit in join order. On the first Pairs slide each learner sees "Work with the person next to you. Decide who is 1 and who is 2" and presses "I'm 1" or "I'm 2". Partner 1 gets the Screen 1 box, Partner 2 the Screen 2 box, under a strip "You are Partner 1" with a Change button. The choice is kept on the tablet for the class (`readPairRole`/`savePairRole`, `tablet:pair:<session>`); no SQL. `participants.pair_no`/`pair_role` from join are unused.
- Buzzer: left the room-only list. On a tablet it is always Blue v Red (team from join). The tablet only sends `buzz` {team, name, q} on `quiz:<session>`; the Host alone decides who was first, ignores a buzz for another question, and broadcasts `quiz_state` with `by` (the learner's name). Host replies to `quiz_sync_request` at most once per 500 ms (`useThrottledReply` in `SlotRenderer.tsx`; use it in the other shared-state activities in 9b). Tablets ask for the state 0.2 to 1.7 s after joining the channel. With tablet realtime switched off, the buzzer shows "Your tutor is running this one at the front". The Host labels the sides Blue team and Red team in a tablet class (`HostClassContext`).
- No SQL script in this package.
- Agent prompt (`supabase/functions/lesson-agent/prompt.ts`, TABLET_RULES): quiz_buzzer allowed on tablets; groupings are set by admins in the designer. Needs the edge function redeployed to take effect.
- Not done: Host results split by team ("Blue team / Red team" labels on votes and confidence), and team scores outside the buzzer.
- Checked: type check, 41 tests, no-scroll audit of the 1-or-2 chooser, team strip, pair strip and the buzzer at 800x1280, 1280x800 and 390x844. Not checked: a real class (buzz timing with 40 tablets).

### Package 10: later

Entra single sign-on. Hiding screen codes from the public key. Wheel that picks from the class roster.

**Status (3 Dec 2026).**
- **Pictures shrunk on upload (added at Clark's request):** `src/lib/pictures.ts` `shrinkPicture(file, target)`. Big screen: longest side 1920 px, JPEG 0.8. Learner side (room touch screens are portrait, tablets about 1280 px): 1280 px, JPEG 0.75. See-through PNG/WebP stays see-through (WebP). GIF and SVG untouched. Keeps the original if shrinking would not make it smaller. Used by the designer's uploads (the box being edited decides the target through `PictureTargetContext`; spot the hazard and the reference picture are "host", the spot-the-difference comparison picture is "learner"), the Admin lesson resources upload, and the agent (`prepareImage`, quality now 0.8). The 50 MB limit no longer applies to pictures, since they are shrunk first. Measured in the browser on a worst-case noisy 4000x3000 photo: 9.5 MB to 485 KB (host) and 155 KB (learner). Pictures already in storage are not changed.
- **Wheel from the class list:** in a tablet class the Host's wheel has "Spin the class list" (joined learners, not removed). Each name is picked once before anyone comes round again; "Refresh list" picks up late joiners. The spin carries the names, so tablets show the same wheel, and the picked learner's tablet says "It's you!".
- **Entra:** not started. Clark said not to add the button yet (3 Dec 2026).
- **Hiding screen codes:** not done, on purpose. The gain is small: anyone may already add answers to an active session (section 6), which is all a touch-screen code allows. The fix would change how room touch screens read their session (they read the whole row and use postgres_changes as the public key), so it must be built and tested in the room: move the codes to a table only the session's tutor can read (like `session_join`), keep `screen_connect` as the only way in, and give screens a function or column list that leaves the codes out.

### 7.10 What "done" means for tablets

Tablet mode is not ready for a class until: the load test passes, the app has run on the real tablet model on the real classroom wifi, IT has confirmed WebView updates, and Lovable has confirmed the realtime limits or the project has been shown to work with realtime off.

### 7.11 Room regression check (after every package)

Launch a lesson, connect both touch screens by code (each touch screen PC opens `/screen/1` or `/screen/2` from a bookmark; the front page no longer links them, since 3 Dec 2026), move through a text slide, a confidence check, a vote, a word cloud, a whiteboard, a buzzer and a countdown, use the phone remote, run a two-step day plan with a 2-minute warning, end the session, and check the report row. Then repeat with one touch screen (one-screen mode).

---

## 8. What to remove or switch off now

| Thing | Why | Action |
|---|---|---|
| `ADMIN_PIN` in `admin.tsx` | It is in the page source. | Removed in package 2. |
| Public lesson launcher at `/` | Anyone can start sessions. | Replaced in package 2. |
| Open write policies on every table and on `lesson-media` | Open-ended data loss and cost. | Package 4. |
| `text/html` and 500 MB uploads from anyone to a public bucket | Anyone can host a web page or large files on the college's storage. | Package 4. |
| `/host` creating a session on every bare visit | Fills the table with empty sessions. | Package 1. |
| The 4-second connected write | Pointless (never set false) and fatal at 40 devices. | Package 1. |
| The old one-shot generator: route `src/routes/admin.generate.tsx` and function `supabase/functions/generate-session` | The roadmap says its button was removed in favour of the agent, but the page is still reachable by address and the function can still be called by anyone, up to 150 AI generations a day. | Make the function refuse all calls and remove the route. Keep `generate-session/prompt.ts` and `recipes.ts`: `AGENTS.md` names them as the canonical source for `_shared/lessonPromptBlocks.ts`. Confirm with Clark before deleting anything. |
| `lessons.slots` column | Dead; `sessionWriter.ts` says so. | Leave it. Dropping it gains nothing. |
| Screen Weaver's idle sign-out, presence roster, per-tap answer rows, 4-second full refetch, browser-only clean-up | Each fails at 40 devices or all-day rooms (section 10). | Do not copy. |

Keep: one-screen mode, the day plan, the remote, the rotation timer, hotspots, spot the difference, Questions & Answers, the lesson agent. They are used and they work in the room.

---

## 9. Open questions

**For college IT**

1. Tablet model, Android version, and the "Android System WebView" version on them today. Are Play Store updates to WebView allowed? The app needs version 111 or newer.
2. Which device management product (Knox Manage, Intune, other)? Can it push a private APK and lock a tablet to one app?
3. Is the tablet wifi able to hold a websocket to `*.supabase.co`? A code comment in `host.tsx:322` says college networks sometimes drop or block them. Is there a sign-in page on that wifi?
4. Are `canva.com`, `wordwall.net`, YouTube and the app's own addresses allowed on the tablet network?
5. For later: who registers an application in Microsoft Entra for single sign-on?

**For Lovable (Clark to ask support)**

1. On this Cloud project, what are the realtime limits for concurrent connections and messages per second at each instance size?
2. Can `pg_cron` and `pg_net` be enabled by SQL?
3. Can sign-in with Microsoft (Azure) be switched on from Lovable without the Supabase dashboard?
4. Is there a spending cap or alert that can be set on Cloud usage?

**For Clark**

1. The four recommendations in section 1.4.
2. ~~Who are the admins?~~ Answered 3 December 2026: g.hopkinson@bradfordcollege.ac.uk, c.mitton@bradfordcollege.ac.uk and m.worthington@bradfordcollege.ac.uk. All three get the `admin` role in the first-admin script (package 2).
3. The list of rooms and which are immersive and which are tablet rooms.
4. Is 7 days also right for a tutor looking back at drawings, or only for answers? (This plan deletes both at 7 days.)

---

## 10. What to reuse from Screen Weaver

Audited at `C:\Users\clark\Desktop\Projects\scene-weaver`, commit `523d6c8`. It is the same stack. Two warnings: its repo is not a full record of its live database (several live columns and functions have no SQL in the repo), and learners there do not type a name at all; they get a random nickname that is never stored and can repeat.

| Piece | Where | Verdict |
|---|---|---|
| Roles: `user_roles`, `has_role`, admin set by script | its `supabase/migrations`, `db/set-admins.sql` | Reuse the pattern. |
| Signed-in route guard and forced password change | `src/routes/_authenticated/route.tsx`, `change-password.tsx` | Reuse the idea. Enforce the flag in the database too; there a user can clear it themselves. Leave out the 2-hour idle sign-out on Host pages. |
| Bulk teacher accounts by SQL | `db/add-english-teachers.sql` | Use the approach only for the first admin. It sets one shared temporary password; use the `admin-users` function with a random one per person after that. |
| Join page: numeric code entry | `src/routes/join.tsx` | Reuse the layout idea. |
| Code generation | `src/lib/session-code.ts` | Rewrite: it runs in the browser with `Math.random` and never frees codes. Generate in `create_session`. |
| Friendly names | `src/lib/nickname.ts` (20 x 20 words) | Reuse the word lists as a start, add more, pick on the server so no two learners in a class match, and store the name. |
| Joined-learners table with idempotent join | `session_participants`, `recordJoin` in `src/lib/journeys.ts` | Reuse the idea; this plan's `participants` table is the fuller version. |
| Anonymous sign-in as learner identity | `src/routes/join.tsx` | Do not copy. It adds a permanent user row per device, and Supabase limits anonymous sign-ins per network address, which a classroom of 40 behind one college address would hit. The limit cannot be raised without the dashboard. |
| Presence as the roster | `play.$code.tsx`, `host.$code.tsx` | Do not copy. Ghost and double entries on refresh, and presence is the most rate-limited realtime feature. |
| Slide sync by `postgres_changes` with no resync | `play.$code.tsx` | Do not copy. A missed event leaves a tablet on the old slide. |
| Host refetching all answers every 4 seconds | `host.$code.tsx:141` | Do not copy. |
| End-of-class check (confidence and enjoyment, one row per learner) | `src/components/EndOfClassCheck.tsx`, `src/lib/engagement.ts`, `db/admin-stats.sql` | Worth adding later as a core end screen for tablet sessions. It must not depend on receiving one live event, as it does there. Play Anywhere already has the confidence checker with before and after comparison; do not build both without asking Clark. |
| Usage statistics function | `db/admin-stats.sql` (`admin_usage_stats`) | Reuse the shape for `admin_usage()`: one admin-checked function returning counts only. |
| Stale-session clean-up in the browser | `endStaleSessions` in `src/lib/journeys.ts` | Do not copy as the only clean-up. |

---

## 11. Numbers used in this document

- Peak load assumed: 8 rooms at once, up to 5 of them tablet classes of 40. About 220 devices in the usual case, about 330 if all 8 were tablet classes.
- Supabase's published realtime limits: 200 connections and 100 messages a second (free), 500 and 500 (Pro, 25 US dollars a month), with channel joins and presence limited separately. Lovable Cloud runs on Supabase but its own limits are not published. Source: supabase.com/docs/guides/realtime/limits.
- Tablet polling in this design: 40 tablets at one small call every 10 seconds is 4 calls a second per class.
- Storage per lesson and per session: measured from `public/lessons` (361 files, 96 MB) and `docs/lessons/*.sql` (about 20 to 40 KB per lesson). Whiteboard file sizes are estimated, not measured; measure them in package 1.
