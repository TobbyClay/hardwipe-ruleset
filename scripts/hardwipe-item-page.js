import { MODULE_ID, escapeHTML, plainActivityLabel } from "./hardwipe-state.js";
import { CYBERWARE_SLOTS } from "./hardwipe-cyberware.js";
import { dollHTML, relicCue, relicItemHeader } from "./hardwipe-implant-cards.js";
import { frameOptions, gearBrand, makerFrame } from "./hardwipe-manufacturers.js";
import { renderWeaponPlate } from "./hardwipe-attacks.js";
import { itemDistance } from "./card-readout.js";
import { safeURL } from "./hardwipe-card-studio.js";
import { kagemushaPart, gangStamp, relicMask } from "./kagemusha.js";
import { refitHTML } from "./kagemusha-refits.js";

const TYPES = new Set(["feat", "weapon", "equipment", "consumable", "tool", "loot", "container"]);
const t = key => escapeHTML(game.i18n.localize("HARDWIPE.Page." + key));

const FLAG = "itemCover";
const PALETTES = { perk: "#ffae60", medic: "#a2ebcc", maelstrom: "#ff5f60", poster: "#ffcf60", gear: "#87deed" };
const ROWS = [0, 1, 2];

function layouts(item) {
  const options = [];
  if (kagemushaPart(item)) options.push("refit");
  if (item.type === "weapon") options.push("weapon");
  if (item.type !== "feat") options.push("gear");
  return [...options, "perk", "medic", "maelstrom", "poster"];
}

function imagePath(value) {
  return value.length <= 1024 && !/[\\\u0000-\u001f]/.test(value) && safeURL(value) && !value.startsWith("#");
}

// Never trust markup, classes, styles or image protocols from document flags.
export function readCover(item, data = item.flags?.[MODULE_ID]?.[FLAG]) {
  if (data === undefined && kagemushaPart(item)) data = { schema: 1, layout: "refit" };
  if (data?.schema !== 1 || !layouts(item).includes(data.layout)) return null;
  const str = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
  const art = str(data.art, 1025);
  return {
    schema: 1, layout: data.layout, title: str(data.title, 96), tag: str(data.tag, 42), badge: str(data.badge, 46),
    art: imagePath(art) ? art : "",
    frame: data.layout === "weapon" && makerFrame(data.frame) ? data.frame : "",
    color: typeof data.color === "string" && /^#[a-f0-9]{6}$/i.test(data.color) ? data.color : PALETTES[data.layout] ?? "#aaf8cd",
    showDescription: data.showDescription !== false,
    active: ROWS.includes(data.active) ? data.active : -1,
    rows: ROWS.map(i => ({ label: str(data.rows?.[i]?.label, 26), text: str(data.rows?.[i]?.text, 200) }))
  };
}

// Match nested and flattened updates, including Foundry's deletion keys.
export function guardCoverUpdate(item, changes) {
  if (game.user.isGM || !Object.keys(changes).some(key => key === "flags" || key.startsWith("flags."))) return true;
  const flags = foundry.utils.expandObject(changes).flags;
  const mod = flags?.[MODULE_ID];
  if (mod && (Object.hasOwn(mod, FLAG) || Object.hasOwn(mod, "-=" + FLAG))) return false;
  if (item.flags?.[MODULE_ID]?.[FLAG] !== undefined && (flags === null || mod === null || Object.hasOwn(flags ?? {}, "-=" + MODULE_ID))) return false;
  return true;
}

export function canShowPage(app, item, isGM) {
  return TYPES.has(item?.type) && !app.isEditMode && !app.editingDescriptionTarget
    && !item.limited && (isGM || item.system?.identified !== false) && !!readCover(item);
}

