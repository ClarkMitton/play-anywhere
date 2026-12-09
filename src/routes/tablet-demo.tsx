// Development-only gallery of the learner screens, for checking layout at
// phone, tablet-portrait and tablet-landscape sizes (use the browser's
// viewport tool). It reads and writes nothing: no session, no database. In
// the published app it shows only a short notice.
//
//   /tablet-demo                 index
//   /tablet-demo?s=<name>        one screen

import { createFileRoute, Link } from "@tanstack/react-router";
import { AnswerFeedback, SlotRenderer, type SlotContent } from "@/components/SlotRenderer";
import { ChoosePartner, Centre, EndCheck, Finished, GroupBanner, TabletStage, Thanks, WaitingRoom } from "@/components/TabletScreens";
import { HostClassContext, TabletContext, type Me } from "@/lib/tablet";
import { EndCheckHost, TabletLobby } from "@/components/TabletRoster";
import { ActivityProgressView } from "@/components/ActivityProgress";
import { OffScreenBanner } from "@/components/OffScreenBanner";
import type { OffScreen } from "@/lib/hostAnswers";

export const Route = createFileRoute("/tablet-demo")({
  validateSearch: (s: Record<string, unknown>) => ({
    s: typeof s.s === "string" ? s.s : undefined,
    /** "WxH": show every screen in a frame of that size (for the layout audit). */
    audit: typeof s.audit === "string" ? s.audit : undefined,
  }),
  component: Demo,
});

const me: Me = { participant_id: "demo", name: "Brave Otter", icon: "Otter", team: "blue", pair_no: 1, pair_role: "a" };

const long =
  "Always wash your hands before you touch a patient, after you touch a patient, and after you touch anything around them. Then check the gloves.";

// Made-up learners for the Host screens.
const NAMES: [string, string][] = [["Brave", "Otter"], ["Quick", "Fox"], ["Calm", "Panda"], ["Lucky", "Owl"], ["Bold", "Tiger"], ["Happy", "Koala"], ["Kind", "Penguin"], ["Swift", "Dolphin"], ["Wise", "Hedgehog"], ["Merry", "Frog"], ["Sunny", "Bee"], ["Zesty", "Llama"], ["Cosy", "Seal"], ["Nimble", "Rabbit"]];
const NOW = Date.now();
const demoRoster = {
  people: NAMES.map(([a, b], i) => ({
    id: String(i), name: `${a} ${b}`, icon: b, team: i % 2 ? "red" : "blue", removed: false, device_label: `Tablet ${i + 1}`,
    last_seen_at: new Date(NOW).toISOString(), joined_at: new Date(NOW - 120000 + i * 9000).toISOString(), lobby_taps: Math.max(0, 140 - i * 11),
  })),
  code: "404165", locked: false, namesMode: "choose" as const, events: [], reload: async () => {},
  setLocked: async () => {}, setNamesMode: async () => {}, remove: () => {}, rename: () => {},
} as unknown as Parameters<typeof TabletLobby>[0]["roster"];

