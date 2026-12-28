import test from "node:test";
import assert from "node:assert/strict";
import { styleFor, entryFor, playerEntry, keepPlayerCard, styles } from "../scripts/player-repertoire.js";
import { dressSheet, renderPlayerCard, snapshotPlayer, cardHTML } from "../scripts/player-cards.js";
import { planSheet, planUpdates, updateOperations } from "../scripts/player-features.js";
import { iconURL } from "../scripts/player-art.js";
import { generalMoveOf } from "../scripts/hardwipe-turn.js";

let next = 0;
globalThis.foundry = { utils: {
  hasProperty: (data, path) => path.split(".").reduce((o, k) => o?.[k], data) !== undefined,
  setProperty(data, path, value) {
    const keys = path.split(".");
    const leaf = keys.pop();
    for (const key of keys) data = data[key] ??= {};
    data[leaf] = value;
  },
  randomID: () => String(++next).padStart(16, "0"),
  escapeHTML: text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;")
} };
const feature = (name, max = "", activities = []) => ({
  name, id: name, type: "feat", system: { uses: { max, spent: 1 }, activities }
});
const character = (name, cls, ...items) => ({
  type: "character", name, items: [{ name: cls, type: "class", system: { levels: 3 } }, ...items]
});

test("match exact roster, including variants in the exports, without branding unrelated items", () => {
  assert.equal(styleFor(character("Frederick  Miller")), "truck");
  assert.equal(styleFor(character("Ryōko Yamada")), "dragon");
  assert.equal(styleFor(character("Z𖹭ey")), "idol");
  assert.equal(styleFor(character("D38t")), undefined);
  assert.equal(styleFor({ name: "D38t", type: "npc" }), "bot");
  assert.equal(styleFor(character("Starshine Clone")), undefined);
  assert.equal(playerEntry(feature("Hidden Step"), character("Yarrow Garbe")).title, "Optical Write-Off");
  assert.equal(playerEntry(feature("Powerful Build"), character("Starshine")).title, "Powerful Build");
  assert.equal(playerEntry({ type: "weapon", name: "Sidearm" }, character("John Gunn")), undefined);
  assert.equal(playerEntry({ ...feature("Ki"), flags: { "hardwipe-ruleset": { itemCover: {} } } }, character("Ryoko Yamada")), undefined);
  assert.equal(playerEntry(feature("Ki"), { ...character("Ryoko Yamada"), limited: true }), undefined);
  assert.equal(entryFor("constructor", "name"), undefined);
  assert.equal(entryFor("idol", "__proto__"), undefined);
});

test("only a GM editing a sheet gets the deck, while feature icons work in every mode", t => {
  const user = { isGM: false };
  const previous = globalThis.game;
  globalThis.game = { user };
  t.after(() => { globalThis.game = previous; });
  const item = feature("First Responder");
  const actor = { ...character("Starshine"), isOwner: true, items: [item] };
  actor.items.get = id => id === item.id ? item : undefined;
  const doc = { createElement: () => ({ ownerDocument: doc, append() {}, addEventListener() {} }) };
  for (const isGM of [false, true]) for (const isEditMode of [false, true]) {
    user.isGM = isGM;
    const icon = { localName: "img" };
    const row = { dataset: { itemId: item.id }, matches: () => false, querySelector: () => icon };
    const decks = [];
    const features = {
      ownerDocument: doc, querySelectorAll: () => [row],
      querySelector: () => decks[0], prepend: node => decks.push(node)
    };
    for (let i = 0; i < 2; i++) dressSheet({ actor, isEditMode }, { features }, assert.fail);
    assert.equal(icon.src, iconURL(playerEntry(item, actor)));
    assert.deepEqual(decks.map(d => d.className), isGM && isEditMode ? ["hw-pc-deck"] : []);
  }
});

test("crew names on the sheet keep the same card, activities and identifiers across setup runs", () => {
  for (const [actorName, old, title] of [
    ["Starshine", "Orc", "Heavy Frame"], ["John Gunn", "Half-Orc", "Street Tough"],
    ["Z♥ey", "Half-Elf", "Idol Training"], ["Ryōko Yamada", "Half-Elf", "Street Training"],
    ["Yarrow Garbe", "Firbolg", "Canopy Biotype"]
  ]) {
    const actor = character(actorName);
    const item = { ...feature(old), type: "race" };
    assert.equal(playerEntry(item, actor).title, title);
    assert.doesNotMatch(cardHTML(playerEntry(item, actor)), /\b(?:Orc|Elf|Firbolg)\b/i);
  }
  const shot = feature("Arcane Shots: Seeking Arrow", "", [{ id: "save" }]);
  const actor = character("John Gunn", "Fighter", shot);
  actor.items[0].id = "class";
  const [op] = updateOperations(actor, planSheet(actor));
  assert.deepEqual(op.updates[1], {
    _id: shot.id, name: "Seeking Round", "flags.hardwipe-ruleset.playerCard": "Seeking Arrow"
  });
  for (const row of op.updates) {
    const item = actor.items.find(i => i.id === row._id);
    item.name = row.name;
    foundry.utils.setProperty(item, "flags.hardwipe-ruleset.playerCard", row["flags.hardwipe-ruleset.playerCard"]);
  }
  assert.equal(planSheet(actor).length, 0);
  assert.match(cardHTML(playerEntry(shot, actor)), /data-art="seeking-round"/);
  assert.deepEqual(shot.system.activities, [{ id: "save" }]);
});

