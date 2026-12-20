import test from "node:test";
import assert from "node:assert/strict";
import { finishRollEntrance } from "../scripts/hardwipe-card-tools.js";
import { CoverManager as Cover } from "../scripts/hardwipe-cover.js";
import { RangedAttackManager as Ranged } from "../scripts/hardwipe-ranged.js";

function weapon(t) {
  const scope = "hardwipe-ruleset";
  const writes = [], flags = {};
  const card = {
    id: "test", author: { id: "player" }, getFlag(_scope, key) { return flags[key]; },
    async setFlag() { assert.fail("unsaved document update"); }
  };
  const flow = {
    itemCardId: card.id, unpublishedCard: card, chatCard: card, batchingAttackCard: true,
    actor: { hasPlayerOwner: true }, item: { name: "Test rifle" },
    activity: { actionType: "rwak", attack: {}, item: { type: "weapon" } },
    attackRoll: { options: {}, toJSON: () => ({ total: 12 }) }, hardwipeRangedManualApplied: true,
    hardwipeRangedAdvisory: { manual: true, sources: [{ type: "DIS", name: "Long range" }] },
    async performThrottledUpdate(message, delta, immediate) {
      assert.equal(message.id, card.id);
      assert.ok(!immediate);
      writes.push(delta);
      Object.assign(flags, delta.flags[scope]);
    }
  };
  globalThis.game = { user: card.author, messages: new Map(), settings: { get: () => true },
    i18n: { localize: s => s }, scenes: new Map(), users: { contents: [{ id: "gm", isGM: true }] } };
  globalThis.foundry = { utils: { deepClone: structuredClone } };
  t.after(() => {
    Ranged._attackerAdvisories.delete(card.id);
    delete globalThis.game;
    delete globalThis.foundry;
  });
  return { flow, card, writes, flags };
}

test("ranged modifiers join the roll and clear shots skip cover writes", async t => {
  const { flow, writes, flags } = weapon(t);
  await Ranged._record(flow);
  await Cover._persistAttack(flow);
  assert.deepEqual(flags.rangedAdvisory.sources, [{ type: "DIS", name: "Long range" }]);
  assert.deepEqual(flow.hardwipeCoverImpacts, []);
  assert.equal(writes.length, 1);
  assert.equal(flags.coverAttack, undefined);
});

test("a staged impact keeps its wall snapshot and waits for persisted damage before requesting review", async t => {
  const { flow, card, flags } = weapon(t);
  Cover._records.set(flow, new Map([["target", { wallId: "wall", targetId: "target" }]]));
  await Cover._persistAttack(flow);
  assert.equal(flags.coverAttack.records.length, 1);
  flow.damageRolls = [{ _evaluated: true, total: 6, toJSON: () => ({ total: 6 }) }];
  const live = { ...card, setFlag: async (_scope, key, value) => { flags[key] = value; } };
  const events = [];
  flow.displayDamageRolls = async () => {
    assert.equal(flags.coverAttack.pending, true);
    events.push("publish");
    game.messages.set(card.id, live);
  };
  t.mock.method(Cover, "_wallCard", () => "wall review");
  globalThis.ChatMessage = { create: async data => {
    assert.deepEqual(data.whisper, ["gm"]);
    assert.equal(game.messages.get(card.id), live);
    events.push("review");
    return { id: "wallReview" };
  } };
  t.after(() => { delete globalThis.ChatMessage; });
  await Cover._onDamage(flow);
  assert.deepEqual(events, ["publish", "review"]);
  assert.equal(flags.coverAttack.reviewMessageId, "wallReview");
  assert.deepEqual(flags.coverAttack.damageRolls, [{ total: 6 }]);
});

test("an already publishing attack awaits the live card before adding a modifier", async t => {
  const { flow, card } = weapon(t);
  flow.batchingAttackCard = false;
  let key;
  flow.flushAttackCard = async () => {
    game.messages.set(card.id, { ...card, setFlag: async (_scope, name) => { key = name; } });
  };
  await Ranged._record(flow);
  assert.equal(key, "rangedAdvisory");
});

test("only the roll gap and entrance finish early, preserving exits and other animations", () => {
  const finished = [];
  const animation = (id, a, b) => ({ playState: "running", effect: { getKeyframes: () => [a, b] }, finish: () => finished.push(id) });
  const element = { getAnimations: () => [
    animation("gap", { height: "0px" }, { height: "130px" }),
    animation("in", { opacity: "0", transform: "translateY(-35px)" }, { opacity: "1" }),
    animation("out", { opacity: "1", transform: "translateY(0px)" }, { opacity: "0" }),
    animation("glow", { opacity: "0" }, { opacity: "1" })
  ] };
  finishRollEntrance(element, true);
  finishRollEntrance(element, false);
  assert.deepEqual(finished, ["gap", "in"]);
});