const SLIDES: Record<string, SlotContent> = {
  // The five solo activities (lib/games.ts). Learners: g-*; big screen: hostg-*.
  "game-match": { type: "match_sort", title: "Who does what?", mode: "match", pairs: [
    { left: { text: "Takes your blood pressure" }, right: { text: "Nurse" }, fact: "Nurses check blood pressure at most appointments." },
    { left: { text: "Gives you your prescription" }, right: { text: "Pharmacist" } },
    { left: { text: "Books your appointment" }, right: { text: "Receptionist" } },
    { left: { text: "Fixes a broken tooth" }, right: { text: "Dentist" } },
    { left: { text: "Answers 111 calls" }, right: { text: "NHS adviser" } },
  ] },
  "game-sort": { type: "match_sort", title: "Recycle or rubbish?", mode: "sort", groups: [
    { name: "Recycle ♻️", items: [{ text: "Glass jar" }, { text: "Newspaper" }, { text: "Tin can" }] },
    { name: "Rubbish 🗑️", items: [{ text: "Crisp packet" }, { text: "Used tissue" }] },
    { name: "Food waste 🍌", items: [{ text: "Banana skin" }, { text: "Tea bag" }] },
  ] },
  "game-rank": { type: "rank_order", title: "Sort the sugar", prompt: "Most sugar at the top.", top_label: "Most sugar", bottom_label: "Least sugar",
    items: [{ text: "🥤 Fizzy cola, 500 ml" }, { text: "🍫 Chocolate bar" }, { text: "🍅 Tomato ketchup, one dollop" }, { text: "🥫 Baked beans, one spoon" }, { text: "💧 Water" }] },
  "game-closest": { type: "closest_number", question: "How many teaspoons of sugar are in a 500 ml bottle of cola?", answer: 13, unit: "teaspoons", points: true },
  "game-pairs": { type: "pairs_game", title: "Fruit pairs", pairs: ["🍎", "🍌", "🍇", "🍓", "🍊", "🍐", "🍒", "🥝", "🍍", "🥥"].map((e) => ({ a: { text: e } })), timer: true, moves: true },
  "game-pairs16": { type: "pairs_game", title: "Words and pictures", pairs: [["🐶", "dog"], ["🐱", "cat"], ["🐟", "fish"], ["🐦", "bird"], ["🐴", "horse"], ["🐮", "cow"], ["🐷", "pig"], ["🐑", "sheep"], ["🐔", "hen"], ["🦆", "duck"], ["🐭", "mouse"], ["🐰", "rabbit"], ["🐸", "frog"], ["🐝", "bee"], ["🦋", "butterfly"], ["🐢", "turtle"]].map(([a, b]) => ({ a: { text: a }, b: { text: b } })) },
  "game-gaps": { type: "match_sort", mode: "gaps", title: "Safe in the kitchen", gaps: [
    { text: "🔌 Always ___ the toaster before you clean it.", answer: "unplug" },
    { text: "🧼 Wash your ___ before you touch food.", answer: "hands" },
    { text: "🔥 Turn pan handles ___ from the edge.", answer: "away" },
    { text: "🧊 Raw meat goes on the ___ shelf of the fridge.", answer: "bottom" },
  ], extras: ["switch", "top"] } as SlotContent,
  "game-label": { type: "match_sort", mode: "label", title: "Inside the engine", image_url: "/lessons/engines-level-1/engine-unlabelled.png",
    labels: [{ text: "Spark plug" }, { text: "Piston" }, { text: "Connecting rod" }, { text: "Crankshaft" }, { text: "Inlet valve" }],
    label_at: [{ x: 50, y: 22 }, { x: 50, y: 49 }, { x: 52, y: 63 }, { x: 46, y: 76 }, { x: 46, y: 30 }] } as SlotContent,
  "game-anagram": { type: "anagram", title: "Kitchen words", words: [
    { word: "oven", clue1: "You bake a cake in it.", clue2: "It gets very hot." },
    { word: "fridge", clue1: "It keeps milk cold.", clue2: "Starts with F." },
    { word: "tea towel", clue1: "You dry the dishes with it." },
  ] },
  text: { type: "text_slide", text: "What is a micro-organism?", title: "Starter" },
  textlong: { type: "text_slide", text: long, subtitle: "Read it, then tell the person next to you." },
  designed: { type: "designed_slide", layout: "statement", look: "bold", title: "Cross infection", body: "Germs travel on hands, tools and surfaces." } as SlotContent,
  image: { type: "image", url: "https://placehold.co/1200x800/png", title: "Hand washing" },
  confidence: { type: "confidence_checker", prompt: "How confident are you about cleaning a surgery?", scale_mode: "emoji", checkpoint: "start" },
  confidence10: { type: "confidence_checker", prompt: "Rate your confidence", scale_mode: "numbers", max: 10, optional_qualitative: true },
  voting: { type: "voting", question: "Which one spreads germs fastest?", options: ["Door handles", "Pens", "Phones", "Taps"] },
  mc: { type: "multiple_choice", text: "Which of these is a micro-organism?", options: ["Bacteria", "Gloves", "Soap", "Mirror"], correct: 0 },
  // Long answers: three whole sentences as the choices (a "which is clearest?" question).
  mclong: { type: "multiple_choice", text: "Which text to parents is clearest?", options: ["There is a bug in school. Be careful.", "SICKNESS BUG!!! Year 2 is very bad. We are very worried. Please help us.", "Sickness bug in Year 2. Keep your child home until 48 hours after it stops. Wash hands with soap."], correct: 2 },
  tflong: { type: "true_or_false", text: "The first aider is out on a school trip. You should look after the child yourself until they are back.", correct_tf: false },
  tf: { type: "true_or_false", text: "Hot water alone kills every germ on your hands.", correct_tf: false },
  round: {
    type: "question_round",
    questions: [
      { type: "multiple_choice", text: "How long should you wash your hands?", options: ["5 seconds", "20 seconds", "2 minutes", "1 second"], correct: 1 },
      { type: "true_or_false", text: "Gloves mean you never need to wash.", correct_tf: false },
    ],
  } as SlotContent,
  wordcloud: { type: "word_cloud", title: "One word", prompt: "One word for how a dirty surgery feels", max_words: 3 },
  padlet: { type: "padlet", title: "Your ideas", question: "What is one thing you will do differently on placement?" },
  whiteboard: { type: "whiteboard", title: "Draw the route a germ takes" },
  countdown: { type: "countdown_timer", label: "Discuss in pairs", duration_secs: 120 },
  wheel: { type: "wheel_spinner", items: ["Ava", "Ben", "Chen", "Dana"], prompt: "Who answers next?" },
  embed: { type: "embed", url: "https://example.com", description: "A game" },
  roomonly: { type: "rotation_timer" } as unknown as SlotContent,
  hotspots: { type: "hazard_hotspots", url: "https://placehold.co/1200x800/png", title: "Tap every hazard in the surgery",
    hotspots: [{ id: "a", x: 20, y: 30, label: "Open sharps bin" }, { id: "b", x: 70, y: 60, label: "Spilt water" }] } as unknown as SlotContent,
  difference: { type: "spot_difference", reference_url: "https://placehold.co/1200x800/png", comparison_url: "https://placehold.co/1200x800/jpg",
    total_differences: 2, hotspots: [{ id: "a", x: 20, y: 30, label: "Glove" }, { id: "b", x: 70, y: 60, label: "Mask" }] } as unknown as SlotContent,
  qa: { type: "questions_answers", title: "Infection control quiz", questions: [
    { id: "q1", kind: "multiple_choice", prompt: "How long should you wash your hands for?", options: ["5 seconds", "20 seconds", "2 minutes", "Until they look clean"], correct_index: 1 },
    { id: "q2", kind: "typed", prompt: "What do we call a germ that causes disease?", answer: "pathogen" } ] } as unknown as SlotContent,
  qatyped: { type: "questions_answers", questions: [{ id: "q2", kind: "typed", prompt: "What do we call a germ that causes disease?", answer: "pathogen" }],
    live: { index: 0 } } as unknown as SlotContent,
  qarevealed: { type: "questions_answers", questions: [{ id: "q1", kind: "multiple_choice", prompt: "How long should you wash your hands for?", options: ["5 seconds", "20 seconds"], correct_index: 1 }],
    live: { index: 0, revealed: true } } as unknown as SlotContent,
  buzzer: { type: "quiz_buzzer", questions: ["Name one way germs spread from patient to patient", "What should you do before putting on gloves?"] } as SlotContent,
};

