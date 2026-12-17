import test from "node:test";
import assert from "node:assert/strict";
import { areaWallDamageMultiplier, areaWallRemainders, areaWallSections, assessAreaWallDamage, exposedAreaWallSections, isPhysicalAreaWall } from "../scripts/hardwipe-area-wall-geometry.js";

const rectangle = (left, top, right, bottom, hole = false) => ({ points: [left, top, right, top, right, bottom, left, bottom], hole });
const region = (overrides = {}) => ({ origin: { x: 0, y: 0 }, damageMultiplier: 0.5, sourcePolygons: [rectangle(-100, -100, 500, 500)], ...overrides });
const wall = (id, c, overrides = {}) => ({ id, c, move: 1, sight: 1, flags: {}, ...overrides });
const expose = (walls, regions = [region()], overrides = {}) => exposedAreaWallSections({ walls, regions, sectionPixels: 100, ...overrides });

test("disabled Wall Effects never cause structural impacts with a saved damage mode", () => {
  assert.equal(areaWallDamageMultiplier({ enabled: false, wallsBlock: "damage-half" }), 0);
  assert.equal(areaWallDamageMultiplier({ enabled: false, wallsBlock: "damage-normal" }), 0);
  assert.equal(areaWallDamageMultiplier({ enabled: true, wallsBlock: "damage-half" }), 0.5);
  assert.equal(areaWallDamageMultiplier({ wallsBlock: "damage-normal" }), 1);
  assert.equal(areaWallDamageMultiplier({ wallsBlock: "recurse" }), 0);
  assert.deepEqual(expose([wall("front", [100, 0, 100, 100])], [region({ damageMultiplier: areaWallDamageMultiplier({ enabled: false, wallsBlock: "damage-normal" }) })]), []);
});

test("half damage rounds down before threshold; equal threshold qualifies before armor", () => {
  const concrete = { armor: 5, damageThreshold: 10 };
  assert.equal(assessAreaWallDamage(18, 0.5, concrete).applied, 0);
  assert.equal(assessAreaWallDamage(19, 0.5, concrete).rolled, 9);
  assert.equal(assessAreaWallDamage(20, 0.5, concrete).applied, 5);
  assert.equal(assessAreaWallDamage(30, 0.5, concrete).applied, 10);
  assert.equal(assessAreaWallDamage(30, 1, concrete).applied, 25);
  assert.throws(() => assessAreaWallDamage(30, 2, concrete));
});

test("area affects every exposed five-foot section on the front wall but none behind", () => {
  const hits = expose([wall("front", [100, -100, 100, 400]), wall("back", [200, -100, 200, 400])]);
  assert.deepEqual(hits.map(hit => `${hit.wallId}:${hit.section}`), ["front:0", "front:1", "front:2", "front:3", "front:4"]);
});

test("indestructible physical walls still occlude a destructible wall", () => {
  const hits = expose([wall("front", [100, -100, 100, 400]), wall("back", [200, -100, 200, 400], { flags: { "hardwipe-ruleset": { cover: { ballistic: true, max: 40 } } } })]);
  assert.ok(hits.every(hit => hit.wallId === "front"));
});

test("optical helpers are excluded and glimpse damage retains the physical parent's blockage", () => {
  const hits = expose([
    wall("physical", [100, -100, 100, 400], { sight: 0, flags: { "hardwipe-ruleset": { cover: { ballistic: true, max: 40 } } } }),
    wall("optical", [100, 100, 100, 150], { move: 0, flags: { "hardwipe-ruleset": { wallWear: { parentId: "physical", kind: "optical" }, cover: { ballistic: false } } } }),
    wall("back", [200, -100, 200, 400])
  ]);
  assert.ok(hits.every(hit => hit.wallId === "physical"));
});

test("open doors pass the blast, closed doors block it", () => {
  assert.ok(expose([wall("door", [100, -100, 100, 400], { door: 1, ds: 1 }), wall("back", [200, -100, 200, 400])]).every(hit => hit.wallId === "back"));
  assert.ok(expose([wall("door", [100, -100, 100, 400], { door: 1, ds: 0 }), wall("back", [200, -100, 200, 400])]).every(hit => hit.wallId === "door"));
});

