import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canShowPage, guardCoverUpdate, readCover } from "../scripts/hardwipe-item-page.js";
import { itemDistance } from "../scripts/card-readout.js";
import { FITS, kagemushaPart } from "../scripts/kagemusha.js";
import { refitHTML } from "../scripts/kagemusha-refits.js";

const stock = name => JSON.parse(readFileSync(new URL(`../packs/_source/kagemusha/${name}.json`, import.meta.url)));
const t = key => key;

const h = "hardwipe-ruleset";

test("normal sheets stay native, even legendary items and named feats", () => {
  for (const type of ["feat", "weapon", "equipment", "tool", "consumable", "container", "loot"]) {
    const item = { type, name: "Multiattack", system: { rarity: "legendary" } };
    assert.equal(canShowPage({}, item, false), false);
    assert.equal(canShowPage({}, item, true), false);
    item.flags = { [h]: { itemCover: { schema: 1, layout: "perk" } } };
    assert.equal(canShowPage({}, item, false), true);
    assert.equal(canShowPage({ isEditMode: true }, item, true), false);
    assert.equal(canShowPage({ editingDescriptionTarget: "system.description.value" }, item, false), false);
    assert.equal(canShowPage({}, { ...item, limited: true }, false), false);
    item.system.identified = false;
    assert.equal(canShowPage({}, item, false), false);
  }
  for (const type of ["spell", "class", "background", "subclass"]) {
    assert.equal(canShowPage({}, { type, flags: { [h]: { itemCover: { schema: 1, layout: "perk" } } } }, true), false);
  }
});

test("only the marked item gets a card, and the GM can also turn off the built-in refit", () => {
  const item = stock("refit-1-vice");
  assert.equal(readCover(item).layout, "refit");
  item.flags[h].itemCover = false;
  assert.equal(readCover(item), null);
  assert.equal(readCover({ type: "feat" }, { schema: 1, layout: "refit" }), null);
  assert.equal(readCover({ type: "feat" }, { schema: 1, layout: "weapon" }), null);
});

test("foreign and unsafe cover data never supply arbitrary layouts, styles, embedded code or image protocols", () => {
  const feat = { type: "feat" };
  for (const layout of ["toString", "__proto__", "other"]) assert.equal(readCover(feat, { schema: 1, layout }), null);
  assert.equal(readCover(feat, { schema: 2, layout: "perk" }), null);
  for (const art of ["javascript:alert(1)", "javas\ncript:alert(1)", "//example.com/image.png", "/\\example.net/x", "data:text/html,script"]) {
    const cover = readCover(feat, { schema: 1, layout: "perk", art, color: "url(x)", active: 4,
      rows: Array(5).fill({ label: "l".repeat(42), text: "t".repeat(201) }) });
    assert.equal(cover.art, "");
    assert.equal(cover.color, "#ffae60");
    assert.equal(cover.active, -1);
    assert.equal(cover.rows.length, 3);
    assert.equal(cover.rows[0].text.length, 200);
    assert.equal(cover.rows[0].label.length, 26);
  }
  const card = { schema: 1, layout: "maelstrom", art: "modules/test/arm.svg", showDescription: false };
  assert.equal(readCover(feat, card).art, card.art);
  assert.equal(readCover(feat, card).showDescription, false);
  assert.equal(readCover(feat, { ...card, art: "https://example.net/logo.webp" }).art, "https://example.net/logo.webp");
});

test("weapon covers can follow chat or use a validated frame before activities are added", () => {
  const item = { type: "weapon", system: {} };
  const cover = { schema: 1, layout: "weapon", frame: "maker:un-missing" };
  assert.equal(readCover(item, cover).frame, cover.frame);
  assert.equal(readCover(item, { ...cover, frame: "maker:bad" }).frame, "");
  assert.equal(readCover(item, { ...cover, layout: "gear" }).frame, "");
  assert.equal(readCover({ type: "feat" }, cover), null);
});

test("ordinary player flag updates pass through, cover edits and deletion need the GM", () => {
  globalThis.game = { user: { isGM: false } };
  globalThis.foundry = { utils: { expandObject: x => x } };
  const item = { flags: { [h]: { itemCover: { schema: 1, layout: "perk" } } } };
  assert.equal(guardCoverUpdate(item, { name: "New name" }), true);
  assert.equal(guardCoverUpdate(item, { flags: { [h]: { cyberware: { damaged: true } } } }), true);
  for (const flags of [{ [h]: { itemCover: false } }, { [h]: { "-=itemCover": null } }, { ["-=" + h]: null }]) {
    assert.equal(guardCoverUpdate(item, { flags }), false);
  }
  game.user.isGM = true;
  assert.equal(guardCoverUpdate(item, { flags: { [h]: { itemCover: false } } }), true);
});

test("unidentified relics have no player cover", () => {
  const item = stock("refit-1-rivet");
  item.system.identified = false;
  assert.equal(canShowPage({}, item, false), false);
  assert.equal(canShowPage({}, item, true), true);
});

test("the player reference agrees with all twelve pack entries, without the NPC profile", () => {
  for (const key of ["vice", "rivet", "kickstart", "lockdown"]) {
    for (const slug of ["player", "refit-1", "full-size"]) {
      const item = stock(slug + "-" + key);
      const part = kagemushaPart(item);
      const html = refitHTML(part, item.system.description.value, t);
      assert.equal(html.match(/<li[ >]/g)?.length, 3);
      assert.equal(html.match(/aria-current=/g)?.length, 1);
      assert.ok(html.includes(`<b>${FITS[part.fit]}<small>Current</small>`));
      assert.ok(html.includes(part.job));
      assert.doesNotMatch(html, /Gantry|Toss|pickup crew|<button|data-action/);
    }
  }
});

test("Gantry's four encounter sheets keep the player ladder inside a disclosure", () => {
  for (const key of ["vice", "rivet", "kickstart", "lockdown"]) {
    const item = stock("gantry-" + key);
    const part = kagemushaPart(item);
    const html = refitHTML(part, item.system.description.value, t);
    assert.ok(html.includes(part.job));
    assert.match(html, /kg-limit.*[\s\S]*<details[^>]*><summary>Refits<\/summary><ol/);
    assert.equal(html.match(/<li>/g)?.length, 3);
    assert.doesNotMatch(html, /aria-current/);
  }
});

test("custom rich text and GM-only descriptions keep the original description body", () => {
  const item = stock("full-size-vice");
  const gm = stock("gantry-vice");
  for (const suffix of ["<p>[[2d6]]</p>", '<section class="secret">Note</section>']) {
    assert.equal(refitHTML(kagemushaPart(gm), gm.system.description.value + suffix, t), "");
    assert.equal(refitHTML(kagemushaPart(item), item.system.description.value + suffix, t), "");
  }
});

test("the D&D5e zero label for an unset range cannot become a zero-foot attack", () => {
  const item = { system: { range: { units: "ft", value: null } }, labels: { range: "0 ft" } };
  assert.equal(itemDistance("ranged", item), "—");
  assert.equal(itemDistance("ranged", item, { labels: { range: "Sight" } }), "Sight");
});
