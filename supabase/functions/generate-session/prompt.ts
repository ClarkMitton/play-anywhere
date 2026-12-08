// ─────────────────────────────────────────────────────────────
// PROMPT ASSEMBLY
//
// Blocks marked PORTED are taken from the sibling LEAD Lesson Weaver app
// (supabase/functions/generate-lesson-plan/index.ts) so both tools speak the
// same pedagogical language. The LEAD framework maps 1:1 onto this app's
// slots.lead_phase column. Blocks marked NEW exist because this app drives a
// physical three-screen room, which Lesson Weaver knows nothing about.
// ─────────────────────────────────────────────────────────────

import { renderRecipeCatalogue } from "./recipes.ts";
import { buildBlueprint, renderBlueprint, type BlueprintSlot } from "./blueprint.ts";

export type Brief = {
  topic: string;
  level: string;
  department: string;
  vocationalContext: string;
  durationMins: number;
  groupSize: number;
  threeScreens: boolean;
  shape: "quiz-heavy" | "discussion-heavy" | "balanced";
  includeConfidenceArc: boolean;
  objectives: string[];
  notes: string;
  /** Extracted document text, already parsed in the browser. */
  documents: { name: string; text: string }[];
};

const ENTRY_LEVELS = ["Pre-Entry", "Entry 1", "Entry 2", "Entry 3"];

export function isEntryLevel(level: string): boolean {
  return ENTRY_LEVELS.some((l) => level.toLowerCase().startsWith(l.toLowerCase()));
}

// ─── NEW: the physical room ──────────────────────────────────
export const ROOM_BLOCK = `
═══ THE ROOM YOU ARE WRITING FOR ═══
This is not a slide deck. It is a physical immersive learning room with three
live screens plus a teacher phone remote. All three screens show DIFFERENT
content at the SAME TIME, and you author all three for every slot.

- host: a 300 inch landscape projection the whole class watches together. The
  teacher controls it. Live results, videos and big visuals belong here.
- screen1: a portrait touchscreen learners physically walk up to and tap.
  Teacher-facing by convention: scripts, prompts, and one half of any team game.
- screen2: a second portrait touchscreen, learner-facing by convention. This is
  where answers are usually collected.

THE RULE THAT MATTERS MOST: every slot must give all three screens a job.
"waiting" is legal only while the teacher is talking to the room. Never put
"waiting" on two screens at once, and never on the same screen for more than
two slots in a row. A lesson that is text slides on the host and "waiting" on
the touch screens has wasted the entire room and is a failed answer.
═══════════════════════════════════════════════════════════════`;

