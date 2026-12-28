import { renderPlayerCard, snapshotPlayer } from "./player-cards.js";
import { compactReadout, waitingOnCard } from "./card-readout.js";
import { dodgeSnapshot, isDancerDodge } from "./hardwipe-dancer-dodge.js";
import { MODULE_ID } from "./hardwipe-state.js";
import { applyTextSize, foldDelayMs, QUICK_FOLD_MS } from "./hardwipe-attack-cards.js";
import { usesOf } from "./hardwipe-implant-cards.js";

/**
 * Card tools that work across Hardwipe's chat cards:
 * - snapshots taken as a card is posted (an item's uses, the spells held during a concentration save),
 *   so later changes never rewrite an older card;
 * - the viewer's card text size;
 * - folding: settled cards older than the viewer's setting shrink to their title, verdict and totals.
 *   A click on a folded card, or the header toggle, opens it again; the choice lasts for this session.
 */
const folds = new Map(); // Message id -> folded (true) or opened (false), as this viewer chose.
const FOLD_SWEEP_MS = 30000;
const quickTimers = new WeakMap();
let quickObserver;

function quickFold(element, message) {
  if (typeof IntersectionObserver !== "function" || quickTimers.has(element)) return;
  const stop = () => clearTimeout(quickTimers.get(element)?.timer);
  const state = { timer: null, visible: false, start };
  function start() {
    stop();
    if (!state.visible || folds.has(message.id) || element.classList.contains("is-folded") || document.hidden) return;
    state.timer = setTimeout(() => {
      if (!element.isConnected || !state.visible || folds.has(message.id) || foldDelayMs() !== QUICK_FOLD_MS || document.hidden) return;
      if (!settled(element, message) || element.matches(":hover, :focus-within") || element.querySelector(".is-open, details[open]")) return;
      const log = element.closest(".chat-scroll") ?? element.closest(".chat-log");
      const distance = log ? log.scrollHeight - log.scrollTop - log.clientHeight : 0;
      if (distance > 120) return start();
      const height = element.offsetHeight;
      setFold(element, message, true, false);
      if (height > element.offsetHeight && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        element.animate([{ height: height + "px", overflow: "clip" }, { height: element.offsetHeight + "px", overflow: "clip" }],
          { duration: 220, easing: "ease-out" });
      }
      if (log) log.scrollTop = log.scrollHeight - log.clientHeight - distance;
    }, QUICK_FOLD_MS);
  }
  quickTimers.set(element, state);
  quickObserver ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      const current = quickTimers.get(entry.target);
      if (!current) continue;
      current.visible = entry.isIntersecting;
      current.start();
    }
  });
  quickObserver.observe(element);
  element.addEventListener("pointerenter", stop);
  element.addEventListener("pointerleave", start);
  element.addEventListener("focusin", stop);
  element.addEventListener("focusout", start);
  element.addEventListener("toggle", start, true);
  element.addEventListener("click", start, true);
}

const watched = new Set();
let visibility = null;
let followObserver;

/** Pause a message's looping animations while it is out of view (with a margin, so it is already moving on arrival). */
function watchMotion(element) {
  if (!element || watched.has(element) || typeof IntersectionObserver !== "function") return;
  visibility ??= new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle("hardwipe-offscreen", !entry.isIntersecting);
  }, { rootMargin: "300px 0px" });
  watched.add(element);
  visibility.observe(element);
}

/** Re-rendered messages replace their element; stop watching the old ones. */
function pruneMotion() {
  for (const element of watched) {
    if (element.isConnected) continue;
    visibility?.unobserve(element);
    followObserver?.unobserve(element);
    quickObserver?.unobserve(element);
    clearTimeout(quickTimers.get(element)?.timer);
    quickTimers.delete(element);
    watched.delete(element);
  }
}

// Foundry waits on every image in the log before it follows a new post. A slow
// portrait can leave several rolls below the viewport. Follow on the first frame
// as well, without moving a reader browsing history or replaying old messages.
const newRolls = new WeakSet();
const notificationLogs = new WeakSet();

// When Chat is in the background, Foundry inserts a hidden copy of the roll,
// opens a gap for it and only then fades it in. Finish those two entrance
// animations on fresh rolls. Foundry still owns visibility, expiry and dismissal.
export function finishRollEntrance(element, gap) {
  for (const animation of element.getAnimations?.() ?? []) {
    const frames = animation.effect?.getKeyframes?.();
    if (frames?.length !== 2 || animation.playState !== "running") continue;
    const [from, to] = frames;
    const entering = gap ? from.height === "0px" && !!to.height
      : Number(from.opacity) === 0 && Number(to.opacity) === 1 && from.transform?.startsWith("translateY(");
    if (entering) animation.finish();
  }
}

