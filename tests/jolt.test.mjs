import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JOLT_MS, playJolt, registerJolt } from "../scripts/hardwipe-jolt.js";

test("the GM pack distinguishes a private preview from the table macro", () => {
  const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
  const pack = read("../module.json").packs.find(p => p.name === "macros");
  assert.equal(pack.type, "Macro");
  assert.equal(pack.ownership.PLAYER, "NONE");
  const preview = read("../packs/_source/macros/jolt-preview.json");
  const everyone = read("../packs/_source/macros/jolt-everyone.json");
  assert.equal(preview.type, "script");
  assert.equal(everyone.type, "script");
  assert.notEqual(preview._id, everyone._id);
  assert.equal(preview.command, "return game.hardwipe.jolt.play({ me: true });");
  assert.equal(everyone.command, "return game.hardwipe.jolt.play();");
});

// The module registers its socket once per page load, so every world below shares these handlers.
const handlers = {};

function world({ gm }) {
  const hooks = {};
  const played = [];
  const sent = [];
  const node = () => ({
    style: { setProperty(name, value) { this[name] = value; } },
    querySelector: () => ({ getContext: () => null }),
    setAttribute() {},
    remove() { this.isConnected = false; },
    showPopover() { this.shown = true; }
  });
  globalThis.Hooks = { on: (key, fn) => hooks[key] = fn, once: (key, fn) => hooks[key] = fn };
  globalThis.document = {
    getElementById: id => played.find(element => element.isConnected && element.id === id),
    createElement: () => { const element = node(); played.push(element); return element; },
    body: { append(element) { element.isConnected = true; } }
  };
  globalThis.setTimeout = () => 0;
  globalThis.game = {
    user: { isGM: gm, id: gm ? "gm" : "player" },
    users: { get: id => ({ isGM: id === "gm" }) },
    i18n: { localize: key => key }
  };
  globalThis.ui = { notifications: { error: message => sent.push(["error", message]) } };
  globalThis.socketlib = {
    registerModule: () => ({
      register: (name, fn) => handlers[name] = fn,
      executeForOthers: async name => sent.push(["others", name]),
      executeForUsers: async (name, users) => sent.push(["users", name, users])
    })
  };
  return { hooks, played, sent, receive: userId => handlers.jolt.call({ socketdata: { userId } }) };
}

test("the GM can preview, broadcast or select recipients without a chat command", async t => {
  const timeout = globalThis.setTimeout;
  t.after(() => { globalThis.setTimeout = timeout; });
  const { hooks, played, sent } = world({ gm: true });
  registerJolt();
  assert.equal(hooks.chatMessage, undefined);
  assert.equal(played.length, 0);

  assert.equal(await game.hardwipe.jolt.play({ me: true }), true);
  assert.equal(played.length, 1);
  assert.ok(played[0].shown);
  assert.equal(played[0].style["--jolt-time"], `${JOLT_MS}ms`);
  assert.equal(played[0].className, "hardwipe-jolt");
  assert.deepEqual(sent, []);

  assert.equal(await game.hardwipe.jolt.play(), true);
  await game.hardwipe.jolt.play({ users: ["a", "gm"] });
  assert.equal(played.length, 3);
  assert.deepEqual(sent, [["others", "jolt"], ["users", "jolt", ["a"]]]);
});

test("a player can neither send a jolt nor fake one from the GM", async t => {
  const timeout = globalThis.setTimeout;
  t.after(() => { globalThis.setTimeout = timeout; });
  const player = world({ gm: false });
  registerJolt();
  assert.equal(await game.hardwipe.jolt.play({ me: true }), false);
  assert.equal(await game.hardwipe.jolt.play(), false);
  player.receive("player");
  assert.equal(player.played.length, 0);
  assert.deepEqual(player.sent, []);
  player.receive("gm");
  assert.equal(player.played.length, 1);
});

function audioFixture(t) {
  const timeout = globalThis.setTimeout;
  t.after(() => { globalThis.setTimeout = timeout; });
  world({ gm: true });
  const sources = [];
  const context = {
    currentTime: 1,
    state: "running",
    gainNode: {},
    createBufferSource() {
      const source = {
        connect(node) { this.output = node; },
        start(when, offset) { this.offset = offset; },
        stop() { this.stopped = true; }
      };
      sources.push(source);
      return source;
    }
  };
  const buffer = { duration: JOLT_MS / 1000 };
  game.audio = { interface: context, create: () => ({ load: async () => ({ buffer }) }) };
  return { context, sources };
}

test("a replay stops the previous sound and uses the Interface mixer", async t => {
  const { sources, context } = audioFixture(t);
  const first = playJolt();
  await Promise.resolve();
  assert.equal(sources[0].output, context.gainNode);
  assert.equal(sources[0].offset, 0);
  playJolt();
  await Promise.resolve();
  assert.equal(first.isConnected, false);
  assert.equal(sources[0].stopped, true);
  assert.equal(sources.length, 2);
  assert.equal(sources[1].offset, 0);
});

test("a late sound load skips stale frames and cannot restart a dismissed impact", async t => {
  const { sources, context } = audioFixture(t);
  playJolt();
  playJolt();
  context.currentTime += 0.6;
  await Promise.resolve();
  assert.equal(sources.length, 1);
  assert.ok(Math.abs(sources[0].offset - 0.6) < 1e-6);
  playJolt();
  context.currentTime += JOLT_MS / 1000 + 1;
  await Promise.resolve();
  assert.equal(sources.length, 1);
});