test("explicit levels and elevation exclude unrelated physical walls", () => {
  assert.equal(isPhysicalAreaWall(wall("upper", [100, 0, 100, 100], { levels: ["upper"] }), region({ levels: ["lower"] })), false);
  assert.equal(isPhysicalAreaWall(wall("upper", [100, 0, 100, 100], { levels: ["upper"] }), region({ elevation: { bottom: 0, top: 5 } }), { upper: { bottom: 20, top: 30 } }), false);
  assert.equal(isPhysicalAreaWall(wall("same", [100, 0, 100, 100], { levels: ["lower"] }), region({ levels: ["lower"] })), true);
  const upper = wall("upper", [100, 0, 100, 100], { levels: ["upper"] });
  assert.equal(isPhysicalAreaWall(upper, region({ elevation: { bottom: 0, top: 20 } }), { upper: { bottom: 20, top: 30 } }), false);
  assert.equal(isPhysicalAreaWall(upper, region({ elevation: { bottom: 0, top: 20, topInclusive: true } }), { upper: { bottom: 20, top: 30 } }), true);
  assert.equal(isPhysicalAreaWall(upper, region({ elevation: { bottom: 20, top: 20 } }), { upper: { bottom: 20, top: 30 } }), true);
});

test("a leftover 0.7.49 top height never lets a blast pass over a wall", () => {
  const low = wall("low", [100, 0, 100, 100], { flags: { "hardwipe-ruleset": { cover: { height: 4 } } } });
  assert.equal(isPhysicalAreaWall(low, region({ elevation: { bottom: 5, top: 10 } })), true);
  assert.equal(isPhysicalAreaWall(low, region()), true);
});

test("partially reached sections qualify, endpoint-only contact does not", () => {
  const hits = expose([wall("thin", [100, 0, 100, 100])], [region({ sourcePolygons: [rectangle(90, 5, 110, 6)] })]);
  assert.equal(hits.length, 1);
  assert.ok(hits[0].impact.y > 5 && hits[0].impact.y < 6);
  assert.equal(expose([wall("touch", [100, 100, 100, 200])], [region({ sourcePolygons: [rectangle(0, 0, 100, 100)] })]).length, 0);
});

test("a thin unoccluded edge slice qualifies even when the section center is blocked", () => {
  const hits = expose([wall("front", [50, 0, 50, 49]), wall("back", [100, 0, 100, 100])]);
  const back = hits.find(hit => hit.wallId === "back");
  assert.ok(back);
  assert.ok(back.impact.y > 98);
});

test("holes exclude walls while an outer polygon boundary still has positive-length contact", () => {
  const holes = region({ sourcePolygons: [rectangle(-100, -100, 500, 500), rectangle(90, 90, 110, 210, true)] });
  assert.equal(expose([wall("hole", [100, 100, 100, 200])], [holes]).length, 0);
  assert.equal(expose([wall("boundary", [100, 0, 100, 100])], [region({ sourcePolygons: [rectangle(0, 0, 100, 100)] })]).length, 1);
});

test("overlapping areas damage a section once using the highest multiplier", () => {
  const hits = expose([wall("same", [100, 0, 100, 100])], [region(), region({ damageMultiplier: 1 }), region()]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].multiplier, 1);
});

test("separately placed source shapes in one native Region keep their own blast origins", () => {
  const hits = expose([wall("divider", [100, -100, 100, 100]), wall("right", [300, -100, 300, 100])], [region({
    sourcePolygons: [rectangle(-100, -100, 50, 100), rectangle(200, -100, 350, 100)],
    sourceAreas: [
      { origin: { x: 0, y: 0 }, sourcePolygons: [rectangle(-100, -100, 50, 100)] },
      { origin: { x: 250, y: 0 }, sourcePolygons: [rectangle(200, -100, 350, 100)] }
    ]
  })]);
  assert.deepEqual(hits.map(hit => hit.wallId), ["right", "right"]);
});

test("crossing blockers retain a thin visible slice before the actual wall crossing", () => {
  const hits = expose([wall("cross", [50, 50, 150, 50]), wall("target", [100, 0, 100, 100])], [region({
    sourcePolygons: [rectangle(90, 49, 110, 100)]
  })]);
  const target = hits.find(hit => hit.wallId === "target");
  assert.ok(target);
  assert.ok(target.impact.y > 49 && target.impact.y < 50);
});

test("prior breach remainders keep the original anchored section indices", () => {
  const sections = areaWallSections(wall("remainder", [250, 0, 700, 0], { flags: { "hardwipe-ruleset": { cover: {
    sectionOrigin: { x: 0, y: 0 }, sectionDirection: { x: 1, y: 0 }, sectionPixels: 100
  } } } }), 100);
  assert.deepEqual(sections.map(section => section.key), ["2", "3", "4", "5", "6"]);
  assert.equal(sections[0].length, 50);
  assert.deepEqual(sections[0].center, { x: 275, y: 0 });
});

