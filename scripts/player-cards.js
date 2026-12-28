import { MODULE_ID, escapeHTML as esc } from "./hardwipe-state.js";
import { imagePath, readLooks } from "./hardwipe-looks.js";
import { arrivalWindow } from "./hardwipe-attack-cards.js";
import { entryFor, isIdolName, playerEntry, styleFor, styles, titles, opening, modes } from "./player-repertoire.js";
import { iconURL, idolName } from "./player-art.js";
import { featurePrint } from "./player-prints.js";
import { offerUpdates } from "./player-features.js";

function variant(card, choice) {
  const variants = card.key === "Transformation" ? modes : card.key === "Opening Act" ? opening : null;
  if (!variants) return "";
  if (Object.hasOwn(variants, choice)) return `<div>${esc(variants[choice])}</div>`;
  return Object.entries(variants).map(([label, text]) => `<div><b>${esc(label)}</b> · ${esc(text)}</div>`).join("");
}

export function cardHTML(card, { portrait, choice, reference = false } = {}) {
  const { style, title, key, cue } = card;
  const mode = key === "Transformation" && Object.hasOwn(modes, choice);
  const showChoice = choice && !mode && choice !== key && choice !== title;
  return `<section class="hw-pc hw-pc-${style}">
    ${reference ? '<div class="hw-pc-strip">Reference</div>' : ""}
    ${featurePrint(card, imagePath(portrait), choice)}
    ${showChoice ? `<div class="hw-pc-choice">${esc(choice)}</div>` : ""}
    <div class="hw-pc-cue">${esc(cue)}${variant(card, choice)}</div>
  </section>`;
}

// Only the concert set follows Looks. Transformation takes the base sheet portrait.
function currentPortrait(card, actor) {
  if (card?.style === "idol") return imagePath(readLooks(actor).current?.portrait ?? actor.img);
  if (card?.style === "beacon" && card.key === "Transformation") return imagePath(actor.img);
  return "";
}

export function snapshotPlayer(message, item, update) {
  const actor = item?.actor ?? message.getAssociatedActor?.();
  const portrait = currentPortrait(playerEntry(item, actor), actor);
  if (portrait) update[`flags.${MODULE_ID}.stagePortrait`] = portrait;
}

function mount(target, card, options, message) {
  const template = target.ownerDocument.createElement("template");
  template.innerHTML = cardHTML(card, options);
  const node = template.content.firstElementChild;
  const photo = node.querySelector(".hw-pc-photo");
  photo?.addEventListener("error", () => photo.remove(), { once: true });
  if (message) {
    const remaining = arrivalWindow(message, "playerCard", 1400);
    if (remaining) {
      node.classList.add("hw-pc-live");
      node.style.setProperty("--hw-pc-delay", (remaining - 1400) + "ms");
    }
    // A crew member rolls their own damage bonus. Never re-use the activity or spend another die.
    if (card.style === "idol" && card.key === "Pass the Mic" && !options.reference &&
        !message.blind && !message.whisper?.length) {
      const button = node.ownerDocument.createElement("button");
      button.type = "button";
      button.textContent = "On my hit · roll +1d6";
      button.addEventListener("click", async event => {
        event.stopPropagation();
        if (button.disabled) return;
        button.disabled = true;
        try {
          await new CONFIG.Dice.BasicRoll("1d6").toMessage({
            speaker: ChatMessage.implementation.getSpeaker(), flavor: esc(card.title) + " · bonus damage"
          }, { messageMode: CONFIG.Dice.BasicRoll.getMessageMode() });
        } catch (error) { ui.notifications.error(error.message); }
        finally { button.disabled = false; }
      });
      node.querySelector(".hw-pc-cue").append(button);
    }
  }
  target.prepend(node);
}

// Run after the native roll renderers. Keep their controls, roll tables, targets, tabs and resource pips.
export function renderPlayerCard(message, html) {
  if (!message.isContentVisible) return;
  const root = html?.querySelector ? html : html?.[0];
  // Correct only the displayed alias. Keep native avatar, author, listeners and speaker data.
  const sender = root?.querySelector(":scope > .message-header > .message-sender");
  const name = (sender?.querySelector(".name-stacked > .title") ?? sender)?.firstChild;
  if (name?.nodeType === 3 && isIdolName(name.nodeValue)) name.nodeValue = idolName;
  const content = root?.querySelector(".message-content");
  const flags = message.flags?.[MODULE_ID];
  if (!content || flags?.dancerDodge) return;
  const ref = flags?.playerReference;
  if (ref && message.type !== "usage") {
    const card = entryFor(ref.style, ref.key);
    if (!card) return;
    if (typeof ref.title === "string") card.title = ref.title;
    content.replaceChildren();
    mount(content, card, { reference: true, portrait: flags.stagePortrait }, message);
    root.classList.add("hardwipe-player-message");
    return;
  }
  if (message.type !== "usage") return;
  const item = message.getAssociatedItem?.();
  const actor = item?.actor ?? message.getAssociatedActor?.();
  const card = playerEntry(item, actor);
  if (!card) return;
  const panel = content.querySelector(":scope > .hardwipe-gear, :scope > .hardwipe-weapon-head") ?? content;
  panel.querySelector(":scope > .hw-pc")?.remove();
  const activity = message.getAssociatedActivity?.();
  const choice = activity?._source?.name ?? activity?.name ?? "";
  const portrait = flags?.stagePortrait ?? currentPortrait(card, actor);
  mount(panel, card, { portrait, choice }, message);
  root.classList.add("hardwipe-player-message");
  const icon = panel.querySelector(".hardwipe-gear-icon img, .hw-item-image img");
  if (icon) icon.src = iconURL(card);
  const title = panel.querySelector(".hardwipe-item-title");
  if (title && card.title !== card.key) title.textContent = card.title;
}

