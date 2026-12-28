import test from "node:test";
import assert from "node:assert/strict";
import { portraitPalette, registerDancerDodge } from "../scripts/hardwipe-dancer-dodge.js";
import { registerCardTools } from "../scripts/hardwipe-card-tools.js";
import { TurnTracker, generalMoveOf } from "../scripts/hardwipe-turn.js";

const feat = { type: "feat", name: "Footwork", system: { type: { value: "dancerDodge" } } };
const actor = { name: "Dancer", img: "one.webp" };

test("portrait accents ignore transparency and neutrals, with a fallback for grayscale", () => {
  assert.equal(portraitPalette([0,255,0,0, 150,150,150,255]), null);
  assert.deepEqual(portraitPalette([255,0,0,255, 255,0,0,255, 0,0,255,255, 0,255,0,5]),
    ["hsl(0 95% 74%)", "hsl(240 90% 60%)"]);
});

test("feature registration, usage snapshots and protected chat", t => {
  const hooks = {};
  globalThis.Hooks = { on: (key, fn) => hooks[key] = fn, once: (key, fn) => hooks[key] = fn };
  globalThis.CONFIG = { DND5E: { featureTypes: {} } };
  globalThis.game = { i18n: { localize: key => key } };
  registerCardTools();
  registerDancerDodge();
  hooks.setup();
  assert.ok(CONFIG.DND5E.featureTypes.dancerDodge);
  assert.equal(generalMoveOf({ item: feat }), "dodge");
  const snapshot = item => {
    let flags;
    hooks.preCreateChatMessage({ type: "usage", getAssociatedItem: () => item, updateSource: update => flags = update });
    return flags?.["flags.hardwipe-ruleset.dancerDodge"];
  };
  assert.equal(snapshot({ ...feat, type: "weapon", actor }), undefined);
  assert.equal(snapshot({ ...feat, name: "Dodge", system: {}, actor }), undefined);
  t.mock.method(Math, "random", () => 0);
  const first = snapshot({ ...feat, actor });
  Math.random.mock.mockImplementation(() => 0.99);
  const next = snapshot({ ...feat, actor: { ...actor, img: "two.webp" } });
  assert.deepEqual(first, { name: "Dancer", portrait: "one.webp", style: 0 });
  assert.deepEqual(next, { name: "Dancer", portrait: "two.webp", style: 2 });
  hooks.renderChatMessageHTML({ isContentVisible: false, flags: { "hardwipe-ruleset": { dancerDodge: first } } }, null);
});

test("Turn panel only posts on a paid Dodge with the feature, never on undo", async () => {
  globalThis.CONFIG = { statusEffects: [{ id: "dodging" }] };
  globalThis.game = { i18n: { localize: key => key, format: key => key } };
  globalThis.foundry = {};
  globalThis.ui = { notifications: { warn() {} } };
  const posted = [];
  globalThis.ChatMessage = { implementation: { getSpeaker: () => ({}), create: msg => posted.push(msg) } };
  const now = { combat: "c", round: 1, turn: 0, own: 0, isTurn: true };
  let ledger, spent = false;
  const tracker = {
    now: () => now, ledger: () => ledger, toggle() {},
    economy: () => ({ economy: { action: { spent }, bonus: { spent } }, own: { moves: ledger?.moves ?? {} } })
  };
  const pc = { ...actor, items: [feat], statuses: new Set(),
    update: patch => ledger = Object.values(patch)[0],
    toggleStatusEffect: (status, { active }) => active ? pc.statuses.add(status) : pc.statuses.delete(status) };
  const dodge = () => TurnTracker.general.call(tracker, pc, "dodge");
  await dodge();
  assert.equal(ledger.moves.dodge, "action");
  assert.ok(pc.statuses.has("dodging"));
  assert.equal(posted[0].flags["hardwipe-ruleset"].dancerDodge.portrait, actor.img);
  await dodge();
  assert.ok(!pc.statuses.has("dodging"));
  spent = true;
  await dodge();
  spent = false;
  pc.items = [];
  await dodge();
  assert.equal(posted.length, 1);
});