function watchNotifications(_chat, parts) {
  const log = parts?.["#chat-notifications"]?.querySelector(".chat-log");
  if (!log || notificationLogs.has(log)) return;
  notificationLogs.add(log);
  const gaps = new WeakSet();
  new MutationObserver(records => {
    for (const record of records) {
      const card = record.previousSibling;
      if (!card?.dataset?.messageId || !newRolls.has(game.messages.get(card.dataset.messageId))) continue;
      for (const node of record.addedNodes) {
        if (!card.hidden || !node.classList?.contains("spacer")) continue;
        gaps.add(node);
        finishRollEntrance(node, true);
      }
      for (const node of record.removedNodes) {
        if (gaps.has(node) && !card.hidden) finishRollEntrance(card, false);
      }
    }
  }).observe(log, { childList: true });
}

function followRoll(message, element) {
  if (!element || !newRolls.has(message)) return;
  const chat = ui.chat;
  if (!chat?.isAtBottom && !chat?.popout?.isAtBottom) return;
  // Scroll after layout, before paint. Writing scrollTop in an animation frame
  // can force a second layout of the whole chat log while other modules draw.
  followObserver ??= new ResizeObserver(entries => {
    for (const { target } of entries) {
      followObserver.unobserve(target);
      if (!target.isConnected || target.nextElementSibling || !target.parentElement?.matches(".chat-log")) continue;
      const log = ui.chat.element?.contains(target) ? ui.chat : ui.chat.popout;
      if (log?.isAtBottom && log.element?.contains(target)) log.scrollBottom();
    }
  });
  followObserver.observe(element);
}

export function registerCardTools() {
  Hooks.on("renderChatInput", watchNotifications);
  Hooks.on("createChatMessage", message => {
    if (message.isRoll || message.type === "usage" || message.flags?.[MODULE_ID]?.attackReviewGM) newRolls.add(message);
  });
  Hooks.on("preCreateChatMessage", message => snapshot(message));
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const element = html?.querySelector ? html : html?.[0];
    watchMotion(element);
    followRoll(message, element);
  });
  // After the card renderers (registered at setup before this), so the cards are built.
  Hooks.once("setup", () => Hooks.on("dnd5e.renderChatMessage", (message, html) => {
    renderPlayerCard(message, html);
    foldControl(message, html);
  }));
  Hooks.once("ready", () => {
    // These otherwise load over the socket in sequence on the first die and skill check.
    // Use the active system's templates and Foundry's shared cache without delaying ready.
    const paths = [CONFIG.ChatMessage.template, Roll.CHAT_TEMPLATE, Roll.TOOLTIP_TEMPLATE];
    if (game.modules.get("ready-set-midi")?.active) paths.push("modules/ready-set-midi/templates/attribution-tooltip.html");
    for (const type of ["check", "usage", "attack", "damage"]) {
      const model = CONFIG.ChatMessage.dataModels?.[type];
      paths.push(model?.metadata?.template, model?.metadata?.summaryTemplate, model?.ROLL_TEMPLATE);
    }
    void foundry.applications.handlebars.loadTemplates(paths.filter(Boolean))
      .catch(error => console.warn("Hardwipe | Roll template preload failed", error));
    applyTextSize();
    setInterval(foldSweep, FOLD_SWEEP_MS);
    document.addEventListener("visibilitychange", () => {
      for (const element of watched) quickTimers.get(element)?.start();
    });
  });
  Hooks.on("deleteActiveEffect", effect => refreshConcentration(effect));
}

/* Snapshots ----------------------------------------------------------------------------------- */

function snapshot(message) {
  const update = {};
  if (message.type === "usage") {
    const item = message.getAssociatedItem?.();
    if (isDancerDodge(item)) {
      const dodge = dodgeSnapshot(item.actor ?? message.getAssociatedActor?.());
      if (dodge) update[`flags.${MODULE_ID}.dancerDodge`] = dodge;
    } else if (item) snapshotPlayer(message, item, update);
    const uses = item ? usesOf(item, message.getAssociatedActivity?.()) : null;
    if (uses) update[`flags.${MODULE_ID}.uses`] = uses;
  }
  if (message.type === "save" && message.system?.type === "concentration") {
    const actor = ChatMessage.implementation.getSpeakerActor(message.speaker);
    const effects = [...(actor?.concentration?.effects ?? [])];
    if (effects.length) update[`flags.${MODULE_ID}.concentration`] = { names: effects.map(concentrationName), effects: effects.map(effect => effect.id) };
  }
  if (Object.keys(update).length) message.updateSource(update);
}