test("simultaneous adjacent and separated breaches are planned from one original wall", () => {
  const sections = areaWallSections(wall("original", [0, 0, 700, 0]), 100);
  assert.deepEqual(areaWallRemainders([0, 0, 700, 0], [sections[1], sections[2], sections[5]]), [
    [0, 0, 100, 0], [300, 0, 500, 0], [600, 0, 700, 0]
  ]);
  assert.deepEqual(areaWallRemainders([700, 0, 0, 0], [sections[1], sections[2], sections[5]]), [
    [700, 0, 600, 0], [500, 0, 300, 0], [100, 0, 0, 0]
  ]);
  assert.deepEqual(areaWallRemainders([0, 0, 700, 0], sections), []);
});

test("bounded processing refuses an oversized blast instead of silently omitting sections", () => {
  assert.throws(() => expose([wall("many", [100, 0, 100, 400])], [region()], { maximum: 2 }), /too many wall sections/);
  assert.equal(expose([wall("very-long", [100, -1000000, 100, 1000000])], [region({ sourcePolygons: [rectangle(90, 0, 110, 10)] })]).length, 1);
  assert.throws(() => expose([wall("complex", [100, 0, 100, 400])], [region()], { maximumWork: 1 }), /too complex/);
});

test("an emanation reaches a wall from any point of the caster's space, not only its center", () => {
  // The caster's space is 0..100; a short blocker hides the far wall from the center only.
  const corner = { x: 99, y: 1 }, center = { x: 50, y: 50 };
  const emanation = region({ exposure: "footprint", origins: [center, corner], sourcePolygons: [rectangle(-100, -100, 300, 300)] });
  const walls = [wall("screen", [120, 20, 120, 80]), wall("far", [200, 40, 200, 60])];
  assert.ok(expose(walls, [emanation]).some(hit => hit.wallId === "far"));
  assert.ok(!expose(walls, [region({ origin: center, sourcePolygons: [rectangle(-100, -100, 300, 300)] })]).some(hit => hit.wallId === "far"));
});

test("an emanation still respects full cover around the whole space", () => {
  const emanation = region({ exposure: "footprint", origins: [{ x: 50, y: 50 }, { x: 1, y: 1 }, { x: 99, y: 99 }],
    sourcePolygons: [rectangle(-100, -100, 300, 300)] });
  const hits = expose([wall("front", [150, -100, 150, 300]), wall("behind", [250, -100, 250, 300])], [emanation]);
  assert.ok(hits.length > 0 && hits.every(hit => hit.wallId === "front"));
});

test("a ring damages the walls inside its band, none in the hollow, and nothing shields them", () => {
  const ring = region({ exposure: "occupancy", origins: [], origin: null,
    sourcePolygons: [rectangle(-300, -300, 300, 300), rectangle(-200, -200, 200, 200, true)] });
  const hits = expose([wall("band", [250, -300, 250, 300]), wall("hollow", [0, -100, 0, 100]), wall("outside", [400, -300, 400, 300])], [ring]);
  assert.deepEqual([...new Set(hits.map(hit => hit.wallId))], ["band"]);
  assert.equal(hits.length, 6);
});

test("an area without a usable origin is refused unless it is an occupancy area", () => {
  assert.throws(() => expose([wall("front", [100, 0, 100, 100])], [region({ origin: null })]), /no valid origin/);
  assert.throws(() => expose([wall("front", [100, 0, 100, 100])], [region({ origins: [{ x: Number.NaN, y: 0 }] })]), /no valid origin/);
  assert.equal(expose([wall("front", [100, 0, 100, 100])], [region({ origin: null, exposure: "occupancy" })]).length, 1);
});

// Foundry 14 shape polygons as D&D5e 6 places them: a cone's apex, a line's start and a rectangle's
// anchor corner (anchor 0, 0) are each the shape's x, y and the blast's point of origin.
const rotate = (origin, degrees) => (x, y) => {
  const r = degrees * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
  return [origin.x + x * cos - y * sin, origin.y + x * sin + y * cos];
};
const cone = (origin, radius, angle, rotation, steps = 16) => {
  const at = rotate(origin, rotation), points = [origin.x, origin.y];
  for (let i = 0; i <= steps; i++) {
    const a = (-angle / 2 + angle * i / steps) * Math.PI / 180;
    points.push(...at(radius * Math.cos(a), radius * Math.sin(a)));
  }
  return { points, hole: false };
};
const line = (origin, length, width, rotation) => {
  const at = rotate(origin, rotation);
  return { points: [...at(0, -width / 2), ...at(length, -width / 2), ...at(length, width / 2), ...at(0, width / 2)], hole: false };
};
const cube = (origin, size, rotation = 0) => {
  const at = rotate(origin, rotation);
  return { points: [...at(0, 0), ...at(size, 0), ...at(size, size), ...at(0, size)], hole: false };
};
const shaped = (origin, polygon) => region({ origin, sourcePolygons: [polygon], sourceAreas: [{ sourceShape: "shape", origin, sourcePolygons: [polygon] }] });
const sections = hits => hits.map(hit => `${hit.wallId}:${hit.section}`);

