import { MODULE_ID, canControlActor, responsibleFor } from "./hardwipe-state.js";

const FLAG = "looks";
const CURRENT = "cardLook";
export const TRIGGERS = ["dodge", "turn", "short", "long"];

export function canChangeLooks(actor) {
  return actor?.type === "character" && !actor.isToken && !actor.pack && !actor.limited && canControlActor(actor);
}

// Stored paths can be read by another client on a turn change. Never accept markup or executable URLs.
export function imagePath(value) {
  if (typeof value !== "string") return "";
  const path = value.trim();
  if (!path || path.length > 4096 || /[\x00-\x1f\x7f<>"\\]/.test(path)) return "";
  try {
    const url = new URL(path, "https://foundry.invalid/");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    return /\.(png|webp|jpe?g|gif|avif|svg)$/i.test(url.pathname) ? path : "";
  } catch { return ""; }
}

export function readLooks(actor) {
  const flags = actor?.isToken ? null : actor?.flags?.[MODULE_ID];
  const saved = flags?.[FLAG];
  const looks = [];
  const ids = new Set();
  for (const row of Array.isArray(saved?.looks) ? saved.looks : []) {
    if (typeof row?.id !== "string" || !/^[a-zA-Z0-9]{16}$/.test(row.id) || ids.has(row.id)) continue;
    const portrait = imagePath(row.portrait);
    if (!portrait) continue;
    ids.add(row.id);
    looks.push({ id: row.id, name: String(row.name ?? "").slice(0, 64), portrait, token: imagePath(row.token) });
  }
  const sync = saved?.sync === true;
  const current = sync ? looks.find(row => row.portrait === actor.img && (!row.token || row.token === actor.prototypeToken?.texture?.src))
    : looks.find(row => row.id === flags?.[CURRENT]);
  const triggers = {};
  for (const key of TRIGGERS) {
    const id = saved?.triggers?.[key];
    triggers[key] = id === "random" || ids.has(id) ? id : "";
  }
  return { looks, sync, triggers, current };
}

export function pickLook(state, choice, actor) {
  if (choice !== "random") return state.looks.find(row => row.id === choice);
  const others = state.looks.filter(row => state.current ? row.id !== state.current.id : row.portrait !== actor.img);
  const pool = others.length ? others : state.looks;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function dodgeLook(actor) {
  const state = readLooks(actor);
  return pickLook(state, state.triggers.dodge, actor) ?? state.current;
}

// A token pair follows the world actor only on the active scene. Never change an unlinked copy.
export async function applyLook(actor, state, look, save = false) {
  if (!canChangeLooks(actor)) return;
  const changes = {};
  if (save) changes[`flags.${MODULE_ID}.${FLAG}`] = { looks: state.looks, sync: state.sync, triggers: state.triggers };
  if (!state.sync || save) changes[`flags.${MODULE_ID}.${CURRENT}`] = !state.sync && look ? look.id : null;
  if (look && state.sync) changes.img = look.portrait;
  if (!look?.token || !state.sync) return actor.update(changes);
  changes["prototypeToken.texture.src"] = look.token;
  const scene = game.scenes.active;
  const tokens = scene?.tokens.filter(t => t.actorLink && t.actorId === actor.id && t.texture.src !== look.token) ?? [];
  if (!tokens.length) return actor.update(changes);
  const updates = tokens.map(t => ({ _id: t.id, "texture.src": look.token }));
  await foundry.documents.modifyBatch([
    { action: "update", documentName: "Actor", updates: [{ _id: actor.id, ...changes }] },
    { action: "update", documentName: "Token", parent: scene, updates }
  ]);
}

export async function switchLook(actor, trigger, chosen) {
  if (!canChangeLooks(actor) || !actor.flags?.[MODULE_ID]?.[FLAG]) return;
  const state = readLooks(actor);
  if (!state.triggers[trigger]) return;
  const look = pickLook(state, chosen ?? state.triggers[trigger], actor);
  if (look && look !== state.current) await applyLook(actor, state, look);
}

export function registerLooks() {
  function report(error) {
    console.error(MODULE_ID, error);
    ui.notifications.error(game.i18n.localize("HARDWIPE.Looks.Failed"));
  }
  Hooks.on("combatTurnChange", combat => {
    const actor = combat.combatant?.actor;
    if (actor?.flags?.[MODULE_ID]?.[FLAG] && responsibleFor(actor)) void switchLook(actor, "turn").catch(report);
  });
  Hooks.on("dnd5e.restCompleted", (actor, result, config) => {
    if (["short", "long"].includes(config?.type)) void switchLook(actor, config.type).catch(report);
  });
  // Use the same random draw as the snapshot, only after the creating client successfully posts the card.
  Hooks.on("createChatMessage", (message, options, userId) => {
    const id = message.flags?.[MODULE_ID]?.dancerDodge?.lookId;
    if (!id || userId !== game.user.id) return;
    const actor = message.getAssociatedActor?.() ?? ChatMessage.implementation.getSpeakerActor(message.speaker);
    void switchLook(actor, "dodge", id).catch(report);
  });
}
