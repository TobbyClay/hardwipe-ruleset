import { MODULE_ID, escapeHTML } from "./hardwipe-state.js";
import { hashSeed } from "./hardwipe-eye.js";
import { rerenderCards } from "./hardwipe-attack-cards.js";
import { cardField, frameLabel, itemLine, itemMaker, LINE_FLAG, makerFrame } from "./hardwipe-manufacturers.js";
import { openCardStudio, placesStatus, registerCardStudio, studioBodyHTML, studioCards } from "./hardwipe-card-studio.js";

/**
 * Legendary cards: a rare enough weapon can have a chat card of its own in place of the plain card and its maker's
 * style. The GM makes it from the crown on the weapon's attack card, one of two ways:
 * - its own card: a base design made this weapon's own, with its art, a hue, its title's type and colour and its own
 *   lines, saved on the weapon;
 * - a signature card: hand-built here for one known weapon, and on one weapon at a time. Each has a slot for a logo
 *   (the band's on Johnny's sleeve, a badge on the evidence bag): an image from the world's own files, which the GM
 *   sets once per card. Hardwipe ships no game logos or art;
 * - a studio card: written by the GM in HTML and CSS in the Card Studio (hardwipe-card-studio.js), and shared as files.
 * The GM opens a weapon's card from the crown on its attack card, or from its sheet (GM only).
 * The choice is saved on the item (`flags["hardwipe-ruleset"].cardIdentity`), so every card of that weapon wears it,
 * the ones already in chat too. Which weapons qualify is a rarity floor in the system's rarity order, so Custom D&D's
 * own tiers count as the GM ranks them. The verdict, the targets and the roll card keep their outcome colours
 * (styles/legendary.css). A player sees an unidentified weapon's plain card.
 */
export const FLAG = "cardIdentity";
const SETTING = "legendaryRarity";
const LOGOS = "legendaryLogos";
const ROOT = "hardwipe-legendary";
const t = key => game.i18n.localize(`HARDWIPE.Legend.${key}`);
const tx = key => escapeHTML(t(key));

/* Pure helpers (unit-tested) ----------------------------------------------------------------- */

/**
 * The rarity a weapon must reach: the chosen tier while it exists, else the top tier. Not D&D5e's "legendary" by
 * name: SC Item Rarity Colors can list D&D5e's tiers ahead of Custom D&D's, which would put every custom tier above it.
 */
export function rarityFloor(table, chosen) {
  const keys = Object.keys(table ?? {});
  if (chosen && keys.includes(chosen)) return chosen;
  return keys.at(-1) ?? "";
}

/** Whether a rarity is at or above the floor, in the table's order. No rarity never qualifies. */
export function reachesFloor(rarity, table, chosen) {
  const keys = Object.keys(table ?? {});
  const rank = keys.indexOf(String(rarity ?? ""));
  const floor = keys.indexOf(rarityFloor(table, chosen));
  return rank >= 0 && floor >= 0 && rank >= floor;
}

/** The item's rarity: D&D5e 6 keeps a set (`system.rarities`) and reads its first as `system.rarity`, the card's label. */
export function rarityKey(item) {
  return String(item?.system?.rarity?.value ?? item?.system?.rarity ?? "");
}

/** Title types a weapon's own card can use instead of its design's (styles/legendary.css has each stack). */
export const TITLE_FONTS = ["display", "serif", "typewriter", "mono", "brush", "script", "impact"];
const LIMITS = { art: 500, kicker: 48, subtitle: 72, badge: 20, quote: 160 };

/** A weapon's own card as stored, made safe: anything unknown or out of range falls back to the design's own. */
export function cleanOwn(own) {
  const text = key => String(own?.[key] ?? "").trim().slice(0, LIMITS[key]);
  const number = (value, min, max, fallback) => {
    const n = Math.round(Number(value));
    return value === "" || value === null || !Number.isFinite(n) ? fallback : Math.min(max, Math.max(min, n));
  };
  return {
    base: Object.hasOwn(BASES, own?.base) ? own.base : "",
    art: text("art"), artOpacity: number(own?.artOpacity, 10, 100, 35), hue: number(own?.hue, -180, 180, 0),
    font: TITLE_FONTS.includes(own?.font) ? own.font : "",
    color: /^#[0-9a-f]{6}$/i.test(own?.color ?? "") ? own.color.toLowerCase() : "",
    kicker: text("kicker"), subtitle: text("subtitle"), badge: text("badge"), quote: text("quote")
  };
}

/** A signature card's logo as stored: a path, trimmed and bounded (it is escaped where it is drawn). */
export function cleanLogo(path) {
  return String(path ?? "").trim().slice(0, LIMITS.art);
}

/**
 * What a flag asks for: the weapon's own card, a signature card, a studio card (one of `studio`, the world's), or null
 * (the plain card, a newer schema, a card that's gone).
 */
export function cardSpec(flag, studio = {}) {
  if (flag?.schema !== 1) return null;
  if (flag.mode === "signature") return Object.hasOwn(SIGNATURES, flag.signature) ? { kind: "signature", id: flag.signature } : null;
  if (flag.mode === "studio") return Object.hasOwn(studio, flag.studio) ? { kind: "studio", id: flag.studio } : null;
  if (flag.mode !== "own") return null;
  const own = cleanOwn(flag.own);
  return own.base ? { kind: "own", own } : null;
}

/** The card a viewer sees for a weapon: one is set, the weapon is rare enough, and a player knows what it is. */
export function cardDesign(item, { table, chosen, isGM, studio = {} }) {
  if (item?.type !== "weapon") return null;
  const spec = cardSpec(item.flags?.[MODULE_ID]?.[FLAG], studio);
  if (!spec) return null;
  if (item.system?.identified === false && !isGM) return null;
  // Studio copies of a corpo or gang frame have the same availability as that frame.
  if (spec.kind === "studio" && makerFrame(studio[spec.id]?.frame)) return spec;
  return reachesFloor(rarityKey(item), table, chosen) ? spec : null;
}

/** The other weapons wearing a signature or studio card (one weapon at a time: applying it elsewhere takes it off them). */
export function heldElsewhere(items, id, uuid, studio = {}) {
  return items.filter(item => item.uuid !== uuid && cardSpec(item.flags?.[MODULE_ID]?.[FLAG], studio)?.id === id);
}

/** A serial for the card, the same on every client: from the item, not the message. */
export function serialOf(uuid) {
  return String(hashSeed(uuid) % 10000).padStart(4, "0");
}

/* Shared pieces --------------------------------------------------------------------------------- */

const FILIGREE = '<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round">'
  + '<path d="M2 38V15C2 7.8 7.8 2 15 2h23"/><path d="M7 38V19c0-6.6 5.4-12 12-12h19"/>'
  + '<path d="M15 2c-2.4 6.4 1 11.4 6.6 11.4 5 0 6.6-5.8 3-7.4-2.8-1.2-5 1.8-2.6 3.6"/>'
  + '<path d="M2 15c6.4 2.4 11.4-1 11.4-6.6 0-1.4-.3-2.6-.8-3.6"/><circle cx="7.4" cy="7.4" r="1.7" fill="currentColor" stroke="none"/></svg>';
const CLIP = '<svg viewBox="0 0 14 38" fill="none" stroke-width="1.8" stroke-linecap="round">'
  + '<path d="M4.5 12V6a3.2 3.2 0 0 1 6.4 0v23a5.4 5.4 0 0 1-10.8 0V10" stroke="#aeb7bf"/></svg>';
const MARIGOLD = '<svg viewBox="0 0 24 24" fill="#ff9f1c">'
  + Array.from({ length: 10 }, (_, i) => `<ellipse cx="12" cy="5.6" rx="2.6" ry="5" transform="rotate(${i * 36} 12 12)"/>`).join("")
  + '<circle cx="12" cy="12" r="3.6" fill="#9a4207"/></svg>';