async function postReference(actor, card) {
  if (!actor.isOwner || actor.limited || styleFor(actor) !== card.style || !entryFor(card.style, card.key)) return;
  const flags = { playerReference: { style: card.style, key: card.key, title: card.title } };
  const portrait = currentPortrait(card, actor);
  if (portrait) flags.stagePortrait = portrait;
  const data = { speaker: ChatMessage.implementation.getSpeaker({ actor }), content: esc(card.title + " — " + card.cue),
    flags: { [MODULE_ID]: flags } };
  ChatMessage.applyMode(data, CONFIG.Dice.BasicRoll.getMessageMode());
  return ChatMessage.implementation.create(data);
}

function sheetIcon(node, card) {
  if (!node) return;
  const url = iconURL(card);
  if (node.localName === "img") node.src = url;
  else if (node.localName === "dnd5e-icon" || node.localName === "svg") {
    const img = node.ownerDocument.createElement("img");
    img.className = "item-image gold-icon";
    img.alt = card.title;
    img.src = url;
    node.replaceWith(img);
  } else node.style.backgroundImage = `url("${url}")`;
}

export function dressSheet(sheet, parts, reportError) {
  const { actor } = sheet;
  const style = styleFor(actor);
  if (!style) return;
  for (const part of Object.values(parts)) {
    if (!part?.querySelectorAll) continue;
    for (const row of part.querySelectorAll("[data-item-id]")) {
      const item = actor.items.get(row.dataset.itemId);
      const card = playerEntry(item, actor);
      if (!card) continue;
      sheetIcon(row.matches("img.gold-icon") ? row :
        row.querySelector(".item-image, .hardwipe-turn-use > img, :scope > img.gold-icon, :scope > img.underlay"), card);
      if (card.title === item.name) continue;
      const label = row.querySelector(".item-name .title, .hardwipe-turn-option-name, :scope > .name > .title");
      if (label?.firstChild?.nodeType === 3) {
        label.firstChild.textContent = card.title;
        label.title = card.title;
      }
    }
  }
  const tab = parts.features;
  if (!tab || !game.user.isGM || !sheet.isEditMode || !actor.isOwner || tab.querySelector(".hw-pc-deck")) return;
  const deck = tab.ownerDocument.createElement("details");
  deck.className = "hw-pc-deck";
  deck.innerHTML = `<summary>Feature cards · ${esc(titles[style])}</summary><p>Post a rules reminder to chat. Use the sheet to roll or spend resources.</p>`;
  const cards = new Map();
  for (const item of actor.items) {
    const card = playerEntry(item, actor);
    if (card?.cue) cards.set(card.key, card);
  }
  function group(label, entries) {
    if (!entries.length) return;
    const grid = deck.ownerDocument.createElement("div");
    grid.className = "hw-pc-grid";
    if (label) {
      const text = deck.ownerDocument.createElement("p");
      text.textContent = label;
      deck.append(text);
    }
    for (const card of entries) {
      const button = grid.ownerDocument.createElement("button");
      button.type = "button";
      button.className = "always-interactive";
      button.title = card.cue;
      button.innerHTML = `<img src="${iconURL(card)}" alt="">${esc(card.title)}`;
      button.addEventListener("click", async event => {
        event.stopPropagation();
        button.disabled = true;
        try { await postReference(actor, card); }
        catch (error) { reportError(error); }
        finally { button.disabled = false; }
      });
      grid.append(button);
    }
    deck.append(grid);
  }
  group("", [...cards.values()]);
  if (style === "dragon") group("Like a Dragon · reference only", Object.keys(styles).filter(key => !cards.has(key)).map(key => entryFor(style, key)));
  if (!actor.isToken) {
    const setup = deck.ownerDocument.createElement("button");
    setup.type = "button";
    setup.className = "always-interactive";
    setup.textContent = "GM · Review feature updates";
    setup.addEventListener("click", () => offerUpdates(actor).catch(reportError));
    deck.append(setup);
  }
  tab.prepend(deck);
}

export function dressItem(app, item, element) {
  if (app.isEditMode || app.editingDescriptionTarget || item.limited) return;
  const card = playerEntry(item);
  const tab = element.querySelector('section.tab[data-tab="description"]');
  if (!card || !tab || tab.querySelector("prose-mirror, .hw-page")) return;
  tab.querySelector(":scope > .hw-pc")?.remove();
  mount(tab, card, { portrait: currentPortrait(card, item.actor) });
}
