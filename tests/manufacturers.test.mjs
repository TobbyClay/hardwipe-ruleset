import { test } from "node:test";
import assert from "node:assert/strict";
import { MAKERS, STYLED, brandSlug, cardField, circuitHand, frameOptions, lineFor, makerFrame, makerKey, makerLines, paleHands } from "../scripts/hardwipe-manufacturers.js";
import { LINES, NEW_BRANDS, PALE_HANDS } from "../scripts/hardwipe-maker-lines.js";

test("a maker's name matches its style however it's written", () => {
  assert.equal(brandSlug("Kang Tao"), "kang-tao");
  assert.equal(brandSlug("kang-tao"), "kang-tao");
  assert.equal(brandSlug("  ARASAKA  "), "arasaka");
  assert.equal(brandSlug("Arasaka Corporation"), "arasaka");
  assert.equal(brandSlug("Tsunami Defense Systems"), "tsunami");
  assert.equal(brandSlug("Constitution Arms"), "constitutional");
  assert.equal(brandSlug("Tekhtronika"), "techtronika");
  assert.equal(brandSlug("ТЕХТРОНИКА"), "techtronika");
  assert.equal(brandSlug("Malorian Firearms"), "malorian");
  assert.equal(makerKey("Fabrique Européenne"), "fabriqueeuropeenne");
});

test("only question marks is the unknown maker; anything unstyled or empty gets no style", () => {
  assert.equal(brandSlug("????"), "unknown");
  assert.equal(brandSlug("?"), "unknown");
  assert.equal(brandSlug("Ameritech"), "");
  assert.equal(brandSlug(""), "");
  assert.equal(brandSlug(undefined), "");
  assert.equal(brandSlug("What?"), "");
});

test("twenty-three styles, each reachable from a suggested name", () => {
  assert.equal(STYLED.length, 23);
  const reached = new Set(MAKERS.map(brandSlug).filter(Boolean));
  assert.deepEqual([...reached].sort(), [...STYLED].sort());
  assert.equal(new Set(MAKERS).size, MAKERS.length);
});

test("PALE's circuit hand: fourteen traces from a fourteen-line bus to five fingertips", () => {
  const hand = circuitHand();
  assert.equal(hand.traces.length, 14);
  assert.equal(hand.bus.length, 14);
  assert.equal(hand.tips.length, 5);
  // Every trace leaves the palm, runs left, and ends at the left of where it started.
  for (const points of hand.traces) {
    assert.equal(points.length, 4);
    assert.ok(points[3][0] < points[0][0]);
  }
});

test("the twelve newer makers by their usual names", () => {
  assert.equal(brandSlug("Rostović"), "rostovic");
  assert.equal(brandSlug("Rostovic"), "rostovic");
  assert.equal(brandSlug("Darra Polytechnic"), "darra");
  assert.equal(brandSlug("Nokota Manufacturing"), "nokota");
  assert.equal(brandSlug("Midnight Arms"), "midnight");
  assert.equal(brandSlug("Midnight"), "");
  assert.equal(brandSlug("Sternmeyer Waffenfabrik"), "sternmeyer");
  assert.equal(brandSlug("Federated Arms"), "federated");
  assert.equal(brandSlug("Dai-Lung"), "dai-lung");
  assert.equal(brandSlug("Towa Manufacturing"), "towa");
  assert.equal(brandSlug("Tsukasa"), "tsukasa");
  assert.equal(brandSlug("International Electric Corporation"), "iec");
  assert.equal(brandSlug("Kendachi"), "kendachi");
  assert.equal(brandSlug("Zetatech"), "zetatech");
  assert.equal(Object.keys(NEW_BRANDS).length, 12);
});

test("every styled maker has lines and takes, each key unique and complete", () => {
  const keys = new Set();
  for (const slug of STYLED) {
    const lines = makerLines(slug);
    assert.ok(lines.some(line => line.group === "line"), `${slug} has lines`);
    assert.ok(lines.some(line => line.group === "take"), `${slug} has takes`);
    for (const line of lines) {
      assert.ok(/^[a-z0-9-]+$/.test(line.key), line.key);
      assert.ok(!keys.has(line.key), `${line.key} is unique`);
      keys.add(line.key);
      for (const field of ["label", "mark"]) assert.ok(line[field], `${line.key} has a ${field}`);
      assert.equal(typeof line.emblems, "string");
      assert.equal(typeof line.plate, "string");
      if (line.pale) assert.ok(line.pale === "current" || line.pale === "overrun" || PALE_HANDS[line.pale], line.pale);
    }
  }
  assert.deepEqual(Object.keys(LINES).sort(), [...STYLED].sort());
  assert.equal(keys.size, 196);
});

test("the grouped card list works without a manufacturer and preserves the old per-maker choices", () => {
  globalThis.game = { i18n: { localize: key => key } };
  globalThis.foundry = { utils: { escapeHTML: s => s } };
  const html = cardField({ type: "weapon" }, true);
  assert.equal(html.match(/<optgroup /g).length, STYLED.length);
  const ids = [...html.matchAll(/value="(maker:[^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, 219);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    const frame = makerFrame(id);
    assert.equal(frame.id, id);
    if (frame.line) assert.ok(lineFor(brandSlug(frame.maker), frame.line));
  }
  assert.match(frameOptions("maker:tw-plate", "Arasaka"), /value="maker:tw-plate" selected/);
  assert.match(frameOptions("zt-vol", "Zetatech"), /value="zt-vol" selected/);
  assert.doesNotMatch(frameOptions("zt-vol", "Arasaka"), / selected/);
  assert.equal(makerFrame("maker:constructor"), null);
  assert.equal(cardField({ type: "feat" }, true), "");
});

test("a legacy line only counts for its own maker", () => {
  assert.equal(lineFor("budget-arms", "ba-receipt")?.label, "Till receipt");
  assert.equal(lineFor("budget-arms", " ba-receipt ")?.key, "ba-receipt");
  assert.equal(lineFor("arasaka", "ba-receipt"), null);
  assert.equal(lineFor("budget-arms", ""), null);
  assert.equal(lineFor("budget-arms", undefined), null);
  assert.equal(lineFor("", "ba-receipt"), null);
  assert.deepEqual(makerLines("nobody"), []);
});

test("PALE's lines draw their own hands; overrun adds to the card's", () => {
  assert.equal(paleHands("dormant").length, 1);
  assert.equal(paleHands("chorus").length, 6);
  assert.equal(paleHands("current").length, 7);
  assert.equal(paleHands("overrun").length, 12);
});
