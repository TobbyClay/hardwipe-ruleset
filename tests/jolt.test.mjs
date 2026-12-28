import test from "node:test";
import assert from "node:assert/strict";
import { JOLT_MS, joltCommand, joltSound, registerJolt } from "../scripts/hardwipe-jolt.js";

test("only /jolt and /jolt me are the command", () => {
  assert.equal(joltCommand("/jolt"), "all");
  assert.equal(joltCommand("<p>/JOLT</p>"), "all");
  assert.equal(joltCommand("  /jolt   me "), "me");
  for (const text of ["/jolt everyone", "/jolted", "jolt", "say /jolt", "", null]) assert.equal(joltCommand(text), null);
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
    remove() { this.gone = true; },
    showPopover() { this.shown = true; }
  });
  globalThis.Hooks = { on: (key, fn) => hooks[key] = fn, once: (key, fn) => hooks[key] = fn };
  globalThis.document = {
    getElementById: () => null,
    createElement: () => { const element = node(); played.push(element); return element; },
    body: { append() {} }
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

test("the GM's command plays here and on the other clients, and stays out of chat", async t => {
  const timeout = globalThis.setTimeout;
  t.after(() => { globalThis.setTimeout = timeout; });
  const { hooks, played, sent } = world({ gm: true });
  registerJolt();
  assert.equal(hooks.chatMessage(null, "hello"), undefined);
  assert.equal(played.length, 0);

  assert.equal(hooks.chatMessage(null, "/jolt me"), false);
  assert.equal(played.length, 1);
  assert.ok(played[0].shown);
  assert.equal(played[0].style["--jolt-time"], `${JOLT_MS}ms`);
  assert.equal(played[0].className, "hardwipe-jolt");
  assert.deepEqual(sent, []);

  assert.equal(hooks.chatMessage(null, "/jolt"), false);
  await game.hardwipe.jolt.play({ users: ["a", "gm"] });
  assert.equal(played.length, 3);
  assert.deepEqual(sent, [["others", "jolt"], ["users", "jolt", ["a"]]]);
});

test("a player can neither send a jolt nor fake one from the GM", async t => {
  const timeout = globalThis.setTimeout;
  t.after(() => { globalThis.setTimeout = timeout; });
  const player = world({ gm: false });
  registerJolt();
  assert.equal(player.hooks.chatMessage(null, "/jolt"), undefined);
  assert.equal(await game.hardwipe.jolt.play(), false);
  player.receive("player");
  assert.equal(player.played.length, 0);
  assert.deepEqual(player.sent, []);
  player.receive("gm");
  assert.equal(player.played.length, 1);
});

function audioFixture() {
  const starts = [], stops = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const connected = new Set();
  const audioNode = extra => ({
    connect(next) { if (next === context.gainNode) connected.add(this); return next; },
    disconnect() { connected.delete(this); },
    start(at) { starts.push(at); },
    stop(at) { stops.push(at); },
    ...extra
  });
  const context = {
    gainNode: {},
    state: "running",
    currentTime: 10,
    sampleRate: 8000,
    createGain: () => audioNode({ gain: param() }),
    createOscillator: () => audioNode({ frequency: param() }),
    createBiquadFilter: () => audioNode({ frequency: param() }),
    createBuffer: (_channels, length) => ({ getChannelData: () => new Float32Array(length) }),
    createBufferSource: () => audioNode({})
  };
  return { context, starts, stops, connected };
}

test("replaying cuts the old reboot audio without letting its timer mute the new one", t => {
  const timeout = globalThis.setTimeout;
  t.after(() => { globalThis.setTimeout = timeout; });
  const { hooks } = world({ gm: true });
  const { context, connected } = audioFixture();
  game.audio = { interface: context };
  const timers = [];
  globalThis.setTimeout = fn => timers.push(fn);
  registerJolt();
  hooks.chatMessage(null, "/jolt me");
  const [first] = connected;
  assert.ok(first);
  hooks.chatMessage(null, "/jolt me");
  assert.ok(!connected.has(first));
  timers[0]();
  assert.equal(connected.size, 1);
  timers[1]();
  assert.equal(connected.size, 0);
});

test("the drone ends before the reboot and all sound stops before the scene returns", () => {
  const { context, starts, stops } = audioFixture();
  const length = joltSound(context, context.gainNode);
  const off = context.currentTime + 0.86 * JOLT_MS / 1000;
  const reboot = context.currentTime + 0.92 * JOLT_MS / 1000;
  assert.ok(stops.includes(off));
  assert.equal(Math.min(...starts.filter(at => at > off)), reboot);
  assert.ok(length < JOLT_MS / 1000);
  assert.ok(Math.max(...stops) - context.currentTime <= length + 1e-9);
});