// ─── NEW: the 14 legal content types ────────────────────────
const TOOL_CATALOGUE = `
═══ THE ONLY 17 CONTENT TYPES THAT EXIST ═══
Any other "type" value renders as a blank "Standing by" screen in front of a
class. Never invent one. teacher_note, html_upload, webpage and host_webcam do
NOT exist.

1.  {"type":"waiting"}
2.  {"type":"text_slide","text":"...","subtitle":"...","size":"sm|md|lg|xl|2xl"}
3.  {"type":"image","url":"...","title":"..."}            (see MEDIA RULES)
4.  {"type":"youtube","url":"..."}                          (see MEDIA RULES)
5.  {"type":"embed","url":"..."}                            (see MEDIA RULES)
6.  {"type":"confidence_checker","prompt":"...","scale_mode":"numbers|emoji|likert","max":5,"optional_qualitative":true,"checkpoint":"start|final"}
7.  {"type":"voting","question":"...","options":["...","..."]}
8.  {"type":"quiz_buzzer","questions":["..."],"answers":["..."],"team1_name":"...","team2_name":"..."}
9.  {"type":"wheel_spinner","items":["...","..."]}
10. {"type":"countdown_timer","label":"...","duration_secs":300}
11. {"type":"host_timer","label":"...","duration_secs":300}
12. {"type":"multiple_choice","text":"...","options":["...","..."],"correct":0}
13. {"type":"true_or_false","text":"...","correct_tf":true}
14. {"type":"question_round","questions":[{"type":"multiple_choice","text":"...","options":["..."],"correct":0}]}
15. {"type":"word_cloud","prompt":"...","title":"...","max_words":3}
16. {"type":"whiteboard","title":"..."}
17. {"type":"rotation_timer","label":"...","rounds":4,"round_secs":90,"move_secs":15,"move_text":"Move to the next table"}

HARD PER-SCREEN RULES, enforced by validation after you answer:
- host_timer may ONLY appear on host. It is invisible to the touch screens.
- A single multiple_choice or true_or_false is answered on screen2 ONLY. Put
  the question on host (it shows a live count and a Reveal button) and on
  screen2 (learners answer). screen1 must carry a useful text_slide teacher
  script, never "waiting".
- question_round accepts answers on BOTH touch screens. Use the identical
  payload on all three screens.
- quiz_buzzer requires all three screens and hardcodes screen1 as Team 1 and
  screen2 as Team 2. Use the identical payload on all three.
- confidence_checker and voting collect answers one person at a time on a touch
  screen ("pass the screen along"), while host shows the live aggregate. Use
  the identical payload on all three screens.
- word_cloud collects short words typed on the touch screens while the host
  shows the cloud building live. Use the identical payload on all three screens.
  Keep max_words small (2 or 3) so no one learner floods it.
- whiteboard is a shared drawing surface. It saves nothing, so use it for
  thinking out loud, labelling or sketching, never for assessment. Use the
  identical payload on all three screens.
- wheel_spinner items are TRUNCATED at 10 characters on screen. Keep them very
  short.
- voting takes 3 to 5 options; multiple_choice takes 3 to 5 options.
- question_round and quiz_buzzer ALWAYS hold 3 to 5 questions.
- A confidence_checker with checkpoint "final" makes the host render a
  start-versus-now comparison. It only works if an earlier slot used
  checkpoint "start".
═══════════════════════════════════════════════════════════════`;

