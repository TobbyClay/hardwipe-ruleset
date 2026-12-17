import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CyberwareManager as cyber } from "../scripts/hardwipe-cyberware.js";
import { kagemushaPart } from "../scripts/kagemusha.js";
import { itemDistance } from "../scripts/card-readout.js";
import { isAttackAction, slotFor } from "../scripts/hardwipe-turn.js";

const H = "hardwipe-ruleset";
const getProperty = (obj, path) => path.split(".").reduce((value, k) => value?.[k], obj);
const setProperty = (obj, path, value) => {
  const steps = path.split(".");
  const key = steps.pop();
  steps.reduce((o, k) => o[k] ??= {}, obj)[key] = value;
};
globalThis.foundry = { utils: { getProperty, setProperty } };
globalThis.ui = { notifications: { warn() {} } };
globalThis.game = { user: { isGM: true }, i18n: { localize: key => key } };
const read = (part, fit = "gantry") => JSON.parse(readFileSync(new URL(
  `../packs/_source/kagemusha/${fit}-${part}.json`, import.meta.url)));
const limbs = ["vice", "rivet", "kickstart", "lockdown"];
const activity = (item, name) => Object.values(item.system.activities).find(a => a.name === name);
function actorWithFrame() {
  game.user.isGM = true;
  const items = limbs.map(key => read(key));
  const actor = { documentName: "Actor", isOwner: true, clinic: false, items,
    getFlag: () => ({ ripperDoc: actor.clinic }),
    async updateEmbeddedDocuments(type, updates, options = {}) {
      assert.equal(type, "Item");
      for (const patch of updates) {
        const item = items.get(patch._id);
        assert.ok(cyber._onPreUpdateItem(item, patch, options));
        for (const [key, value] of Object.entries(patch)) {
          if (key === "system") Object.assign(item.system, value);
          else setProperty(item, key, value);
        }
      }
    }
  };
  items.push(read("vice","refit-1"),read("vice","player"),read("lockdown","player"));
  for (const item of items.slice(-2)) delete item.flags[H].kagemusha;
  items.get = id => items.find(i => i.id === id);
  items.contents = [...items];
  for (const item of items) Object.assign(item, { actor, id: item._id,
    getFlag: (mod, key) => item.flags[mod]?.[key],
    update: patch => actor.updateEmbeddedDocuments("Item", [patch]) });
  return actor;
}

test("identity is explicit, slot-bound, valid after renaming and GM controlled", () => {
  const [v] = actorWithFrame().items;
  v.name = "Clamp";
  assert.equal(kagemushaPart(v).key, "vice");
  game.user.isGM = false;
  assert.equal(cyber._onPreUpdateItem(v, { [`flags.${H}.kagemusha.part`]: "rivet" }), false);
  for (const part of ["__proto__", "toString", "kickstart", "", null]) {
    v.flags[H].kagemusha.part = part;
    assert.equal(kagemushaPart(v), null);
  }
  v.flags[H].kagemusha = { part: "vice", fit: 4 };
  assert.equal(kagemushaPart(v), null);
});

test("all four work together, duplicate sides replace, and conventional packages stay exclusive", async () => {
  const a = actorWithFrame(), [v,r,k,l,v2,arms,legs] = a.items;
  for (const item of [v,r,k,l]) await cyber.install(item);
  assert.ok([v,r,k,l].every(i => cyber.isOperational(i)));
  assert.equal(cyber.getContext(a).slots.filter(s => s.occupied).length, 2);
  assert.equal(cyber.getContext(a).slots.find(s => s.id === "legs").selfSwap, false);
  await cyber.install(v2);
  assert.deepEqual([v,r,v2].map(i => cyber.isOperational(i)), [false,true,true]);
  await cyber.install(v2,false);
  assert.ok(cyber.isOperational(r));
  await cyber.install(v);
  await cyber.install(arms);
  assert.deepEqual([v,r,v2,arms].map(i => cyber.isOperational(i)), [false,false,false,true]);
  await cyber.install(legs);
  assert.ok(cyber.isOperational(legs) && !cyber.isOperational(k) && !cyber.isOperational(l));
});

test("rest preview and completion agree for both pairs, including the clinic requirement", async () => {
  const a = actorWithFrame();
  game.user.isGM = false;
  for (const item of a.items.slice(0,4)) await cyber.queueInstall(item);
  assert.deepEqual(cyber.restOutcome(a).map(p => p.blocked), Array(4).fill("service"));
  const result = {};
  cyber._onPreRestCompleted(a,result,{ type: "short" });
  assert.equal(result.updateItems.length,0);
  a.clinic = true;
  assert.deepEqual(cyber.restOutcome(a).map(p => p.blocked), Array(4).fill(null));
  cyber._onPreRestCompleted(a,result,{ type: "long" });
  assert.equal(result.updateItems.length,4);
  await a.updateEmbeddedDocuments("Item",result.updateItems,{ isRest:true });
  assert.equal(a.items.filter(i => cyber.isOperational(i)).length,4);
  assert.equal(cyber.restOutcome(a).length,0);
});