const PICADO = ["#ff4f9a", "#ff9f1c", "#2ec4b6", "#9b5de5", "#fee440", "#00bbf9", "#f15bb5", "#7bd389"];
const ENSO = '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-linecap="round">'
  + '<path d="M70 14C50 4 18 14 12 44S34 94 60 88s34-30 26-52" stroke-width="8" opacity="0.85"/>'
  + '<path d="M66 17C46 10 22 19 16 44s20 46 44 40" stroke-width="2.5" opacity="0.5"/></svg>';
const SCRAWL = '<svg class="hws-scrawl" viewBox="0 0 80 20" fill="none" stroke="#a8c8ff" stroke-width="1.4" stroke-linecap="round">'
  + '<path d="M2 14c6-10 9-10 9-3s3 6 7-4 6 9 10 2 4-8 8-1 7 3 11-3 6 5 10 1 8-2 14-3"/></svg>';
const STICKERS = '<svg class="hws-star" viewBox="0 0 24 24"><path d="M12 1l3.2 7 7.6.8-5.7 5.1 1.7 7.5L12 17.6 5.2 21.4l1.7-7.5L1.2 8.8 8.8 8z" fill="#ffe14d" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>'
  + '<svg class="hws-heart" viewBox="0 0 24 22"><path d="M12 21S1 13.7 1 7.2C1 3.6 3.7 1 7 1c2.2 0 4 1.2 5 3 1-1.8 2.8-3 5-3 3.3 0 6 2.6 6 6.2C23 13.7 12 21 12 21z" fill="#ff4fa3" stroke="#111" stroke-width="1.4"/></svg>'
  + '<svg class="hws-skull" viewBox="0 0 30 30"><path d="M15 3C8.4 3 4 7.6 4 13.4c0 3.6 1.7 6 4 7.4V25h14v-4.2c2.3-1.4 4-3.8 4-7.4C26 7.6 21.6 3 15 3z" fill="#fff" stroke="#111" stroke-width="1.4"/>'
  + '<circle cx="10.6" cy="13.6" r="2.8" fill="#111"/><circle cx="19.4" cy="13.6" r="2.8" fill="#111"/><path d="M13.6 19h2.8" stroke="#111" stroke-width="1.6"/>'
  + '<path d="M17 4l5-3.4 1 5.4zM17 4l-1.4 5.6 6.4-4.2z" fill="#ff4fa3" stroke="#111" stroke-width="1"/></svg>'
  + '<svg class="hws-bolt" viewBox="0 0 16 26"><path d="M10 1L1 15h6l-2 10 10-15H9z" fill="#3ff3ff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';

const title = p => `<div class="hardwipe-chat-title hwl-title">${p.name}</div>`;
const top = (p, label) => `${label}${p.templating ? "{{status}}" : status(p)}`;
const status = p => `<span class="hardwipe-attack-status">${p.status}</span>${p.control}`;
// What every card keeps, in the base card's order: the attack's kind, the chips, the verdict, the targets, the brief.
const tail = p => `${p.kind}${p.props}${p.verdict}${p.targets}${p.brief}${p.meta}`;
const joined = (...parts) => parts.filter(Boolean).join(" · ");
// A weapon's own lines and art, where its design has room for them.
const kicker = p => p.kicker ? `<div class="hwl-kicker">${p.kicker}</div>` : "";
const quote = p => p.quote ? `<div class="hwl-quote">${p.quote}</div>` : "";
const art = p => p.art ? `<img class="hwl-art" src="${p.art}" alt="" draggable="false">` : "";
// Preserve custom art in preference to the item's image, including the image slot in Studio copies.
const photo = (p, fallback = "") => {
  if (p.art) return "";
  const image = `<img class="hwl-item-photo hwl-fold" src="${p.img}" alt="" draggable="false">`;
  if (!p.templating) return p.img ? image : fallback;
  return `{{#img}}${image}{{/img}}${fallback ? `{{^img}}${fallback}{{/img}}` : ""}`;
};
const KATANA = '<svg class="hws-blade" viewBox="0 0 240 24">'
  + '<path d="M64 10.5C120 9 180 7 236 3.5c2-.1 3 .9 1.5 1.7C182 10.5 122 13.6 64 14.5z" fill="#d8dde2"/>'
  + '<path d="M64 13.6C122 12.8 182 10 237 5" stroke="#fff" stroke-width="0.8" fill="none" opacity="0.9"/>'
  + '<rect x="56" y="8.5" width="9" height="8" fill="#b8932f"/><ellipse cx="54" cy="12.5" rx="3" ry="9" fill="#1a1a1a" stroke="#b8932f"/>'
  + '<rect x="4" y="9.5" width="48" height="6" rx="2" fill="#2a0c0c"/>'
  + `<path d="${Array.from({ length: 8 }, (_, i) => `M${6 + i * 6} 9.5l6 6M${12 + i * 6} 9.5l-6 6`).join("")}" stroke="#b3141c" stroke-width="1.2"/>`
  + '<rect x="2" y="9" width="4" height="7" rx="1" fill="#b8932f"/></svg>';
const OUTCOMES = new Set(["attack", "pending", "hit", "critical", "miss", "mixed", "fumble"]);
const outcome = tone => OUTCOMES.has(tone) ? tone : "attack";
// When `p.templating` is set, a card writes itself out as a studio template: tokens in place of the logo, its line
// and its outcome's switches (see builtinTemplate).
const logoImg = (src, cls) => `<img class="hws-logo ${cls}" src="${src}" alt="" draggable="false">`;
const logoOr = (p, cls, fallback = "") => p.templating
  ? `{{#logo}}${logoImg("{{logo}}", cls)}{{/logo}}${fallback ? `{{^logo}}${fallback}{{/logo}}` : ""}`
  : p.logo ? logoImg(p.logo, cls) : fallback;
const say = (p, key) => p.templating ? "{{line}}" : tx(key);
const when = (p, tone, html, otherwise = "") => p.templating
  ? `{{#${tone}}}${html}{{/${tone}}}${otherwise ? `{{^${tone}}}${otherwise}{{/${tone}}}` : ""}`
  : outcome(p.tone) === tone ? html : otherwise;

/* The base designs ------------------------------------------------------------------------------ */

/**
 * The designs a weapon's own card starts from. Each lays out the card's parts in its own head; `p` holds them ready to
 * place: text already escaped, the shared blocks as HTML, and the weapon's own lines and art (empty for the design's
 * own). The panel each one shows the weapon in is `.hwl-show`: its art sits there, and its hue turns it.
 */