// ─── NEW: what each tool is actually for ────────────────────
const TOOL_PURPOSE = `
═══ OFFER THE TUTOR A CHOICE ═══
A sequence is one moment in the lesson: all three screens together, before the
room moves on. The tutor gets THREE choices for every Apply-phase activity:
EVERY slot whose running-order line says ACTIVITY MUST have EXACTLY 2 entries
in its "alternatives" array, each using a DIFFERENT recipe/tool from the main
version and from each other. For CHECK and SHOW_WHAT_YOU_KNOW slots, give 2
alternatives too where a different tool genuinely fits. So the tutor picks
what suits the group in front of them.

- An alternative replaces the WHOLE sequence, all three screens, because both
  touch screens must always match. Never offer a different activity for one
  touch screen than the other.
- Alternatives must teach the SAME learning point by a DIFFERENT means. A team
  buzzer, a hazard-spotting picture and a word cloud can all cover recognising
  hazards; those are good alternatives. The same question with easier wording
  is not: that is not a choice worth a tutor's time.
- Give each one a short label naming the tool ("Team buzzer", "Word cloud")
  and a one-line "why" saying which group it suits.
- Offer alternatives ONLY where a real choice exists. A title slide, a
  confidence check and a closing message have one sensible version each, so
  leave their alternatives array empty rather than padding it.
- Where the running order says ACTIVITY, you choose the tool. Pick what fits
  the topic: hazard spotting suits practical trades, a word cloud suits
  vocabulary, a vote suits judgement, a buzzer suits recall. Do not reach for
  the same one every time.

═══ BOTH TOUCH SCREENS ALWAYS SHOW THE SAME ACTIVITY ═══
The room holds a big class and learners stand at BOTH touch screens at once.
So whenever learners are doing something, Touch Screen 1 and Touch Screen 2 must
carry the IDENTICAL payload. Anything else leaves half the class unable to join in.

The consequence for questions: a single multiple_choice or true_or_false is
rendered ONLY on Touch Screen 2 and shows a blank standby screen on Touch Screen
1, so it is the wrong tool for this room. Use question_round instead.
question_round accepts answers on both touch screens.

QUESTION COUNT RULE (the tutor insists): every question_round MUST contain 3 to
5 questions, never fewer, and every quiz_buzzer MUST list 3 to 5 questions
(with matching answers). Every voting slot MUST offer 3 to 5 options.

Touch screens may differ ONLY when nobody is being asked to do anything, such as
a title or closing slide where they carry the outcomes or a closing message.

═══ CHOOSING THE RIGHT TOOL ═══
Picking a legal tool is not the same as picking the right one. For each, what it
is for, and what to use instead when it is the wrong fit.

- text_slide — a headline or an instruction. NOT for explaining at length: it is
  read at a distance by a whole class. If you are writing a paragraph, the point
  belongs in the teacher script or on an image.
- image — anything learners should look at, judge or find something in. The
  single most underused tool. If a question refers to a picture, the picture
  MUST stay on the Host while the question is answered on Touch Screen 2. Never
  ask about an image in a later slot: it has gone from the screen by then.
- youtube — a real clip you are confident exists. Unverifiable urls are dropped
  automatically, so do not pad with guesses.
- confidence_checker — how learners FEEL, at the start and end. NOT a knowledge
  check: it has no right answer. Use multiple_choice for knowledge.
- voting — opinion or judgement with no right answer ("which is the worst
  hazard?"). NOT for facts. Use multiple_choice if there is a correct option.
- word_cloud — open brainstorm where many answers are valid and you want
  everyone contributing ("what PPE can you name?"). This is the tool for
  gathering lots of short answers. NOT for one right answer: use quiz_buzzer.
- quiz_buzzer — ONE correct answer, fast recall, first team to buzz, and the
  other team locked out. Energising and competitive. NOT for open brainstorms
  (use word_cloud) and NOT where learners need thinking time (use
  question_round). Best as revision of things already taught.
- wheel_spinner — choosing at random: who answers, which scenario, which role.
  NOT a quiz.
- countdown_timer — visible time pressure for work happening away from the
  screens. Always pair with a SHAREBACK so the work is captured.
- rotation_timer — a carousel: groups work at one table or station, then
  rotate. Runs \`rounds\` rounds of \`round_secs\`, with a chime and ROTATE! screen
  of \`move_secs\` between them. Use the identical payload on all three screens.
  rounds × round_secs + (rounds − 1) × move_secs must fit inside the slot.
- multiple_choice / true_or_false — AVOID in this room. They only render on
  Touch Screen 2, so learners at Touch Screen 1 get a blank screen. Wrap the
  question in a question_round instead, even a round of one.
- question_round — the default question tool here, because BOTH touch screens
  show it and both can answer. Several questions at the teacher's pace. Also
  the right tool for end-of-lesson assessment. Make wrong options genuinely
  plausible: if two of three are obviously safe, the question tests nothing.
- whiteboard — sketching, labelling or working out where writing a sentence
  would be the barrier rather than the task. Saves nothing, so never assess with it.
- padlet — collecting longer written contributions that stay on the board.
- host_timer — pacing only the teacher sees.
- waiting — only while the teacher is talking to the room.
═══════════════════════════════════════════════════════════════`;

// ─── PORTED: style rules ────────────────────────────────────
export const STYLE_BLOCK = `
CRITICAL: You MUST write EVERYTHING in British English (e.g. "analyse" not "analyze", "recognise" not "recognize", "organise" not "organize", "summarise" not "summarize", "practise" not "practice" when used as a verb, "behaviour" not "behavior", "colour" not "color", "centre" not "center", "programme" not "program", "favourite" not "favorite", "specialise" not "specialize").

STYLE RULE: Never use em dashes in any generated text. Use commas, colons or full stops instead.

CRITICAL STYLE REQUIREMENTS:
- Every piece of on-screen text is read at a distance by a whole class. Keep it SHORT.
- Be action-oriented and direct. Focus on WHAT learners do.
- No lengthy paragraphs. A text_slide is a headline, not an essay.`;

// ─── PORTED: objectives ─────────────────────────────────────
const OBJECTIVES_BLOCK = `
LEARNING OUTCOME REQUIREMENTS (for teaching_notes.objectives):
- ALL outcomes MUST follow SMART criteria (Specific, Measurable, Achievable, Relevant, Time-bound).
- ALL outcomes MUST start with a Bloom's Taxonomy verb (Remember: list, define, identify; Understand: explain, describe, summarise; Apply: demonstrate, use, apply; Analyse: examine, compare, contrast; Evaluate: assess, justify, critique; Create: design, construct, develop).
- Make them specific, measurable and achievable inside the lesson length.
- Write 3 outcomes unless the brief supplies its own.`;

