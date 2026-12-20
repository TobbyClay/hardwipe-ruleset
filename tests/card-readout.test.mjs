import test from "node:test";
import { readFileSync } from "node:fs";
import { registerCardTools } from "../scripts/hardwipe-card-tools.js";
import { attackStripHTML, unreviewedAttackView } from "../scripts/hardwipe-attacks.js";
import { descriptionSource, outcomeWindow, saveState, weaponSaveStripHTML } from "../scripts/hardwipe-attack-cards.js";
import assert from "node:assert/strict";
import { dieIconHTML, impactDuration, showImpact, itemDistance, waitingOnCard, compactReadout } from "../scripts/card-readout.js";

test("the item supplies the range pair unless the activity overrides it", () => {
  const item = { system: { range: { value: 45, long: 135, units: "ft" } } };
  assert.equal(itemDistance("ranged", item), "45/135 ft");
  assert.equal(itemDistance("ranged", item, { range: { override: true, value: "10", long: 0, units: "m" } }), "10 m");
  assert.equal(itemDistance("ranged", item, { range: { override: true, units: "self" }, labels: { range: "Self" } }), "Self");
  assert.equal(itemDistance("ranged", null), "—");
});

test("reach respects the implant activity without borrowing thrown distance", () => {
  const item = { system: { range: { value: 20, long: 60, reach: 10 } } };
  assert.equal(itemDistance("melee", item), "Reach 10 ft");
  assert.equal(itemDistance("melee", item, { range: { override: true, value: 5, units: "ft" } }), "Reach 5 ft");
});

test("a pending GM decision or saving throw stays open", () => {
  const message = (pending, selector) => ({
    classList: { contains: key => pending && key === "hardwipe-review-pending" },
    querySelector: keys => selector && keys.includes(selector)
  });
  assert.equal(waitingOnCard(message(true)), true);
  assert.equal(waitingOnCard(message(false, ".hardwipe-save-row.is-pending")), true);
  assert.equal(waitingOnCard(message(false)), false);
  assert.equal(waitingOnCard(message(false, ".hardwipe-review-card:not(.is-resolved)")), true);
  assert.equal(waitingOnCard(message(false), { attackReview: { status: "pending" } }), true);
  assert.equal(waitingOnCard(message(false), { attackReview: { status: "resolved" } }), false);
  assert.equal(waitingOnCard(message(false), { attackReviewGM: { decision: null } }), true);
  assert.equal(waitingOnCard(message(false), { attackReviewGM: { decision: ["miss"] } }), false);
});

test("the recap keeps the modified total separate from the natural d20", () => {
  const result = [];
  const content = {
    dataset: { hwImpact: "hit" },
    querySelector: selector => {
      if (selector.includes(".hardwipe-item-title")) return { textContent: "Driver" };
      if (selector.includes(".rsr-multiroll")) return {
        textContent: "1110", querySelector: key => key === ".rsm-modified-total" && { textContent: "11" }
      };
      return null;
    },
    querySelectorAll: selector => selector.includes(".hardwipe-damage-box") ? [{ textContent: "10", closest: () => null }] : [],
    prepend() {}
  };
  const root = {
    ownerDocument: { createElement: () => ({ append: node => result.push(node.textContent) }) },
    classList: { add() {}, remove() {}, contains: () => false }, dataset: {},
    querySelector: key => key === ".message-content" ? content : null
  };
  compactReadout(root, true, "Open card");
  assert.deepEqual(result, ["Driver", "ATK 11   DMG 10"]);
  assert.equal(content.dataset.hwImpact, undefined);
});

test("the attack strip preserves the descriptor and distance across rulings without inventing a hit", t => {
  const lang = JSON.parse(readFileSync(new URL("../lang/en.json", import.meta.url), "utf8"));
  const original = { game: globalThis.game, foundry: globalThis.foundry };
  t.after(() => Object.assign(globalThis, original));
  globalThis.game = { i18n: { localize: key => lang[key] } };
  globalThis.foundry = { utils: { escapeHTML: value => value.replaceAll("<", "&lt;") } };
  const render = (tone, verdict) => attackStripHTML({ kind: "ranged", tone, verdict }, "45/135 ft");
  for (const tone of ["attack", "pending", "hit", "miss", "critical", "mixed", "fumble"]) {
    const strip = render(tone);
    assert.match(strip, /Ranged attack/);
    assert.ok(strip.includes("45/135 ft"));
    assert.ok(strip.includes("is-" + tone));
  }
  assert.doesNotMatch(render("attack"), /<b|Hit|Miss/);
  assert.match(render("pending"), /Awaiting GM/);
  assert.match(render("hit", "Confirmed hit"), /Confirmed hit/);
  assert.match(render("critical"), /Critical hit/);
  assert.match(attackStripHTML({ kind: "melee", tone: "hit" }, "Reach 5 ft"), /Melee attack[\s\S]*Reach 5 ft/);
  assert.match(attackStripHTML({ kind: "cyber", tone: "attack" }), /Cyber attack/);
  assert.doesNotMatch(attackStripHTML({ kind: "<img", tone: "<img" }, "<img"), /<img/);
});