const BASES = {
  engraved: p => `<div class="hwl-rail">${top(p, `<span class="hwl-edition">${p.rarity}</span>`)}</div>
    <div class="hwl-plate hwl-show">${art(p)}${["tl", "tr", "bl", "br"].map(corner => `<i class="hwl-filigree is-${corner}">${FILIGREE}</i>`).join("")}
      ${photo(p)}${p.kicker || p.maker ? `<div class="hwl-over">${p.kicker || p.maker}</div>` : ""}${title(p)}
      <div class="hwl-rule"><i></i><b></b><i></i></div>
      <div class="hwl-sub">${p.subtitle || joined(p.type, `No. ${p.serial}`)}</div>${quote(p)}</div>
    ${tail(p)}`,
  holo: p => `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
    <div class="hwl-card hwl-show"><div class="hwl-window hwl-fold">${p.art || p.img ? `<img class="${p.art ? "is-art" : ""}" src="${p.art || p.img}" alt="" draggable="false">` : ""}<i class="hwl-seal">${p.badge || "✦"}</i></div>
      ${kicker(p)}<div class="hwl-namebox">${title(p)}<span class="hwl-num">No. ${p.serial}</span></div>
      <div class="hwl-sub">${p.subtitle || joined(p.type, p.maker)}</div>${quote(p)}<i class="hwl-foil"></i></div>
    ${tail(p)}`,
  evidence: p => `<div class="hwl-tab">${top(p, `<b>${tx("Evidence")}</b><span class="hwl-case">No. ${p.serial}</span>`)}</div>
    <div class="hwl-sheet hwl-show">${art(p)}<i class="hwl-clip hwl-fold">${CLIP}</i><div class="hwl-ticket"><div class="hwl-label">${p.kicker || tx("Item")}</div>
        <span class="hwl-stamp">${p.badge || tx("Stamp")}</span></div>
      ${photo(p)}${title(p)}${p.subtitle ? `<div class="hwl-sub">${p.subtitle}</div>` : ""}
      <dl class="hwl-fields hwl-fold"><div><dt>${tx("Class")}</dt><dd>${p.type || "—"}</dd></div>
        <div><dt>${tx("Grade")}</dt><dd>${p.rarity || "—"}</dd></div>
        <div><dt>${tx("Maker")}</dt><dd>${p.maker || `<s class="hwl-redact">${tx("Unknown")}</s>`}</dd></div></dl>${quote(p)}</div>
    ${tail(p)}`,
  neon: p => `<div class="hwl-top">${top(p, `<span class="hwl-tag">${p.rarity}</span>`)}</div>
    <div class="hwl-sign hwl-show">${art(p)}<i class="hwl-halo hwl-fold"></i>${photo(p)}${kicker(p)}${title(p)}
      <div class="hwl-sub">${p.subtitle || joined(p.type, p.maker)}</div>${quote(p)}</div>
    ${tail(p)}`,
  backstage: p => `<i class="hwl-dots"></i><div class="hwl-top">${top(p, `<span class="hwl-tour">${p.rarity}</span>`)}</div>
    <div class="hwl-pass hwl-show">${art(p)}<i class="hwl-strap hwl-fold"></i><i class="hwl-punch"></i><i class="hwl-slash"></i><i class="hwl-burn hwl-fold"></i>
      <div class="hwl-access">${p.badge || tx("AllAccess")}</div>${photo(p)}${kicker(p)}${title(p)}
      <div class="hwl-sub">${p.subtitle || joined(p.maker, p.type)}</div>${quote(p)}</div>
    ${tail(p)}`,
  gilded: p => `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
    <div class="hwl-picado hwl-fold">${PICADO.map(color => `<i style="--c:${color}"></i>`).join("")}</div>
    <div class="hwl-gold hwl-show">${art(p)}<div class="hwl-wreath"><i class="hwl-flower">${MARIGOLD}</i>${photo(p)}<i class="hwl-flower">${MARIGOLD}</i></div>
      ${kicker(p)}${title(p)}<div class="hwl-sub">${p.subtitle || joined(p.type, p.maker)}</div>${quote(p)}</div>
    ${tail(p)}`,
  ink: p => `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
    <div class="hwl-washi hwl-show">${art(p)}<div class="hwl-brush">${photo(p)}
        <div class="hwl-seal"><i class="hwl-enso hwl-fold">${ENSO}</i><span class="hwl-hanko">${p.badge || "悟"}</span></div></div>
      ${kicker(p)}${title(p)}<div class="hwl-sub">${p.subtitle || joined(p.maker, p.type)}</div>${quote(p)}</div>
    ${tail(p)}`,
  smartlink: p => `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
    <div class="hwl-screen hwl-show">${art(p)}${photo(p)}<div class="hwl-chat"><span class="hwl-face"><i></i><i></i><b></b></span>
      <span class="hwl-bubble">${p.badge || say(p, `Smartlink.${outcome(p.tone)}`)}</span></div>
      ${kicker(p)}${title(p)}<div class="hwl-sub">${p.subtitle || joined(p.type, p.maker)}</div>${quote(p)}</div>
    ${tail(p)}`
};
export const BASE_IDS = Object.keys(BASES);

/* The signature cards --------------------------------------------------------------------------- */

// Signatures print the item's maker on the trim. The illustration is specific to the weapon,
// and a GM's crest can replace it without replacing the actual item image.
const makerTrim = p => `<div class="hwl-top hws-imprint">${top(p, `<span class="hwl-rarity">${p.rarity}</span><span class="hws-maker">${p.maker}</span>`)}</div>`;
const imprint = (p, design) => `${makerTrim(p)}<div class="hws-printwork">${design}</div>${tail(p)}`;
const emblem = (p, drawing, viewBox = "0 0 100 100") => logoOr(p, "hws-device",
  `<svg aria-hidden="true" class="hws-device" viewBox="${viewBox}" fill="currentColor">${drawing}</svg>`);
const paired = (half, width = 100) => `${half}<g transform="translate(${width} 0) scale(-1 1)">${half}</g>`;

// All shapes are local to the card. No IDs or references shared by different chat messages.
const TIGER = paired(`<path d="M50 13 32 15Q8 -1 6 13L12 36 2 54 14 52 6 69 21 64 18 77 33 75 37 90 50 96Z"/>
  <path fill="#201538" d="M11 14 29 20 16 31ZM50 16 35 19 48 23 50 33ZM50 26 29 27 46 32 49 41 50 39ZM18 32 39 39 43 54 36 47 23 45 14 38 28 41ZM12 48 32 51 22 55ZM14 62 33 55 25 63ZM23 72 40 59 36 71ZM50 61 39 61 46 67 48 73 38 77 30 73 38 81 50 77ZM42 84 50 82 50 90Z"/>
  <path fill="#ff2187" d="M21 39 38 42 40 47 32 46Z"/><path fill="#21122b" d="M31 40 35 42 33 46Z"/>
  <path fill="#49e8ff" d="M10 12 26 18 17 20ZM34 66 39 58 42 61Z"/>`);
const CROWN = `<g fill="none" stroke="currentColor"><circle cx="50" cy="50" r="46" stroke-width="2"/>
  <circle cx="50" cy="50" r="41" stroke-width="3" stroke-dasharray="1 3"/><path d="M28 68Q50 60 72 68M36 73Q50 67 64 73" stroke-width="2"/></g>
  <path d="M20 35 36 46 50 25 64 46 80 35 72 62Q50 55 28 62Z"/><path fill="#183043" d="M50 36 55 47 50 53 45 47Z"/>
  <circle cx="50" cy="21" r="3"/><circle cx="18" cy="31" r="3"/><circle cx="82" cy="31" r="3"/>`;
const WINGS = paired(`<path d="M86 33C70 9 38 22 2 3 18 26 48 16 60 31 41 23 23 26 7 15 22 36 50 28 63 39 42 32 33 39 16 29 30 48 57 35 70 47 53 41 44 50 28 41 45 60 63 44 77 55 59 50 57 60 43 54 60 68 70 54 88 60L78 44Z"/>
  <g fill="none" stroke="currentColor" stroke-width="1.3"><path d="M74 48Q57 16 24 9M72 23 78 6M76 24 84 11M65 19 63 9M77 65 85 62"/></g>`, 240)
  + '<ellipse cx="120" cy="9" rx="29" ry="5" fill="none" stroke="currentColor" stroke-width="2"/>';
const MASK = paired(`<path d="M50 14 29 22 24 38 10 35 16 52 4 44 13 70 32 84 38 94 50 98Z"/>
  <path d="M2 0 14 15 26 20 22 34 10 28Z"/><path fill="#140e19" d="M50 20 32 26 31 31 48 27 46 43 50 56ZM15 40 44 49 39 57 26 54ZM17 57 29 58 40 68 50 64 50 81 37 81 29 70 20 68ZM36 85 50 87 50 91 42 90Z"/>
  <path fill="#fae0b8" d="M22 46 39 51 28 51ZM26 62 35 68 34 78ZM39 70 43 70 42 76ZM45 70 48 70 48 75Z"/>`);
