import test from "node:test";
import assert from "node:assert/strict";
import { frameCost, registerRollTiming, summarize } from "../scripts/hardwipe-roll-timing.js";

test("frame costs expose timing and package only, without URLs or macro details", () => {
  const stats = frameCost({ startTime: 10, duration: 175, styleAndLayoutStart: 145, scripts: [
    { duration: 8 }, { duration: 81, forcedStyleAndLayoutDuration: 31,
      sourceURL: "https://example.org/modules/slow-addon/secret.js?value=private", sourceFunctionName: "private" }
  ] });
  assert.deepEqual([stats.owner, stats.longest, stats.scripts, stats.forced, stats.layout], ["slow-addon", 81, 89, 31, 40]);
  assert.doesNotMatch(JSON.stringify(stats), /private|secret|example/);
});

test("separates the largest layout flush from the longest script without exposing script paths", () => {
  const stats = frameCost({ startTime: 0, duration: 100, scripts: [
    { duration: 55, sourceURL: "/scripts/foundry.mjs", forcedStyleAndLayoutDuration: 2 },
    { duration: 40, sourceURL: "/modules/layout-test/private.js", forcedStyleAndLayoutDuration: 38 }
  ] });
  assert.deepEqual([stats.owner, stats.flushOwner, stats.longestFlush, stats.forced], ["core", "layout-test", 38, 40]);
  assert.doesNotMatch(JSON.stringify(stats), /private/);
  assert.equal(frameCost({ startTime: 0, duration: 60 }).flushOwner, null);
});

test("timing uses nearest-rank p95, includes stalls and preserves sample order", () => {
  assert.equal(summarize([]), null);
  assert.deepEqual(summarize([400, 100]), { n: 2, median: 250, p95: 400, max: 400 });
  const samples = [1600, ...Array.from({ length: 19 }, (_, i) => 100 + i)];
  assert.deepEqual(summarize(samples), { n: 20, median: 109.5, p95: 118, max: 1600 });
  assert.equal(samples[0], 1600);
});

test("diagnostics are opt-in, never post to chat, and restrict the report to the GM", t => {
  const commands = {};
  let notices = 0;
  globalThis.Hooks = { once(name, fn) { assert.equal(name, "ready"); fn(); } };
  globalThis.ui = { chat: { constructor: { CHAT_COMMANDS: commands } }, notifications: { info() { notices++; } } };
  globalThis.game = { user: { isGM: false } };
  t.after(() => { delete globalThis.Hooks; delete globalThis.ui; delete globalThis.game; });
  registerRollTiming();
  assert.equal(notices, 0);
  const { fn, rgx } = commands.hwperf;
  assert.equal(rgx.test("/r 1d6"), false);
  assert.equal(rgx.test("/hwperf start extra"), false);
  for (const cmd of ["/hwperf report", "/hwperf stop"]) assert.equal(fn("hwperf", cmd.match(rgx)), false);
  assert.equal(notices, 1);
});
