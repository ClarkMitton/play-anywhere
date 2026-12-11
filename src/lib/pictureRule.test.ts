import { describe, test as it } from "node:test";
import assert from "node:assert/strict";
import { chosenStepScreens, illustrateFirst, illustrateMissed, isIllustration, pictureWay, sensitiveTopic, topUpIllustrations, type StepScreens } from "./pictureRule";

const expect = (v: unknown) => ({
  toBe: (w: unknown) => assert.equal(v, w),
  toEqual: (w: unknown) => assert.deepEqual(v, w),
  toBeUndefined: () => assert.equal(v, undefined),
  toContain: (w: string) => assert.ok(String(v).includes(w), `${String(v)} should contain ${w}`),
});
const slide = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({ type: "designed_slide", layout: "split", title: "", ...extra });
const at = (step: string, screen: Record<string, unknown>, more: Partial<StepScreens> = {}): StepScreens => ({
  step,
  side: "host",
  slot: { host: screen, screen1: slide(), screen2: slide() },
  screen,
  ...more,
});

describe("pictureWay", () => {
  it("keeps a photo for the cover, the aims slide and things looked at closely", () => {
    expect(pictureWay(at("L1", slide({ layout: "cover" })))).toBe("photo");
    expect(pictureWay(at("L2", slide()))).toBe("photo");
    expect(pictureWay(at("A1", { type: "whiteboard" }))).toBe("photo");
    expect(pictureWay(at("A2", { type: "match_sort", mode: "label" }))).toBe("photo");
    expect(pictureWay(at("E1", slide(), { activity: "real_case" }))).toBe("photo");
  });
  it("gives activity slides, talk and paper steps an illustration", () => {
    expect(pictureWay(at("D4", slide()))).toBe("illustration");
    expect(pictureWay(at("E2", slide(), { kind: "talk" }))).toBe("illustration");
    expect(pictureWay(at("A1", slide(), { kind: "paper", activity: "card_sort" }))).toBe("illustration");
  });
  it("gives every slide of a sensitive topic an illustration, but keeps the cover a photo", () => {
    expect(pictureWay(at("E3", slide()), { sensitive: true })).toBe("illustration");
    expect(pictureWay(at("L2", slide()), { sensitive: true })).toBe("illustration");
    expect(pictureWay(at("L1", slide({ layout: "cover" })), { sensitive: true })).toBe("photo");
    // A real case about neglect never shows a stock photo of a real child.
    expect(pictureWay(at("L1", slide(), { activity: "real_case" }), { sensitive: true })).toBe("illustration");
    expect(pictureWay(at("A1", { type: "whiteboard" }), { sensitive: true })).toBe("photo");
  });
  it("tries a photo first for other topic slides", () => {
    expect(pictureWay(at("E3", slide()))).toBe("photo_then_illustration");
  });
});

describe("sensitiveTopic", () => {
  it("knows safeguarding and health but not health and safety", () => {
    expect(sensitiveTopic("Safeguarding in college")).toBe(true);
    expect(sensitiveTopic("Mental health first steps")).toBe(true);
    expect(sensitiveTopic("Health and safety at work")).toBe(false);
    expect(sensitiveTopic("Fire safety at work")).toBe(false);
  });
});

describe("illustrateFirst and illustrateMissed", () => {
  it("illustrates an activity slide without a photo search", () => {
    const c = slide({ image_search: "students talking in pairs", image_frame: "wide" });
    const log = illustrateFirst([at("E2", c, { kind: "talk" })]);
    expect(isIllustration(c.image_url)).toBe(true);
    expect(c.image_search).toBe("students talking in pairs");
    expect(log[0].status).toBe("illustrated");
  });
  it("marks an activity slide missed when no illustration fits, so it is not searched", () => {
    const c = slide({ image_search: "french revolution guillotine" });
    const log = illustrateFirst([at("D4", c)]);
    expect(c.image_url).toBeUndefined();
    expect(c.photo_missed).toBe(true);
    expect(log[0].status).toBe("missed");
  });
  it("leaves photo slides to the photo search", () => {
    const c = slide({ image_search: "hair salon client" });
    expect(illustrateFirst([at("E3", c)])).toEqual([]);
    expect(c.image_url).toBeUndefined();
  });
  it("illustrates a topic slide whose photo was not found, and a cover only as a last resort", () => {
    const topic = slide({ image_search: "hair salon client", photo_missed: true });
    const cover = slide({ layout: "cover", image_search: "kitchen chef cooking", photo_missed: true });
    const look = { type: "whiteboard", image_search: "kitchen chef cooking", photo_missed: true };
    const log = illustrateMissed([at("E3", topic), at("L1", cover), at("A1", look)]);
    expect(isIllustration(topic.image_url)).toBe(true);
    expect(topic.photo_missed).toBeUndefined();
    expect(isIllustration(cover.image_url)).toBe(true);
    expect(log.find((e) => e.note.startsWith("L1"))?.note).toContain("cover");
    expect((look as Record<string, unknown>).image_url).toBeUndefined();
  });
  it("uses the big-screen size on the host and the learner size elsewhere", () => {
    const host = slide({ image_search: "students talking in pairs", image_frame: "wide" });
    const side = slide({ image_search: "students talking in pairs", image_frame: "wide" });
    illustrateFirst([at("E2", host, { kind: "talk" }), at("E2", side, { kind: "talk", side: "screen1" })]);
    expect(String(host.image_url)).toContain("-host.jpg");
    expect(String(side.image_url)).toContain("-learner.jpg");
  });
});

describe("chosenStepScreens", () => {
  it("returns the chosen swap's screens as the same objects", () => {
    const own = slide({ image_search: "a" });
    const swap = slide({ image_search: "b" });
    const data = { slots: [{ step: "A1", activity: "x", host: own, screen1: slide(), screen2: slide(), alternatives: [{ activity: "y", kind: "talk", host: swap, screen1: slide(), screen2: slide() }] }] };
    const got = chosenStepScreens(data, { A1: 1 });
    expect(got[0].screen).toBe(swap);
    expect(got[0].activity).toBe("y");
    expect(got[0].kind).toBe("talk");
  });
});

describe("topUpIllustrations", () => {
  it("adds illustrations to talk and paper slides until there are enough pictures, never twice the same", () => {
    const aims = slide({ title: "By the end you can", image_url: "https://x/photo.jpg" });
    const talk = slide({ layout: "question", title: "Talk to your partner about the client" });
    const paper = slide({ layout: "steps", title: "Sort the cards in your group", points: ["a", "b"] });
    const talk2 = slide({ layout: "question", title: "Discuss with your partner" });
    const long = slide({ layout: "steps", title: "Talk it through in pairs", points: ["a", "b", "c", "d", "e"] });
    const log = topUpIllustrations(
      [at("L2", aims), at("E2", talk, { kind: "talk" }), at("A1", paper, { kind: "paper" }), at("A3", talk2, { kind: "talk" }), at("D2", long, { kind: "talk" })],
      3,
    );
    expect(log.length).toBe(2);
    expect(isIllustration(talk.image_url)).toBe(true);
    expect(isIllustration(paper.image_url)).toBe(true);
    expect(paper.layout).toBe("split");
    expect(talk2.image_url).toBeUndefined();
    expect(long.image_url).toBeUndefined();
    expect(talk.image_url === paper.image_url).toBe(false);
  });
  it("does nothing when there are already enough", () => {
    expect(topUpIllustrations([at("L2", slide({ image_url: "https://x/a.jpg" }))], 1).length).toBe(0);
  });
});