const ROUND = `<path d="M50 1 62 33 99 35 70 57 80 94 50 73 20 94 30 57 1 35 38 33Z" fill="#f2cb86"/>
  <g transform="rotate(28 50 50)" stroke="#231817" stroke-width="3"><path d="M41 34Q42 19 50 8 58 19 59 34Z" fill="#d04024"/>
  <path d="M39 35H61V84H39ZM37 85H63V91H37Z" fill="#ffc356"/><path d="M44 37V79" stroke="#fff3c8"/><path d="M56 35V83" stroke-width="5"/></g>`;
const UNICORN = `<path d="M19 96 41 72 47 57 33 63 21 74 9 71 6 62 31 36 1 3 40 28 48 26 47 11 63 26 79 26 69 31Q89 32 97 53L80 44 95 66 78 55 91 78 71 64 77 85 62 72 58 94Z"/>
  <path fill="#141528" d="M20 94 50 63 58 43 54 66 48 76 65 51 55 80 42 93ZM14 61 37 39 24 57ZM31 43 45 38 40 45ZM11 66 16 63 13 68ZM50 19 60 30 54 30ZM63 33 82 49 68 43 80 58 64 47Z"/>
  <path stroke="#fff" stroke-width="1.6" d="M5 7 34 34M22 67 42 54M31 90 47 78"/>`;
const DRINK = `<g stroke="currentColor" fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="4">
  <path d="M8 30H92L50 73ZM50 73V91M30 92H70"/><path d="M20 41H79L50 71Z" fill="#ff3385" stroke="none"/>
  <path d="M42 58 78 6" stroke="#63f8f7"/><circle cx="61" cy="29" r="10" fill="#ff406c" stroke="#ffc5da" stroke-width="2"/>
  <path d="M16 6V22M8 14H24M83 63V75M77 69H89" stroke-width="2.5"/></g>`;
const WIDOW = paired(`<g fill="none" stroke="#131e1d" stroke-width="4" stroke-linejoin="round">
  <path d="M47 45 23 28 15 6M45 48 14 39 5 24M45 52 13 57 4 82M45 56 26 70 24 96"/></g>`)
  + `<g fill="#10191a"><ellipse cx="50" cy="29" rx="19" ry="23"/><circle cx="50" cy="54" r="10"/><path d="M43 60 46 71 50 64 54 71 57 60Z"/></g>
  <path d="M40 16H60L42 40H58Z" fill="#fa4723"/>`;
const PULSE = '<path d="M0 22H29L34 17 39 22 45 22 51 3 58 37 65 16 70 22H106" stroke="currentColor" stroke-width="2.5" fill="none"/>';
const SIGHT = `<g stroke="currentColor" fill="none" stroke-width="1.5"><circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="36" stroke-dasharray="1 4"/>
  <path d="M50 1V39M50 61V99M1 50H40M60 50H99M46 72H54M43 79H57"/></g><path d="M50 44 58 54 50 49 42 54Z"/>`;
const LILY = `<path d="M51 46Q18 34 28 16 14 35 38 42 2 34 5 54 14 40 39 49 12 54 18 72 22 59 46 51 26 80 45 90 35 75 51 54 68 76 55 86 82 79 57 53 83 60 83 74 96 49 62 48 86 37 94 53 91 28 60 43 82 21 66 11 72 30 53 42 60 5 42 12 55 22 51 46"/>
  <g fill="none" stroke="currentColor" stroke-width="1.4"><path d="M50 50Q53 13 94 12M50 50Q31 10 5 25M50 50Q35 25 51 3M50 50Q14 42 7 78M50 50Q65 29 99 34M50 50Q74 54 78 91M51 50Q44 70 52 100"/></g>
  <circle cx="94" cy="12" r="2"/><circle cx="5" cy="25" r="2"/><circle cx="51" cy="3" r="2"/><circle cx="7" cy="78" r="2"/><circle cx="97" cy="34" r="2"/><circle cx="78" cy="91" r="2"/>`;
const OPTIC = `<path d="M3 29 20 9H80L97 29 90 75 71 93H29L10 75Z" stroke="#6d706d" stroke-width="3" fill="#111516"/>
  <path d="M7 33 23 15H77L93 33 79 41H21ZM15 63H85L68 84H32Z" fill="#424748"/>
  <path d="M16 46H84L79 56H21Z" fill="#b61506"/><circle cx="62" cy="51" r="17" fill="#350607" stroke="#070808" stroke-width="4"/>
  <circle cx="62" cy="51" r="11" fill="#fc240e"/><circle cx="62" cy="51" r="6" fill="#fff3cd"/><path d="M34 69V80M43 69V80M52 69V80M61 69V80" stroke="#181819" stroke-width="5"/>`;

/**
 * Cards hand-built for one known weapon each. They take nothing from the editor: the weapon's name, type, maker, art and
 * the card's working parts go where each one has them.
 */