function Demo() {
  const { s, audit } = Route.useSearch();
  if (!import.meta.env.DEV)
    return (
      <Centre>
        <p className="text-muted-foreground">Not available.</p>
      </Centre>
    );

  const names = ["waiting", "conf", "g-star", "g-tot", "g-snake", "g-dino", "g-flappy", "endcheck3", "hostlobby-tot", "hostlobby-snake", "endcheck", "thanks", "finished", "hostlobby", "hostend", "findpartner", "fb-right", "fb-wrong", "teamslide", "pairslide", "hostqa", "hosthotspots", "hostactivity", "hostgame-match", "hostgame-closest", "hostgame-label", "revgame-gaps", "revgame-label", "roomgame-pairs", "revgame-sort", "revgame-rank", "away-paper", "away-write", "away-hands", "away-talk", "awayl-write", ...Object.keys(SLIDES)];
  const size = audit?.match(/^(\d+)x(\d+)$/);
  if (size)
    return (
      <div className="p-2 flex flex-wrap gap-3 bg-black">
        {names.map((n) => (
          <iframe key={n} data-screen={n} title={n} src={`/tablet-demo?s=${n}`} width={size[1]} height={size[2]} className="border border-white/30 bg-black" />
        ))}
      </div>
    );
  if (!s)
    return (
      <div className="p-6 space-y-2">
        <h1 className="text-2xl font-bold">Learner screens (development only)</h1>
        <ul className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {names.map((n) => (
            <li key={n}>
              <Link to="/tablet-demo" search={{ s: n, audit: undefined }} className="underline">{n}</Link>
            </li>
          ))}
        </ul>
      </div>
    );

  const tablet = { secret: "demo", me, inputPaused: false };
  let body;
  if (s === "waiting" || s === "conf") body = <WaitingRoom lessonTitle="Healthy, safe and well" me={me} namesMode="choose" secret="demo" onRenamed={() => {}} />;
  else if (s?.startsWith("g-"))
    body = <WaitingRoom lessonTitle="Healthy, safe and well" me={me} namesMode="choose" secret="demo" onRenamed={() => {}}
      game={s.slice(2) as never} lobby={{ conf: 3, snake: 12 }} />;
  else if (s === "endcheck3") body = <EndCheck me={me} secret="demo" sessionId="demo" onDone={() => {}} askConfidence topic="Healthy, safe and well" />;
  else if (s === "hostlobby-tot" || s === "hostlobby-snake") {
    const people = demoRoster.people.map((p, i) => ({ ...p, lobby: { conf: (i % 5) + 1, tot: { "0": i % 3 ? "a" : "b", "1": i % 2 ? "a" : "b" }, snake: (i * 7) % 40 } as never }));
    body = <TabletLobby roster={{ ...demoRoster, people }} lessonTitle="PWS1 Healthy, safe and well" startedAt={new Date(NOW - 130000).toISOString()}
      onStart={() => {}} onEnd={() => {}} game={s === "hostlobby-tot" ? "tot" : "snake"} onPickGame={() => {}} />;
  }
  else if (s === "endcheck") body = <EndCheck me={me} secret="demo" sessionId="demo" onDone={() => {}} />;
  else if (s === "thanks") body = <Thanks me={me} />;
  else if (s === "hostlobby")
    body = <TabletLobby roster={demoRoster} lessonTitle="Patient Zero: Micro-organisms, Cross Infection and Patient Safety" startedAt={new Date(NOW - 130000).toISOString()} onStart={() => {}} onEnd={() => {}} />;
  else if (s === "hostend") body = <EndCheckHost sessionId="demo" joined={14} onFinish={() => {}} onBack={() => {}} />;
  else if (s === "finished") body = <Finished me={me} />;
  else if (s === "hostactivity")
    return (
      <HostClassContext.Provider value={{ mode: "tablet", live: null }}>
        <SlotRenderer content={{ type: "designed_slide", layout: "statement", look: "calm", kicker: "10 minutes on your own screen", title: "On duty: try it yourself", points: ["Start with Stop the outbreak: can you keep it under 5?", "Then pick another"], chip: "One child brought it in. Can your class stop it?" } as SlotContent} screen="host" />
        <ActivityProgressView learners={9} joined={14} byActivity={[
          { activity: "sim", label: "Stop the outbreak", finished: 7, avgPct: 30, kept: 3, tracksKept: true },
          { activity: "sort", label: "Sort it", finished: 5, avgPct: 100, kept: 0, tracksKept: false },
          { activity: "call", label: "999 or first aider", finished: 3, avgPct: 88, kept: 0, tracksKept: false },
        ]} />
      </HostClassContext.Provider>
    );
  else if (s === "fb-right" || s === "fb-wrong")
    body = (
      <TabletStage>
        <AnswerFeedback right={s === "fb-right"} kicker="Question 2 of 3"
          text={s === "fb-right" ? "False" : "First aider: help them use their own inhaler, 999 if it does not help"}>
          <button type="button" className="h-14 px-12 rounded-md bg-primary text-primary-foreground text-lg uppercase tracking-widest font-extrabold">Next question ▶</button>
        </AnswerFeedback>
      </TabletStage>
    );
  else if (s === "findpartner")
    body = <TabletStage><ChoosePartner current={null} onChoose={() => {}} /></TabletStage>;
  else if (s.startsWith("hostgame-") || s.startsWith("roomgame-"))
    return (
      <HostClassContext.Provider value={{ mode: s.startsWith("roomgame-") ? "room" : "tablet", live: null }}>
        <SlotRenderer content={SLIDES[s.replace(/^(host|room)/, "")]} screen="host" />
      </HostClassContext.Provider>
    );
  else if (s.startsWith("revgame-"))
    body = <TabletStage><SlotRenderer content={{ ...SLIDES[s.replace(/^rev/, "")], live: { revealed: true } } as SlotContent} screen="screen1" /></TabletStage>;
  else if (s === "hostqa" || s === "hosthotspots")
    return (
      <HostClassContext.Provider value={{ mode: "tablet", live: null }}>
        <SlotRenderer content={s === "hostqa" ? SLIDES.qa : SLIDES.hotspots} screen="host" />
      </HostClassContext.Provider>
    );
  else if (s === "teamslide" || s === "pairslide")
    body = (
      <TabletStage>
        <div className="h-full flex flex-col">
          <GroupBanner kind={s === "teamslide" ? "teams" : "pairs"} me={me} role="1" onChange={() => {}} />
          <div className="flex-1 min-h-0 relative"><SlotRenderer content={SLIDES.voting} screen="screen1" /></div>
        </div>
      </TabletStage>
    );
  // The away-from-screen banners: away-* on the big screen, awayl-* on a learner's screen.
  else if (s.startsWith("away-") || s.startsWith("awayl-")) {
    const kind = s.split("-")[1] as OffScreen;
    body = (
      <div className="fixed inset-0 bg-stage">
        <SlotRenderer content={SLIDES.designed} screen={s.startsWith("away-") ? "host" : "screen1"} />
        <OffScreenBanner kind={kind} learner={s.startsWith("awayl-")} />
      </div>
    );
  }
  else if (s === "roomonly")
    body = (
      <Centre>
        <div className="text-6xl mb-4">👀</div>
        <h1 className="text-3xl font-extrabold text-glow">Your tutor is running this one at the front</h1>
      </Centre>
    );
  // Questions get a pretend session so answering can be tried here (lib/tablet.ts accepts the "demo" secret).
  else body = <TabletStage><SlotRenderer content={SLIDES[s]} screen="screen1" sessionId={["round", "mc", "tf", "mclong", "tflong"].includes(s) ? "demo" : undefined} /></TabletStage>;

  return <TabletContext.Provider value={tablet}>{body}</TabletContext.Provider>;
}
