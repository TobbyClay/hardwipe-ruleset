import { escapeHTML as esc, MODULE_ID } from "./hardwipe-state.js";
import { entryFor, playerEntry, styleFor, opening, modes } from "./player-repertoire.js";

// Explicit GM action only. Use native activities for resource accounting, saves, heals and Turn.
function activity(name, activation, { range, affects, pool, cost = 1, roll, heal, save, duration } = {}) {
  const data = {
    type: heal ? "heal" : save ? "save" : "utility", name,
    activation: { type: activation, value: 1 },
    duration: duration ?? { units: "inst" },
    range: range ? { units: "ft", value: String(range) } : { units: "self" },
    target: { affects: affects ? { type: affects, count: "1" } : {}, prompt: !!affects },
    consumption: { spellSlot: false, targets: pool === undefined ? [] : [
      { type: "itemUses", target: pool, value: String(cost) }
    ] }
  };
  if (roll) data.roll = { formula: roll, name: "Leadership Die", prompt: false, visible: true };
  if (heal) data.healing = { types: ["healing"], custom: { enabled: true, formula: "5" } };
  if (save) data.save = { ability: ["wis"], dc: { calculation: "spellcasting" }, visible: true };
  return data;
}

function featurePlan(style, pool, hands) {
  if (style === "beacon") {
    const save = { range: 60, affects: "creature", save: true, duration: { value: "1", units: "minute" } };
    return [
      { old: "Divine Sense", name: "Call for Help", activities: [
        activity("Call for Help", "bonus", { range: 60, pool: "", duration: { value: "1", units: "round" } })
      ] },
      { name: "First Responder", activities: [
        activity("First Responder", "reaction", { range: 5, affects: "creature", heal: true, pool: hands, cost: 5 })
      ] },
      { old: "Sacred Weapon", name: "Transformation", choices: modes, activities: Object.keys(modes).map(mode =>
        activity(mode, "action", { pool, duration: { value: "1", units: "minute" } })) },
      { old: "Turn the Unholy", name: "Back Off", activities: [
        activity("Spend Channel Divinity", "action", { ...save, pool }),
        activity("End active Transformation", "action", save)
      ] }
    ];
  }
  const moves = ["Distract", "Rallying Mark", "Urgent Orders", "Helpful Word"].map(name => {
    const options = {
      range: ["Distract", "Helpful Word"].includes(name) ? 30 : 60,
      affects: ["Urgent Orders", "Helpful Word"].includes(name) ? "ally" : "creature",
      roll: name === "Helpful Word" ? null : "1d6"
    };
    return { old: name, name, preserve: true, activities: [
      activity("Spend 1 Leadership Die", "bonus", { ...options, pool }),
      // The Turn tracker interprets the word "Dodge" in activity names as taking that action.
      activity("Dancer follow-up • free die", "bonus", options)
    ] };
  });
  return [
    { old: "Dancer's Grace", name: "Stage Presence", activities: [] },
    { old: "Graceful Entrance", name: "Opening Act", choices: opening, activities: Object.keys(opening).map(choice => activity(choice, "special")) },
    { old: "Battlefield Presence", name: "Battlefield Presence", preserve: true, activities: [
      activity("Replace an attack", "special", { affects: "ally" }),
      activity("Dancer follow-up • 1 die", "special", { affects: "ally", pool })
    ] },
    { old: "Leadership Dice", name: "Leadership Dice", preserve: true, activities: [] },
    ...moves,
    { name: "Pass the Mic", activities: [activity("Two crew per die", "bonus", { range: 60, pool })] }
  ];
}

export function planUpdates(actor) {
  const style = styleFor(actor);
  if (!["idol", "beacon"].includes(style) || actor.isToken || actor.pack) return [];
  const items = Array.from(actor.items);
  const key = i => i.flags?.[MODULE_ID]?.playerCard ?? i.name;
  const own = name => items.filter(i => i.type === "feat" && (key(i) === name || i.name === name));
  const one = (name, pool = false) => {
    const hits = own(name).filter(i => !pool || i.system.uses?.max);
    if (hits.length !== 1) throw Error("Expected one " + name + (pool ? " resource pool." : " feature."));
    return hits[0];
  };
  const idol = style === "idol";
  const cls = items.find(i => i.type === "class" && key(i) === (idol ? "Warlord" : "Paladin"));
  if (Number(cls?.system.levels) !== 3) throw Error("This setup is for the level 3 sheet.");
  const pool = one(idol ? "Leadership Dice" : "Channel Divinity", true);
  const hands = idol ? null : one("Lay on Hands", true);
  const result = [];
  for (const spec of featurePlan(style, pool.id, hands?.id)) {
    const { name, old, preserve, choices, activities } = spec;
    if (items.some(i => i.type === "feat" && i.flags?.[MODULE_ID]?.playerFeature === 1 &&
        (i.flags[MODULE_ID].playerCard ?? i.name) === name)) continue;
    if (old !== name && own(name).length) throw Error(name + " already exists. Review it before applying changes.");
    const item = old ? one(old) : null;
    const original = Array.from(item?.system.activities ?? []);
    const expected = !idol ? "utility" : ["Leadership Dice", "Rallying Mark", "Urgent Orders", "Helpful Word"].includes(old) ? "heal" : null;
    if (original.length > 1 || original.some(a => a.type !== expected || a._source?.name ||
      a.healing?.custom?.formula || a.healing?.number || a.roll?.formula || a.effects?.length || a.macroData?.command)) {
      throw Error("Custom activity on " + old + ". No changes made.");
    }
    const detail = entryFor(style, name).cue;
    if (name === "Pass the Mic") {
      const consumption = activities[0].consumption;
      // Native scaling counts the first die. Further dice unlock at Warlord levels 6, 11 and 17.
      const steps = [6, 11, 17].map(level => `min(1, floor(@classes.warlord.levels / ${level}))`);
      consumption.scaling = { allowed: true, max: "1 + " + steps.join(" + ") };
      consumption.targets[0].scaling = { mode: "amount", formula: "1" };
    }
    const description = "<p>" + esc(detail) + "</p>" + Object.entries(choices ?? {}).map(([k, v]) =>
      "<p><strong>" + esc(k) + "</strong> • " + esc(v) + "</p>").join("");
    result.push({ item, name, activities, description: preserve ? null : description });
  }
  return result;
}