const SIGNATURES = {
  // Exhibit C, a sledgehammer used in a crime: tape across the top, the scene photo with its marker and scale, the bag.
  "exhibit-c": p => `<div class="hwl-top hws-tape">${top(p, `<span class="hws-tape-text">${tx("Sig.Tape")}</span>`)}</div>
    <div class="hws-scene">
      <div class="hws-photo hwl-fold">${p.img ? `<img src="${p.img}" alt="" draggable="false">` : ""}<i class="hws-ruler"></i><i class="hws-tent">C</i><i class="hws-spatter"></i><i class="hws-flash"></i></div>
      <div class="hws-bag"><div class="hws-zip"></div><div class="hws-print"><b>${tx("Sig.Print")}</b><span>#${p.serial}</span></div>
        ${logoOr(p, "is-badge")}${title(p)}<div class="hws-note">${tx("Sig.Recovered")}</div>
        <div class="hws-custody"><span>${tx("Sig.Custody")}</span>${SCRAWL}<em>${tx("Sig.Sealed")}</em></div></div>
    </div>
    ${tail(p)}`,
  // Johnny Silverhand's Malorian Arms 3516: a worn Samurai record sleeve, the record sliding out. The band's logo is
  // the GM's to add; without it the band's name is set in Hardwipe's own type.
  "malorian-3516": p => `${makerTrim(p)}
    <div class="hws-deck"><i class="hws-record hwl-fold"><i class="hws-label"><b>3516</b><small>${tx("Sig.Side")}</small></i></i>
      <div class="hws-sleeve"><i class="hws-ring"></i><i class="hws-burn"></i>
        <div class="hws-band">${logoOr(p, "is-band", `<b>${tx("Sig.Band")}</b>`)}</div>
        <div class="hws-artist">${tx("Sig.Artist")}</div>${photo(p)}${title(p)}
        <div class="hws-live">${tx("Sig.Tracks")}<span class="hws-sticker hwl-fold">${tx("Sig.Sticker")}</span></div></div></div>
    ${tail(p)}`,
  // Skippy, the talking smart pistol: a message thread, and it has a word on every shot.
  skippy: p => {
    const tone = outcome(p.tone);
    const lines = p.templating ? ["{{line}}"]
      : [t(`Sig.Skippy.${tone}`), tone === "pending" ? "" : t(`Sig.Skippy.${tone}2`)].filter(Boolean).map(line => escapeHTML(line));
    return `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
      <div class="hws-phone"><div class="hws-contact"><span class="hws-avatar">${logoOr(p, "is-avatar", "<i></i><i></i><b></b>")}</span>
        <div class="hws-who">${title(p)}<small>${when(p, "pending", tx("Sig.Typing"), tx("Sig.Online"))}</small></div>${photo(p)}</div>
        <div class="hws-thread">${lines.map(line => `<div class="hws-msg">${line}</div>`).join("")}
          ${when(p, "pending", '<div class="hws-msg hws-dots"><i></i><i></i><i></i></div>')}</div>
        <div class="hws-meta">${joined(p.maker, p.type)}<span class="hws-aim">${tx("Sig.Mode")}</span></div></div>
      ${tail(p)}`;
  },
  // Guts, Rebecca's shotgun: a card bombed with stickers in pink and cyan.
  guts: p => `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
    <div class="hws-bomb"><i class="hws-dots"></i><span class="hws-stickers hwl-fold">${STICKERS}${logoOr(p, "is-sticker")}</span><span class="hws-bang">${tx("Sig.Bang")}</span>
      <div class="hws-tag"><small>${tx("Sig.Hello")}</small><b>${tx("Sig.Owner")}</b></div>${photo(p)}${title(p)}
      <div class="hws-sub">${joined(p.type, p.maker)}</div></div>
    ${tail(p)}`,
  // Plan B, Dexter DeShawn's pistol, which pays for every shot from the wallet: the fixer's card, and the bill.
  "plan-b": p => `${makerTrim(p)}
    <div class="hws-deal"><div class="hws-bizcard">${logoOr(p, "is-crest", `<span class="hws-monogram">${tx("Sig.Monogram")}</span>`)}
        <div class="hws-fixer"><b>${tx("Sig.Dex")}</b><small>${tx("Sig.Fixer")}</small></div>${photo(p)}${title(p)}</div>
      <div class="hws-receipt hwl-fold"><b>${tx("Sig.PlanB.Head")}</b><span><i>${tx("Sig.PlanB.Shot")}</i><i>€$</i></span><b class="hws-barcode">#${p.serial}</b><em>${say(p, `Sig.PlanB.${outcome(p.tone)}`)}</em></div></div>
    ${tail(p)}`,
  // Overwatch, Panam Palmer's suppressed sniper rifle: the Badlands at dusk, its scope, the Aldecaldos.
  overwatch: p => `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
    <div class="hws-badlands"><i class="hws-sun"></i><i class="hws-mesa"></i>
      <span class="hws-scope hwl-fold"><i class="hws-cross"></i><small>${tx("Sig.Range")}</small></span>
      ${logoOr(p, "is-patch", `<span class="hws-patch">${tx("Sig.Aldecaldos")}</span>`)}
      ${photo(p)}${title(p)}<div class="hws-sub">${joined(tx("Sig.Panam"), p.maker)}</div></div>
    ${tail(p)}`,
  // Lizzie, the pink pistol from Judy's den at Lizzie's Bar: a braindance shard, a sticker, the Mox.
  lizzie: p => `<div class="hwl-top">${top(p, `<span class="hwl-rarity">${p.rarity}</span>`)}</div>
    <div class="hws-shard"><i class="hws-pins"></i>${logoOr(p, "is-sticker", '<span class="hws-heart">♥</span>')}
      <div class="hws-shard-label"><span class="hws-club">${tx("Sig.Lizzies")}</span>${photo(p)}${title(p)}<div class="hws-sub">${joined(tx("Sig.BD"), p.maker)}</div></div>
      <span class="hws-mox">${tx("Sig.Mox")}</span></div>
    ${tail(p)}`,
  // La Chingona Dorada, Jackie Welles' pistols, left on his ofrenda at El Coyote Cojo: candles, marigolds, his frame.
  "la-chingona-dorada": p => `${makerTrim(p)}
    <div class="hws-ofrenda"><i class="hws-glow"></i>
      <span class="hws-frame">${logoOr(p, "is-photo", `<i class="hws-flower">${MARIGOLD}</i>`)}<small>${tx("Sig.Jackie")}</small></span>
      <div class="hws-altar">${photo(p)}<span class="hws-petals hwl-fold">${MARIGOLD.repeat(3)}</span></div>
      <div class="hws-words">${title(p)}<div class="hws-sub">${tx("Sig.ParaJackie")}</div></div>
      <span class="hws-candles hwl-fold">${"<i></i>".repeat(5)}</span></div>
    ${tail(p)}`,
  // Satori, Saburo Arasaka's katana, taken in the Konpeki Plaza heist: a black lacquer case, the blade, a silk cord.
  satori: p => `${makerTrim(p)}
    <div class="hws-lacquer"><i class="hws-wave"></i><i class="hws-cord hwl-fold"></i>${logoOr(p, "is-mon", '<span class="hws-mon">荒坂</span>')}
      <div class="hws-slip">${title(p)}<div class="hws-sub">${joined(tx("Sig.Saburo"), tx("Sig.Konpeki"))}</div></div>${photo(p, KATANA)}</div>
    ${tail(p)}`,
  byakko: p => imprint(p, `<div class="hws-tattoo">${emblem(p, TIGER)}
    <div><span class="hws-hanko">白虎</span><small>${tx("Sig.byakkoPrint")}</small>${title(p)}${photo(p, KATANA)}</div></div>`),
  "her-majesty": p => imprint(p, `<div class="hws-dossier"><div class="hws-field">${emblem(p, CROWN)}
    <div><small>${tx("Sig.her-majestyPrint")}</small>${title(p)}</div></div>
    <div class="hws-negative"><i>#${p.serial}</i>${photo(p)}<b>${tx("Sig.Restricted")}</b></div></div>`),
  archangel: p => imprint(p, `<div class="hws-tour"><small>${tx("Sig.archangelPrint")}</small>
    <div class="hws-stage">${emblem(p, WINGS, "0 0 240 70")}${photo(p)}</div>${title(p)}</div>`),
  "jinchu-maru": p => imprint(p, `<div class="hws-camo"><div class="hws-shift">${emblem(p, MASK)}</div>
    <div class="hws-guard">${title(p)}${photo(p, KATANA)}<small>${tx("Sig.jinchu-maruPrint")}</small></div></div>`),
  "comrades-hammer": p => imprint(p, `<div class="hws-broadside"><div class="hws-sunburst">
    ${emblem(p, ROUND)}${photo(p)}<small>${tx("Sig.comrades-hammerPrint")}</small></div>${title(p)}</div>`),
  "black-unicorn": p => imprint(p, `<div class="hws-forge"><div class="hws-moon">${emblem(p, UNICORN)}</div>
    <div class="hws-etching">${title(p)}${photo(p, KATANA)}
      <svg aria-hidden="true" viewBox="0 0 160 12" fill="none" stroke="currentColor"><path d="M0 6H22M138 6H160M30 1V11M26 2 30 6 34 2M42 11V1L49 6 42 8M54 1 63 11M63 1 54 11M69 3 73 1V11M80 1V11M76 5 80 1 84 5M92 1 88 6 92 11 96 6ZM103 1V11L110 1V11M116 1 123 10V1L116 10M130 1V11L135 6Z"/></svg></div></div>`),
  "cocktail-stick": p => imprint(p, `<div class="hws-lounge"><div><small>${tx("Sig.cocktail-stickPrint")}</small>
    ${title(p)}${photo(p, KATANA)}</div>${emblem(p, DRINK)}</div>`),
  "widow-maker": p => imprint(p, `<div class="hws-snare"><div class="hws-web">${emblem(p, WIDOW)}</div>
    <div>${photo(p)}${title(p)}<small>${tx("Sig.widow-makerPrint")}</small></div></div>`),
  scalpel: p => imprint(p, `<div class="hws-sterile"><div class="hws-seal"><b>${tx("Sig.scalpelPrint")}</b>${emblem(p, PULSE, "0 0 106 40")}<small>№ ${p.serial}</small></div>
    <div class="hws-blister">${photo(p, KATANA)}</div>${title(p)}</div>`),
  rasetsu: p => imprint(p, `<div class="hws-nest"><div class="hws-sky"><i></i>${emblem(p, SIGHT)}${photo(p)}</div>
    <div class="hws-rangeplate">${title(p)}<small>${tx("Sig.rasetsuPrint")}</small></div></div>`),
  nehan: p => imprint(p, `<div class="hws-silk">${emblem(p, LILY)}<div class="hws-vow">
    <small>${tx("Sig.nehanPrint")}</small>${title(p)}${photo(p)}</div><span>荒坂</span></div>`),
  "ba-xing-chong": p => imprint(p, `<div class="hws-loader"><div class="hws-stencil"><small>${tx("Sig.ba-xing-chongPrint")}</small><i></i></div>
    <div class="hws-rack"><i></i>${photo(p)}${emblem(p, OPTIC)}<i></i></div>${title(p)}</div>`)
};
export const SIGNATURE_IDS = Object.keys(SIGNATURES);