// Use the sheet's own enriched text, controls and links. Only add a visual heading in play mode.
// The choice belongs to this open window and never writes an Item or a user setting.
export function renderItemPage(app, root, reportError) {
  const item = app.item ?? app.document;
  const tab = root.querySelector('section.tab[data-tab="description"]');
  const header = root.querySelector(".sheet-header");
  root.querySelector(".hw-page-design")?.remove();
  root.querySelector(".hw-page-toggle")?.remove();
  tab?.querySelector(":scope > .hw-page")?.remove();
  root.classList.remove("hw-page-open");
  // D&D5e still shows the pack source and portrait on its unidentified sheet.
  root.classList.toggle("hw-unidentified-relic", !game.user.isGM && item?.system?.identified === false && !!kagemushaPart(item));
  if (tab && TYPES.has(item?.type) && game.user.isGM && app.isEditMode && app.isEditable && !app.editingDescriptionTarget) {
    const button = root.ownerDocument.createElement("button");
    button.type = "button";
    button.className = "hw-page-design";
    button.innerHTML = `<i class="fas fa-pen-ruler" inert></i> ${t(readCover(item) ? "Edit" : "Design")}`;
    button.addEventListener("click", () => editCover(app, item).catch(reportError));
    tab.prepend(button);
  }
  if (!tab || !header || !canShowPage(app, item, game.user.isGM) || tab.querySelector("prose-mirror")) return;
  if (!tab.querySelector('.item-descriptions > [data-target="system.description.value"], .editor-content')) return;

  const spec = readCover(item);
  const plate = buildPlate(item, spec, root.ownerDocument, app.id);
  if (!spec.showDescription && spec.layout !== "refit") plate.classList.add("hw-cover-only");
  const toggle = root.ownerDocument.createElement("button");
  toggle.type = "button";
  toggle.className = "hw-page-toggle always-interactive";
  const change = text => {
    root.classList.toggle("hw-page-open", !text);
    root.classList.toggle("hw-page-text", text);
    toggle.innerHTML = text ? `<i class="fas fa-id-card" inert></i>${t("Card")}`
      : `<i class="fas fa-align-left" inert></i>${t("Text")}`;
  };
  change(root.classList.contains("hw-page-text"));
  toggle.addEventListener("click", () => {
    change(root.classList.contains("hw-page-open"));
    tab.scrollTop = 0;
  });
  tab.prepend(plate);
  header.append(toggle);
}

function inkColor(hex) {
  const light = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * light[0] + 0.7152 * light[1] + 0.0722 * light[2] > 0.179 ? "#080c0f" : "#fff";
}

function buildPlate(item, spec, doc, uid, stage) {
  const plate = doc.createElement("div");
  plate.className = "hw-page hw-table";
  const part = kagemushaPart(item);
  const activities = item.system.activities?.filter?.(a => !a.isRider && a.canConfigure !== false) ?? [];
  if (part && spec.layout === "refit") {
    const refits = refitHTML(part, item.system.description.value, t);
    plate.classList.add("kg-card", "kg-" + part.key);
    if (refits) plate.classList.add("hw-has-refits");
    plate.innerHTML = `<div class="kg-part kg-${part.key}${part.fit ? " kg-wearer" : ""}">
      ${relicItemHeader(part, item)}${statRows(item, activities, !!refits && !part.fit)}${refits}</div>`;
  } else if (spec.layout === "weapon") {
    // Manufacturer and Card Studio styles are scoped to this class. No message ID, listeners or chat actions.
    plate.classList.add("chat-message", "hardwipe-attack-message", "hardwipe-weapon-message");
    renderWeaponPlate(plate, item, uid, spec.frame ? { card: null, line: spec.frame, stage } : { stage });
  } else {
    const maker = gearBrand(plate, item);
    const slot = spec.layout === "gear" && item.type === "equipment" && CYBERWARE_SLOTS.find(s => s.type === item.system.type?.value);
    const feature = spec.layout !== "gear";
    const kind = game.i18n.localize(CONFIG.Item.typeLabels[item.type] ?? item.type);
    const label = slot ? game.i18n.localize("HARDWIPE.Cyberware.Slot." + slot.id) : "";
    const family = slot ? game.i18n.localize("HARDWIPE.Implant.Cyberware") : kind;
    const action = activities[0]?.labels?.activation;
    const side = [maker, label || (feature && (item.system.requirements || action))].filter(Boolean).join(" / ");
    plate.classList.add(slot ? "hw-page-implant" : feature ? "hw-page-feature" : "hw-page-gear");
    const healing = spec.layout === "medic";
    plate.classList.add("hw-layout-" + spec.layout);
    plate.style.setProperty("--acc", spec.color);
    plate.style.setProperty("--on-acc", inkColor(spec.color));
    if (healing) plate.classList.add("hw-page-medic");
    const icon = slot ? "microchip" : healing ? "briefcase-medical" : feature ? "bolt" : "box-open";
    plate.innerHTML = `<div class="hw-file-type"><span><i class="fas fa-${icon}" inert></i>${escapeHTML(spec.tag || family)}</span>
      <span>${escapeHTML(spec.badge || side)}</span></div>
      <div class="hw-file-art">
        ${slot ? dollHTML(slot.id, label) : ""}
        ${spec.layout === "maelstrom" ? `<div class="kg-graft">${gangStamp()}${relicMask("vice")}</div>` : feature && spec.layout !== "poster" ? featureMark(healing) : ""}
        <div class="hw-file-icon"><img src="${escapeHTML(spec.art || item.img)}" alt=""></div>
        <strong>${escapeHTML(spec.title || item.name)}</strong>
      </div>${statRows(item, activities)}`;
  }
  for (const img of plate.querySelectorAll("img")) {
    img.addEventListener("error", () => {
      if (spec.art && img.getAttribute("src") === spec.art && item.img && item.img !== spec.art) img.src = item.img;
      else img.hidden = true;
    }, { once: true });
  }
  if (spec.layout !== "refit") {
    const rows = spec.rows.map(({ label, text }, i) => !label && !text ? "" :
      `<li${spec.active === i ? ' aria-current="step"' : ""}><b>${escapeHTML(label)}</b><span>${escapeHTML(text)}</span></li>`).join("");
    if (rows) plate.insertAdjacentHTML("beforeend", `<ol class="hw-cover-rows">${rows}</ol>`);
  }
  return plate;
}