test("paired swaps cancel independently, whole-region replacements cancel as one", async () => {
  const a = actorWithFrame(), [v,r,,,v2,arms,legs] = a.items;
  await cyber.queueInstall(v);
  await cyber.queueInstall(r);
  await cyber.cancelQueued(r);
  assert.equal(cyber.getState(v).pending,"install");
  await cyber.install(v);
  await cyber.install(r);
  await cyber.queueInstall(arms);
  assert.deepEqual([v,r,arms].map(i => cyber.getState(i).pending),["remove","remove","install"]);
  await cyber.queueInstall(v2);
  assert.deepEqual([v,r,v2,arms].map(i => cyber.getState(i).pending),["remove",null,"install",null]);
  await cyber.queueInstall(arms);
  await cyber.cancelQueued(v);
  assert.equal(cyber.restOutcome(a).length,0);
  await cyber.queueInstall(legs);
  assert.equal(cyber.restOutcome(a)[0].blocked,null);
});

test("invalid plans, unauthorized installation and non-operational activities are blocked", async () => {
  const a = actorWithFrame(), [v,r,,,duplicate] = a.items;
  a.clinic = true;
  game.user.isGM = false;
  assert.equal(await cyber.install(v),false);
  assert.equal(cyber._onPreUseActivity({item:v}),false);
  for (const item of [v,r,duplicate]) item.flags[H].cyberware.pending = "install";
  assert.ok(cyber.restOutcome(a).every(p => p.blocked === "conflict"));
  const result = {deleteItems:[duplicate.id]};
  cyber._onPreRestCompleted(a,result,{type:"long"});
  assert.equal(result.updateItems.length,2);
  game.user.isGM = true;
  await cyber.install(v);
  for (const key of ["disabled","damaged"]) {
    v.flags[H].cyberware[key] = true;
    assert.equal(cyber._onPreUseActivity({item:v}),false);
    v.flags[H].cyberware[key] = false;
  }
  assert.equal(cyber._onPreUseActivity({item:v}),true);
});

test("Gantry uses native Strength attacks, bonus Toss and a separate Strength save", () => {
  const [v,r,k,l] = limbs.map(key => read(key));
  for (const [item,name,n,sides,type,dist] of [[v,"Strike",2,8,"bludgeoning","Reach 5 ft"],
    [r,"Punch",1,10,"bludgeoning","Reach 5 ft"],[r,"Nail shot",2,6,"piercing","30/60 ft"]]) {
    const act=activity(item,name), die=act.damage.parts[0];
    assert.ok(isAttackAction(act));
    assert.equal(item.system.proficient,1);
    assert.equal(act.attack.ability,"str");
    assert.deepEqual([die.number,die.denomination,die.bonus,die.types],[n,sides,"@mod",[type]]);
    assert.equal(itemDistance(act.attack.type.value,item,act),dist);
  }
  assert.equal(activity(v,"Strike").flags[H].escapeDC,17);
  assert.equal(activity(v,"Toss").activation.type,"bonus");
  for (const act of [activity(v,"Toss"),activity(r,"Rip free")]) {
    const die=act.damage.parts[0];
    assert.deepEqual([act.type,die.number,die.denomination,die.bonus,die.types],["damage",2,6,"",[]]);
  }
  assert.deepEqual(activity(k,"Landing").save,{ability:["str"],dc:{calculation:"",formula:"17"}});
  assert.ok(Object.values(l.system.activities).every(act => act.type === "utility"));
  assert.ok(!Object.values(v.system.activities).some(act => act.type === "save"));
});

test("each refit uses its own dice and range, and every piece has a no-cost relic activity", () => {
  const ids=new Set();
  for (const [index,fit] of ["player","refit-1","full-size","gantry"].entries()) {
    const [v,r,k,l]=limbs.map(key => read(key,fit));
    for (const item of [v,r,k,l]) {
      assert.ok(kagemushaPart(item));
      assert.equal(cyber.getState(item).installed,false);
      assert.ok(!ids.has(item._id));
      ids.add(item._id);
      const trigger=activity(item,kagemushaPart(item).job);
      assert.equal(slotFor(trigger.activation.type),null);
      assert.equal(trigger.flags[H].relicTrigger,true);
    }
    assert.equal(!!activity(k,"Landing"),index>=2);
    assert.equal(!!activity(v,"Toss"),index===3);
    const formulas=[activity(v,"Strike"),activity(r,"Punch"),activity(r,"Nail shot")].map(a=>{
      const d=a.damage.parts[0];
      return d.number+"d"+d.denomination;
    });
    assert.deepEqual(formulas,[["1d8","1d6","1d6"],["1d10","1d8","1d8"],["2d8","1d10","2d6"]][Math.min(index,2)]);
    assert.equal(itemDistance("ranged",r,activity(r,"Nail shot")),index?"30/60 ft":"30 ft");
  }
});