test("the idol snapshots her selected look without firing a Dodge trigger or exposing private text", () => {
  const actor = { ...character("Z𖹭ey"), img: "fallback.png", flags: { "hardwipe-ruleset": {
    cardLook: "0123456789abcdef", looks: { looks: [{ id: "0123456789abcdef", portrait: "stage.png" }], triggers: { dodge: "random" } }
  } } };
  const update = {};
  snapshotPlayer({}, { ...feature("Pass the Mic"), actor }, update);
  assert.equal(update["flags.hardwipe-ruleset.stagePortrait"], "stage.png");
  renderPlayerCard({ isContentVisible: false }, { querySelector() { assert.fail("private card rendered"); } });
  const html = cardHTML(entryFor("idol", "Opening Act"), { choice: '<img src=x>', portrait: 'javascript:alert(0)' });
  assert.doesNotMatch(html, /<img src=x|javascript:/);
  assert.match(html, /Sound Check/);
  assert.doesNotMatch(cardHTML(entryFor("idol", "Opening Act"), { choice: "Sound Check" }), /Opening Formation/);
  assert.match(html, /aria-label="Z♥ey"/);
  assert.doesNotMatch(html, /𖹭/);
  for (const name of ["Z♥ey", "Z♡ey", "Z❤️ey"]) assert.equal(styleFor(character(name)), "idol");
});

test("crew features outside Z♥ey and Transformation never read a portrait", () => {
  for (const [name, key] of [
    ["Frederick Miller", "Rhythm"], ["D38t", "Primal Bond"], ["Yarrow Garbe", "Inside Informant"],
    ["Starshine", "First Responder"], ["John Gunn", "Second Wind"], ["Ryōko Yamada", "Tiger Drop"]
  ]) {
    const actor = {
      name, type: name === "D38t" ? "npc" : "character",
      get img() { assert.fail("read portrait for " + name); },
      get flags() { assert.fail("read looks for " + name); }
    };
    const item = { ...feature(key), actor };
    const update = {};
    assert.ok(playerEntry(item), name);
    snapshotPlayer({}, item, update);
    assert.deepEqual(update, {});
    assert.equal(cardHTML(playerEntry(item), { portrait: "old-message.png" }), cardHTML(playerEntry(item)));
  }
});

test("Transformation snapshots the base portrait in both modes and ignores card-only Looks", () => {
  const actor = {
    ...character("Starshine"), img: "gold-armor.png",
    get flags() { assert.fail("read idol Looks on Starshine"); }
  };
  const item = { ...feature("Transformation"), actor };
  const update = {};
  snapshotPlayer({}, item, update);
  const portrait = update["flags.hardwipe-ruleset.stagePortrait"];
  assert.equal(portrait, "gold-armor.png");
  actor.img = "changed.webp";
  for (const choice of [undefined, "Justice", "Protection"]) {
    const html = cardHTML(playerEntry(item), { portrait, choice });
    assert.match(html, /src="gold-armor.png"/);
    assert.doesNotMatch(html, /helmet|changed.webp/);
    assert.match(cardHTML(playerEntry(item), { choice, portrait: "javascript:alert(1)" }), /hw-pc-buckle/);
    assert.doesNotMatch(cardHTML(playerEntry(item), { choice, portrait: "javascript:alert(1)" }), /<img/);
  }
  assert.doesNotMatch(cardHTML(entryFor("beacon", "Back Off"), { portrait }), /<img/);
});

test("spell programs stay with the spell renderer, including on the sheet and in snapshots", () => {
  for (const name of ["Yarrow Garbe", "Starshine", "Z♥ey", "John Gunn", "Frederick Miller"]) {
    const item = { ...feature("Spellcasting"), type: "spell", actor: character(name) };
    const update = {};
    assert.equal(playerEntry(item), undefined);
    snapshotPlayer({}, item, update);
    assert.deepEqual(update, {});
  }
  assert.equal(entryFor("claims", "Wrong Patient"), undefined);
  assert.equal(entryFor("claims", "Minor Illusion"), undefined);
});