/** The spell behind a concentration effect ("Concentrating: Bless" -> "Bless"). */
function concentrationName(effect) {
  const origin = effect.origin ? foundry.utils.fromUuidSync(effect.origin) : null;
  const item = origin?.documentName === "Item" ? origin : origin?.item;
  return item?.name ?? String(effect.name ?? "").replace(/^[^:]*:\s*/, "");
}

/** A concentration effect ending (Ready Set Midi ends it on a failed save) updates the cards that offered to end it. */
function refreshConcentration(effect) {
  if (!effect.statuses?.has?.(CONFIG.specialStatusEffects?.CONCENTRATING ?? "concentrating")) return;
  for (const message of game.messages.contents.slice(-30)) {
    if ((message.flags?.[MODULE_ID]?.concentration?.effects ?? []).includes(effect.id)) ui.chat?.updateMessage?.(message);
  }
}

/* Folding ------------------------------------------------------------------------------------- */

function settled(element, message) {
  return !waitingOnCard(element, message?.flags?.[MODULE_ID]);
}

function oldEnough(message, delay) {
  return delay > QUICK_FOLD_MS && Date.now() - (message.timestamp ?? 0) > delay;
}

function foldControl(message, html) {
  const element = html?.querySelector ? html : html?.[0];
  // Attack, spell, implant, item and feature cards, and Hardwipe's system cards and GM reviews.
  if (!element || message.isContentVisible === false) return;
  if (!element.classList.contains("hardwipe-attack-message") && !element.querySelector(".hardwipe-request-card .hardwipe-save-block") && !element?.querySelector(".message-content .hardwipe-chat-card:not(.hardwipe-msg-card)")) return;
  element.classList.add("hardwipe-foldable", "hw-table");
  const content = element.querySelector(".message-content");
  if (content) content.dataset.hwFoldHint = game.i18n.localize("HARDWIPE.Cards.FoldHint");
  const meta = element.querySelector(".message-header .message-metadata");
  if (meta && !meta.querySelector(".hardwipe-fold-toggle")) {
    meta.insertAdjacentHTML("afterbegin", `<a class="hardwipe-fold-toggle" role="button" tabindex="0"><i class="fas fa-compress" inert></i></a>`);
    const button = meta.querySelector(".hardwipe-fold-toggle");
    button.addEventListener("keydown", event => {
      if (["Enter", " "].includes(event.key)) { event.preventDefault(); button.click(); }
    });
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      setFold(element, message, !element.classList.contains("is-folded"), true);
    });
  }
  // A click anywhere on a folded card opens it (and does nothing else).
  content?.addEventListener("click", event => {
    if (!element.classList.contains("is-folded")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setFold(element, message, false, true);
  }, { capture: true });
  // A new review on a previously folded attack must get a full reading window.
  const ready = settled(element, message);
  const delay = foldDelayMs();
  if (!ready && folds.get(message.id) === true) folds.delete(message.id);
  setFold(element, message, folds.get(message.id) ?? oldEnough(message, delay), false, ready);
  if (delay === QUICK_FOLD_MS && ready) quickFold(element, message);
}

function setFold(element, message, folded, chosen, ready = settled(element, message)) {
  if (!ready) folded = false;
  if (chosen) folds.set(message.id, folded);
  element.classList.toggle("is-folded", folded);
  const toggle = element.querySelector(".hardwipe-fold-toggle");
  const label = game.i18n.localize(folded ? "HARDWIPE.Cards.Unfold" : "HARDWIPE.Cards.Fold");
  compactReadout(element, folded, label);
  if (!toggle) return;
  toggle.setAttribute("aria-expanded", String(!folded));
  toggle.hidden = !ready;
  toggle.dataset.tooltip = label;
  toggle.setAttribute("aria-label", label);
  toggle.querySelector("i").className = `fas ${folded ? "fa-expand" : "fa-compress"}`;
}

/** Fold cards that have aged past the setting, unless the viewer is reading further up the log. */
function foldSweep() {
  pruneMotion();
  const delay = foldDelayMs();
  if (delay <= QUICK_FOLD_MS) return;
  for (const log of document.querySelectorAll("#chat .chat-log, .chat-popout .chat-log")) {
    const scroller = log.closest(".chat-scroll") ?? log;
    const fromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
    if (fromBottom > 120) continue;
    let changed = false;
    for (const element of log.querySelectorAll(".chat-message.hardwipe-foldable:not(.is-folded)")) {
      const message = game.messages.get(element.dataset.messageId);
      if (!message || folds.has(message.id) || !oldEnough(message, delay) || !settled(element, message)) continue;
      setFold(element, message, true, false, true);
      changed = true;
    }
    // Keep the view anchored to the bottom of the log.
    if (changed) scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight - fromBottom;
  }
}
