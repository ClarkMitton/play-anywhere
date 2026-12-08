// The activity bank for Create (docs/lessons/SHAPES.md).
//
// Each step in a session shape is a JOB (a starter, the main task, the hard
// case...). For each job the bank offers a menu; the topic type narrows it and
// the shape orders it by what it favours. The AI picks one activity, and for a
// swap step two more from the same menu, so a tutor has three to choose from.
//
// Printed pieces follow docs/lessons/PRINT-STYLE.md (public/print-kit). Paper is
// for learners to handle: cut, sort, rank, order, examine, act, make. An
// activity that needs printing says how to run it without ("paperless"); one
// with no paperless version is left out when nothing is printed.
//
// Plain TypeScript with no imports beyond the shapes' types, so the lesson-agent
// function, the Create page and the shapes test all load the same bank.

import type { ShapeId, StepKind } from "./sessionShapes.ts";

/** What kind of topic: it decides which activities make sense. */
export type TopicType = "method" | "language" | "judgement" | "knowledge";
export const TOPIC_TYPES: TopicType[] = ["method", "language", "judgement", "knowledge"];

export type Job = "starter" | "input" | "main" | "second" | "hard" | "make" | "check";

/** The printed pieces in public/print-kit/print-kit.css. */
export type PrintPiece =
  | "big cards (9)"
  | "cards (12)"
  | "small cards with headings (18)"
  | "challenge ladder"
  | "strips with a trap"
  | "case file"
  | "role cards"
  | "mat"
  | "take-away card"
  | "worksheet";

export type Activity = {
  id: string;
  name: string;
  kind: StepKind;
  jobs: Job[];
  /** The content type on the learner screens (screen1). */
  type: string;
  /** The big screen's type when it differs (a clip plays there). */
  hostType?: string;
  topics: TopicType[];
  /** How much each shape favours it: 0 rarely, 1 happily, 2 first choice. */
  lean: Record<ShapeId, 0 | 1 | 2>;
  /** What is printed for it, when printing is on. */
  print?: PrintPiece;
  /** How it runs with nothing printed. Absent on a printed activity: left out with no printing. */
  paperless?: string;
  /** Only when a clip with a transcript was found. */
  needsVideo?: boolean;
  /** What to put on the screens and what learners do, for the model. */
  what: string;
};

const ALL: TopicType[] = ["method", "language", "judgement", "knowledge"];
const L = (race: 0 | 1 | 2, talk: 0 | 1 | 2, make: 0 | 1 | 2) => ({ race, talk, make });