test("attack effects play once for the current public result, including a slow GM decision", () => {
  const card = { timestamp: 1000 };
  assert.equal(outcomeWindow(card, "pending", 1000), 0);
  assert.equal(outcomeWindow(card, "critical", 91000), 740);
  assert.equal(outcomeWindow(card, "critical", 91600), 140);
  assert.equal(outcomeWindow(card, "critical", 92000), 0);
  assert.equal(outcomeWindow(card, "critical", 190000), 0);
  assert.equal(outcomeWindow(card, "fumble", 191000), 660);
  assert.equal(outcomeWindow(card, "fumble", 192000), 0);
  assert.equal(outcomeWindow({ timestamp: 1000 }, "hit", 80000), 0);
  assert.equal(outcomeWindow({ timestamp: 1000 }, "miss", 1001), 400);
  for (const tone of ["attack", "pending", "mixed", null]) assert.equal(impactDuration(tone), 0);
});

test("changing results clears old effects and reduced motion leaves only static styling", t => {
  const saved = globalThis.matchMedia;
  t.after(() => { if (saved) globalThis.matchMedia = saved; else delete globalThis.matchMedia; });
  const content = { dataset: {}, style: { setProperty(name, value) { this[name] = value; } } };
  showImpact(content, "critical", 340);
  assert.equal(content.dataset.hwImpact, "critical");
  assert.equal(content.style["--hw-impact-delay"], "-400ms");
  showImpact(content, "pending");
  assert.equal(content.dataset.hwImpact, undefined);
  showImpact(content, "hit");
  assert.equal(content.dataset.hwImpact, "hit");
  globalThis.matchMedia = () => ({ matches: true });
  showImpact(content, "fumble");
  assert.equal(content.dataset.hwImpact, undefined);
});


test("dice show their shape, value and discarded or natural state without interpolating arbitrary markup", () => {
  for (const sides of [4, 6, 8, 10, 12, 20, 100]) {
    const die = dieIconHTML(sides, 3);
    assert.ok(die.includes("d" + sides + " · 3"));
    assert.match(die, /<svg[\s\S]*<path[\s\S]*<span>3<\/span>/);
  }
  assert.match(dieIconHTML(20, 20), /is-max/);
  assert.match(dieIconHTML(20, 1), /is-min/);
  assert.match(dieIconHTML(20, 20, true), /is-dropped/);
  assert.doesNotMatch(dieIconHTML(20, 20, true), /is-max/);
  assert.equal(dieIconHTML(6, "<img>"), "");
  assert.equal(dieIconHTML('"><img>', 5), "");
});

test("inline weapon save dice come only from the latest visible roll linked to that target", t => {
  const saved = globalThis.game;
  t.after(() => { if (saved) globalThis.game = saved; else delete globalThis.game; });
  const uuid = "Scene.s.Token.t";
  const card = { id: "item", isContentVisible: true, flags: {
    "hardwipe-ruleset": { saves: { ability: "dex", dc: 14, targets: [
      { uuid, name: "Tess", total: 900, visibleRoll: { total: 900 } }, { uuid: "Scene.s.Token.n", name: "Nico" }
    ] } }
  }, getAssociatedActivity: () => ({ save: {}, damage: { onSave: "half" } }) };
  const roll = { total: 18, terms: [{ faces: 20 }] };
  const answer = { type: "save", speaker: { token: "t", scene: "s" },
    flags: { dnd5e: { originatingMessage: card.id } }, isContentVisible: true, rolls: [roll] };
  const contents = [card, answer, { ...answer, flags: { dnd5e: { originatingMessage: "other" } }, rolls: [{ total: 20 }] }];
  globalThis.game = { messages: { contents } };
  let result = saveState(card, null);
  assert.equal(result.targets[0].visibleRoll, roll);
  assert.equal(result.targets[0].status, "saved");
  assert.equal(result.targets[0].total, 18);
  assert.equal(result.half, true);
  assert.deepEqual(result.pending.map(entry => entry.name), ["Nico"]);
  contents.push({ ...answer, isContentVisible: false, rolls: [{ total: 5, terms: [{ faces: 20 }] }] });
  card.flags["midi-qol"] = { failedSaveUuids: [uuid] };
  result = saveState(card, null);
  assert.equal(result.targets[0].status, "failed");
  assert.equal(result.targets[0].visibleRoll, undefined);
  assert.equal(result.targets[0].total, undefined);
  assert.equal(saveState({ ...card, isContentVisible: false }, null), null);
});