// A cosmetic rename only writes the name and the original lookup key. Keep all
// native identifiers, activity IDs, advancement references and pool links intact.
export function planSheet(actor) {
  if (!styleFor(actor) || actor.isToken || actor.pack) return [];
  const changes = planUpdates(actor);
  const replaced = new Set(changes.map(c => c.item?.id));
  for (const item of actor.items) {
    if (replaced.has(item.id) || item.flags?.[MODULE_ID]?.playerCard) continue;
    const card = playerEntry(item, actor);
    if (!card || card.title === card.key || card.title === item.name) continue;
    changes.push({ item, name: card.title, key: card.key });
  }
  return changes;
}

export function updateOperations(actor, changes) {
  const updates = [], data = [];
  for (const { item, name, key, activities, description } of changes) {
    if (key) {
      updates.push({ _id: item.id, name, [`flags.${MODULE_ID}.playerCard`]: key });
      continue;
    }
    const records = {};
    for (const activity of activities) {
      const id = foundry.utils.randomID();
      records[id] = { ...activity, _id: id };
    }
    if (item) {
      const patch = { _id: item.id, name, [`flags.${MODULE_ID}.playerFeature`]: 1, [`flags.${MODULE_ID}.playerCard`]: name };
      for (const old of item.system.activities) patch["system.activities.-=" + old.id] = null;
      for (const [id, value] of Object.entries(records)) patch["system.activities." + id] = value;
      if (description) patch["system.description.value"] = description;
      updates.push(patch);
    } else data.push({ type: "feat", name, flags: { [MODULE_ID]: { playerFeature: 1, playerCard: name } },
      system: { type: { value: "class" }, requirements: styleFor(actor) === "idol" ? "Warlord 3 (Dancer)" : "Paladin 3 (Devotion)",
        description: { value: description }, activities: records } });
  }
  const ops = [];
  if (updates.length) ops.push({ action: "update", documentName: "Item", parent: actor, updates });
  if (data.length) ops.push({ action: "create", documentName: "Item", parent: actor, data });
  return ops;
}

const pending = new Set();
export async function offerUpdates(actor) {
  if (!game.user.isGM || pending.has(actor)) return;
  pending.add(actor);
  try {
    const changes = planSheet(actor);
    if (!changes.length) return ui.notifications.info("No pending feature updates.");
    const revision = () => JSON.stringify(Array.from(actor.items, i => [i.id, i._stats?.modifiedTime, i.name]));
    const baseline = revision();
    const content = changes.map(c => `<p><strong>${esc(c.item?.name ?? "New")} → ${esc(c.name)}</strong><br>
      ${esc(c.key ? "Name only" : c.activities.map(a => a.name).join(" / ") || "Passive")}</p>${c.description ?? ""}`).join("");
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: "Review crew features · " + actor.name },
      content: `<p>A sheet backup downloads first. Name-only changes preserve existing rules. Other entries add or replace the listed activities. The GM resolves conditional triggers, movement, initiative swaps, modes and special defenses.</p>${content}`,
      defaultYes: false
    });
    if (!ok || !game.user.isGM) return;
    if (revision() !== baseline) throw Error("The sheet changed. Reopen the review.");
    const ops = updateOperations(actor, changes);
    await actor.exportToJSON();
    if (revision() !== baseline) throw Error("The sheet changed during backup. Reopen the review.");
    await foundry.documents.modifyBatch(ops);
    if (planSheet(actor).length) throw Error("Some changes did not persist. Review the sheet before retrying.");
    ui.notifications.info("Feature updates applied.");
  } finally { pending.delete(actor); }
}