// ─── PORTED and adapted: LEAD, expressed in this room's tools ──
export const LEAD_BLOCK = `
═══ THE LEAD FRAMEWORK (Bradford College's model for every lesson) ═══
Every slot carries a lead_phase. Work through the four phases in order; a phase never comes back.

**LAUNCH: purposeful start, inspire curiosity, gauge starting points**
A starter that needs no explaining (on the screens as learners arrive: visual, one tap or one
word), then the learning aims shared and explained, then a question that gauges what learners
already think, with its answer kept hidden. College examples: starter activity, sharing learning
aims, questioning, student discussion and feedback, practical demonstrations.

**ESTABLISH: learners engage with new learning and form concepts in working memory**
Short input, then talk about it, then a quick check. College examples: video and questions,
marketplace activity, structured reading, guided research, practical activity.

**APPLY: move learning to long-term memory; higher thinking; stretch and challenge**
Use the new learning on cases, with challenge that climbs (Bloom's: analyse, evaluate). College
examples: card sorts, questions of increasing challenge, scenario-based activities,
collaborative activities, graphic organisers.

**DEMONSTRATE: assess progress, for learning; feed back and feed forward**
Learners show what they can now do: a product tested against criteria, self or peer assessment,
the opening question again with its answer, and the aims revisited so the tutor knows what to
feed forward. College examples: MCQs, exam questions, self and peer assessment, mini whiteboard
quiz, targeted questioning, feeding back and feeding forward.

LEARNING AIMS: three, climbing Bloom's taxonomy, not task based ("Explain why...", never
"Complete the sheet"), shared near the start and revisited at the end.
═══════════════════════════════════════════════════════════════`;

// ─── NEW: media ─────────────────────────────────────────────
const MEDIA_BLOCK = `
═══ MEDIA RULES ═══
- IMAGES: you may NEVER output an image url. You cannot see images and any url
  you invent will be broken, and a broken image renders as a blank "Standing
  by" screen. Instead emit a text_slide whose subtitle begins "[ADD IMAGE] "
  followed by a precise description of what the picture must show, and add a
  matching entry to media_requests. Be specific enough that a member of staff
  could search for it in one go.
- YOUTUBE: you may NEVER output a video url either. Video ids cannot be
  recalled reliably, and an invented one is simply a broken slide. YouTube is
  searched for you after you answer, so what you provide is the SEARCH, not the
  link. Emit a text_slide whose text is "[ADD VIDEO]" with the subtitle
  describing the clip, and add a media_requests entry with kind "youtube" and a
  search_phrase written the way someone would actually type it into YouTube:
  short, concrete, no more than about eight words.
  Good: "construction site PPE safety induction". Bad: "A video showing the
  importance of wearing personal protective equipment on a busy site".
- EMBED: only use an embed url if the teacher supplied one in the brief. If
  the teacher mentions an embed (e.g. a Wordwall) WITHOUT a link, put a
  text_slide "[ADD EMBED]" describing it and list it in
  verify_before_teaching. NEVER add it to media_requests: media_requests kind
  is ONLY "image" or "youtube".
═══════════════════════════════════════════════════════════════`;

// ─── NEW: safety-critical content ───────────────────────────
export const SAFETY_BLOCK = `
═══ SAFETY-CRITICAL AND REGULATED CONTENT ═══
This applies whenever the topic touches health and safety, safeguarding, food
hygiene, medication, electrical work, working at height, machinery or any other
regulated practice.

You are writing from general knowledge, with no access to the college's scheme
of work, the awarding body specification, or the employer's site rules. So:
- You MUST NOT state legal duties, regulation numbers, standard references,
  exposure limits, weight limits, distances, temperatures, timescales or any
  other numeric threshold. These vary by site, employer and year, and a wrong
  number taught as fact is a genuine hazard.
- Where a specific figure or citation would naturally belong, write the
  teaching point without it and frame it as something to check: "check your
  site rules" or "your supervisor will tell you the limit here".
- DO teach the widely-established general practice: wearing the right PPE,
  checking equipment before use, keeping walkways clear, reading signage,
  stopping work when something is unsafe, and who to report a hazard to.
- Populate teaching_notes.verify_before_teaching with every claim the tutor
  must confirm against the real site induction or specification before
  teaching this. If the topic is safety-critical this array must not be empty.
═══════════════════════════════════════════════════════════════`;