test("a weapon save keeps the melee or ranged frame and shows only the visible challenge", t => {
  const lang = JSON.parse(readFileSync(new URL("../lang/en.json", import.meta.url), "utf8"));
  const original = { game: globalThis.game, foundry: globalThis.foundry, CONFIG: globalThis.CONFIG };
  t.after(() => Object.assign(globalThis, original));
  globalThis.game = { user: { isGM: false }, i18n: {
    localize: key => lang[key], format: (key, { dc }) => lang[key].replace("{dc}", dc)
  } };
  globalThis.CONFIG = { DND5E: { abilities: { dex: { abbreviation: "dex" } } } };
  globalThis.foundry = { utils: { escapeHTML: value => value.replaceAll("<", "&lt;") } };
  const activity = { save: { ability: new Set(["dex"]), dc: { value: 14 } } };
  const hidden = { shouldDisplayChallenge: false };
  const strip = weaponSaveStripHTML({}, activity, null, false);
  assert.match(strip, /hw-attack-strip is-save[\s\S]*is-ranged">Saving throw[\s\S]*DEX[\s\S]*DC 14/);
  assert.doesNotMatch(strip, /Ranged attack|Hit|Miss|Awaiting GM/);
  const state = { ability: "con", dc: 16 };
  const player = weaponSaveStripHTML(hidden, activity, state, true);
  assert.match(player, /is-melee">Saving throw[\s\S]*CON/);
  assert.doesNotMatch(player, /DC |<b>|14|16/);
  globalThis.game.user.isGM = true;
  assert.match(weaponSaveStripHTML(hidden, activity, state, true), /CON[\s\S]*DC 16/);
  assert.doesNotMatch(weaponSaveStripHTML({}, {}, null, false), /undefined|DC |NaN/);
});

test("an attack uses its own reminder or the chat field, including when enriched", t => {
  const before = globalThis.game;
  t.after(() => { globalThis.game = before; });
  globalThis.game = { user: { isGM: true } };
  const item = { actor: { testUserPermission: () => false }, system: { description: { value: "Full rules", chat: "Public" } } };
  const attack = { type: "attack", description: { value: "On hit" } };
  assert.equal(descriptionSource(item, attack), "On hit");
  assert.equal(descriptionSource(item, { type: "attack" }), "Public");
  assert.equal(descriptionSource(item, { type: "utility" }), "Full rules");
  globalThis.game.user.isGM = false;
  assert.equal(descriptionSource(item, attack), "Public");
  item.system.description.chat = "";
  assert.equal(descriptionSource(item, attack), "");
  globalThis.game.user.isGM = true;
  assert.equal(descriptionSource(item, { type: "attack" }), "");
});

test("the first visible attack update withholds provisional hits, misses and crits until review", t => {
  const original = { game: globalThis.game, foundry: globalThis.foundry };
  t.after(() => Object.assign(globalThis, original));
  let enabled = true;
  globalThis.game = { settings: { get: () => enabled }, i18n: { localize: k => k } };
  globalThis.foundry = { utils: { fromUuidSync: () => ({ actor: {} }) } };
  const target = { uuid: "Scene.x.Token.y" };
  const midi = { d20AttackRoll: 20, targets: [target], isCritical: true, hitTargetUuids: [target.uuid] };
  const message = { flags: { "midi-qol": midi } };
  const view = () => unreviewedAttackView(message, { type: "attack", attack: {} });
  assert.equal(view().pending, true);
  assert.equal(view().tone, "pending");
  assert.deepEqual(view().targets, []);
  enabled = false;
  assert.equal(view().tone, "critical");
  enabled = true;
  midi.hitTargetUuids = [];
  midi.isCritical = false;
  assert.equal(view().tone, "pending");
  midi.targets = [];
  assert.equal(view().tone, "attack");
  assert.equal(view().pending, false);
});

test("new rolls follow the pinned log without waiting for artwork or pulling a reader out of history", t => {
  const original = { Hooks: globalThis.Hooks, ui: globalThis.ui, ResizeObserver: globalThis.ResizeObserver };
  t.after(() => Object.assign(globalThis, original));
  const hooks = {}, frames = [], calls = [];
  globalThis.Hooks = { on: (event, fn) => { hooks[event] = fn; }, once: () => {} };
  globalThis.ResizeObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(target) { frames.push(() => this.callback([{ target }])); }
    unobserve(target) { assert.equal(target, element); }
  };
  const element = { querySelector: () => null, isConnected: true, parentElement: { matches: s => s === ".chat-log" } };
  const chat = { isAtBottom: true, element: { contains: el => el === element }, scrollBottom: opts => calls.push(opts) };
  globalThis.ui = { chat };
  registerCardTools();
  const roll = { isRoll: true };
  hooks.renderChatMessageHTML(roll, element);
  assert.equal(frames.length, 0);
  hooks.createChatMessage(roll);
  hooks.renderChatMessageHTML(roll, element);
  frames.shift()();
  assert.deepEqual(calls, [undefined]);
  hooks.renderChatMessageHTML(roll, element);
  chat.isAtBottom = false;
  frames.shift()();
  hooks.renderChatMessageHTML(roll, element);
  assert.equal(frames.length, 0);
  chat.isAtBottom = true;
  element.nextElementSibling = {};
  hooks.renderChatMessageHTML(roll, element);
  frames.shift()();
  assert.equal(calls.length, 1);
});