/** The design's classes on the message (they reach the roll card below the head): "" for the plain card. */
export function rootClasses(spec) {
  if (spec?.kind === "signature") return `${ROOT} hwl-sig hwl-sig-${spec.id}`;
  if (spec?.kind === "studio") return `${makerFrame(spec.card?.frame) ? "" : ROOT + " "}hwc hwc-${spec.id}`;
  if (spec?.kind === "own") return `${ROOT} hwl-${spec.own.base}`;
  return "";
}

/**
 * A legendary head from the parts of the base one (hardwipe-attacks.js): the card adds the maker, the weapon's art and
 * the serial, and a weapon's own card its own lines, art, hue and title. The head keeps the base classes so the card's
 * own behaviour (folding, outcome) carries on.
 */
export function legendaryHeadHTML(spec, parts, item) {
  const p = { ...parts, maker: escapeHTML(itemMaker(item)), img: escapeHTML(item?.img ?? ""), serial: serialOf(item?.uuid),
    kicker: "", subtitle: "", badge: "", quote: "", art: "", logo: spec.kind === "own" ? "" : escapeHTML(cleanLogo(spec.logo)) };
  const head = (inner, classes = [], style = []) => `<div class="hardwipe-attack-head hardwipe-weapon-head hwl-head is-${parts.tone}${classes.map(c => ` ${c}`).join("")}"`
    + `${style.length ? ` style="${style.join(";")}"` : ""}>${inner}</div>`;
  if (spec.kind === "signature") return head(SIGNATURES[spec.id](p));
  // A studio card is the head's markup; Hardwipe adds a top row when the card places no {{status}}, and the working parts.
  if (spec.kind === "studio") {
    const row = placesStatus(spec.card) ? "" : `<div class="hwl-top"><span class="hwl-rarity">${p.rarity}</span>${status(p)}</div>`;
    return head(`${row}<div class="hwc-body">${studioBodyHTML(spec.card, p, status(p))}</div>${tail(p)}`);
  }
  const { own } = spec;
  for (const key of ["kicker", "subtitle", "badge", "quote", "art"]) p[key] = escapeHTML(own[key]);
  const classes = [own.hue && "has-hue", own.color && "has-color", own.font && `hwl-font-${own.font}`].filter(Boolean);
  const style = [own.hue && `--l-hue:${own.hue}deg`, own.color && `--l-title:${own.color}`, own.art && `--l-art:${own.artOpacity / 100}`].filter(Boolean);
  return head(BASES[own.base](p), classes, style);
}

/* The card -------------------------------------------------------------------------------------- */

function chosenFloor() {
  return game.settings.settings.has(`${MODULE_ID}.${SETTING}`) ? game.settings.get(MODULE_ID, SETTING) : "";
}

/** Whether a weapon is rare enough for a legendary card. */
export function canWearLegend(item) {
  return item?.type === "weapon" && reachesFloor(rarityKey(item), CONFIG.DND5E.itemRarity, chosenFloor());
}

/** The signature cards' logos in this world: card id -> image path. */
function signatureLogos() {
  return game.settings.settings.has(`${MODULE_ID}.${LOGOS}`) ? game.settings.get(MODULE_ID, LOGOS) ?? {} : {};
}

/** The card this viewer sees on a weapon's attack card, or null. A signature or studio card brings its logo. */
export function legendaryDesign(item) {
  const studio = studioCards();
  const spec = cardDesign(item, { table: CONFIG.DND5E.itemRarity, chosen: chosenFloor(), isGM: game.user.isGM, studio });
  if (spec?.kind === "studio") return { ...spec, card: studio[spec.id], logo: signatureLogos()[spec.id] ?? "" };
  return spec?.kind === "signature" ? { ...spec, logo: signatureLogos()[spec.id] ?? "" } : spec;
}

let weaponPreview = null;

/** The attack card's head for a weapon, drawn without a message (hardwipe-attacks.js gives it): for the editors. */
export function setWeaponPreview(preview) {
  weaponPreview = preview;
}

/** The GM can change the frame on any weapon, including ordinary weapons. */
export function legendControlHTML(item, { preview = false } = {}) {
  if (!game.user.isGM || item?.type !== "weapon" || item.compendium?.locked) return "";
  if (preview) return '<span class="hwl-pick" inert aria-hidden="true"><i class="fas fa-crown"></i></span>';
  const label = tx("Pick");
  return `<button type="button" class="hwl-pick" data-tooltip="${label}" aria-label="${label}"><i class="fas fa-crown" inert></i></button>`;
}

/** Mark the message with its card (or clear it). */
export function dressLegendary(element, spec) {
  element.classList.remove(ROOT, "hwc", ...[...element.classList].filter(name => /^hw[lc]-/.test(name)));
  const classes = rootClasses(spec);
  if (classes) element.classList.add(...classes.split(" "));
}

/** Wire the crown on an attack card: it opens the weapon's card. */
export function bindLegendControl(element, item) {
  element.querySelector(".hwl-pick")?.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    void editCard(item);
  });
}

/** What a weapon wears now, in a few words, for its sheet. */
function describeCard(spec, studio, item) {
  if (spec?.kind === "own") return `${t("Mode.own")} · ${t(`Design.${spec.own.base}`)}`;
  if (spec?.kind === "signature") return `${t("Mode.signature")} · ${t(`Sig.${spec.id}`)}`;
  if (spec?.kind === "studio") return `${t("Mode.studio")} · ${studio[spec.id].name}`;
  const frame = makerFrame(itemLine(item));
  return frame ? frameLabel(frame) : t("Mode.default");
}

/** The GM's section on a weapon's sheet (Details): what it wears, and the button that opens its card. */
function sheetSection(app, html) {
  const item = app.document;
  const root = html instanceof HTMLElement ? html : html?.[0];
  if (!game.user.isGM || item?.type !== "weapon" || !root) return;
  const tab = root.querySelector('.tab[data-tab="details"]');
  if (!tab || tab.querySelector(".hwl-sheet")) return;
  const studio = studioCards();
  const table = CONFIG.DND5E.itemRarity ?? {};
  const floor = rarityFloor(table, chosenFloor());
  const note = canWearLegend(item) ? t("Sheet.Hint")
    : game.i18n.format("HARDWIPE.Legend.Sheet.Floor", { tier: game.i18n.localize(table[floor]?.label ?? table[floor] ?? floor) });
  const section = document.createElement("fieldset");
  section.className = "hwl-sheet";
  section.innerHTML = `<legend>${tx("Pick")}</legend>
    <div class="form-group"><label>${tx("Sheet.Now")}</label>
      <div class="form-fields"><span class="hwl-sheet-now">${escapeHTML(describeCard(cardSpec(item.getFlag(MODULE_ID, FLAG), studio), studio, item))}</span>
        <button type="button" class="hwl-sheet-edit"><i class="fas fa-crown" inert></i> ${tx("Sheet.Edit")}</button></div>
      <p class="hint">${escapeHTML(note)}</p></div>`;
  section.querySelector(".hwl-sheet-edit").addEventListener("click", event => {
    event.preventDefault();
    void editCard(item);
  });
  const maker = tab.querySelector(".hardwipe-manufacturer");
  if (maker) maker.after(section);
  else tab.prepend(section);
}