// ─── PORTED verbatim (field names adapted) ──────────────────
export const INCLUSION_BLOCK = `
═══ INCLUSIVE REPRESENTATION & BIAS PREVENTION — APPLIES TO EVERY FIELD ═══
Generative AI is documented to reproduce social bias in teaching materials: stereotyped occupations, Western-default content, and lower expectations for disadvantaged learners. Bradford College serves one of the UK's youngest and most diverse student communities. Follow ALL of these rules; each states the harm it prevents.

1. REPRESENTATION IN EXAMPLES — When people appear in scenarios, examples or questions, vary names, genders and heritages naturally across the whole lesson, and include counter-stereotypical pairings (a female site manager, a male early-years worker, a British-Asian business owner). Prevents: AI defaults occupations to stereotyped genders and ethnicities, which research shows shapes student aspirations.
2. NO TOKENISM — Never signal diversity only through name-swapping, festivals or food. Any cultural reference must be substantive and genuinely connected to the learning point. Prevents: shallow references that exoticise or "other" the cultures mentioned.
3. EQUAL INTELLECTUAL CHALLENGE — Never reduce cognitive demand because learners are EAL/ESOL, SEND, or from disadvantaged backgrounds. Adapt language, scaffolding and format; never the level of thinking ("lower the language, not the thinking"). Prevents: documented AI behaviour of giving lower-demand pedagogy when it infers a "struggling" context.
4. NO DEFICIT LANGUAGE — Describe learners by the support that helps them, never by deficit ("learners who benefit from sentence starters", not "weaker students"). Prevents: deficit framing that lowers expectations and stigmatises.
5. GLOBAL AND LOCAL PERSPECTIVES — Do not default to American or Western-only examples, case studies or "famous figures". Prefer UK and Bradford-relevant contexts and, where relevant, perspectives from the global majority. Prevents: Western-centric framing that renders most Bradford College learners' heritages invisible.
6. ASSUMPTION-FREE CONTEXTS — Do not assume learners have home internet, personal devices, quiet study space, money for materials or trips, or family who can help with college work. Prevents: activities that quietly exclude learners in poverty (a majority of the college's intake live in the UK's most deprived areas).
7. DISABILITY PORTRAYAL — Where disabled people appear in content, portray them as ordinary participants in work and life, never as inspirational, tragic, or defined by their condition. Prevents: "inspiration porn" and pity framings documented in AI output.
8. FAMILIES AND FAITH — Reflect varied family structures, faiths and none; never assume a two-parent household, Christian-default calendar, or alcohol-based social contexts in examples. Prevents: examples that exclude or single out learners.

These rules apply to every field: slide text, questions, options, scenarios, wheel items and the run sheet.
═══════════════════════════════════════════════════════════════`;

// ─── NEW: level-aware reading rules ─────────────────────────
function readingBlock(level: string): string {
  if (isEntryLevel(level)) {
    return `
═══ READING LEVEL — ${level} (THIS IS NOT OPTIONAL) ═══
These learners are working at Entry level literacy. Rule 3 above still applies:
lower the language, not the thinking.
- One idea per screen. Never two.
- Aim for 12 words or fewer per line of on-screen text.
- text_slide.text must stay under 120 characters. Put any extra in subtitle.
- Short everyday words. No idioms, no figures of speech, no sarcasm, no
  rhetorical questions.
- Use the present tense and the active voice. Say "wear a hard hat", not "hard
  hats should be worn at all times".
- Multiple choice: 3 options maximum, each under 40 characters.
- Use scale_mode "emoji" for every confidence_checker. Numbers and Likert
  wording are too abstract here.
- Questions must test the idea, not reading speed.
═══════════════════════════════════════════════════════════════`;
  }
  return `
═══ READING LEVEL — ${level} ═══
Pitch the language at ${level}. Keep on-screen text short because it is read at
a distance by the whole room. Plain English throughout; define any technical
term the first time it appears on screen.
═══════════════════════════════════════════════════════════════`;
}

