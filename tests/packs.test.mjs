import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CYBERWARE_SLOTS } from "../scripts/hardwipe-cyberware.js";

const MODULE = "hardwipe-ruleset";
const manifest = JSON.parse(readFileSync("module.json", "utf8"));
const load = name => readdirSync(join("packs/_source", name)).sort()
  .map(file => ({ file, doc: JSON.parse(readFileSync(join("packs/_source", name, file), "utf8")) }));
const packs = Object.fromEntries(manifest.packs.map(pack => [pack.name, load(pack.name)]));
const ID = /^[A-Za-z0-9]{16}$/;
const isFolder = doc => doc._key?.startsWith("!folders!");

/** Every id and LevelDB key in an item, embedded or not. */
function checkItem(item, prefix, where) {
  assert.match(item._id, ID, `${where}: item id`);
  assert.equal(item._key, `${prefix}${item._id}`, `${where}: item key`);
  const effectPrefix = prefix.startsWith("!actors") ? `!actors.items.effects!${prefix.split("!")[2]}${item._id}.` : `!items.effects!${item._id}.`;
  const effects = new Set();
  for (const effect of item.effects ?? []) {
    assert.match(effect._id, ID, `${where}: effect ${effect.name} id`);
    assert.equal(effect._key, `${effectPrefix}${effect._id}`, `${where}: effect ${effect.name} key`);
    effects.add(effect._id);
  }
  for (const [key, activity] of Object.entries(item.system?.activities ?? {})) {
    assert.match(key, ID, `${where}: activity id`);
    assert.equal(activity._id, key, `${where}: activity ${key} names its own id`);
    for (const { _id } of activity.effects ?? []) assert.ok(effects.has(_id), `${where}: activity ${key} applies missing effect ${_id}`);
  }
}

test("every pack in module.json has JSON sources", () => {
  for (const pack of manifest.packs) assert.ok(packs[pack.name].length, pack.name);
});

test("ids are 16 characters, unique, and match their keys and file sets", () => {
  for (const { name, type } of manifest.packs) {
    const entries = packs[name];
    const ids = new Set();
    for (const { file, doc } of entries) {
      assert.ok(!ids.has(doc._id), `${name}/${file}: duplicate id ${doc._id}`);
      ids.add(doc._id);
      if (isFolder(doc)) { assert.match(doc._id, ID); continue; }
      if (type === "Macro") {
        assert.match(doc._id, ID, `${name}/${file}`);
        assert.equal(doc._key, `!macros!${doc._id}`, `${name}/${file}`);
      } else if (type === "Actor") {
        assert.match(doc._id, ID, `${name}/${file}`);
        assert.equal(doc._key, `!actors!${doc._id}`, `${name}/${file}`);
        for (const item of doc.items) checkItem(item, `!actors.items!${doc._id}.`, `${name}/${file} → ${item.name}`);
      } else checkItem(doc, "!items!", `${name}/${file}`);
    }
  }
});

test("folders referenced by items exist in the same pack", () => {
  for (const [name, entries] of Object.entries(packs)) {
    const folders = new Set(entries.filter(({ doc }) => isFolder(doc)).map(({ doc }) => doc._id));
    for (const { file, doc } of entries) if (doc.folder) assert.ok(folders.has(doc.folder), `${name}/${file}`);
  }
});

test("cyberware sits in real body regions and starts carried", () => {
  const regions = new Set(CYBERWARE_SLOTS.map(slot => slot.type));
  for (const { file, doc } of packs.cyberware) {
    if (isFolder(doc)) continue;
    assert.equal(doc.type, "equipment", file);
    assert.ok(regions.has(doc.system.type.value), `${file}: ${doc.system.type.value} is not a cyberware region`);
    assert.equal(doc.flags[MODULE].cyberware.installed, false, file);
    assert.equal(doc.system.equipped, false, file);
  }
});

test("Tier 0 chrome is common, carried, and covers all ten regions", () => {
  const regions = new Set(CYBERWARE_SLOTS.map(slot => slot.type));
  const folders = new Map(packs.tier0.filter(({ doc }) => isFolder(doc)).map(({ doc }) => [doc._id, doc.name]));
  const labels = new Map(CYBERWARE_SLOTS.map(slot => [slot.type, slot.label]));
  const used = new Set();
  for (const { file, doc } of packs.tier0) {
    if (isFolder(doc)) continue;
    const region = doc.system.type.value;
    assert.equal(doc.type, "equipment", file);
    assert.ok(regions.has(region), `${file}: ${region} is not a cyberware region`);
    assert.equal(folders.get(doc.folder), labels.get(region), `${file}: folder`);
    assert.equal(doc.system.rarity, "common", file);
    assert.equal(doc.flags[MODULE].tier, 0, file);
    assert.equal(doc.flags[MODULE].cyberware.installed, false, file);
    assert.equal(doc.system.equipped, false, file);
    assert.ok(doc.name.endsWith(" (Tier 0)"), file);
    assert.ok(doc.system.description.value.length > 40, `${file}: description`);
    used.add(region);
  }
  assert.equal(used.size, regions.size);
});