// Perk artwork sits over a printed trauma cross or a split lightning bolt.
function featureMark(healing) {
  const shape = healing ? "M74 8H112V40H145V79H112V112H74V79H41V40H74Z"
    : "M83 6H145L103 46H134L47 117L72 67H42Z";
  const line = healing ? "M151 87H190L204 70L212 102L227 36L238 91L247 78L257 87H371L378 80H457"
    : "M146 89H184L209 64H220L195 89H221L246 64H257L232 89H438L456 71";
  return `<svg class="hw-perk-mark" viewBox="0 0 480 120" preserveAspectRatio="none" aria-hidden="true">
    <path fill="currentColor" d="${shape}"/><path d="${line}" fill="none" stroke="currentColor" stroke-width="2"/>
    <path d="M7 26V8H25M455 8H473V26M7 94V112H25M455 112H473V94" fill="none" stroke="currentColor" stroke-width="2"/>
  </svg>`;
}

// Current actor values come from D&D5e, including proficiency and ability modifiers.
function statRows(item, activities, gantry = false) {
  return activities.map(activity => {
    const labels = activity.labels ?? {};
    const damage = (Array.isArray(labels.damages) ? labels.damages : [])
      .map(d => d?.formula || d?.label).filter(Boolean).join(" + ");
    const save = String(labels.save ?? "").trim();
    // Gantry's encounter actions replace the static stat block. The relic has its own panel.
    if (gantry && activity.flags?.[MODULE_ID]?.relicTrigger) return "";
    const cue = gantry ? relicCue(activity, true) : "";
    if (!(damage || labels.toHit || save || cue)) return "";
    const abilities = save && Array.from(activity.save?.ability ?? []).join("/").toUpperCase();
    const reach = activity.attack?.type?.value === "ranged" || activity.flags?.[MODULE_ID]?.longRange
      ? itemDistance("ranged", item, activity) : labels.range;
    const stat = [labels.toHit, save, abilities, damage].filter(Boolean).join("  ·  ");
    return `<div class="hw-file-stat"><b>${escapeHTML(plainActivityLabel(activity.name))}</b>
      <span>${escapeHTML(reach)}</span><strong>${escapeHTML(stat)}</strong>
      ${cue ? `<div class="hw-file-cue">${cue}</div>` : ""}</div>`;
  }).join("");
}