test("renaming an ability preserves its print, rules and new display title without overriding explicit replacements", () => {
  const actor = character("John Gunn");
  const item = { ...feature("Arcane Shots: Seeking Arrow"), actor };
  const update = { name: "<Renamed> shot" };
  keepPlayerCard(item, update);
  assert.equal(item.flags, undefined);
  const renamed = playerEntry({ ...item, ...update });
  assert.equal(renamed.key, "Seeking Arrow");
  assert.equal(renamed.title, update.name);
  assert.match(cardHTML(renamed), /data-cut="track"/);
  assert.doesNotMatch(cardHTML(renamed), /<Renamed>/);
  const patch = { name: "Call for Help", "flags.hardwipe-ruleset.playerCard": "Call for Help" };
  keepPlayerCard({ ...feature("Divine Sense"), actor: character("Starshine") }, patch);
  assert.equal(patch.flags, undefined);
  const other = { name: "First Aid" };
  keepPlayerCard({ ...feature("Second Wind"), actor: character("Somebody Else") }, other);
  assert.deepEqual(other, { name: "First Aid" });
});

test("signature features and the two transformation modes have distinct compositions", () => {
  const groups = {
    bot: ["Charge", "Primal Bond", "Beast's Strike"],
    truck: ["Rhythm", "Primal Companion", "Natural Explorer", "Crusher", "Tough", "Guild Membership", "Guild Artisan", "Favored Foe", "Favored Enemy", "Resourceful"],
    claims: ["Inside Informant", "Rival Intern", "Arcane Recovery", "Hidden Step", "Shadow Touched", "Illusion Savant", "Improved Minor Illusion", "Daisy Chain"],
    dragon: ["Brawler", "Rush", "Beast", "Dragon Style", "Tiger Drop", "Last Train", "Essence of the Bicycle"],
    idol: ["Stage Presence", "Opening Act", "Pass the Mic", "Rallying Mark", "Urgent Orders", "Leadership Dice"],
    beacon: ["First Responder", "Lay on Hands", "Divine Smite", "Call for Help", "Back Off", "Transformation"],
    gunn: ["Seeking", "Shadow", "Banishing", "Beguiling", "Bursting", "Enfeebling", "Grasping", "Piercing"].map(s => s + " Arrow")
  };
  for (const [style, keys] of Object.entries(groups)) {
    const prints = keys.map(key => cardHTML(entryFor(style, key), { portrait: "face.jpg" }));
    assert.equal(new Set(prints.map(html => html.match(/data-cut="(\w+)"/)[1])).size, keys.length, style);
    if (style === "claims") {
      assert.doesNotMatch(prints.join(""), /heal|medical|hw-pc-emblem/i);
      for (const html of prints) assert.match(html, /TRAUMA TEAM/);
    }
    for (const html of prints) {
      if (style === "idol" || html.includes('data-cut="transform"')) assert.match(html, /src="face.jpg"/);
      else assert.doesNotMatch(html, /hw-pc-photo|face\.jpg/);
    }
    if (style === "gunn") assert.doesNotMatch(prints.join(""), /Santo Domingo/i);
  }
  const transformation = entryFor("beacon", "Transformation");
  assert.match(cardHTML(transformation, { choice: "Justice" }), /data-cut="justice"/);
  assert.match(cardHTML(transformation, { choice: "Protection" }), /data-cut="protect"/);
});

test("menu prices and benefit statements carry the feature's actual terms", () => {
  assert.match(cardHTML(entryFor("truck", "Primal Companion")), /Kitchen copy.*Command.*Bonus action.*Trade attack/s);
  assert.match(cardHTML(entryFor("truck", "Rhythm")), /Miller’s.*Three-hit combo.*AC \+5/is);
  assert.match(cardHTML(entryFor("claims", "Arcane Recovery")), /Benefits claim.*Slot credit.*Short rest.*APPROVED/s);
});

test("John's eight distinct rounds and Ryōko's reference moves have custom art and text", () => {
  const icons = ["Banishing", "Beguiling", "Shadow", "Bursting", "Enfeebling", "Grasping", "Piercing", "Seeking"]
    .map(shot => iconURL(entryFor("gunn", "Arcane Shots: " + shot + " Arrow")));
  assert.equal(new Set(icons).size, 8);
  for (const key of Object.keys(styles)) assert.match(cardHTML(entryFor("dragon", key)), /hw-pc-dragon/);
  assert.match(entryFor("dragon", "Tiger Drop").cue, /10 ft/);
  assert.match(entryFor("dragon", "Signature Moves").cue, /Separate from mission Heat/);
});

test("Seeking Round shows the guided path and First Responder pairs healing by touch with the reaction", () => {
  const round = cardHTML(entryFor("gunn", "Arcane Shots: Seeking Arrow"));
  assert.match(round, /data-art="seeking-round"/);
  assert.match(round, /clear path.*Failure reveals its position/);
  const aid = cardHTML(entryFor("beacon", "First Responder"));
  assert.match(aid, /data-art="healing-touch"/);
  assert.match(aid, /Reaction.*5 ft.*\+5 HP/);
  assert.doesNotMatch(round + aid, /data-art="(?:iron|crossing|flight|rescue)"/);
});