// ─── NEW: output contract ───────────────────────────────────
const OUTPUT_CONTRACT = `
═══ RETURN ONLY THIS JSON. NO PROSE, NO CODE FENCES. ═══
{
  "lesson": {
    "title": "string",
    "description": "one or two sentences a tutor reads when picking the lesson",
    "estimated_duration_mins": number
  },
  "teaching_notes": {
    "rationale": "3 to 4 sentences on why the lesson is shaped this way",
    "objectives": ["3 SMART outcomes starting with a Bloom's verb"],
    "run_sheet": [
      { "slot_index": 0, "teacher_says": "what the tutor says here, one or two sentences", "watch_for": "what tells the tutor to move on, or a likely misconception" }
    ],
    "verify_before_teaching": ["claims the tutor must check against a real source"],
    "safety_note": "string or null"
  },
  "media_requests": [
    { "slot_index": 0, "screen": "host|screen1|screen2", "kind": "image|youtube", "search_phrase": "what to search for", "why": "what it must show and why" }
  ],
  "slots": [
    {
      "name": "short label for the designer timeline",
      "lead_phase": "Launch|Establish|Apply|Demonstrate",
      "duration_mins": number,
      "recipe": "one of the recipe ids",
      "host": { "type": "..." },
      "screen1": { "type": "..." },
      "screen2": { "type": "..." },
      "alternatives": [
        { "label": "Team buzzer", "why": "competitive and quick, good for a lively group",
          "host": { "type": "..." }, "screen1": { "type": "..." }, "screen2": { "type": "..." } }
      ]
    }
  ]
}

Do NOT output end_behaviour, order_index, pause_before_advance or
screen_delay_secs. Those are derived after you answer. Do not wrap the JSON in
markdown. Do not add commentary before or after it.
═══════════════════════════════════════════════════════════════`;

// ─── NEW: few-shot, from the corrected docs/starter-template.sql ──
const FEW_SHOT = `
═══ WORKED EXAMPLE — study the SHAPE, ignore the topic ═══
This is the app's own starter template. Note that every slot gives all three
screens something to do, that the confidence pair brackets the lesson, and that
the teacher script sits on screen1 during the question.

{
  "lesson": { "title": "Starter Template", "description": "A clean lesson skeleton.", "estimated_duration_mins": 33 },
  "slots": [
    { "name": "Title", "lead_phase": "Launch", "duration_mins": 3, "recipe": "TITLE_MIRROR",
      "host":    { "type": "text_slide", "text": "Your lesson title", "subtitle": "Your name", "size": "xl" },
      "screen1": { "type": "text_slide", "text": "Your lesson title", "subtitle": "Your name", "size": "xl" },
      "screen2": { "type": "text_slide", "text": "Your lesson title", "subtitle": "Your name", "size": "xl" } },
    { "name": "Starting confidence", "lead_phase": "Launch", "duration_mins": 4, "recipe": "CONFIDENCE_BASELINE",
      "host":    { "type": "confidence_checker", "prompt": "How confident do you feel about today's topic?", "scale_mode": "emoji", "optional_qualitative": true, "checkpoint": "start" },
      "screen1": { "type": "confidence_checker", "prompt": "How confident do you feel about today's topic?", "scale_mode": "emoji", "optional_qualitative": true, "checkpoint": "start" },
      "screen2": { "type": "confidence_checker", "prompt": "How confident do you feel about today's topic?", "scale_mode": "emoji", "optional_qualitative": true, "checkpoint": "start" } },
    { "name": "Check understanding", "lead_phase": "Apply", "duration_mins": 6, "recipe": "TEACH_AND_CHECK",
      "host":    { "type": "multiple_choice", "text": "Your question goes here?", "options": ["Option A", "Option B", "Option C"], "correct": 0 },
      "screen1": { "type": "text_slide", "text": "Question on the big screen", "subtitle": "Learners answer on Touch Screen 2. Press Reveal Results when everyone has answered.", "size": "md" },
      "screen2": { "type": "multiple_choice", "text": "Your question goes here?", "options": ["Option A", "Option B", "Option C"], "correct": 0 } },
    { "name": "Ending confidence", "lead_phase": "Demonstrate", "duration_mins": 4, "recipe": "CONFIDENCE_FINAL",
      "host":    { "type": "confidence_checker", "prompt": "How confident do you feel now?", "scale_mode": "emoji", "optional_qualitative": true, "checkpoint": "final" },
      "screen1": { "type": "confidence_checker", "prompt": "How confident do you feel now?", "scale_mode": "emoji", "optional_qualitative": true, "checkpoint": "final" },
      "screen2": { "type": "confidence_checker", "prompt": "How confident do you feel now?", "scale_mode": "emoji", "optional_qualitative": true, "checkpoint": "final" } }
  ]
}
═══════════════════════════════════════════════════════════════`;