/** A loaded stylesheet by its path. Foundry 14 imports module styles into a layer, so look inside imports too. */
function findSheet(path) {
  const walk = rules => {
    for (const rule of rules) {
      if (rule instanceof CSSImportRule) {
        if (rule.href.includes(path)) return rule.styleSheet;
        const inner = rule.styleSheet && walk(rule.styleSheet.cssRules);
        if (inner) return inner;
      } else if (rule.cssRules && !(rule instanceof CSSStyleRule)) {
        const inner = walk(rule.cssRules);
        if (inner) return inner;
      }
    }
    return null;
  };
  for (const sheet of document.styleSheets) {
    if (sheet.href?.includes(path)) return sheet;
    try { const found = walk(sheet.cssRules); if (found) return found; } catch { /* another origin's sheet */ }
  }
  return null;
}

/**
 * A built-in card written out as a studio card: its middle as a template (tokens for the weapon, its logo, its line and
 * its outcome's switches) and its rules from styles/legendary.css, made relative to the card. In the browser only.
 */
function builtinTemplate(kind, id) {
  if (kind === "maker") {
    const frame = makerFrame("maker:" + id);
    if (!frame) return null;
    // Keep the native art and outcome-dependent lettering live. Only the editable face and overrides
    // are stored in the world, so a copy doesn't freeze a weapon, its attack type or SVG identifiers.
    return {
      frame: frame.id, name: game.i18n.format("HARDWIPE.Studio.CopyOf", { name: frameLabel(frame) }),
      hint: frameLabel(frame), unique: false,
      html: `{{title}}
{{#img}}<figure class="hardwipe-attack-kind-row hw-item-image"><img src="{{img}}" alt="" draggable="false"></figure>{{/img}}
{{#logo}}<img class="custom-logo" src="{{logo}}" alt="">{{/logo}}
{{#line}}<div class="custom-line">{{line}}</div>{{/line}}`,
      css: `.custom-line { position: relative; margin: 4px 10px; color: var(--m-note); }
.custom-logo { position: absolute; right: 10px; top: 25px; width: 32px; height: 32px; object-fit: contain; }
/* .hwm-mark is the brand, .hardwipe-item-title the name and .hwm-plate the footer. */`
    };
  }
  const render = kind === "signature" ? SIGNATURES[id] : BASES[id];
  const tokens = { templating: true, tone: "attack", name: "{{name}}", type: "{{type}}", rarity: "{{rarity}}", maker: "{{maker}}", img: "{{img}}",
    serial: "{{serial}}", status: "", control: "", kind: "", props: "", verdict: "", targets: "", brief: "", meta: "",
    kicker: "", subtitle: "", badge: "", quote: "", art: "", logo: "" };
  const holder = document.createElement("template");
  holder.innerHTML = render(tokens);
  const html = holder.innerHTML.trim().replace(/<div class="hardwipe-chat-title hwl-title">\{\{name\}\}<\/div>/g, "{{title}}").replace(/\n\s+\n/g, "\n");
  const scope = kind === "signature" ? `hwl-sig-${id}` : `hwl-${id}`;
  const sheet = findSheet("/styles/legendary.css");
  const css = [];
  for (const rule of sheet?.cssRules ?? []) {
    if (!(rule instanceof CSSStyleRule) || !rule.selectorText.includes(`.${scope}`)) continue;
    const selector = rule.selectorText.replaceAll(`.chat-message.${scope}`, "&").replaceAll(`.${scope} `, "").replaceAll(`.${scope}`, "&");
    css.push(`${selector} { ${rule.style.cssText} }`);
  }
  const lineKey = { skippy: tone => `Sig.Skippy.${tone}`, "plan-b": tone => `Sig.PlanB.${tone}`, smartlink: tone => `Smartlink.${tone}` }[id];
  const name = kind === "signature" ? t(`Sig.${id}`) : t(`Design.${id}`);
  return { name: game.i18n.format("HARDWIPE.Studio.CopyOf", { name }), hint: kind === "signature" ? t(`Sig.${id}Hint`) : "",
    unique: kind === "signature", html, css: css.join("\n"),
    lines: lineKey ? Object.fromEntries([...OUTCOMES].map(tone => [tone, t(lineKey(tone))])) : {} };
}

/** Every weapon in the world's actors and items: where a signature card can be. Unlinked tokens follow their actor. */
function worldWeapons() {
  return [...game.items, ...game.actors.contents.flatMap(actor => [...actor.items])].filter(item => item.type === "weapon");
}

/** The editor's form as a flag. */
function flagFromForm(data, studio) {
  const mode = ["own", "signature", "studio"].includes(data.mode) ? data.mode : "default";
  return { schema: 1, mode, own: cleanOwn(data), signature: mode === "signature" && SIGNATURE_IDS.includes(data.signature) ? data.signature : null,
    studio: mode === "studio" && Object.hasOwn(studio, data.studio) ? data.studio : null };
}