test("feat packs hold feats with rules text, and only the general ones are open to players", () => {
  const open = Object.fromEntries(manifest.packs.map(pack => [pack.name, pack.ownership.PLAYER]));
  assert.deepEqual([open.feats, open["pale-touched"]], ["OBSERVER", "NONE"]);
  for (const [name, count] of [["feats", 50], ["pale-touched", 60]]) {
    const feats = packs[name].filter(({ doc }) => !isFolder(doc));
    assert.equal(feats.length, count, name);
    for (const { file, doc } of feats) {
      assert.equal(doc.type, "feat", file);
      assert.equal(doc.system.type.value, "feat", file);
      assert.ok(doc.folder, `${file}: folder`);
      assert.ok(doc.system.description.value.length > 40, `${file}: description`);
      assert.doesNotMatch(doc.system.description.value, /Balance pass|Before this pass|<aside/, file);
      assert.equal(doc.system.description.value.includes('class="secret"'), name === "pale-touched", `${file}: Tell`);
    }
  }
  const domino = packs.feats.find(({ doc }) => doc.name === "Domino").doc;
  assert.match(domino.system.description.value, /within 5 feet/);
});

test("a weapon with a maker sits in that maker's folder", () => {
  const folders = new Map(packs.weapons.filter(({ doc }) => isFolder(doc)).map(({ doc }) => [doc._id, doc.name]));
  for (const { file, doc } of packs.weapons) {
    if (isFolder(doc)) continue;
    const maker = doc.flags[MODULE]?.manufacturer;
    const folder = folders.get(doc.folder);
    if (maker) assert.equal(folder, maker, `${file}: folder`);
    else assert.ok(["Unbranded"].includes(folder), `${file}: no maker, in ${folder}`);
  }
});

test("pack text carries no links into a world", () => {
  for (const [name, entries] of Object.entries(packs)) {
    for (const { file, doc } of entries) assert.doesNotMatch(JSON.stringify(doc), /@UUID\[(?:Item|Actor|JournalEntry)\./, `${name}/${file}`);
  }
});

test("NPC implants are installed, and their copies point back at the packs", () => {
  for (const { file, doc } of packs.npcs) {
    for (const item of doc.items) {
      const region = item.system?.type?.value ?? "";
      if (!region.startsWith("hardwipe-")) continue;
      assert.equal(item.flags[MODULE].cyberware.installed, true, `${file} → ${item.name}`);
      assert.equal(item.system.equipped, true, `${file} → ${item.name}`);
      const pack = item.flags[MODULE].kagemusha ? "kagemusha" : "cyberware";
      const source = packs[pack].find(({ doc }) => item._stats.compendiumSource ===
        `Compendium.${MODULE}.${pack}.Item.${doc._id}`);
      assert.ok(source, `${file} → ${item.name}: compendium source`);
      assert.equal(source.doc.system.type.value, region);
    }
  }
});

test("Gantry has a Large hostile token, dermal plating, optics and his listed proficiencies", () => {
  const actor = packs.npcs.find(({ doc }) => doc._id === "GantryKagemusha1").doc;
  const { system: s, prototypeToken: token } = actor;
  assert.deepEqual([actor.name, s.details.cr, s.traits.size], ["Gantry", 6, "lg"]);
  assert.deepEqual([token.width, token.height, token.actorLink, token.disposition], [2, 2, false, -1]);
  for (const path of [actor.img, token.texture.src]) {
    assert.ok(path.startsWith("modules/" + MODULE + "/assets/kagemusha/"));
    assert.ok(readFileSync(path.slice(("modules/" + MODULE + "/").length)).length > 0);
  }
  const { ac, hp, movement, senses } = s.attributes;
  assert.deepEqual([ac.flat, hp.value, hp.max, hp.formula, Number(movement.walk), senses.ranges.darkvision],
    [17, 136, 136, "16d10 + 48", 30, 60]);
  const abilities = ["str", "dex", "con", "int", "wis", "cha"];
  assert.deepEqual(abilities.map(k => s.abilities[k].value), [22, 12, 16, 10, 13, 14]);
  assert.deepEqual(abilities.filter(k => s.abilities[k].proficient), ["str", "con"]);
  assert.deepEqual(["ath", "itm", "ins"].map(k => [s.skills[k].value, s.skills[k].ability]), [[1, "str"], [1, "cha"], [1, "wis"]]);
});

test("Gantry carries the four original activity sets and a two-attack Maelstrom feature", () => {
  const { items } = packs.npcs.find(({ doc }) => doc._id === "GantryKagemusha1").doc;
  const limbs = items.filter(i => i.flags[MODULE]?.kagemusha);
  assert.equal(limbs.length, 4);
  for (const part of ["vice", "rivet", "kickstart", "lockdown"]) {
    const limb = limbs.find(i => i.flags[MODULE].kagemusha.part === part);
    const pack = packs.kagemusha.find(entry => entry.file === "gantry-" + part + ".json").doc;
    assert.equal(limb.flags[MODULE].kagemusha.fit, 0);
    assert.equal(limb._stats.compendiumSource, "Compendium." + MODULE + ".kagemusha.Item." + pack._id);
    assert.deepEqual(limb.system.activities, pack.system.activities);
  }
  const multi = items.find(i => i.name === "Multiattack").flags[MODULE];
  assert.equal(multi.attacksPerAction, 2);
  assert.equal(multi.itemCover.layout, "maelstrom");
  assert.equal(multi.itemCover.rows.length, 3);
  assert.ok(items.some(i => i.name === "Kagemusha Frame"));
});