export const BANK: Activity[] = [
  // ── Starters: need no explaining; on the screens as learners arrive ──
  {
    id: "closest_guess", name: "Closest guess wins", kind: "activity", jobs: ["starter"], type: "word_cloud",
    topics: ["method", "knowledge", "judgement"], lean: L(2, 0, 1),
    what: `word_cloud on all three screens: a number question about the topic with a surprising answer ("How many ...?"); learners send one number; the tutor reveals the real figure. Never a legal, safety or medical figure stated as fact.`,
  },
  {
    id: "picture_puzzle", name: "What's going on here?", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ALL, lean: L(1, 2, 1),
    what: `designed_slide layout "question" with image_search on all three screens: a picture that raises the session's question, "What's going on here?". Pairs guess for a minute.`,
  },
  {
    id: "odd_one_out", name: "Odd one out", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ALL, lean: L(1, 2, 1),
    what: `designed_slide layout "steps" on all three screens: four items (points), "Which is the odd one out, and why?" Any answer can be right with a good reason.`,
  },
  {
    id: "one_word", name: "One word", kind: "activity", jobs: ["starter"], type: "word_cloud",
    topics: ALL, lean: L(1, 1, 1),
    what: `word_cloud on all three screens: "One word that comes to mind when you hear ..." (one word each).`,
  },
  {
    id: "real_case", name: "A real case", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(0, 1, 2),
    what: `designed_slide layout "split" with image_search on all three screens: a realistic case in two short lines (made-up people), "What went wrong?"`,
  },
  {
    id: "mystery_object", name: "Mystery object", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["knowledge", "language", "method"], lean: L(1, 1, 1),
    what: `designed_slide layout "question" with image_search of a close-up on all three screens: "What is it? What is it for?" Pairs guess; the tutor reveals.`,
  },
  {
    id: "true_or_myth", name: "True or myth?", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(2, 1, 0),
    what: `designed_slide layout "statement" on all three screens: one surprising claim about the topic, "True or myth? Thumbs up or down." The tutor reveals after E3, not now.`,
  },

  // ── Input (E1): one way in to the new learning ──
  {
    id: "watch_with_task", name: "Watch with a task", kind: "video", jobs: ["input"], type: "designed_slide", hostType: "youtube",
    topics: ALL, lean: L(2, 2, 2), needsVideo: true,
    what: `youtube on the host: one clip from VIDEOS, trimmed with &start= and &end= to at most 4 minutes, chosen from its transcript. screen1 and screen2: designed_slide layout "question", kicker "Watch for", two or three watching questions as points.`,
  },
  {
    id: "read_aloud_case", name: "A case read aloud", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["judgement", "knowledge", "language"], lean: L(1, 1, 2),
    what: `designed_slide layout "split" with image_search on the host: a realistic case in two lines; the tutor reads the rest from teacher_says. screen1 and screen2: designed_slide layout "question", kicker "Listen for", two or three questions.`,
  },
  {
    id: "worked_example", name: "Worked example", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["method"], lean: L(1, 1, 2),
    what: `designed_slide layout "steps" on all three screens: one worked example, step by step (points). The tutor stops before the last step: "What comes next?" Learner screens add "Predict the next step" in "text".`,
  },
  {
    id: "model_dialogue", name: "Model dialogue", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["language"], lean: L(1, 2, 1),
    what: `designed_slide layout "steps" on all three screens: a short model dialogue (four lines as points, each starting with who speaks). The tutor reads it with a learner; then pairs read it.`,
  },
  {
    id: "demo_hook", name: "What am I doing?", kind: "talk", jobs: ["starter"], type: "designed_slide",
    topics: ["method", "knowledge", "judgement"], lean: L(1, 1, 2),
    what: `Practical demonstration (LEAD Launch): the tutor does something real without explaining it (a technique, a check, a mistake on purpose); learners watch, then guess with their partner what was done and why. designed_slide layout "question" on all three screens: "What am I doing, and why?" The tutor note says exactly what to show.`,
  },
  {
    id: "have_a_go", name: "Have a go first", kind: "paper", jobs: ["input"], type: "designed_slide",
    topics: ["method", "language", "knowledge"], lean: L(1, 1, 2),
    what: `Practical activity (LEAD Establish; "do it before being told"): learners try the task before anyone shows them how, in pairs on plain paper or the table, then compare attempts; the teaching at E3 follows from what they tried. designed_slide layout "question" on all three screens with the task in one line and "No help yet: what would you try?", timer_secs on the host.`,
  },
  {
    id: "guided_research", name: "Guided research", kind: "activity", jobs: ["input"], type: "padlet",
    topics: ["knowledge", "judgement"], lean: L(1, 1, 2),
    what: `Guided research (LEAD Establish): pairs look up three set questions on their phones or tablets (name one or two trusted sources by name, such as NHS, GOV.UK or BBC Bitesize, never a link), then post one finding each on the message wall. padlet on all three screens with the three questions in the question.`,
  },
  {
    id: "structured_reading", name: "Read and find", kind: "paper", jobs: ["input"], type: "designed_slide",
    topics: ["knowledge", "judgement", "language"], lean: L(1, 1, 2), print: "worksheet",
    paperless: `The short text on the big screen in two parts; pairs answer the questions in their books.`,
    what: `Structured reading (LEAD Establish): a short text (150 to 250 words, at the level) with questions that send learners back into it to find, then explain. designed_slide layout "steps" on all three screens with the questions, timer_secs on the host. The worksheet's first item is "Text: ..." (the whole text), then the questions.`,
  },
  {
    id: "tutor_demo", name: "Watch me do it", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["method", "judgement", "knowledge"], lean: L(1, 1, 2),
    what: `designed_slide layout "steps" on all three screens: the tutor shows it live (a technique, a check, a conversation) while learners tick off each step as they see it (points). Learner screens add "Spot each step" in "text"; the tutor note says exactly what to show.`,
  },
  {
    id: "picture_story", name: "Picture story", kind: "slide", jobs: ["input"], type: "designed_slide",
    topics: ["judgement", "language", "knowledge"], lean: L(1, 2, 1),
    what: `designed_slide layout "split" with image_search on all three screens: one picture and three short beats of a story (points); the tutor tells it, stopping before the last beat: "What happens next?"`,
  },
  {
    id: "marketplace", name: "Marketplace", kind: "paper", jobs: ["input"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(1, 1, 2), print: "cards (12)",
    what: `Marketplace: fact cards are spread round the tables; pairs walk, read and collect the answer to three questions. designed_slide layout "steps" on all three screens with the three questions, timer_secs on the host. List the cards in printables.`,
  },

  // ── Main and second tasks (A1, A2, A4) ──
  {
    id: "diamond_nine", name: "Diamond nine", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(0, 2, 1), print: "big cards (9)",
    paperless: `The nine items on the big screen as two compare columns or points; pairs rank them in their books, top three only.`,
    what: `Diamond nine: pairs rank nine cards in a diamond (1 most important, then 2, 3, 2, 1). No single right answer, so they must argue. designed_slide layout "steps" on all three screens: the task and "Be ready to defend your top card", timer_secs on the host. List the nine cards in printables.`,
  },
  {
    id: "sort_piles", name: "Sort into piles", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2), print: "small cards with headings (18)",
    paperless: `The headings on the big screen; pairs draw the columns in their books and write each item in the right one.`,
    what: `Sort into piles: pairs sort 12 to 15 cards under 3 or 4 headings, one or two cards deliberately tricky. designed_slide layout "compare" (or "steps") on all three screens with the headings and the task, timer_secs on the host. List the headings and cards in printables.`,
  },
  {
    id: "card_match_race", name: "Card match race", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["knowledge", "language", "method", "judgement"], lean: L(2, 0, 1), print: "cards (12)",
    what: `Card match race: six pairs of cards (a word and its meaning, a problem and its answer, a situation and the right action); first pair or team to match all six correctly wins. designed_slide layout "statement" on all three screens with the rules, timer_secs on the host. List the pairs in printables.`,
  },
  {
    id: "sequence_strips", name: "Put it in order", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["method", "language", "judgement"], lean: L(1, 1, 1), print: "strips with a trap",
    paperless: `The strips on the big screen labelled A to F, jumbled; pairs write the order and which to bin.`,
    what: `Put it in order: jumbled strips (a method, a dialogue, a procedure) with one or two decoys to bin ("bin 2"). designed_slide layout "steps" on all three screens: the task and how many to bin, timer_secs on the host. List the strips and the decoys in printables.`,
  },
  {
    id: "case_file", name: "Case file", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(1, 1, 2), print: "case file",
    paperless: `The four exhibits on the big screen one after another; pairs note what each tells them.`,
    what: `Case file: an envelope per table with four exhibits (a log, a message, a record, a note), one a red herring; pairs work out what happened and what should have happened. designed_slide layout "steps" on all three screens with what to find, timer_secs on the host. List the exhibits in printables.`,
  },
  {
    id: "challenge_ladder", name: "Challenge ladder", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["method", "knowledge", "language"], lean: L(1, 0, 2), print: "challenge ladder",
    paperless: `Bronze, silver and gold questions on the big screen; pairs climb as far as they can in their books.`,
    what: `Challenge ladder: questions that get harder, bronze, silver, gold, then boss cards for pairs who finish (the stretch). designed_slide layout "steps" on all three screens with the rules, timer_secs on the host. List the questions by level in printables.`,
  },
  {
    id: "practice_sheet", name: "Practice that climbs", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["method", "language", "knowledge", "judgement"], lean: L(1, 1, 2), print: "worksheet",
    paperless: `The questions on the big screen by level; learners answer in their books and climb as far as they can.`,
    what: `Practice that climbs (LEAD Apply: questions of increasing challenge): a worksheet that starts with one worked example ("Example: ..."), then 8 to 10 questions in three levels (Bronze, Silver, Gold) and one or two Boss questions for fast finishers. Method: calculations or procedures. Language: gap fills, then build a sentence, then write your own. Judgement or knowledge: short scenarios ("What should Dev do first?") that get harder. designed_slide layout "steps" on all three screens: start at bronze, check with your partner, climb. timer_secs on the host.`,
  },
  {
    id: "case_study_sheet", name: "Case study", kind: "paper", jobs: ["main", "second", "make"], type: "designed_slide",
    topics: ["judgement", "knowledge", "language"], lean: L(0, 2, 2), print: "worksheet",
    paperless: `The case on the big screen; pairs answer the questions in their books.`,
    what: `Case study (LEAD Apply: scenario-based; Demonstrate when it is the final product): a worksheet whose first item is "Case: ..." (a realistic case, 100 to 180 words, made-up people), then 6 to 8 questions that climb from what happened, to why, to what should be done and how you would justify it. designed_slide layout "question" on all three screens with the case's headline and "Read it, then answer", timer_secs on the host.`,
  },
  {
    id: "role_play", name: "Role play", kind: "talk", jobs: ["main", "second", "hard"], type: "designed_slide",
    topics: ["language", "judgement"], lean: L(0, 2, 1), print: "role cards",
    paperless: `Both roles on the big screen; pairs choose who is who.`,
    what: `Role play: two (or four) role cards, each with a goal and a secret the other does not know; pairs act it, then swap. designed_slide layout "question" on all three screens with the scene, timer_secs on the host. List the roles in printables.`,
  },
  {
    id: "buzzer_round", name: "Buzzer round", kind: "activity", jobs: ["main", "second"], type: "quiz_buzzer",
    topics: ["knowledge", "method", "language", "judgement"], lean: L(2, 0, 0),
    what: `quiz_buzzer on all three screens, 5 or 6 questions that APPLY the ideas to cases (not recall; for a judgement topic, "What do you do first when ...?"), short answers. Leave team1_name and team2_name empty.`,
  },
  {
    id: "team_whiteboard", name: "Team whiteboard", kind: "activity", jobs: ["main", "second", "make"], type: "whiteboard",
    topics: ALL, lean: L(2, 0, 1),
    what: `whiteboard on all three screens, title = a challenge to draw or label (image_search if it needs a picture to draw on). Each team or pair sends one drawing; the tutor compares them.`,
  },
  {
    id: "photo_markup", name: "Circle it on the photo", kind: "activity", jobs: ["main", "second"], type: "whiteboard",
    topics: ["judgement", "knowledge"], lean: L(1, 0, 2),
    what: `whiteboard on all three screens with image_search of the scene: "Circle what is wrong, and label why" (learners draw on the photo and send it).`,
  },
  {
    id: "wheel_defend", name: "The wheel picks who defends", kind: "activity", jobs: ["second"], type: "wheel_spinner",
    topics: ALL, lean: L(1, 2, 0),
    what: `wheel_spinner on all three screens with 6 to 8 table numbers or short cases: the wheel picks who explains their answer to the room ("Our answer is ... because ...").`,
  },
  {
    id: "message_wall", name: "Message wall", kind: "activity", jobs: ["second", "make"], type: "padlet",
    topics: ALL, lean: L(1, 1, 1),
    what: `padlet on all three screens: each pair posts its answer to a new case or question, in a sentence or two; the tutor reads out the best.`,
  },
  {
    id: "spot_the_fakes", name: "Spot the fakes", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(2, 1, 1), print: "cards (12)",
    paperless: `Nine statements on the big screen, three of them false; pairs write the three fakes and why.`,
    what: `Spot the fakes: twelve statement cards (facts, or pieces of advice for a judgement topic), three are false or bad advice; pairs find them and correct them. designed_slide layout "statement" on all three screens with the task, timer_secs on the host. List the twelve statements (mark the fakes) in printables.`,
  },
  {
    id: "organiser", name: "Graphic organiser", kind: "paper", jobs: ["main", "second"], type: "designed_slide",
    topics: ["knowledge", "judgement"], lean: L(0, 1, 2), print: "mat",
    paperless: `Pairs draw the organiser in their books from the big screen.`,
    what: `Graphic organiser: a mat (a Venn, cause and effect, or before / during / after) that pairs fill with what they learned. designed_slide layout "compare" or "steps" on all three screens showing its shape, timer_secs on the host. Name the organiser in printables.`,
  },
  {
    id: "speed_explain", name: "30-second explain", kind: "talk", jobs: ["second", "hard"], type: "designed_slide",
    topics: ["language", "knowledge", "method"], lean: L(1, 2, 0),
    what: `designed_slide layout "question" on all three screens: "Explain ... to your partner in 30 seconds. Swap." Two rounds with a different prompt, timer_secs on the host.`,
  },

  // ── The hard case (A3, A4): which is best, and why? ──
  {
    id: "take_a_side", name: "Take a side", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ["judgement"], lean: L(1, 2, 0),
    what: `designed_slide layout "compare" on all three screens: two sides of a hard case; learners pick a side, give a reason, and may move if persuaded.`,
  },
  {
    id: "spot_the_mistake", name: "Spot the mistake", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ["method", "language", "knowledge"], lean: L(1, 1, 2),
    what: `designed_slide layout "compare" on all three screens: a worked answer with one mistake beside a correct one (or two answers, one wrong); "Which is right? Find the mistake and explain it."`,
  },
  {
    id: "best_answer", name: "Best answer", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 1),
    what: `designed_slide layout "question" on all three screens: a hard case where two answers both look right; "Which is best, and why?" timer_secs on the host.`,
  },
  {
    id: "what_next", name: "What would you do next?", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ["judgement"], lean: L(0, 1, 2),
    what: `designed_slide layout "question" on all three screens: a twist on the case ("And then ..."); pairs decide what to do next and why, then compare.`,
  },
  {
    id: "team_huddle", name: "Team huddle", kind: "talk", jobs: ["hard"], type: "designed_slide",
    topics: ALL, lean: L(2, 0, 0),
    what: `designed_slide layout "question" on all three screens: one hard case; each team agrees one answer with a reason in 2 minutes; the better reason wins the point. timer_secs on the host.`,
  },

  // ── Make it (D1): something of their own, against criteria ──
  {
    id: "take_away_card", name: "Take-away card", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2), print: "take-away card",
    paperless: `The card's sections on the big screen; learners copy and fill them in their books, then photograph the page.`,
    what: `Take-away card: each learner fills a card of their own (numbered sections with starters) and keeps it; an amber checklist of the criteria at the bottom. designed_slide layout "steps" on all three screens: what goes on it (the criteria), timer_secs on the host. Describe the card's sections and checklist in printables.`,
  },
  {
    id: "write_rules", name: "Three rules", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ["judgement", "knowledge"], lean: L(0, 2, 1),
    what: `designed_slide layout "steps" on all three screens: "Write three rules for someone new", with what good rules look like (the criteria), timer_secs on the host. Written on plain paper.`,
  },
  {
    id: "briefing", name: "30-second briefing", kind: "talk", jobs: ["make"], type: "designed_slide",
    topics: ["language", "judgement"], lean: L(0, 2, 1),
    what: `designed_slide layout "steps" on all three screens: "Give a 30-second briefing to your partner", with what a good briefing has (the criteria).`,
  },
  {
    id: "exam_question", name: "Write the exam question", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ["method", "knowledge"], lean: L(1, 1, 1),
    what: `designed_slide layout "steps" on all three screens: pairs write one exam-style question with its answer and how many marks, then swap and answer another pair's. The criteria for a good question, timer_secs on the host.`,
  },
  {
    id: "mini_boards", name: "Mini whiteboards quiz", kind: "check", jobs: ["make"], type: "whiteboard",
    topics: ["method", "knowledge", "language"], lean: L(2, 1, 1),
    what: `Mini whiteboards quiz (LEAD Demonstrate): 5 or 6 short questions, one at a time, read by the tutor and shown in the whiteboard title; every learner writes the answer on the drawing pad and sends it (or holds up a mini whiteboard), so the tutor sees every answer at once. whiteboard on all three screens, title = "Question 1 of 6: ..." with the others listed in the tutor note.`,
  },
  {
    id: "exam_questions", name: "Exam-style questions", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ["method", "knowledge", "judgement", "language"], lean: L(1, 1, 2), print: "worksheet",
    paperless: `The questions on the big screen with their marks; learners answer alone in their books.`,
    what: `Exam-style questions (LEAD Demonstrate): a worksheet of 6 to 8 questions as the course's assessment asks them, each with its marks in brackets ("(2 marks)"), from a 1-mark recall question to a 4 to 6-mark explain or evaluate question. Learners answer alone, so the tutor sees what each can do. designed_slide layout "steps" on all three screens: answer alone, show your working, timer_secs on the host. The mark scheme is NOT printed: it goes on the big screen at D2.`,
  },
  {
    id: "team_product", name: "Team product", kind: "paper", jobs: ["make"], type: "designed_slide",
    topics: ALL, lean: L(2, 0, 1),
    what: `designed_slide layout "steps" on all three screens: each team makes the product (a plan, a guide, a checklist) on paper against criteria worth 5 points; the other team scores it at D2. timer_secs on the host.`,
  },
  {
    id: "dialogue_make", name: "Write and perform", kind: "talk", jobs: ["make"], type: "designed_slide",
    topics: ["language"], lean: L(1, 2, 1),
    what: `designed_slide layout "steps" on all three screens: pairs write a four-line dialogue using the phrases taught, then perform it to another pair. The criteria (the phrases that must appear), timer_secs on the host.`,
  },

  // ── Check it (D2) ──
  {
    id: "peer_tick", name: "Partner ticks it", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(0, 2, 2),
    what: `designed_slide layout "steps" on all three screens: swap with a partner, tick their work against each criterion, and give one thing to improve.`,
  },
  {
    id: "mark_scheme", name: "Mark it against the scheme", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2),
    what: `Self or peer assessment (LEAD Demonstrate): designed_slide layout "steps" on all three screens with the mark scheme or success criteria, one point per line; partners swap, mark each other's work, add the total, and write one thing to do next (feed forward). If the step before was exam questions, these are the answers with their marks.`,
  },
  {
    id: "score_other_team", name: "Score the other team", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(2, 0, 0),
    what: `designed_slide layout "steps": each team scores the OTHER team's product against the criteria, out of 5. The tutor adds the scores and names the winning team.`,
  },
  {
    id: "gallery_walk", name: "Gallery walk", kind: "talk", jobs: ["check"], type: "designed_slide",
    topics: ALL, lean: L(1, 1, 2),
    what: `designed_slide layout "steps" on all three screens: work stays on the tables; pairs walk round and leave one tick and one question on two other pairs' work. timer_secs on the host.`,
  },
];