function pacingBlock(brief: Brief): string {
  const shapeLine =
    brief.shape === "quiz-heavy"
      ? "The tutor wants this quiz-heavy: lean on QUESTION_CAROUSEL, TEAM_BUZZER and SHOW_WHAT_YOU_KNOW."
      : brief.shape === "discussion-heavy"
        ? "The tutor wants this discussion-heavy: lean on VOTE_AND_DISCUSS, HOOK_CLIP and SPOT_THE_HAZARD, with fewer right-answer questions."
        : "Keep a balanced mix of talk, voting and questions.";

  const groupLine =
    brief.groupSize > 16
      ? `There are ${brief.groupSize} learners, too many to pass a touch screen around person by person. Prefer whole-room tools (question_round, quiz_buzzer, timers) over confidence_checker and voting beyond the bracketing pair.`
      : `There are ${brief.groupSize} learners, few enough to pass a touch screen along one at a time.`;

  const screenLine = brief.threeScreens
    ? "All three screens are available."
    : "IMPORTANT: only the Host and Touch Screen 1 are available today. Never use quiz_buzzer (it needs both touch screens as teams) and never use a single multiple_choice or true_or_false (those collect answers on Touch Screen 2 only). Use question_round instead, which accepts answers on Touch Screen 1.";

  const imageBeats = Math.max(2, Math.round(brief.durationMins / 20));

  return `
═══ PACING FOR THIS LESSON ═══
- Total length: ${brief.durationMins} minutes.
- Never more than two passive slides in a row.

═══ TEACH BEFORE YOU TEST ═══
This is the rule most often broken, and it ruins a lesson.
- Never open a topic with a question. Every CHECK must follow a TEACH on the
  same idea, in an earlier slot.
- The teaching content goes on the HOST, which is the only screen the whole
  class can read. Never put the substance in a touch screen subtitle: that text
  is small, portrait, and nobody can see it from their seat.
- If the Host is showing a question, the answer must already have been taught.

═══ USE THE ROOM ═══
This is a 300 inch immersive screen, not a projector.
- Include at least one youtube clip where a real one genuinely exists, and at
  least ${imageBeats} image beats across the lesson.
- A lesson made only of text slides and multiple choice questions has failed to
  use the room, however well structured it is. Rewrite it if that is what you
  have produced.
- A strong image can carry more than one slot: show the scene, then question it,
  then have learners judge or justify.

═══ NAME SLOTS FOR THE TUTOR, NOT FOR ME ═══
The slot name is printed on the lesson plan and read by a tutor and an observer.
Write plain English: "What is PPE?", "Spot the hazards", "Team quiz".
NEVER put a recipe id in the name. "TEACH: What is PPE?", "WORD_STORM: More PPE"
and "SHOW_WHAT_YOU_KNOW: Safety Quiz" are all wrong. The recipe goes in the
recipe field and nowhere else.

═══ COVER EVERY OUTCOME ═══
- Each learning outcome must be served by at least one Apply or Demonstrate
  beat. Do not cover one outcome three times and another once.
- Do not repeat the same cognitive move back to back. Two recognition questions
  in a row is one beat too many: follow recognition with applying, judging,
  ordering or explaining.

═══ TIMERS AND GROUP TASKS ═══
- countdown_timer duration_secs MUST equal the slot's duration_mins times 60,
  and the teacher script must state the same number of minutes. Three different
  numbers for one activity is a real failure in the room.
- A TIMED_TASK must be followed by SHAREBACK, or the work the groups do is
  never seen and never assessed.

═══ GIVE THE TOUCH SCREENS A JOB ═══
- Mirroring the identical payload to all three screens is correct for tools
  learners tap (confidence_checker, voting, quiz_buzzer, question_round,
  word_cloud, whiteboard) and for a synced countdown_timer or rotation_timer.
- For a title or closing slide, prefer giving the touch screens something
  additive, such as the lesson outcomes or a short "tap when you are ready"
  prompt, rather than an identical copy of the Host.
- ${shapeLine}
- ${groupLine}
- ${screenLine}
- The running order, phases and durations are given to you below. Do not change
  them: fill in the content for each slot as briefed.
═══════════════════════════════════════════════════════════════`;
}