async function editCard(item) {
  if (!game.user.isGM || item?.type !== "weapon" || item.compendium?.locked) return;
  const flag = item.getFlag(MODULE_ID, FLAG) ?? {};
  const studio = studioCards();
  const studioIds = Object.keys(studio).sort((a, b) => studio[a].name.localeCompare(studio[b].name));
  const spec = cardSpec(flag, studio);
  const own = cleanOwn(flag.own);
  own.base ||= BASE_IDS[0];
  const mode = spec?.kind ?? "default";
  const signature = spec?.kind === "signature" ? spec.id : "";
  const chosenStudio = spec?.kind === "studio" ? spec.id : "";
  const logos = signatureLogos();
  const weapons = worldWeapons();
  const checked = on => on ? " checked" : "";
  const field = (key, input, hint = "") => `<div class="form-group"><label>${tx(`Field.${key}`)}</label>
    <div class="form-fields">${input}</div>${hint ? `<p class="hint">${tx(hint)}</p>` : ""}</div>`;
  const textField = key => field(key, `<input type="text" name="${key}" maxlength="${LIMITS[key]}" value="${escapeHTML(own[key])}">`);
  const signatureChoice = id => {
    const holder = heldElsewhere(weapons, id, item.uuid)[0];
    const where = holder ? escapeHTML(game.i18n.format("HARDWIPE.Legend.SignatureHeld", { weapon: holder.name, owner: holder.actor?.name ?? "—" }))
      : tx(signature === id ? "SignatureHere" : "SignatureFree");
    return `<div class="hwl-sig-row"><label class="hwl-sig-choice"><input type="radio" name="signature" value="${id}"${checked(signature === id || (!signature && id === SIGNATURE_IDS[0]))}>
      <span><b>${tx(`Sig.${id}`)}</b><small>${tx(`Sig.${id}Hint`)}</small><em class="${holder ? "is-held" : ""}">${where}</em></span></label>
      ${field("logo", `<file-picker name="logo-${id}" type="image" value="${escapeHTML(logos[id] ?? "")}"></file-picker>`, `Sig.${id}Logo`)}</div>`;
  };
  const studioChoice = id => {
    const card = studio[id];
    const holder = card.unique ? heldElsewhere(weapons, id, item.uuid, studio)[0] : null;
    const where = holder ? escapeHTML(game.i18n.format("HARDWIPE.Legend.SignatureHeld", { weapon: holder.name, owner: holder.actor?.name ?? "—" }))
      : tx(!card.unique ? "StudioShared" : chosenStudio === id ? "SignatureHere" : "SignatureFree");
    return `<div class="hwl-sig-row"><label class="hwl-sig-choice"><input type="radio" name="studio" value="${id}"${checked(chosenStudio === id || (!chosenStudio && id === studioIds[0]))}>
      <span><b>${escapeHTML(card.name)}</b>${card.hint ? `<small>${escapeHTML(card.hint)}</small>` : ""}<em class="${holder ? "is-held" : ""}">${where}</em></span></label>
      ${field("logo", `<file-picker name="logo-${id}" type="image" value="${escapeHTML(logos[id] ?? "")}"></file-picker>`, "StudioLogo")}</div>`;
  };
  const content = `<div class="hwl-editor">
    <div class="hwl-ed-form">
      <p class="hint">${tx("PickHint")}</p>
      <div class="hwl-modes">${["default", "own", "signature", "studio"].map(key => `<label><input type="radio" name="mode" value="${key}"${checked(mode === key)}><span>${tx(key === "default" ? "FrameMode" : `Mode.${key}`)}</span></label>`).join("")}</div>
      <div class="hwl-ed-only is-default">${cardField(item, true, "makerLine")}</div>
      <div class="hwl-ed-only is-own"><p class="hint">${tx("OwnHint")}</p>
        ${field("base", `<select name="base">${BASE_IDS.map(id => `<option value="${id}"${own.base === id ? " selected" : ""}>${tx(`Design.${id}`)}</option>`).join("")}</select>`)}
        ${field("art", `<file-picker name="art" type="image" value="${escapeHTML(own.art)}"></file-picker>`)}
        ${field("artOpacity", `<input type="range" name="artOpacity" min="10" max="100" step="5" value="${own.artOpacity}">`)}
        ${field("hue", `<input type="range" name="hue" min="-180" max="180" step="5" value="${own.hue}">`)}
        ${field("font", `<select name="font"><option value="">${tx("Font.own")}</option>${TITLE_FONTS.map(id => `<option value="${id}"${own.font === id ? " selected" : ""}>${tx(`Font.${id}`)}</option>`).join("")}</select>`)}
        ${field("color", `<color-picker name="color" value="${own.color}"></color-picker>`, "Field.colorHint")}
        ${textField("kicker")}${textField("subtitle")}
        ${field("badge", `<input type="text" name="badge" maxlength="${LIMITS.badge}" value="${escapeHTML(own.badge)}">`, "Field.badgeHint")}
        ${field("quote", `<textarea name="quote" maxlength="${LIMITS.quote}" rows="2">${escapeHTML(own.quote)}</textarea>`)}</div>
      <div class="hwl-ed-only is-signature"><p class="hint">${tx("SignatureHint")}</p>${SIGNATURE_IDS.map(signatureChoice).join("")}</div>
      <div class="hwl-ed-only is-studio"><p class="hint">${tx(studioIds.length ? "StudioHint" : "StudioNone")}</p>${studioIds.map(studioChoice).join("")}
        <button type="button" class="hwl-open-studio"><i class="fas fa-pen-ruler" inert></i> ${tx("OpenStudio")}</button></div>
    </div>
    <div class="hwl-ed-preview"><div class="hwl-ed-stage"></div></div>
  </div>`;
  const FormData = foundry.applications.ux.FormDataExtended;
  const picked = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.format("HARDWIPE.Legend.PickTitle", { name: item.name }), icon: "fas fa-crown" },
    classes: ["hardwipe-dialog", "is-legend"],
    position: { width: 760 },
    content,
    rejectClose: false,
    // The preview follows the form as the GM edits it.
    render: (event, dialog) => {
      const form = dialog.element.querySelector("form");
      const stage = dialog.element.querySelector(".hwl-ed-stage");
      dialog.element.querySelector(".hwl-open-studio")?.addEventListener("click", () => openCardStudio());
      // Keep the window on the screen as a mode or the preview makes it taller, so Apply stays in reach.
      const fit = () => requestAnimationFrame(() => {
        const box = dialog.element.getBoundingClientRect();
        if (box.bottom > window.innerHeight - 10) dialog.setPosition({ top: Math.max(10, window.innerHeight - box.height - 10) });
      });
      const draw = () => {
        const data = new FormData(form).object;
        const next = cardSpec(flagFromForm(data, studio), studio);
        if (next && next.kind !== "own") next.logo = data[`logo-${next.id}`];
        if (next?.kind === "studio") next.card = studio[next.id];
        weaponPreview?.(stage, item, next, "attack", data.makerLine);
        fit();
      };
      form.addEventListener("input", draw);
      form.addEventListener("change", draw);
      draw();
    },
    buttons: [
      { action: "apply", label: "HARDWIPE.Legend.Apply", icon: "fas fa-check", default: true, callback: (event, button) => {
        const data = new FormData(button.form).object;
        const kept = Object.fromEntries(Object.entries(logos).filter(([id]) => !SIGNATURE_IDS.includes(id) && !studioIds.includes(id)));
        return { flag: flagFromForm(data, studio), line: data.makerLine,
          logos: { ...kept, ...Object.fromEntries([...SIGNATURE_IDS, ...studioIds].map(id => [id, cleanLogo(data[`logo-${id}`])]).filter(([, path]) => path)) } };
      } },
      { action: "cancel", label: "Cancel", icon: "fas fa-xmark" }
    ]
  });
  if (!picked?.flag || !game.user.isGM || item.compendium?.locked) return;
  const { flag: next, logos: chosen } = picked;
  if ((next.mode === "signature" && !next.signature) || (next.mode === "studio" && !next.studio)) next.mode = "default";
  // The logos belong to the cards, wherever they are: one setting for the world.
  if (!foundry.utils.equals(chosen, logos)) await game.settings.set(MODULE_ID, LOGOS, chosen);
  // A signature card, and a studio card made unique, is on one weapon at a time: applying it here takes it off any other.
  const unique = next.mode === "signature" ? next.signature : next.mode === "studio" && studio[next.studio]?.unique ? next.studio : null;
  if (unique) {
    for (const other of heldElsewhere(worldWeapons(), unique, item.uuid, studio)) await other.setFlag(MODULE_ID, FLAG, { schema: 1, mode: "default" });
  }
  const changes = { [`flags.${MODULE_ID}.${FLAG}`]: next };
  if (next.mode === "default" && (picked.line === "" || makerFrame(picked.line))) {
    changes[`flags.${MODULE_ID}.${LINE_FLAG}`] = picked.line;
  }
  await item.update(changes);
}

/** The floor's choices, read when the settings open: Custom D&D can change the rarity list without a reload. */
function rarityChoices() {
  const table = CONFIG.DND5E.itemRarity ?? {};
  const label = key => game.i18n.localize(table[key]?.label ?? table[key] ?? key);
  const auto = rarityFloor(table, "");
  return {
    "": game.i18n.format("HARDWIPE.Legend.RarityAuto", { tier: auto ? label(auto) : "—" }),
    ...Object.fromEntries(Object.keys(table).map(key => [key, label(key)]))
  };
}

export function registerLegendary() {
  game.settings.register(MODULE_ID, SETTING, {
    name: "HARDWIPE.Legend.Rarity", hint: "HARDWIPE.Legend.RarityHint", scope: "world", config: true,
    type: String, default: "", choices: rarityChoices, onChange: () => rerenderCards()
  });
  game.settings.register(MODULE_ID, LOGOS, { scope: "world", config: false, type: Object, default: {}, onChange: () => rerenderCards() });
  registerCardStudio({
    preview: (...args) => weaponPreview?.(...args), weapons: worldWeapons, builtin: builtinTemplate,
    starts: { signatures: SIGNATURE_IDS, bases: BASE_IDS, label: (kind, id) => t(kind === "signature" ? `Sig.${id}` : `Design.${id}`) },
    logos: signatureLogos, setLogos: logos => game.settings.set(MODULE_ID, LOGOS, logos), onChange: () => rerenderCards()
  });
  Hooks.on("renderItemSheet5e", sheetSection);
  // A new card, rarity or identification redraws that weapon's cards already in the log.
  Hooks.on("updateItem", (item, changes) => {
    if (item.type !== "weapon") return;
    const has = path => foundry.utils.hasProperty(changes, path);
    if (has(`flags.${MODULE_ID}.${FLAG}`) || has("system.rarities") || has("system.rarity") || has("system.identified")) {
      rerenderCards(message => message.getAssociatedItem?.()?.uuid === item.uuid);
    }
  });
}