export type MenuItem = Pick<Activity, "id" | "name" | "kind" | "type" | "hostType" | "print"> & {
  what: string;
  printed: boolean;
};

/** The step jobs (BASE_STEPS ids) that choose from the bank. */
export const STEP_JOBS: Record<string, Job[]> = {
  L1: ["starter"],
  E1: ["input"],
  A1: ["main"],
  A2: ["second"],
  A3: ["hard"],
  A4: ["second", "hard"],
  D1: ["make"],
  D2: ["check"],
};

/**
 * The menu for one step: activities that do its job, suit the topic type, can
 * run with or without printing and with or without a clip, ordered by what the
 * shape favours. At least `min` long when the bank allows (the topic filter is
 * relaxed before the menu is left too short).
 */
export function menuFor(
  stepId: string,
  shape: ShapeId,
  topic: TopicType,
  opts: { printed: boolean; video: boolean; min?: number; max?: number; avoid?: string[] },
): MenuItem[] {
  const jobs = STEP_JOBS[stepId];
  if (!jobs) return [];
  const min = opts.min ?? 3;
  const max = opts.max ?? 6;
  const usable = BANK.filter(
    (a) => a.jobs.some((j) => jobs.includes(j)) && (!a.needsVideo || opts.video) && (opts.printed || !a.print || a.paperless),
  );
  // An activity made for this kind of topic beats an all-rounder, so a maths
  // session and a safeguarding session stop getting the same task.
  const score = (a: Activity) =>
    a.lean[shape] * 2 + (a.topics.includes(topic) ? 3 + (4 - a.topics.length) : 0) + (a.needsVideo ? 3 : 0);
  const fits = usable.filter((a) => a.topics.includes(topic));
  const pool = fits.length >= min ? fits : usable;
  // What an earlier step already offers goes to the back, so A2's three
  // choices are not A1's three again.
  const avoid = new Set(opts.avoid ?? []);
  return [...pool]
    .sort((a, b) => Number(avoid.has(a.id)) - Number(avoid.has(b.id)) || score(b) - score(a))
    .slice(0, max)
    .map((a) => ({
      id: a.id,
      name: a.name,
      kind: a.kind,
      type: a.type,
      hostType: a.hostType,
      print: opts.printed ? a.print : undefined,
      printed: !!(opts.printed && a.print),
      what: !opts.printed && a.print && a.paperless ? `${a.what.split(". ")[0]}. NOTHING IS PRINTED: ${a.paperless}` : a.what,
    }));
}

export function activityById(id: string): Activity | undefined {
  return BANK.find((a) => a.id === id);
}