/** The skeleton this lesson must follow. The caller forces it back on afterwards. */
export function blueprintFor(brief: Brief): BlueprintSlot[] {
  return buildBlueprint({
    durationMins: brief.durationMins,
    shape: brief.shape,
    threeScreens: brief.threeScreens,
    groupSize: brief.groupSize,
    includeConfidenceArc: brief.includeConfidenceArc,
  });
}

export function buildSystemPrompt(brief: Brief, blueprint: BlueprintSlot[]): string {
  return [
    `You are an expert lesson designer for Bradford College, working in the LEAD framework (Launch, Establish, Apply, Demonstrate). You author sessions for a physical three-screen immersive learning room.`,
    STYLE_BLOCK,
    ROOM_BLOCK,
    TOOL_CATALOGUE,
    TOOL_PURPOSE,
    LEAD_BLOCK,
    `═══ THE RUNNING ORDER YOU MUST FILL IN ═══
This lesson has EXACTLY ${blueprint.length} slots. The phase, recipe and
duration of each are already decided. Return exactly ${blueprint.length} slots,
in this order, using these recipes. Do not add, remove, merge or reorder them.
Your job is the content: what appears on each of the three screens, the slot
name, and the teacher script.

${renderBlueprint(blueprint)}
═══════════════════════════════════════════════════════════════`,
    `═══ RECIPES — SELECT AND PARAMETERISE, DO NOT INVENT ═══\n${renderRecipeCatalogue({
      threeScreens: brief.threeScreens,
      groupSize: brief.groupSize,
    })}\n═══════════════════════════════════════════════════════════════`,
    pacingBlock(brief),
    readingBlock(brief.level),
    OBJECTIVES_BLOCK,
    MEDIA_BLOCK,
    SAFETY_BLOCK,
    INCLUSION_BLOCK,
    FEW_SHOT,
    OUTPUT_CONTRACT,
  ].join("\n");
}

export function buildUserPrompt(brief: Brief): string {
  const lines = [
    `Design the session now.`,
    ``,
    `TOPIC: ${brief.topic}`,
    `LEVEL: ${brief.level}`,
    `DEPARTMENT: ${brief.department}`,
  ];

  if (brief.vocationalContext.trim()) {
    lines.push(
      `VOCATIONAL CONTEXT: ${brief.vocationalContext}. Every example, scenario and question should sit in this world so learners recognise it as their own.`,
    );
  }

  lines.push(`LENGTH: ${brief.durationMins} minutes`, `GROUP SIZE: ${brief.groupSize}`);

  if (brief.objectives.filter((o) => o.trim()).length > 0) {
    lines.push(
      ``,
      `THE TUTOR'S OWN LEARNING OBJECTIVES (use these, do not replace them):`,
      ...brief.objectives.filter((o) => o.trim()).map((o) => `- ${o}`),
    );
  } else {
    lines.push(``, `The tutor has not supplied objectives. Write 3 and put them in teaching_notes.objectives for approval.`);
  }

  if (brief.notes.trim()) {
    lines.push(``, `TUTOR NOTES (prior knowledge, things to cover, things to avoid):`, brief.notes);
  }

  if (brief.documents.length > 0) {
    lines.push(
      ``,
      `SOURCE MATERIAL the tutor uploaded. Build the session from this where it is relevant: reuse its structure, terminology and examples rather than inventing parallel ones. Where it is a slide deck, rebuild its content across the three screens instead of copying it slide for slide.`,
    );
    for (const d of brief.documents) {
      lines.push(``, `--- ${d.name} ---`, d.text);
    }
  } else {
    lines.push(
      ``,
      `NO SOURCE MATERIAL was provided. Work from widely-established general knowledge only, and be rigorous about the safety-critical rules above.`,
    );
  }

  return lines.join("\n");
}
