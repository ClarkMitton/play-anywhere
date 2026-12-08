import { test } from "node:test";
import assert from "node:assert/strict";
import { piecePages, printableProblems, splitIcon, splitLevel } from "./printKit";

test("an emoji and its words are split, including joined emoji", () => {
  assert.deepEqual(splitIcon("💡 Light on your face"), { icon: "💡", text: "Light on your face" });
  assert.deepEqual(splitIcon("👩‍🍳 You are the chef"), { icon: "👩‍🍳", text: "You are the chef" });
  assert.deepEqual(splitIcon("No icon here"), { icon: "", text: "No icon here" });
});

test("challenge ladder levels are read from the words", () => {
  assert.equal(splitLevel("🥉 Bronze: 3/8 + 1/4").level?.[0], "bronze");
  assert.equal(splitLevel("Gold 2: 1/3 + 1 3/5").text, "1/3 + 1 3/5");
  assert.equal(splitLevel("Boss: 3 1/4 - 1 5/6").level?.[3], "BOSS");
  assert.equal(splitLevel("Just a question").level, null);
});

test("each piece draws real pages", () => {
  const nine = piecePages(
    {
      piece: "big cards (9)",
      title: "Rank",
      per: "pair",
      items: Array.from({ length: 9 }, (_, i) => `💡 Card ${i}`),
    },
    0,
  );
  assert.equal(nine.length, 1);
  assert.equal((nine[0].match(/class="c /g) ?? []).length, 9);
  const sort = piecePages(
    {
      piece: "small cards with headings (18)",
      title: "Sort",
      items: ["# FUEL", "# HEAT", "📰 Paper", "🔥 Hob"],
    },
    1,
  )[0];
  assert.equal((sort.match(/c head/g) ?? []).length, 2);
  const strips = piecePages(
    { piece: "strips with a trap", title: "Order", items: ["One", "Two", "Three", "Nope (bin)"] },
    2,
  )[0];
  assert.match(strips, /bin 1/);
  assert.doesNotMatch(strips, /\(bin\)/);
  const sheet = piecePages(
    {
      piece: "worksheet",
      title: "Fractions",
      items: ["Example: 1/4 + 1/4 = 2/4 = 1/2", "Bronze: 1/3 + 1/3", "Gold: 2 1/4 - 1 2/3"],
    },
    0,
  )[0];
  assert.match(sheet, /Worked example/);
  assert.equal((sheet.match(/class="ws"/g) ?? []).length, 2);
});

test("a piece with too few items is flagged", () => {
  assert.equal(
    printableProblems({ piece: "challenge ladder", title: "Ladder", items: ["a", "b", "c", "d"] })
      .length,
    1,
  );
  assert.equal(
    printableProblems({ piece: "big cards (9)", items: Array.from({ length: 9 }, () => "x") })
      .length,
    0,
  );
});

test("a fake card is printed without its marker, and an Entry 1 role card shows the lines to say", () => {
  const cards = piecePages(
    { piece: "cards (12)", title: "Fact or fake?", items: Array.from({ length: 12 }, (_, i) => (i === 3 ? "🧸 A soft toy keeps a baby safe. (fake)" : `💡 Fact ${i + 1}`)) },
    0,
  ).join("");
  assert.ok(cards.includes("A soft toy keeps a baby safe."));
  assert.ok(!cards.includes("(fake)"));
  const roles = piecePages(
    { piece: "role cards", title: "Phone call", items: ["📞 Amina, caller: wants Tuesday. Secret: none. Say: I'd like an appointment, please.", "💻 Sam, receptionist: Tuesday is full. Secret: only Wednesday is free."] },
    1,
  ).join("");
  assert.ok(roles.includes("<b>Say:</b> I&#39;d like an appointment, please.") || roles.includes("<b>Say:</b> I'd like an appointment, please."), roles.slice(0, 600));
  assert.ok(!roles.includes(">none"));
  assert.ok(roles.includes("only Wednesday is free."));
});
