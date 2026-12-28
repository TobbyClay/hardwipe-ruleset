import test from "node:test";
import assert from "node:assert/strict";
import { applyLook, imagePath, pickLook, readLooks, switchLook } from "../scripts/hardwipe-looks.js";
import { dodgeSnapshot } from "../scripts/hardwipe-dancer-dodge.js";

const looks = [
  { id: "OriginalLook0001", name: "Day", portrait: "day.png", token: "day-token.webp" },
  { id: "OriginalLook0002", name: "Night", portrait: "night.png", token: "night-token.webp" }
];
function character(triggers = {}, sync = false) {
  return { type: "character", name: "Test", img: "day.png", isOwner: true,
    prototypeToken: { texture: { src: "day-token.webp" } },
    flags: { "hardwipe-ruleset": { looks: { looks, triggers, sync } } } };
}

test("random skips the current portrait, including a sheet with no pinned card", () => {
  const actor = character({ dodge: "random" });
  const snapshot = dodgeSnapshot(actor);
  assert.equal(snapshot.portrait, "night.png");
  assert.equal(snapshot.lookId, looks[1].id);
  actor.flags["hardwipe-ruleset"].cardLook = snapshot.lookId;
  assert.equal(dodgeSnapshot(actor).portrait, "day.png");
  assert.equal(snapshot.portrait, "night.png");
  assert.equal(pickLook({ looks: [] }, "random", actor), undefined);
});

test("card-only selection does not modify the portrait or token and respects independent triggers", async () => {
  globalThis.game = { user: { isGM: false } };
  const actor = character({ short: looks[1].id });
  const changes = [];
  actor.update = patch => changes.push(patch);
  await switchLook(actor, "turn");
  await switchLook(actor, "long");
  await switchLook(actor, "short");
  assert.deepEqual(changes, [{ "flags.hardwipe-ruleset.cardLook": looks[1].id }]);
  actor.isOwner = false;
  await switchLook(actor, "short");
  await applyLook(actor, readLooks(actor), looks[1], true);
  assert.equal(changes.length, 1);
});

test("sync batches only the actor and linked tokens of that actor in the active scene", async () => {
  const actor = character({ turn: looks[1].id }, true);
  actor.id = "hero";
  const token = { actorId: actor.id, actorLink: true, id: "linked", texture: { src: "before.png" } };
  globalThis.game = { user: {}, scenes: { active: { tokens: [token,
    { ...token, id: "other", actorId: "different" }, { ...token, id: "copy", actorLink: false }] } } };
  let batch;
  globalThis.foundry = { documents: { modifyBatch: ops => batch = ops } };
  await switchLook(actor, "turn");
  assert.deepEqual(batch[0].updates, [{ _id: "hero", img: "night.png", "prototypeToken.texture.src": "night-token.webp" }]);
  assert.deepEqual(batch[1].updates, [{ _id: "linked", "texture.src": "night-token.webp" }]);
});

test("bad paths and stale references fall back to the actor without executing a switch", () => {
  assert.equal(imagePath("javascript:alert(1)//.png"), "");
  assert.equal(imagePath('bad"image.webp'), "");
  assert.equal(imagePath("worlds/example/image 1.webp?v=2"), "worlds/example/image 1.webp?v=2");
  const actor = character({ dodge: "RemovedLook00001" });
  actor.flags["hardwipe-ruleset"].cardLook = "RemovedLook00001";
  assert.equal(dodgeSnapshot(actor).portrait, actor.img);
  assert.equal(readLooks(actor).triggers.dodge, "");
});