test("a cone hits the front wall across its spread, shields the wall behind and misses walls beside it", () => {
  const origin = { x: 0, y: 0 }, area = shaped(origin, cone(origin, 600, 90, 0));
  const hits = expose([
    wall("front", [300, -400, 300, 400]),
    wall("behind", [450, -400, 450, 400]),
    wall("beside", [-50, 100, -50, 300])
  ], [area]);
  // At x=300 a 90-degree cone spans y -300..300: sections 1..6 of a wall anchored at y=-400.
  assert.deepEqual(sections(hits), ["front:1", "front:2", "front:3", "front:4", "front:5", "front:6"]);
});

test("a cone pointed away from a wall never damages it, and rotation follows the shape", () => {
  const origin = { x: 0, y: 0 };
  const walls = [wall("east", [300, -100, 300, 100])];
  assert.equal(expose(walls, [shaped(origin, cone(origin, 600, 53.13, 180))]).length, 0);
  assert.equal(expose(walls, [shaped(origin, cone(origin, 600, 53.13, 0))]).length, 2);
  assert.deepEqual(sections(expose([wall("south", [-100, 300, 100, 300])], [shaped(origin, cone(origin, 600, 53.13, 90))])), ["south:0", "south:1"]);
});

test("a line stops at the first wall it crosses and ignores walls beside it", () => {
  const origin = { x: 0, y: 0 }, area = shaped(origin, line(origin, 1000, 100, 0));
  const hits = expose([
    wall("first", [400, -200, 400, 200]),
    wall("second", [700, -200, 700, 200]),
    wall("parallel", [0, 100, 1000, 100])
  ], [area]);
  // The 5 ft wide line covers y -50..50 at the first wall: sections 1 and 2 of a wall anchored at y=-200.
  assert.deepEqual(sections(hits), ["first:1", "first:2"]);
});

test("a diagonal line damages the sections it crosses", () => {
  const origin = { x: 0, y: 0 }, area = shaped(origin, line(origin, 900, 100, 45));
  const hits = expose([wall("diagonal-target", [500, -200, 500, 1000])], [area]);
  // The line's centre crosses x=500 at y=500; its 5 ft width covers y about 429..571.
  assert.deepEqual(sections(hits), ["diagonal-target:6", "diagonal-target:7"]);
});

test("a cube spreads from its anchor corner: a wall through it shields the far side", () => {
  const origin = { x: 100, y: 100 }, area = shaped(origin, cube(origin, 300));
  const hits = expose([
    wall("divider", [250, 100, 250, 400]),
    wall("far", [350, 100, 350, 400]),
    wall("outside", [500, 100, 500, 400])
  ], [area]);
  assert.deepEqual([...new Set(hits.map(hit => hit.wallId))], ["divider"]);
});

test("a grid-snapped cube whose corner sits on a wall line still damages walls inside it", () => {
  // The room's wall runs along the cube's top edge and through its anchor corner.
  const origin = { x: 100, y: 100 }, area = shaped(origin, cube(origin, 200));
  const hits = expose([wall("edge", [0, 100, 400, 100]), wall("inside", [100, 200, 300, 200])], [area]);
  assert.ok(hits.some(hit => hit.wallId === "inside"));
  assert.deepEqual(sections(hits.filter(hit => hit.wallId === "edge")), ["edge:1", "edge:2"]);
});

test("a rotated cube keeps its corner origin", () => {
  const origin = { x: 0, y: 0 }, area = shaped(origin, cube(origin, 300, 45));
  // Rotated 45 degrees the cube points down from its corner; a wall across it at y=150 is hit, one below it is shielded.
  const hits = expose([wall("near", [-300, 150, 300, 150]), wall("far", [-300, 300, 300, 300])], [area]);
  assert.deepEqual([...new Set(hits.map(hit => hit.wallId))], ["near"]);
});
