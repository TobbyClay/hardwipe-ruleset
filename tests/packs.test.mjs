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
  for (const [name, entries] of Object.entries(packs)) {
    const ids = new Set();
    for (const { file, doc } of entries) {
      assert.ok(!ids.has(doc._id), `${name}/${file}: duplicate id ${doc._id}`);
      ids.add(doc._id);
      if (isFolder(doc)) { assert.match(doc._id, ID); continue; }
      if (doc.type === "npc") {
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

test("a weapon with a maker sits in that maker's folder", () => {
  const folders = new Map(packs.weapons.filter(({ doc }) => isFolder(doc)).map(({ doc }) => [doc._id, doc.name]));
  for (const { file, doc } of packs.weapons) {
    if (isFolder(doc)) continue;
    const maker = doc.flags[MODULE]?.manufacturer;
    const folder = folders.get(doc.folder);
    if (maker) assert.equal(folder, maker, `${file}: folder`);
    else assert.ok(["Unbranded", "Cyberware Weapons"].includes(folder), `${file}: no maker, in ${folder}`);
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
      const source = item._stats.compendiumSource.split(".").at(-1);
      assert.ok(packs.cyberware.some(({ doc: pack }) => pack._id === source), `${file} → ${item.name}: compendium source`);
    }
  }
});