test("the new art is keyed to the feature and survives cosmetic renames", () => {
  const gunn = entryFor("gunn", "Arcane Archer");
  assert.match(cardHTML(gunn), /data-art="magnum"/);
  assert.equal(iconURL({ ...gunn, title: "Workshop" }), iconURL(gunn));
  assert.match(cardHTML(entryFor("dragon", "Last Train")), /data-art="gate"/);
  assert.match(cardHTML(entryFor("dragon", "The Jacket Comes Off")), /data-art="kabukicho".*data-art="tattooback"/s);
  assert.match(cardHTML(entryFor("claims", "Inside Informant")), /Personnel.*VOID/s);
  assert.match(cardHTML(entryFor("claims", "Rival Intern")), /termination.*REVOKED/s);
});

test("Starshine uses the actual Channel Divinity pool, preserves uses, and has two Back Off costs", () => {
  const actor = character("Starshine", "Paladin", feature("Divine Sense", "1 + @abilities.cha.mod"),
    feature("Sacred Weapon"), feature("Turn the Unholy"), feature("Channel Divinity"),
    feature("Channel Divinity", "1"), feature("Lay on Hands", "15"));
  const before = structuredClone(actor);
  const changes = planUpdates(actor);
  const get = name => changes.find(c => c.name === name).activities;
  assert.deepEqual(get("Transformation").map(a => a.name), ["Justice", "Protection"]);
  assert.ok(get("Transformation").every(a => a.consumption.targets[0].target === "Channel Divinity"));
  assert.deepEqual(get("Back Off").map(a => a.consumption.targets.length), [1, 0]);
  assert.ok(get("Back Off").every(a => a.save.ability[0] === "wis" && a.save.dc.calculation === "spellcasting"));
  assert.equal(get("First Responder")[0].healing.custom.formula, "5");
  assert.equal(get("First Responder")[0].consumption.targets[0].target, "Lay on Hands");
  assert.equal(get("First Responder")[0].consumption.targets[0].value, "5");
  assert.equal(get("Call for Help")[0].activation.type, "bonus");
  const ops = updateOperations(actor, changes);
  assert.equal(ops[1].data.length, 1);
  assert.equal(ops[1].data[0].flags["hardwipe-ruleset"].playerCard, "First Responder");
  assert.ok(ops[0].updates.every(row => row["flags.hardwipe-ruleset.playerCard"] === row.name));
  assert.equal(ops[0].updates.length, 3);
  assert.ok(ops[0].updates.every(row => !("system.uses" in row)));
  assert.deepEqual(actor, before);
  actor.items.push(feature("First Responder"));
  assert.throws(() => planUpdates(actor), /already exists/);
});

test("Warlord repairs empty heals and only grants a free die on the four original Dodge choices", () => {
  const empty = [{ id: "old", type: "heal" }];
  const actor = character("Z𖹭ey", "Warlord", feature("Leadership Dice", "3", empty),
    ...["Dancer's Grace", "Graceful Entrance", "Battlefield Presence", "Distract"].map(n => feature(n)),
    ...["Rallying Mark", "Urgent Orders", "Helpful Word"].map(n => feature(n, "", empty)));
  const changes = planUpdates(actor);
  const get = name => changes.find(c => c.name === name).activities;
  assert.equal(get("Opening Act").length, 3);
  assert.ok(get("Opening Act").every(a => a.activation.type === "special"));
  assert.equal(get("Pass the Mic").length, 1);
  assert.equal(get("Pass the Mic")[0].consumption.targets[0].target, "Leadership Dice");
  assert.equal(get("Pass the Mic")[0].consumption.targets[0].scaling.mode, "amount");
  for (const change of changes) for (const action of change.activities) {
    assert.equal(generalMoveOf({ ...action, item: change.item }), null);
  }
  assert.equal(get("Leadership Dice").length, 0);
  for (const name of ["Distract", "Helpful Word", "Rallying Mark", "Urgent Orders"]) {
    const [paid, free] = get(name);
    assert.equal(paid.consumption.targets[0].target, "Leadership Dice");
    assert.equal(free.consumption.targets.length, 0);
    assert.equal(paid.type, "utility");
    assert.equal(paid.roll?.formula, name === "Helpful Word" ? undefined : "1d6");
  }
  const [updates] = updateOperations(actor, changes);
  assert.ok(updates.updates.some(row => row["system.activities.-=old"] === null));
  empty[0].healing = { number: 2 };
  assert.throws(() => planUpdates(actor), /Custom activity/);
});
