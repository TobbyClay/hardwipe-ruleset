import test from "node:test";
import assert from "node:assert/strict";
import { TurnTracker } from "../scripts/hardwipe-turn.js";
import { RollRequestComposer } from "../scripts/hardwipe-requests.js";
import { ARCHIVE, CURRENT, registerRollTracker, setNote } from "../scripts/hardwipe-roll-tracker.js";

test("ordinary posts only age existing waiting rows, while requests and saves can add rows", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const hooks = new Map();
  const refreshed = [];
  const sheet = (name, waiting) => ({
    rendered: true, _hardwipeHasWaiting: waiting, _hardwipeRefreshTurn: () => refreshed.push(name)
  });
  globalThis.Hooks = { on: (name, fn) => hooks.set(name, fn) };
  globalThis.foundry = {
    applications: { instances: [sheet("empty", false), sheet("pending", true)] },
    utils: { hasProperty: () => false, fromUuidSync: () => null }
  };
  t.after(() => { delete globalThis.Hooks; delete globalThis.foundry; TurnTracker._registered = false; });
  TurnTracker.register();
  for (const type of ["base", "check"]) {
    hooks.get("createChatMessage")({ type });
    assert.deepEqual(refreshed.splice(0), ["pending"]);
  }
  for (const message of [
    { type: "request" }, { type: "save" },
    { flags: { "hardwipe-ruleset": { saves: {} } } },
    { flags: { "hardwipe-ruleset": { concentrationCheck: {} } } }
  ]) {
    hooks.get("createChatMessage")(message);
    assert.deepEqual(refreshed.splice(0), ["empty", "pending"]);
  }
  for (const event of ["updateChatMessage", "deleteChatMessage"]) {
    hooks.get(event)({}, {});
    assert.deepEqual(refreshed.splice(0), ["empty", "pending"]);
  }
  const actorUuid = "Actor.tester";
  t.after(() => TurnTracker._sent.delete(actorUuid));
  hooks.get("createChatMessage")({
    flags: { dnd5e: { requestResult: { actorUuid } } },
    isContentVisible: false, flavor: "Investigation", rolls: [{ total: 21 }]
  });
  assert.deepEqual(refreshed, ["empty", "pending"]);
  assert.equal(TurnTracker._sent.get(actorUuid).label, "Investigation");
});

test("queue refreshes coalesce and never redraw a closed or switched composer", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let renders = 0;
  const app = { rendered: true, tab: "queue", render: () => renders++ };
  globalThis.foundry = { applications: { instances: new Map([["hardwipe-roll-request", app]]) } };
  t.after(() => { delete globalThis.foundry; });
  RollRequestComposer.refreshQueue();
  t.mock.timers.tick(100);
  RollRequestComposer.refreshQueue();
  t.mock.timers.tick(100);
  assert.equal(renders, 0);
  t.mock.timers.tick(50);
  assert.equal(renders, 1);
  RollRequestComposer.refreshQueue();
  app.tab = "new";
  t.mock.timers.tick(150);
  app.tab = "queue";
  RollRequestComposer.refreshQueue();
  app.rendered = false;
  t.mock.timers.tick(150);
  assert.equal(renders, 1);
  app.rendered = true;
  RollRequestComposer.refreshQueue();
  app.rendered = false;
  let replacementRenders = 0;
  foundry.applications.instances.set("hardwipe-roll-request", {
    rendered: true, tab: "queue", render: () => replacementRenders++
  });
  t.mock.timers.tick(150);
  assert.equal(replacementRenders, 1);
  assert.equal(renders, 1);
});

test("a batch shares one archive snapshot and preserves the GM's archived records and notes", async t => {
  const hooks = new Map(), writes = [];
  const initial = { id: "old", start: 1, end: 50, records: {}, notes: { existing: "keep" } };
  const settings = { rollTrackerEnabled: true, [ARCHIVE]: { sessions: [initial] } };
  let reads = 0;
  globalThis.Hooks = { on: (name, fn) => hooks.set(name, fn), once() {} };
  globalThis.CONFIG = { Dice: {} };
  globalThis.foundry = { utils: { deepClone: structuredClone } };
  globalThis.game = {
    user: { isGM: true }, users: { activeGM: { isSelf: true } },
    settings: {
      register() {}, registerMenu() {},
      get(scope, key) { if (key === ARCHIVE) reads++; return settings[key]; },
      async set(scope, key, data) { writes.push(key); settings[key] = data; }
    }
  };
  t.after(() => { for (const key of ["Hooks", "CONFIG", "foundry", "game"]) delete globalThis[key]; });
  registerRollTracker({});
  const post = (id, timestamp, total) => hooks.get("createChatMessage")({ id, timestamp, rolls: [{ total }] });
  post("a", 20, 4);
  post("b", 30, 5);
  post("c", 80, 6);
  reads = 0;
  // setNote flushes the pending batch first. An unfiled note needs no archive lookup.
  await setNote("c.roll.0", "new");
  assert.equal(reads, 1);
  assert.deepEqual(initial.records, {});
  const archived = settings[ARCHIVE].sessions[0];
  assert.deepEqual(Object.keys(archived.records), ["a.roll.0", "b.roll.0"]);
  assert.equal(archived.notes.existing, "keep");
  assert.equal(settings[CURRENT].unfiled.notes["c.roll.0"], "new");
  assert.deepEqual(writes, [CURRENT, ARCHIVE, CURRENT]);
  post("a", 80, 8);
  await setNote("a.roll.0", "corrected");
  assert.equal(settings[ARCHIVE].sessions[0].records["a.roll.0"].v, 8);
  assert.equal(settings[ARCHIVE].sessions[0].notes["a.roll.0"], "corrected");
  assert.equal(settings[CURRENT].unfiled.records["a.roll.0"], undefined);
});
