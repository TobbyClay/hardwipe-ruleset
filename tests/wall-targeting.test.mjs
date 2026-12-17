import test from "node:test";
import assert from "node:assert/strict";
import { supportsWallAttack, wallAttackRange } from "../scripts/hardwipe-wall-targeting.js";

const attack = (itemType, actionType, overrides = {}) => ({ attack: {}, actionType, item: { type: itemType }, target: { template: {}, affects: {} }, ...overrides });

test("weapon and spell attacks can target a wall; area, self and other items cannot", () => {
  for (const [type, action] of [["weapon", "mwak"], ["weapon", "rwak"], ["spell", "msak"], ["spell", "rsak"]]) {
    assert.equal(supportsWallAttack(attack(type, action)), true, `${type} ${action}`);
  }
  assert.equal(supportsWallAttack(attack("spell", "rsak", { target: { template: { type: "sphere" }, affects: {} } })), false);
  assert.equal(supportsWallAttack(attack("spell", "rsak", { target: { template: {}, affects: { type: "self" } } })), false);
  assert.equal(supportsWallAttack(attack("spell", "rsak", { attack: null })), false);
  assert.equal(supportsWallAttack(attack("weapon", "rsak")), false);
  assert.equal(supportsWallAttack(attack("feat", "rwak")), false);
  assert.equal(supportsWallAttack(null), false);
});

test("spell ranges: feet and metres, touch is 5 ft, any is unlimited, self and special have none", () => {
  assert.deepEqual(wallAttackRange({ value: 120, units: "ft" }, "rsak"), { normal: 120, long: 0 });
  assert.ok(Math.abs(wallAttackRange({ value: 36, units: "m" }, "rsak").normal - 36 / 0.3048) < 1e-9);
  assert.deepEqual(wallAttackRange({ units: "touch" }, "msak"), { normal: 5, long: 0 });
  assert.deepEqual(wallAttackRange({ units: "any" }, "rsak"), { normal: Infinity, long: 0 });
  assert.throws(() => wallAttackRange({ units: "self" }, "rsak"), /needs a distance/);
  assert.throws(() => wallAttackRange({ units: "spec" }, "rsak"), /needs a distance/);
  assert.throws(() => wallAttackRange({ value: null, units: "ft" }, "rsak"), /needs a distance/);
});

test("weapon ranges keep reach and long range as before", () => {
  assert.deepEqual(wallAttackRange({ value: 5, units: "ft" }, "mwak"), { normal: 5, long: 0 });
  assert.deepEqual(wallAttackRange({ reach: 10, value: 5, units: "ft", long: 60 }, "mwak"), { normal: 10, long: 0 });
  assert.deepEqual(wallAttackRange({ units: "ft" }, "mwak"), { normal: 5, long: 0 });
  assert.deepEqual(wallAttackRange({ value: 80, long: 320, units: "ft" }, "rwak"), { normal: 80, long: 320 });
  assert.deepEqual(wallAttackRange({ value: "@prof * 10", units: "ft" }, "rsak", () => 30), { normal: 30, long: 0 });
});