async function editCover(app, item) {
  const canEdit = () => game.user.isGM && app.isEditable && app.isEditMode && app.item === item && !item.compendium?.locked;
  if (!canEdit()) return;
  const original = JSON.stringify(item.flags?.[MODULE_ID]?.[FLAG]);
  const options = layouts(item);
  const current = readCover(item);
  const layout = item.type === "feat" && item.system.activities?.some?.(a => a.type === "heal") ? "medic" : options[0];
  const initial = current ?? readCover(item, { schema: 1, layout });
  const field = (name, label, max, placeholder = "") => `<label>${t(label)}
    <input type="text" name="${name}" maxlength="${max}" value="${escapeHTML(initial[name])}" placeholder="${escapeHTML(placeholder)}"></label>`;
  const content = `<div class="hw-design">
    <div class="hw-design-fields">
      <label>${t("Layout")}<select name="layout">${options.map(id =>
        `<option value="${id}"${initial.layout === id ? " selected" : ""}>${t("Style." + id)}</option>`).join("")}</select></label>
      ${options.includes("weapon") ? `<label class="hw-design-frame">${t("Frame")}
        <select name="frame"><option value="">${t("UseChat")}</option>${frameOptions(initial.frame)}</select></label>` : ""}
      <div class="hw-design-custom">
        <div class="hw-design-pair">${field("title", "Title", 96, item.name)}
          <label>${t("Accent")}<input type="color" name="color" value="${initial.color}"></label></div>
        <div class="hw-design-pair">${field("tag", "Tag", 42)}${field("badge", "Badge", 46)}</div>
        <label>${t("Art")}<file-picker name="art" type="image" value="${escapeHTML(initial.art)}"></file-picker></label>
        <small>${t("ImageHint")}</small>
      </div>
      <div class="hw-design-rows">
        <label class="hw-design-check"><input type="checkbox" name="showDescription"${initial.showDescription ? " checked" : ""}>${t("Description")}</label>
        <strong>${t("Rows")}</strong>
        ${initial.rows.map(({ label, text }, i) => `<div class="hw-design-row">
          <input name="label${i}" type="text" maxlength="26" placeholder="${t("Label")} ${i+1}" aria-label="${t("Label")} ${i+1}" value="${escapeHTML(label)}">
          <textarea name="text${i}" maxlength="200" rows="2" placeholder="${t("Rule")} ${i+1}" aria-label="${t("Rule")} ${i+1}">${escapeHTML(text)}</textarea>
        </div>`).join("")}
        <label>${t("Highlight")}<select name="active"><option value="-1">${t("None")}</option>
          ${ROWS.map(i => `<option value="${i}"${initial.active === i ? " selected" : ""}>${t("Rule")} ${i+1}</option>`).join("")}</select></label>
      </div>
    </div>
    <div class="hw-design-right"><div class="hw-design-label">${t("Preview")}</div>
      <div class="hw-design-preview"></div><p>${t("Note")}</p></div>
  </div>`;
  const read = form => {
    const data = new foundry.applications.ux.FormDataExtended(form).object;
    const rows = ROWS.map(i => ({ label: data["label" + i], text: data["text" + i] }));
    return readCover(item, { ...data, schema: 1, rows, active: Number(data.active),
      showDescription: form.elements.showDescription.checked });
  };
  const result = await foundry.applications.api.DialogV2.wait({
    window: { title: game.i18n.localize("HARDWIPE.Page.Editor") + " · " + item.name, icon: "fas fa-pen-ruler" },
    classes: ["hardwipe-dialog", "hw-design-dialog"], position: { width: initial.layout === "weapon" ? 710 : 868 }, rejectClose: false, content,
    render: (_, dialog) => {
      const form = dialog.element.querySelector("form");
      const preview = form.querySelector(".hw-design-preview");
      const paint = event => {
        const layout = form.elements.layout.value;
        if (event?.target === form.elements.layout && PALETTES[layout]) form.elements.color.value = PALETTES[layout];
        form.querySelector(".hw-design-custom").hidden = ["refit", "weapon"].includes(layout);
        if (form.elements.frame) form.elements.frame.closest("label").hidden = layout !== "weapon";
        form.querySelector(".hw-design-rows").hidden = layout === "refit";
        const spec = read(form);
        if (spec) preview.replaceChildren(buildPlate(item, spec, form.ownerDocument, dialog.id, preview));
        const invalid = !form.querySelector(".hw-design-custom").hidden && !imagePath(String(form.querySelector("file-picker").value ?? "").trim());
        form.querySelector('button[data-action="apply"]').disabled = invalid;
        form.querySelector(".hw-design-custom small").textContent = game.i18n.localize("HARDWIPE.Page." + (invalid ? "ArtError" : "ImageHint"));
      };
      form.addEventListener("input", paint);
      form.addEventListener("change", paint);
      paint();
    },
    buttons: [
      { action: "apply", label: "HARDWIPE.Page.Save", icon: "fas fa-check", default: true,
        callback: (_, button) => ({ spec: read(button.form) }) },
      ...(current ? [{ action: "remove", label: "HARDWIPE.Page.Remove", icon: "fas fa-eraser",
        callback: () => ({ remove: true }) }] : []),
      { action: "cancel", label: "HARDWIPE.Page.Cancel", icon: "fas fa-xmark" }
    ]
  });
  if (!canEdit() || (!result?.remove && !result?.spec)) return;
  if (original !== JSON.stringify(item.flags?.[MODULE_ID]?.[FLAG])) throw new Error(game.i18n.localize("HARDWIPE.Page.Stale"));
  // A disabled relic needs an explicit opt-out. All other native items have no cover flag.
  if (result.remove && !kagemushaPart(item)) await item.unsetFlag(MODULE_ID, FLAG);
  else await item.setFlag(MODULE_ID, FLAG, result.remove ? false : result.spec);
  if (app.rendered && app.isEditMode) {
    app.element.classList.remove("hw-page-text");
    await app.changeMode();
  }
}
