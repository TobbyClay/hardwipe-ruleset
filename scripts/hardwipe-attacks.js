import { MODULE_ID, escapeHTML, plainActivityLabel, repeatsLabel } from "./hardwipe-state.js";
import { itemDistance } from "./card-readout.js";
import { CyberwareManager } from "./hardwipe-cyberware.js";
import { HardwipeRules } from "./hardwipe-rules.js";
import {
  aggregateCriticalDamage, bindBrief, briefHTML, decorateRollCard, fallenTargets, insertAfterDamage, markDamageTypes, stampHTML, propertyChipsHTML, rarityClasses, recordSaveTargets,
  recordWorkflowDamage, rollCriticalDice, saveBlock, saveState, shownRarity, weaponSaveStripHTML
} from "./hardwipe-attack-cards.js";
import { applyCoupDeGrace, coupDeGraceFor, coupTargets } from "./hardwipe-coup.js";
import { brandCard, itemLine, itemMaker, makerFrame } from "./hardwipe-manufacturers.js";
import { bindLegendControl, dressLegendary, legendControlHTML, legendaryDesign, legendaryHeadHTML, setWeaponPreview, serialOf } from "./hardwipe-legendary.js";
import { studioBodyHTML } from "./hardwipe-card-studio.js";
import { isSpellCard, renderSpellCard } from "./hardwipe-spell-cards.js";
import { isImplantCard, renderImplantCard } from "./hardwipe-implant-cards.js";
import { isCheckCard, renderCheckCard } from "./hardwipe-check-cards.js";
import { finishItemCard, isGearCard, itemDetailsHTML, renderGearCard } from "./hardwipe-item-cards.js";

const CARD_FLAG = "attackReview";      // On the attack card: status and final outcomes, visible to everyone.
const REVIEW_FLAG = "attackReviewGM";  // On the GM-only review message: totals, AC and suggestions.
// Stored targets are arrays: flag updates would expand the dots in a token UUID used as a key.
const SETTING = "attackReview";
const MIDI = "midi-qol";
const OUTCOMES = new Set(["hit", "critical", "miss", "fumble"]);
const OUTCOME_ICONS = { hit: "fa-check", critical: "fa-burst", miss: "fa-xmark", fumble: "fa-skull" };
const STRIP_STATES = new Set([...OUTCOMES, "pending", "mixed", "attack"]);
// Spell attacks read as cyber attacks in Hardwipe.
const ATTACK_KINDS = {
  melee: { icon: "fa-sword", label: "HARDWIPE.Attack.KindMelee" },
  ranged: { icon: "fa-crosshairs", label: "HARDWIPE.Attack.KindRanged" },
  cyber: { icon: "fa-microchip", label: "HARDWIPE.Attack.KindCyber" }
};

/**
 * GM-confirmed attacks. Every targeted attack shows the rolls
 * as a pending ATTACK card; the active GM confirms Hit, Critical or Miss on a whispered review card.
 * The attacker's Ready Set Midi workflow waits (after damage is rolled, before it is applied) and then
 * continues with the GM's outcome, so damage, effects and macros run through the normal workflow.
 * Natural crits and natural 1s keep their rule outcome, but still require confirmation.
 */
export class AttackReviewManager {
  static _pending = new Map();
  static _socket = null;
  static _initialized = false;
  static _deciding = new Set();

  static registerSettings() {
    if (game.settings.settings.has(`${MODULE_ID}.${SETTING}`)) return;
    game.settings.register(MODULE_ID, SETTING, {
      name: "HARDWIPE.Attack.Setting", hint: "HARDWIPE.Attack.SettingHint",
      scope: "world", config: true, type: Boolean, default: true
    });
  }

  /** Chat rendering hooks go in at init: the chat log renders stored messages before "ready". */
  static registerHooks() {
    Hooks.on("renderChatMessageHTML", (message, html) => this._onRender(message, html));
    // dnd5e rebuilds usage-card content after the core render hook; attack banners go in afterwards.
    // Registered at setup, after Ready Set Midi's init listener has stamped the roll elements.
    Hooks.once("setup", () => Hooks.on("dnd5e.renderChatMessage", (message, html) => this._onRenderAttack(message, html)));
    Hooks.on("updateChatMessage", (message, changes) => this._onUpdateCard(message, changes));
    Hooks.on("deleteChatMessage", message => this._abandon(message.id));
    // A saving throw or check linked to a card updates that card's results on every client.
    Hooks.on("createChatMessage", message => {
      const origin = message.type === "save" ? message.flags?.dnd5e?.originatingMessage
        : message.type === "check" ? message.flags?.dnd5e?.originatingMessage ?? message._source?.system?.origin : null;
      const card = origin && game.messages.get(origin);
      if (card) ui.chat?.updateMessage?.(card);
    });
  }

  static initialize() {
    if (this._initialized) return;
    this._initialized = true;
    this._registerSocket();
    Hooks.on("socketlib.ready", () => this._registerSocket());
    // Registered after the cover manager, so cover-adjusted hit results are captured.
    Hooks.on("midi-qol.targetHitResolved", context => this._onTargetHitResolved(context));
    Hooks.on("ready-set-midi.stageWeapon", request => {
      request.enabled = this._canStageWeapon(request.workflow);
    });
    Hooks.on("midi-qol.preCheckHits", workflow => {
      if (this._canBatch(workflow)) workflow.beginAttackCardBatch?.();
    });
    // A confirmed roll finishes applying before another roll can replace its damage.
    Hooks.on("midi-qol.preAttackRoll", async workflow => {
      const pending = this._pending.get(workflow.itemCardId ?? workflow.chatCard?.id);
      if (pending?.settled) await pending.posting;
      await pending?.application;
    });
    Hooks.on("midi-qol.hitsChecked", workflow => this._guard(workflow, () => this._onHitsChecked(workflow)));
    Hooks.on("midi-qol.AttackRollComplete", workflow => this._guard(workflow, () => this._holdWithoutDamage(workflow)));
    Hooks.on("midi-qol.DamageRollComplete", workflow => this._guard(workflow, () => this._holdForDamage(workflow)));
    Hooks.on("midi-qol.preWaitForSaves", workflow => this._guard(workflow, () => this._beforeSaves(workflow)));
    // ShieldManager invokes the same idempotent callback before offering a block.
    Hooks.on("midi-qol.preTargetDamageApplication", (token, { workflow, damageItem } = {}) =>
      workflow?.hardwipeCriticalDamage?.apply(token, damageItem));
    // The caster's client records who must save, so every client can list them while they roll.
    Hooks.on("midi-qol.preCheckSaves", workflow => recordSaveTargets(workflow));
    Hooks.on("midi-qol.RollComplete", workflow => recordSaveTargets(workflow));
    Hooks.on("midi-qol.RollComplete", async workflow => {
      try { await recordWorkflowDamage(workflow); }
      catch (error) { console.warn(`${MODULE_ID} | Applied damage could not be logged on the card`, error); }
    });
    this._keepDamageOnAttackChanges();
  }

  /**
   * Ready Set Midi writes an attack roll to its card as the card's only roll. After the fact (the advantage
   * switch, a bonus, a die reroll) that drops the damage already rolled: the card loses its damage, its
   * apply row and undo log, and the wall check rejects it. A fresh attack clears the damage first, so a
   * workflow that still holds damage is being altered: keep the damage on the card.
   */
  static _keepDamageOnAttackChanges() {
    if (!globalThis.MidiQOL?.Workflow?.prototype?.displayAttackRoll || !globalThis.libWrapper) return;
    libWrapper.register(MODULE_ID, "MidiQOL.Workflow.prototype.displayAttackRoll", async function(wrapped, ...args) {
      const held = [this.damageRolls, this.otherDamageRolls, this.bonusDamageRolls].some(rolls => rolls?.length);
      if (!held) return wrapped(...args);
      const own = Object.hasOwn(this, "performThrottledUpdate");
      const update = this.performThrottledUpdate;
      this.performThrottledUpdate = function(card, data, ...rest) {
        if (Array.isArray(data?.rolls)) data = { ...data, rolls: this.chatRolls ?? data.rolls };
        return update.call(this, card, data, ...rest);
      };
      try { return await wrapped(...args); }
      finally {
        if (own) this.performThrottledUpdate = update;
        else delete this.performThrottledUpdate;
      }
    }, "WRAPPER");
  }

  static async _onUpdateCard(message, changes) {
    const workflow = this._pending.get(message.id)?.workflow;
    if (workflow && !workflow.aborted && workflow.hardwipeAttack?.key !== attackKey(workflow)) {
      // Midi's retroactive roll controls update the card without firing hitsChecked.
      await this._guard(workflow, async () => {
        await workflow.checkHits();
        await this._onHitsChecked(workflow);
      });
    }
    if (!game.user.isGM) return;
    if (!foundry.utils.hasProperty(changes, `flags.${MIDI}.damageTotal`) && !("rolls" in changes)
      && !foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.${CARD_FLAG}.reviewMessageId`)) return;
    const review = game.messages.get(message.getFlag(MODULE_ID, CARD_FLAG)?.reviewMessageId);
    if (review) ui.chat?.updateMessage?.(review);
  }

  static _abandon(cardId) {
    const pending = this._pending.get(cardId);
    if (!pending) return;
    pending.settled = true;
    pending.workflow.aborted = true;
    pending.workflow.hitTargets?.clear();
    pending.workflow.hitTargetsEC?.clear();
    pending.resolve(null);
    this._pending.delete(cardId);
  }

  static _registerSocket() {
    if (this._socket || !globalThis.socketlib) return;
    this._socket = socketlib.registerModule(MODULE_ID);
    // Runs on the active GM: create the private review card for a player's pending attack.
    this._socket?.register("postAttackReview", function(payload) {
      return AttackReviewManager._createReview(payload, this.socketdata?.userId);
    });
    // Runs on the attacking client: resume the paused workflow with the GM's outcomes.
    this._socket?.register("resolveAttack", function(cardId, outcomes, key) {
      if (!game.users.get(this.socketdata?.userId)?.isGM) return false;
      return AttackReviewManager._resolveLocal(cardId, outcomes, key);
    });
    this._socket?.register("decideAttack", function(reviewId, outcomes) {
      if (!game.users.get(this.socketdata?.userId)?.isGM) return false;
      const review = game.messages.get(reviewId);
      return review ? AttackReviewManager.decide(review, outcomes) : false;
    });
  }

  static enabled() {
    return game.settings.get(MODULE_ID, SETTING) !== false;
  }

  /** All actors and users require approval when attacking a creature. */
  static isReviewedAttack(actor, targets) {
    if (!this.enabled() || !actor) return false;
    return [...(targets ?? [])].some(target => this._isReviewedTarget(target));
  }

  static isReviewedWorkflow(workflow) {
    return !!workflow?.activity?.attack && this.isReviewedAttack(workflow.actor, workflow.targets);
  }

  static _canBatch(workflow) {
    return !!(game.user.isGM || (game.users.activeGM && this._socket)) && this.isReviewedWorkflow(workflow)
      && !workflow.hardwipeAttack && !workflow.aborted;
  }

  static _canStageWeapon(workflow) {
    // Midi also rolls on-hit damage against an empty target set. There is no
    // creature ruling to wait for. Direct wall shots have their own workflow.
    if (!workflow?.activity?.attack || workflow.hardwipeDirectWall || workflow.workflowOptions?.hardwipeDirectWall
      || workflow.aborted || workflow.hardwipeAttack || workflow.rollOptions?.rollToggle) return false;
    return workflow.targets?.size === 0 || this._canBatch(workflow);
  }

  static _isReviewedTarget(token) {
    const actor = token?.actor;
    return !!actor;
  }

  static _onTargetHitResolved(context) {
    const workflow = context?.workflow;
    if (!this.isReviewedWorkflow(workflow) || !this._isReviewedTarget(context.targetToken)) return;
    workflow.hardwipeAttackTargets ??= new Map();
    workflow.hardwipeAttackTargets.set(context.targetToken.document.uuid, {
      total: Number(context.attackTotal), ac: Number(context.targetAC)
    });
  }

  static async _onHitsChecked(workflow) {
    const key = attackKey(workflow);
    // A completed mixed roll may be rerolled on the same usage card.
    if (workflow.hardwipeAttack?.key !== key) delete workflow.hardwipeCriticalDamage;
    if (!this.isReviewedWorkflow(workflow) || workflow.hardwipeAttack?.key === key || workflow.aborted) return;
    // Ready Set Midi may return a clone with unsent changes. Persist and verify
    // the review on the actual chat document, including with chat caching on.
    let card = game.messages.get(workflow.itemCardId ?? workflow.chatCard?.id) ?? workflow.unpublishedCard;
    if (!card) throw new Error("The attack has no chat card for GM approval.");
    const cardId = card.id;
    const melee = !!workflow.attackRoll && HardwipeRules._isMeleeAttack(workflow.attackRoll, workflow.activity);
    const entries = [];
    for (const token of workflow.targets) {
      if (!this._isReviewedTarget(token)) continue;
      const uuid = token.document.uuid;
      const captured = workflow.hardwipeAttackTargets?.get(uuid);
      const total = Number(captured?.total ?? workflow.attackTotal);
      const ac = Number(captured?.ac ?? token.actor.system?.attributes?.ac?.value);
      const isHit = workflow.hitTargets.has(token) || workflow.hitTargetsEC.has(token);
      const suggestion = suggestOutcome({ isHit, isCritical: workflow.isCritical || naturalCritical(workflow), isFumble: workflow.isFumble, melee, total, ac });
      const playerName = workflow.hitDisplayData?.[uuid]?.playerName || token.name;
      entries.push({ token, uuid, name: token.name, playerName, img: token.document.texture?.src ?? token.actor.img, total, ac, ...suggestion,
        cover: coverSnapshot(workflow, token) });
    }
    if (!entries.length) return;
    const state = {
      version: 1, status: "pending", attackKey: key, natural: d20Natural(workflow), kind: attackKind(workflow.activity, melee),
      targets: entries.map(entry => ({
        uuid: entry.uuid, name: entry.playerName, img: entry.img,
        outcome: null, reason: entry.reason, cover: entry.cover
      }))
    };
    workflow.hardwipeAttack = { entries, pending: true, key };
    // Establish the wait before the review can render on the GM's client.
    const previous = this._pending.get(card.id);
    if (previous) {
      if (previous.workflow !== workflow) previous.workflow.aborted = true;
      previous.resolve(null);
    }
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    const pending = { workflow, promise, resolve, settled: false, key };
    this._pending.set(card.id, pending);
    const ownsReview = () => this._pending.get(cardId) === pending
      && workflow.hardwipeAttack?.key === key && attackKey(workflow) === key;
    const current = () => !workflow.aborted && ownsReview();
    // A retroactive reroll can arrive while the old link is being saved. Never let it
    // write through the replacement state, or let an old failure cancel the new roll.
    const prior = previous?.link ?? previous?.saved;
    const prepare = async () => {
      if (prior) await prior.catch(() => {}); // Each generation handles its own failed writes.
      if (!current()) return;
      const write = !previous && workflow.queueAttackCardFlags?.(MODULE_ID, { [CARD_FLAG]: state });
      pending.batched = !!write;
      if (!write) {
        if (workflow.unpublishedCard) await workflow.flushAttackCard();
        if (!current()) return;
        card = game.messages.get(cardId);
        if (!card) throw new Error("The weapon card was not published.");
      }
      await (write || card.setFlag(MODULE_ID, CARD_FLAG, state));
      if (!current()) return;
      card = game.messages.get(cardId);
      if (!card || !this._matchesAttack(card, key, workflow) || card.getFlag(MODULE_ID, CARD_FLAG)?.status !== "pending")
        throw new Error("Pending attack was not saved.");
    };
    // Midi can prepare damage in parallel. Only display it on a durable pending
    // card, and keep application blocked until both the link and ruling arrive.
    for (const entry of entries) {
      workflow.hitTargets.add(entry.token);
      const display = workflow.hitDisplayData?.[entry.uuid];
      if (display) { display.hitClass = "hardwipe-pending"; display.hitSymbol = "fa-hourglass-half"; }
    }
    pending.saved = prepare();
    const post = async () => {
      await pending.saved;
      if (!current()) return;
      if (!game.user.isGM && (!game.users.activeGM || !this._socket)) return this._stop(workflow);
      const payload = {
        cardId: card.id, attackKey: key, melee, natural: state.natural, kind: state.kind,
        targets: entries.map(({ uuid, name, img, total, ac, suggested, locked, reason }) => ({
          uuid, name, img, total, ac: Number.isFinite(ac) ? ac : null, suggested, locked, reason
        }))
      };
      const reviewId = game.user.isGM ? await this._createReview(payload, game.user.id)
        : await this._socket.executeAsGM("postAttackReview", payload);
      if (!current()) return;
      if (!reviewId) return this._stop(workflow);
      pending.reviewId = reviewId;
      pending.link = card.setFlag(MODULE_ID, `${CARD_FLAG}.reviewMessageId`, reviewId);
      await pending.link;
      if (current() && (!this._matchesAttack(card, key, workflow)
        || card.getFlag(MODULE_ID, CARD_FLAG)?.reviewMessageId !== reviewId)) throw new Error("Review link was not saved.");
    };
    pending.posting = post().catch(async error => {
      if (!ownsReview()) return;
      console.warn(`${MODULE_ID} | Attack review could not reach a GM`, error);
      await this._stop(workflow, cardId);
    });
    if ((!workflow.activity?.hasDamage && !workflow.otherActivity?.hasDamage)
      || (!game.user.isGM && (!game.users.activeGM || !this._socket))) await pending.posting;
  }

  /** Midi catches hook exceptions, so explicitly abort before it can continue. */
  static async _guard(workflow, action) {
    try { await action(); }
    catch (error) {
      console.error(`${MODULE_ID} | Attack approval stopped the workflow`, error);
      await this._stop(workflow);
    }
  }

  static async _stop(workflow, cardId = workflow.itemCardId ?? workflow.chatCard?.id ?? workflow.unpublishedCard?.id) {
    workflow.aborted = true;
    workflow.hitTargets?.clear();
    workflow.hitTargetsEC?.clear();
    const pending = this._pending.get(cardId);
    if (pending && pending.workflow !== workflow) return;
    pending?.resolve(null);
    this._pending.delete(cardId);
    try { await workflow.flushAttackCard?.(); }
    catch (error) { console.warn(`${MODULE_ID} | Could not flush the failed attack`, error); }
    try { await game.messages.get(cardId)?.setFlag(MODULE_ID, `${CARD_FLAG}.unavailable`, true); }
    catch (error) { console.warn(`${MODULE_ID} | Could not record unavailable approval`, error); }
    ui.notifications.error(game.i18n.localize("HARDWIPE.Attack.ReviewUnavailable"));
  }

  /** Cover skipped damage and restore confirmed hits after Midi's manual-hit reset. */
  static async _beforeSaves(workflow) {
    if (!workflow.hardwipeAttack || workflow.aborted) return;
    if (workflow.hardwipeAttack.key !== attackKey(workflow)) {
      if (!this.isReviewedWorkflow(workflow)) return;
      await workflow.checkHits();
      await this._onHitsChecked(workflow);
    }
    const card = workflow.chatCard, pending = this._pending.get(card?.id);
    if (pending) await this._hold(workflow, card, pending);
    const state = (game.messages.get(card?.id) ?? card)?.getFlag(MODULE_ID, CARD_FLAG);
    if (state?.status !== "resolved") return;
    for (const entry of workflow.hardwipeAttack.entries) {
      const outcome = stateTarget(state, entry.uuid)?.outcome;
      if (["hit", "critical"].includes(outcome)) workflow.hitTargets.add(entry.token);
      else { workflow.hitTargets.delete(entry.token); workflow.hitTargetsEC.delete(entry.token); }
    }
  }

  static async _holdForDamage(workflow) {
    const card = game.messages.get(workflow?.itemCardId ?? workflow?.chatCard?.id) ?? workflow?.unpublishedCard;
    while (card && !workflow.aborted) {
      const pending = this._pending.get(card.id);
      if (!pending || pending.workflow !== workflow) return;
      // Midi can commit pending state and damage in the very same chat update.
      const together = pending.batched && workflow.batchingAttackCard && pending.key === attackKey(workflow);
      try {
        if (!together) await pending.saved;
        if (workflow.aborted) return;
        if (this._pending.get(card.id) !== pending) continue;
        if (together || this._matchesAttack(card, pending.key, workflow)) await workflow.displayDamageRolls();
      } catch (error) {
        if (this._pending.get(card.id) !== pending) continue;
        if (workflow.aborted) return;
        throw error;
      }
      return this._hold(workflow, card, pending);
    }
  }

  static async _holdWithoutDamage(workflow) {
    // Midi omits hitsChecked when its automatic hit calculation is disabled.
    if (this.isReviewedWorkflow(workflow) && workflow.hardwipeAttack?.key !== attackKey(workflow)) {
      await workflow.checkHits();
      await this._onHitsChecked(workflow);
    }
    if (workflow?.activity?.hasDamage || workflow?.otherActivity?.hasDamage) return;
    const card = workflow?.chatCard;
    const pending = card && this._pending.get(card.id);
    if (!pending || pending.workflow !== workflow) return;
    await this._hold(workflow, card, pending);
  }

  static async _hold(workflow, card, pending) {
    const decision = await pending.promise;
    if (decision) await pending.posting;
    if (workflow.aborted) return;
    const current = this._pending.get(card.id);
    if (current && current !== pending && current.workflow === workflow) return this._hold(workflow, card, current);
    if (decision === null) return; // Card deleted: Ready Set Midi aborts the workflow.
    // A reroll may have another state transition waiting on the same decision.
    pending.application ??= Promise.resolve().then(() => this._applyDecision(workflow, game.messages.get(card.id) ?? card, decision));
    await pending.application;
    const replacement = this._pending.get(card.id);
    if (workflow.aborted) return;
    if (replacement && replacement !== pending) return this._hold(workflow, card, replacement);
    const state = game.messages.get(card.id)?.getFlag(MODULE_ID, CARD_FLAG);
    if (!this._matchesAttack(card, decision.key, workflow) || state?.status !== "resolved"
      || !pending.reviewId || state.reviewMessageId !== pending.reviewId) return this._stop(workflow);
    if (this._pending.get(card.id) === pending) this._pending.delete(card.id);
  }

  static _matchesAttack(card, key, workflow) {
    const state = (game.messages.get(card?.id) ?? card)?.getFlag(MODULE_ID, CARD_FLAG);
    return !!state && !state.unavailable && state.attackKey === key && (!workflow ||
      (!workflow.aborted && workflow.hardwipeAttack?.key === key && attackKey(workflow) === key));
  }

  static async _applyDecision(workflow, card, { key, outcomes }) {
    const current = () => this._matchesAttack(card, key, workflow);
    if (!current()) return;
    const attack = workflow.hardwipeAttack;
    const state = foundry.utils.deepClone((game.messages.get(card.id) ?? card).getFlag(MODULE_ID, CARD_FLAG) ?? {});
    const critTokens = [];
    for (const entry of attack.entries) {
      const outcome = entry.locked ? entry.suggested : OUTCOMES.has(outcomes?.[entry.uuid]) ? outcomes[entry.uuid] : entry.suggested;
      if (outcome === "miss" || outcome === "fumble") {
        workflow.hitTargets.delete(entry.token);
        workflow.hitTargetsEC.delete(entry.token);
      } else {
        workflow.hitTargets.add(entry.token);
        if (outcome === "critical" && !workflow.isCritical && !workflow.hardwipeCritDamage) critTokens.push(entry.token);
      }
      const target = stateTarget(state, entry.uuid);
      if (target) target.outcome = outcome;
    }
    if (critTokens.length) {
      const bonus = await rollCriticalDice(workflow.damageRolls ?? []);
      if (!current()) return;
      const everyHitIsCritical = [...workflow.hitTargets, ...workflow.hitTargetsEC].every(token => critTokens.includes(token));
      if (bonus?.total > 0 && everyHitIsCritical) {
        // Every target that takes damage is a critical: add the extra dice to the workflow's own damage roll.
        await workflow.addDamageRolls(bonus.rolls);
        if (!current()) return;
        await workflow.displayDamageRolls();
      } else if (bonus?.total > 0) {
        // Mixed outcomes need target-specific damage. Keep it in Midi's ordinary application,
        // after saves/defenses and before Shield Block, including manual-apply modes.
        const targets = new Set(critTokens.map(token => token.document.uuid));
        const applied = new WeakSet();
        workflow.hardwipeCriticalDamage = {
          apply: (token, damageItem) => this._applyCriticalDamage(workflow, card, key, targets, bonus.detail, applied, token, damageItem)
        };
        for (const token of critTokens) stateTarget(state, token.document.uuid).critBonusDetail = bonus.detail.map(part => ({
          type: part.type, value: part.value, properties: [...part.properties]
        }));
      }
      if (!current()) return;
      if (bonus?.total > 0) for (const token of critTokens) stateTarget(state, token.document.uuid).critBonus = bonus.total;
    }
    state.status = "resolved";
    state.application = "workflow";
    if (!current()) return;
    await card.setFlag(MODULE_ID, CARD_FLAG, state);
    if (current()) attack.pending = false;
  }

  static async _applyCriticalDamage(workflow, card, key, targets, bonus, applied, token, damageItem) {
    const uuid = token?.document?.uuid;
    const state = game.messages.get(card?.id)?.getFlag(MODULE_ID, CARD_FLAG);
    if (!damageItem) return;
    if (workflow.aborted) { clearTargetDamage(damageItem, token?.actor); return; }
    if (applied.has(damageItem) || !targets.has(uuid) || damageItem.damageSelector !== "combinedDamage") return;
    try {
    if (!this._matchesAttack(card, key, workflow) || state?.status !== "resolved"
      || stateTarget(state, uuid)?.outcome !== "critical") throw new Error("The confirmed critical is no longer current.");
    const details = damageItem.damageDetails;
    const options = details?.calcDamageOptions?.defaultDamage;
    if (!options || !Array.isArray(details.rawdefaultDamage) || !token.actor?.calculateDamage) {
      // Incompatible damage data must never silently turn a critical into a normal hit.
      throw new Error("The confirmed critical has no native damage calculation context. Roll the attack again.");
    }
    const rawDefault = aggregateCriticalDamage([...details.rawdefaultDamage, ...foundry.utils.deepClone(bonus)]);
    const calculation = foundry.utils.deepClone(options);
    calculation.midi = { ...calculation.midi, isCritical: true };
    const calculated = token.actor.calculateDamage(rawDefault, calculation);
    if (!Array.isArray(calculated)) throw new Error("The confirmed critical damage calculation was canceled.");
    const single = !!MidiQOL.configSettings().singleConcentrationRoll;
    const combined = [...calculated, ...(details.bonusDamage ?? []), ...(single ? details.otherDamage ?? [] : [])];
    const rawCombined = [...rawDefault, ...(details.rawbonusDamage ?? []), ...(single ? details.rawotherDamage ?? [] : [])];
    details.defaultDamage = calculated;
    details.rawdefaultDamage = rawDefault;
    details.calcDamageOptions.defaultDamage = calculation;
    details.calcDamageOptions.combinedDamage = calculation;
    details.combinedDamage = combined;
    details.rawcombinedDamage = rawCombined;
    damageItem.damageDetail = combined;
    damageItem.rawDamageDetail = rawCombined;
    damageItem.calcDamageOptions = calculation;
    damageItem.critical = true;
    updateDamagePreview(damageItem, token.actor);
    applied.add(damageItem);
    } catch (error) {
      // Midi logs hook errors and continues. Clear receipts before aborting so no ordinary
      // or follow-up damage can slip through when this target cannot be calculated safely.
      for (const receipt of workflow.damageList ?? []) clearTargetDamage(receipt, foundry.utils.fromUuidSync(receipt.actorUuid));
      clearTargetDamage(damageItem, token?.actor);
      console.error(`${MODULE_ID} | Critical damage stopped the workflow`, error);
      await this._stop(workflow);
    }
  }

  static _resolveLocal(cardId, outcomes, key) {
    const pending = this._pending.get(cardId);
    if (!pending) return false;
    // A live replacement roll must not be mistaken for a disconnected workflow.
    if (!this._matchesAttack(game.messages.get(cardId), key, pending.workflow)) return null;
    if (!pending.settled) {
      pending.settled = true;
      const clean = {};
      for (const [uuid, outcome] of Object.entries(outcomes ?? {})) if (OUTCOMES.has(outcome)) clean[uuid] = outcome;
      pending.resolve({ key, outcomes: clean });
    }
    return true;
  }

  /** GM side: check the request comes from the card's author, then create the private review. */
  static async _createReview(payload, senderId) {
    if (!game.user.isGM || (game.user.id !== game.users.activeGM?.id && game.user.id !== senderId)) return null;
    const sender = game.users.get(senderId);
    const card = game.messages.get(payload?.cardId);
    if (!sender || !card || card.author?.id !== sender.id) return null;
    if (!this._matchesAttack(card, payload.attackKey) || card.getFlag(MODULE_ID, CARD_FLAG)?.status !== "pending") return null;
    const attacker = ChatMessage.implementation.getSpeakerActor(card.speaker);
    if (!attacker?.testUserPermission(sender, "OWNER")) return null;
    // Totals, AC and suggestions are the attacker's Ready Set Midi results (cover, flanking and AC effects included).
    const natural = Number(payload.natural);
    const targets = (payload.targets ?? []).filter(target => typeof target?.uuid === "string" && OUTCOMES.has(target.suggested)).map(target => ({
      uuid: target.uuid, name: String(target.name ?? ""), img: String(target.img ?? ""), total: Number(target.total),
      ac: target.ac === null || target.ac === undefined || !Number.isFinite(Number(target.ac)) ? null : Number(target.ac),
      suggested: target.suggested, locked: !!target.locked, reason: String(target.reason ?? "")
    }));
    if (!targets.length) return null;
    const gmIds = game.users.filter(user => user.isGM).map(user => user.id);
    const kind = ATTACK_KINDS[payload.kind] ? payload.kind : payload.melee ? "melee" : "ranged";
    const data = { cardId: card.id, attackKey: payload.attackKey, attackerUserId: sender.id, natural: Number.isFinite(natural) ? natural : null, melee: !!payload.melee, kind, targets, decision: null };
    const item = card.getAssociatedItem?.();
    const review = await ChatMessage.implementation.create({
      content: reviewHTML(data, {
        weapon: item?.name ?? card.system?.item?.name ?? "", activity: card.getAssociatedActivity?.()?.name ?? "", rarity: rarityClasses(item)
      }),
      speaker: card.speaker, whisper: gmIds, flags: { [MODULE_ID]: { [REVIEW_FLAG]: data } }
    });
    return review?.id ?? null;
  }

  /** GM: record the decision, resume the attacker's workflow, or apply damage directly if it is gone. */
  static async decide(review, outcomes) {
    if (!game.user.isGM) throw new Error(game.i18n.localize("HARDWIPE.Attack.GMOnly"));
    const activeGM = game.users.activeGM;
    if (activeGM && activeGM.id !== game.user.id) {
      if (!this._socket) throw new Error(game.i18n.localize("HARDWIPE.Attack.ReviewUnavailable"));
      return this._socket.executeAsUser("decideAttack", activeGM.id, review.id, outcomes);
    }
    if (this._deciding.has(review.id)) return false;
    this._deciding.add(review.id);
    try { return await this._decide(review, outcomes); }
    finally { this._deciding.delete(review.id); }
  }

  static async _decide(review, outcomes) {
    if (!game.user.isGM) throw new Error(game.i18n.localize("HARDWIPE.Attack.GMOnly"));
    const data = review.getFlag(MODULE_ID, REVIEW_FLAG);
    if (!data || data.decision) return false;
    const card = game.messages.get(data.cardId);
    const state = card?.getFlag(MODULE_ID, CARD_FLAG);
    if (!card || state?.unavailable || (data.attackKey && data.attackKey !== state?.attackKey)) return false;
    const final = {};
    const coup = [];
    for (const target of data.targets) {
      const chosen = outcomes?.[target.uuid];
      // Coup de Grace: the GM's choice for a surprised mook. The workflow sees a hit (a natural 20 stays a critical).
      if (chosen === "coup" && target.suggested !== "fumble") {
        coup.push(target.uuid);
        final[target.uuid] = target.locked ? target.suggested : "hit";
        continue;
      }
      final[target.uuid] = target.locked ? target.suggested : OUTCOMES.has(chosen) && chosen !== "fumble" ? chosen : target.suggested;
    }
    const decision = data.targets.map(target => final[target.uuid]);
    await review.setFlag(MODULE_ID, REVIEW_FLAG, { ...data, decision, coup, decidedBy: game.user.id, decidedAt: Date.now() });
    if (!this._matchesAttack(card, data.attackKey)) return false;
    let delivered = false;
    try {
      if (data.attackerUserId === game.user.id) delivered = this._resolveLocal(data.cardId, final, data.attackKey);
      else if (this._socket && game.users.get(data.attackerUserId)?.active) {
        delivered = await this._socket.executeAsUser("resolveAttack", data.attackerUserId, data.cardId, final, data.attackKey);
      }
    } catch (error) {
      console.warn(`${MODULE_ID} | Attacking client did not answer; applying the outcome from the GM client`, error);
    }
    if (delivered === null) return false;
    if (!delivered) await this._applyFromGM(data, final);
    if (coup.length) await applyCoupDeGrace(card, coup);
    return true;
  }

  /** A stored card cannot reconstruct pending saves, defenses or reactions after a disconnect. */
  static async _applyFromGM(data, final) {
    const card = game.messages.get(data.cardId);
    const current = () => this._matchesAttack(card, data.attackKey, this._pending.get(data.cardId)?.workflow);
    if (!current()) return;
    const state = foundry.utils.deepClone(card.getFlag(MODULE_ID, CARD_FLAG) ?? { version: 1, targets: [] });
    state.unavailable = true;
    state.unavailableReason = game.i18n.localize("HARDWIPE.Attack.WorkflowGone");
    if (!current()) return;
    await card.setFlag(MODULE_ID, CARD_FLAG, state);
    ui.notifications.error(state.unavailableReason);
  }

  // ---- Rendering ----

  static _onRender(message, html) {
    const element = html?.querySelector ? html : html?.[0];
    if (element && message.getFlag(MODULE_ID, REVIEW_FLAG)) this._renderReview(message, element);
  }

  static _onRenderAttack(message, html) {
    const element = html?.querySelector ? html : html?.[0];
    if (!element || !message.isContentVisible) return;
    // Checks, saves, death saves and initiative: the check panel.
    if (isCheckCard(message)) {
      renderCheckCard(message, element);
      return;
    }
    markDamageTypes(message, element);
    // Once a GM has ruled on a reviewed attack, its roll is settled: the advantage switch locks.
    const locked = reviewSettled(message);
    // Program and implant panels use the same public attack strip as weapon cards.
    const spell = isSpellCard(message);
    if (spell || isImplantCard(message)) {
      const activity = message.getAssociatedActivity?.();
      const view = attackView(message) ?? unreviewedAttackView(message, activity);
      element.classList.toggle("hardwipe-review-pending", !!view?.pending);
      const render = spell ? renderSpellCard : renderImplantCard;
      const kind = spell ? "cyber" : view?.kind ?? attackKind(activity);
      const distance = view ? itemDistance(kind, message.getAssociatedItem?.(), activity, game.i18n.localize("HARDWIPE.Cards.Reach")) : "";
      render(message, element, view ? { pending: view.pending, tone: view.tone, locked,
        verdict: attackStripHTML({ ...view, kind }, distance), targets: targetsHTML(view) } : null);
      return;
    }
    const view = attackView(message) ?? weaponView(message);
    const saves = message.type === "usage" ? saveState(message, element) : null;
    if (view) {
      const item = message.getAssociatedItem?.();
      const activity = message.getAssociatedActivity?.();
      const card = legendaryDesign(item);
      element.querySelectorAll(".hardwipe-attack-head").forEach(node => node.remove());
      element.classList.add("hardwipe-attack-message", "hardwipe-weapon-message");
      element.classList.toggle("hardwipe-review-pending", view.pending);
      const content = element.querySelector(".message-content");
      if (!content) return;
      content.insertAdjacentHTML("afterbegin", weaponHeadHTML(view, item, activity, card, { message, saves }));
      styleWeaponHead(element, item, card, message.id);
      bindLegendControl(element, item);
      if (view.isSave) {
        finishItemCard(message, element, content.firstElementChild, saves, item, activity);
        return;
      }
      bindBrief(message, element, item);
      decorateRollCard(message, element, { pending: view.pending, saves, tone: view.tone, locked });
      return;
    }
    // Every other item use: potions, tools, gear, class features, feats, monster abilities.
    if (isGearCard(message)) {
      renderGearCard(message, element);
      return;
    }
    // Plain Ready Set Midi cards (an NPC's poisoned blade, say): the save block still sits under the damage.
    const results = element.querySelector(".midi-results");
    if (!saves || !results) return;
    results.querySelector(":scope > .hardwipe-save-block")?.remove();
    insertAfterDamage(results, saveBlock(message, saves, { variant: "card" }));
  }

  static _renderReview(message, element) {
    const data = message.getFlag(MODULE_ID, REVIEW_FLAG);
    const slot = element.querySelector(".hardwipe-review-actions");
    element.querySelectorAll(".hardwipe-review-outcomes, .hardwipe-review-decision").forEach(node => node.remove());
    const card = game.messages.get(data.cardId);
    syncReviewTotals(element, data, card);
    const damage = element.querySelector(".hardwipe-review-damage");
    const total = Number(card?.flags?.[MIDI]?.damageTotal);
    const crit = (card?.rolls ?? []).some(roll => roll.options?.[MODULE_ID]?.critical);
    if (damage) damage.innerHTML = Number.isFinite(total) && total > 0
      ? `<i class="fas fa-droplet" inert></i>${escapeHTML(game.i18n.format(crit ? "HARDWIPE.Attack.DamageRolledCrit" : "HARDWIPE.Attack.DamageRolled", { total }))}`
      : `<i class="fas fa-hourglass-half" inert></i>${escapeHTML(game.i18n.localize("HARDWIPE.Attack.DamagePending"))}`;
    if (data.decision) {
      element.querySelector(".hardwipe-review-card")?.classList.add("is-resolved");
      for (const [index, target] of data.targets.entries()) {
        const block = element.querySelector(`.hardwipe-review-target[data-uuid="${CSS.escape(target.uuid)}"]`);
        const outcome = data.decision[index];
        if (!OUTCOMES.has(outcome)) continue;
        const coup = Array.isArray(data.coup) && data.coup.includes(target.uuid);
        block?.insertAdjacentHTML("beforeend", coup
          ? `<div class="hardwipe-review-decision is-coup"><i class="fas fa-skull" inert></i>${escapeHTML(game.i18n.localize("HARDWIPE.Coup.Stamp"))}</div>`
          : `<div class="hardwipe-review-decision is-${outcome}"><i class="fas ${OUTCOME_ICONS[outcome]}" inert></i>${escapeHTML(outcomeLabel(outcome))}</div>`);
      }
      return;
    }
    const state = card?.getFlag(MODULE_ID, CARD_FLAG);
    if (state?.unavailable || (data.attackKey && data.attackKey !== state?.attackKey)) {
      if (slot) slot.replaceChildren();
      return;
    }
    if (!game.user.isGM) return;
    const open = data.targets;
    const selected = Object.fromEntries(open.map(target => [target.uuid, target.suggested]));
    for (const target of open) {
      const block = element.querySelector(`.hardwipe-review-target[data-uuid="${CSS.escape(target.uuid)}"]`);
      if (!block) continue;
      const row = element.ownerDocument.createElement("div");
      row.className = "hardwipe-review-outcomes";
      const buttons = [];
      const choice = (outcome, label, icon, parent, extra = "") => {
        const button = element.ownerDocument.createElement("button");
        button.type = "button";
        button.dataset.outcome = outcome;
        button.className = `hardwipe-hud-btn ${extra} ${outcome === target.suggested ? "is-primary is-suggested" : ""}`;
        button.innerHTML = `<i class="fas ${icon}" inert></i><span>${escapeHTML(label)}</span>`;
        button.addEventListener("click", async event => {
          event.preventDefault();
          if (open.length === 1) return this._submit(message, element, { [target.uuid]: outcome });
          selected[target.uuid] = outcome;
          buttons.forEach(other => other.classList.toggle("is-primary", other === button));
        });
        buttons.push(button);
        parent.append(button);
        return button;
      };
      for (const outcome of target.locked ? [target.suggested] : ["hit", "critical", "miss"]) {
        const label = target.locked ? game.i18n.format("HARDWIPE.Attack.ConfirmOutcome", { outcome: outcomeLabel(outcome) }) : outcomeLabel(outcome, true);
        choice(outcome, label, OUTCOME_ICONS[outcome], row);
      }
      block.append(row);
      // Coup de Grace: its own button, for a surprised mook while Heat is below Critical.
      if (target.suggested !== "fumble" && !coupDeGraceFor(foundry.utils.fromUuidSync(target.uuid))) {
        const coupRow = element.ownerDocument.createElement("div");
        coupRow.className = "hardwipe-review-outcomes is-coup";
        const coup = choice("coup", game.i18n.localize("HARDWIPE.Coup.Stamp"), "fa-skull", coupRow, "hardwipe-review-coup");
        coup.dataset.tooltip = game.i18n.localize("HARDWIPE.Coup.Hint");
        block.append(coupRow);
      }
    }
    if (open.length > 1 && slot) {
      slot.innerHTML = "";
      const confirm = element.ownerDocument.createElement("button");
      confirm.type = "button";
      confirm.className = "hardwipe-hud-btn is-primary hardwipe-review-confirm";
      confirm.innerHTML = `<i class="fas fa-gavel" inert></i><span>${escapeHTML(game.i18n.localize("HARDWIPE.Attack.Confirm"))}</span>`;
      confirm.addEventListener("click", event => { event.preventDefault(); void this._submit(message, element, selected); });
      slot.append(confirm);
    }
  }

  static async _submit(message, element, outcomes) {
    element.querySelectorAll(".hardwipe-review-card button").forEach(button => { button.disabled = true; });
    try { await this.decide(message, outcomes); }
    catch (error) {
      console.error(`${MODULE_ID} | Attack review failed`, error);
      ui.notifications.error(error.message ?? String(error));
      element.querySelectorAll(".hardwipe-review-card button").forEach(button => { button.disabled = false; });
    }
  }
}

/** Natural crits and natural 1s are locked; a melee hit 10+ over AC proposes a critical. */
function suggestOutcome({ isHit, isCritical, isFumble, melee, total, ac }) {
  if (isFumble) return { suggested: "fumble", locked: true, reason: "natural1" };
  if (isCritical && isHit) return { suggested: "critical", locked: true, reason: "natural20" };
  if (isHit && melee && Number.isFinite(ac) && total >= ac + 10) return { suggested: "critical", locked: false, reason: "melee10" };
  if (isHit) return { suggested: "hit", locked: false, reason: "" };
  return { suggested: "miss", locked: false, reason: Number.isFinite(ac) ? "" : "cover" };
}

/**
 * A natural critical on the attack roll as it stands. Midi fixes the workflow's critical state from its
 * first damage roll, so a natural 20 that only arrives with retroactive advantage would read as a hit.
 */
function naturalCritical(workflow) {
  return !workflow.isFumble && !!workflow.attackRoll?.isCritical;
}

function stateTarget(state, uuid) {
  return state.targets?.find?.(target => target.uuid === uuid);
}

function d20Natural(workflow) {
  const value = Number(workflow.d20AttackRoll ?? workflow.attackRoll?.dice?.[0]?.total);
  return Number.isFinite(value) ? value : null;
}

/** A previous roll or target list cannot authorize a new attack result. */
function attackKey(workflow) {
  return JSON.stringify([workflow?.attackRollCount ?? 0, workflow?.attackTotal, d20Natural(workflow ?? {}),
    !!workflow?.isCritical, !!workflow?.isFumble, [...(workflow?.targets ?? [])].map(token => token.document.uuid).sort()]);
}

/** Keep Midi's legacy preview fields consistent with the recalculated target detail. */
function updateDamagePreview(damageItem, actor) {
  const hp = actor.system.attributes.hp;
  let amount = 0, temp = 0;
  for (const damage of damageItem.damageDetail) {
    if (damage.type === "temphp") temp += Number(damage.value) || 0;
    else if (!["midi-none", "vitality", "maximum"].includes(damage.type)) amount += Number(damage.value) || 0;
  }
  amount = amount < 0 ? Math.ceil(amount) : Math.floor(amount);
  const deltaTemp = amount > 0 ? Math.min(Number(hp.temp) || 0, amount) : 0;
  const deltaHP = Math.clamp(amount - deltaTemp, -(Number(hp.damage) || 0), Number(hp.value) || 0);
  damageItem.hpDamage = deltaHP;
  damageItem.tempDamage = deltaTemp;
  damageItem.newHP = hp.value - deltaHP;
  damageItem.newTempHP = Math.floor(Math.max(0, (Number(hp.temp) || 0) - deltaTemp, temp));
  damageItem.totalDamage = damageItem.damageDetail.reduce((sum, damage) =>
    ["temphp", "midi-none", "vitality", "maximum", "healing"].includes(damage.type) ? sum : sum + (Number(damage.value) || 0), 0);
  damageItem.healingAdjustedTotalDamage = amount;
}

function clearTargetDamage(damageItem, actor) {
  damageItem.damageDetail = [];
  damageItem.rawDamageDetail = [];
  for (const key of ["defaultDamage", "bonusDamage", "otherDamage", "combinedDamage", "rawdefaultDamage", "rawbonusDamage", "rawotherDamage", "rawcombinedDamage"])
    if (damageItem.damageDetails) damageItem.damageDetails[key] = [];
  Object.assign(damageItem, { hpDamage: 0, tempDamage: 0, totalDamage: 0, healingAdjustedTotalDamage: 0,
    newHP: actor?.system.attributes.hp.value ?? damageItem.oldHP,
    newTempHP: actor?.system.attributes.hp.temp ?? damageItem.oldTempHP });
}

function attackKind(activity, melee = activity?.attack?.type?.value === "melee" || activity?.actionType === "mwak") {
  if (["msak", "rsak"].includes(activity?.actionType)) return "cyber";
  return melee ? "melee" : "ranged";
}

/** Full-width bar on top of the card: the weapon (in its SC rarity glow) and the attack's status. */
function nameBarHTML(name, rarity, status) {
  return `<div class="hardwipe-attack-namebar">
    <span class="hardwipe-attack-name ${rarity}">${escapeHTML(name)}</span>
    <span class="hardwipe-attack-status">${escapeHTML(status)}</span>
  </div>`;
}

/** Attack type tag and the activity; the weapon heads the card and the actor heads the message. */
function kindRowHTML(kind, activity, weapon, detailOnly = false) {
  const config = ATTACK_KINDS[kind];
  const label = config ? game.i18n.localize(config.label) : "";
  // "Ranged Attack · Attack" says it twice: a default activity name gives way to the tag.
  const detail = repeatsLabel(activity, weapon, label) ? "" : activity;
  if ((detailOnly || !config) && !detail) return "";
  const tag = config && !detailOnly ? `<span class="hardwipe-attack-kind is-${kind}"><i class="fas ${config.icon}" inert></i>${escapeHTML(label)}</span>` : "";
  return `<div class="hardwipe-attack-kind-row">${tag}${detail ? `<span class="hardwipe-attack-activity">${escapeHTML(detail)}</span>` : ""}</div>`;
}

/** Show the card's current attack total on the review when it changed after the review was posted. */
function syncReviewTotals(element, data, card) {
  const roll = card?.rolls?.find(entry => entry.options?.[MIDI]?.rollType === "attack");
  const live = Number(roll?.total);
  element.querySelector(".hardwipe-review-changed")?.remove();
  if (!Number.isFinite(live)) return;
  let changed = false;
  for (const target of data.targets) {
    const block = element.querySelector(`.hardwipe-review-target[data-uuid="${CSS.escape(target.uuid)}"]`);
    if (!block || live === target.total) continue;
    changed = true;
    const total = block.querySelector(".is-roll-total > b");
    if (total) total.textContent = live;
    const margin = block.querySelector(".is-margin > b");
    if (margin && target.ac !== null) margin.textContent = `${live - target.ac >= 0 ? "+" : ""}${live - target.ac}`;
  }
  const natural = Number(card.flags?.[MIDI]?.d20AttackRoll);
  const d20 = element.querySelector(".hardwipe-review-natural");
  if (d20 && Number.isFinite(natural)) d20.textContent = `d20 ${natural}`;
  if (changed) element.querySelector(".hardwipe-review-roll")?.insertAdjacentHTML("afterend",
    `<div class="hardwipe-review-note hardwipe-review-changed"><i class="fas fa-rotate" inert></i> ${escapeHTML(game.i18n.localize("HARDWIPE.Attack.RollChanged"))}</div>`);
}

function outcomeLabel(outcome, short = false) {
  const key = { hit: "Hit", critical: short ? "CritShort" : "Critical", miss: "Miss", fumble: "Fumble" }[outcome] ?? "Attack";
  return game.i18n.localize(`HARDWIPE.Attack.${key}`);
}

/** The player-facing view of an attack card: reviewed state, or Ready Set Midi's own result. */
function attackView(message) {
  const midi = message.flags?.[MIDI];
  const state = message.getFlag(MODULE_ID, CARD_FLAG);
  if (!Array.isArray(state?.targets)) return null;
  const fallen = fallenTargets(message);
  const coups = coupTargets(message);
  const targets = state.targets.map(target => ({ ...target, outcome: target.outcome ?? "pending", fallen: fallen.get(target.uuid), coup: coups.has(target.uuid) }));
  // Other targets of the same attack (player characters) keep Ready Set Midi's own result.
  for (const target of midi?.targets ?? []) {
    if (!target?.uuid || stateTarget(state, target.uuid)) continue;
    const document = foundry.utils.fromUuidSync(target.uuid);
    const hit = (midi.hitTargetUuids ?? []).includes(target.uuid) || (midi.hitECTargetUuids ?? []).includes(target.uuid);
    const outcome = midi.isFumble ? "fumble" : hit ? (midi.isCritical ? "critical" : "hit") : "miss";
    targets.push({ uuid: target.uuid, name: document?.name ?? target.name ?? "", img: document?.texture?.src ?? document?.actor?.img ?? "", outcome,
      fallen: fallen.get(target.uuid) });
  }
  const pending = state.status === "pending";
  const outcomes = new Set(targets.map(target => target.outcome));
  const single = outcomes.size === 1 ? [...outcomes][0] : null;
  const tone = pending ? "pending" : single ?? "mixed";
  const reasons = state.targets.map(target => target.reason);
  const reviewed = !!state.reviewMessageId && !state.auto;
  const statusKey = state.auto ? "StatusAuto"
    : !reviewed && reasons.includes("natural1") ? "StatusNatural1"
      : !reviewed && reasons.includes("natural20") ? "StatusNatural20" : null;
  const activity = message.getAssociatedActivity?.();
  const item = message.getAssociatedItem?.();
  return {
    pending, tone, verdict: verdictLabel(tone, reviewed), status: statusKey ? game.i18n.localize(`HARDWIPE.Attack.${statusKey}`) : "",
    kind: ATTACK_KINDS[state.kind] ? state.kind : attackKind(activity),
    weapon: item?.name ?? message.system?.item?.name ?? "", activity: plainActivityLabel(activity?.name), rarity: rarityClasses(item),
    targets, application: state.application
  };
}

/** A reviewed attack the GM has ruled on (or that resolved itself on a natural 20 or 1). */
function reviewSettled(message) {
  const state = message.getFlag(MODULE_ID, CARD_FLAG);
  return Array.isArray(state?.targets) && state.status !== "pending";
}

function verdictLabel(tone, reviewed) {
  const key = { pending: "VerdictPending", critical: "VerdictCritical", fumble: "VerdictFumble", mixed: "VerdictMixed" }[tone]
    ?? (tone === "miss" ? (reviewed ? "VerdictConfirmedMiss" : "VerdictMiss") : reviewed ? "VerdictConfirmedHit" : "VerdictHit");
  return game.i18n.localize(`HARDWIPE.Attack.${key}`);
}

// Only the activity in use decides the strip. An attack with a secondary save keeps its attack result.
function weaponSaveView(item, activity) {
  return {
    isSave: true, tone: "attack", pending: false, status: "",
    kind: item.system?.type?.value?.endsWith("M") ? "melee" : "ranged",
    weapon: item.name, activity: plainActivityLabel(activity.name)
  };
}

/** Weapon presentation also applies to GM attacks and attacks without a reviewed target. */
function weaponView(message) {
  if (message.type !== "usage") return null;
  const item = message.getAssociatedItem?.();
  if (item?.type !== "weapon") return null;
  const activity = message.getAssociatedActivity?.();
  if (activity?.type === "save") return weaponSaveView(item, activity);
  if (activity?.type !== "attack" && !activity?.attack) return null;
  return {
    ...unreviewedAttackView(message, activity),
    kind: attackKind(activity),
    weapon: item.name, activity: plainActivityLabel(activity?.name), rarity: rarityClasses(item)
  };
}

// A roll without a target still has an attack type, but has no implied hit or miss.
export function unreviewedAttackView(message, activity) {
  // Midi may publish provisional hit flags before hitsChecked posts the private GM review.
  // Show the roll, but keep the verdict and damage controls pending for creature targets.
  const midi = message.flags?.[MIDI];
  if (activity?.attack && midi?.d20AttackRoll !== undefined && midi.targets?.length
    && AttackReviewManager.enabled() && midi.targets.some(target => target?.uuid && foundry.utils.fromUuidSync(target.uuid)?.actor)) {
    return { pending: true, tone: "pending", verdict: verdictLabel("pending", false), status: "", targets: [] };
  }
  const result = midiAttackView(message);
  if (result) return result;
  if (activity?.type !== "attack" && !activity?.attack) return null;
  const tone = midi?.isFumble ? "fumble" : midi?.isCritical ? "critical" : "attack";
  return { pending: false, tone, verdict: tone === "attack" ? "" : verdictLabel(tone, false), status: "", targets: [] };
}

/** Ready Set Midi's own result, for attacks outside the GM review (an NPC's, for example). */
function midiAttackView(message) {
  const midi = message.flags?.[MIDI];
  if (!midi || midi.d20AttackRoll === undefined || !midi.targets?.length) return null;
  const fallen = fallenTargets(message);
  const coups = coupTargets(message);
  const targets = midi.targets.filter(target => target?.uuid).map(target => {
    const document = foundry.utils.fromUuidSync(target.uuid);
    const hit = (midi.hitTargetUuids ?? []).includes(target.uuid) || (midi.hitECTargetUuids ?? []).includes(target.uuid);
    const outcome = midi.isFumble ? "fumble" : hit ? (midi.isCritical ? "critical" : "hit") : "miss";
    return { uuid: target.uuid, name: target.name ?? document?.name ?? "", img: document?.texture?.src ?? document?.actor?.img ?? "", outcome,
      fallen: fallen.get(target.uuid), coup: coups.has(target.uuid) };
  });
  const outcomes = new Set(targets.map(target => target.outcome));
  const tone = outcomes.size === 1 ? [...outcomes][0] : "mixed";
  return { pending: false, tone, verdict: verdictLabel(tone, false), status: "", targets };
}

/** Type and distance stay in place while the public result changes. */
export function attackStripHTML({ kind, tone, verdict }, distance = "") {
  const config = Object.hasOwn(ATTACK_KINDS, kind) ? ATTACK_KINDS[kind] : null;
  const label = game.i18n.localize(config?.label ?? "HARDWIPE.Attack.Attack");
  const state = STRIP_STATES.has(tone) ? tone : "attack";
  const outcome = state === "attack" ? "" : verdict || verdictLabel(state, false);
  const shortKey = { pending: "Pending", critical: "CritTag", fumble: "StripFumble", mixed: "StripMixed" }[state];
  const confirmed = (state === "hit" || state === "miss") && outcome !== verdictLabel(state, false);
  const short = confirmed ? (state === "hit" ? "✓ " : "✕ ") + verdictLabel(state, false) : shortKey ? game.i18n.localize("HARDWIPE.Attack." + shortKey) : "";
  return `<div class="hardwipe-verdict hw-attack-strip is-${state}">
    <span class="hardwipe-attack-kind is-${config ? kind : "attack"}">${escapeHTML(label)}</span>
    ${distance ? `<span class="hw-distance">${escapeHTML(distance)}</span>` : ""}
    ${outcome ? `<b${short ? ` data-brief="${escapeHTML(short)}" aria-label="${escapeHTML(outcome)}" title="${escapeHTML(outcome)}"` : ""}>${escapeHTML(outcome)}</b>` : `<i class="hw-strip-mark" aria-hidden="true"></i>`}
  </div>`;
}

/** Target rows: no result text; colour, rail and the portrait's lock ring carry it. Mixed results add an icon. */
function targetsHTML(view) {
  if (!view.targets?.length) return "";
  const mixed = new Set(view.targets.map(target => target.outcome)).size > 1;
  return `<div class="hardwipe-targets">${view.targets.map(target => `<div class="hardwipe-target is-${target.outcome}${target.fallen ? ` is-fallen is-${target.fallen}` : ""}">
      <span class="hardwipe-lock">${target.img ? `<img src="${escapeHTML(target.img)}" alt="">` : ""}</span>
      <span class="hardwipe-target-text"><span class="hardwipe-target-name">${escapeHTML(target.name)}</span>${coverHTML(target.cover)}</span>
      ${stampHTML(target.coup ? "coup" : target.fallen)}
      ${mixed ? `<em><i class="fas ${OUTCOME_ICONS[target.outcome] ?? "fa-hourglass-half"}" inert></i></em>` : ""}
    </div>`).join("")}</div>`;
}

const COVER_LABELS = { half: "CoverHalf", threeQuarters: "CoverThreeQuarters", total: "CoverTotal" };

/** "½ cover · Concrete": the target's cover when the attack was rolled. */
function coverHTML(cover) {
  const key = COVER_LABELS[cover?.level];
  if (!key) return "";
  const label = game.i18n.localize(`HARDWIPE.Attack.${key}`);
  return `<small class="hardwipe-target-cover is-${cover.level}"><i class="fas fa-shield-halved" inert></i>${escapeHTML(label)}${cover.material ? ` · ${escapeHTML(cover.material)}` : ""}</small>`;
}

/**
 * The target's cover when the attack resolves: Hardwipe wall cover (named after the wall's material)
 * or a cover status on the target, whichever is greater. Stored on the card, so moving tokens later
 * never changes what an old card shows.
 */
function coverSnapshot(workflow, token) {
  let wall = { coverBonus: 0 };
  if (game.settings.get(MODULE_ID, "wallCoverEnabled") !== false) {
    try {
      wall = game.hardwipe?.cover?.inspectCover?.({ attacker: workflow.token, target: token, activity: workflow.activity }) ?? wall;
    } catch (error) {
      console.warn(`${MODULE_ID} | Cover could not be read for the attack card`, error);
    }
  }
  const material = () => {
    const impact = wall.impact;
    const document = impact?.wall?.document ?? impact?.wall;
    const flag = document?.flags?.[MODULE_ID]?.cover ?? token.document?.parent?.walls?.get?.(impact?.wallId)?.flags?.[MODULE_ID]?.cover;
    return String(flag?.name || flag?.material || "");
  };
  if (wall.coverBonus === Infinity) return { level: "total", material: material() };
  const wallBonus = Number(wall.coverBonus) || 0;
  const statusBonus = Number(token.actor?.system?.attributes?.ac?.cover) || 0;
  const bonus = Math.max(wallBonus, statusBonus);
  if (!bonus) return null;
  return { level: bonus >= 5 ? "threeQuarters" : "half", material: wallBonus >= statusBonus ? material() : "" };
}

/** Draw the same head on an Item without creating a ChatMessage or roll controls. */
export function renderWeaponPlate(element, item, uid, { card = legendaryDesign(item), tone = "attack", line = itemLine(item), stage } = {}) {
  // Measure on entering the weapon layout, not on each keystroke.
  if (stage && !stage.firstElementChild?.classList.contains("hardwipe-weapon-message")) {
    const width = stage.ownerDocument.querySelector("#chat .chat-log .chat-message.hw-table > .message-content")?.clientWidth;
    if (width) stage.closest(".application")?.style.setProperty("--hw-chat-width", `${width}px`);
  }
  const activities = item?.system?.activities;
  const activity = activities?.find?.(entry => entry.type === "attack") ?? activities?.find?.(entry => entry.type === "save");
  const view = activity?.type === "save" ? weaponSaveView(item, activity) : { tone, status: "", pending: false, verdict: "", targets: [], weapon: item?.name ?? "",
    kind: attackKind(activity), activity: plainActivityLabel(activity?.name) };
  element.innerHTML = weaponHeadHTML(view, item, activity, card, { surface: stage ? "editor" : "cover" });
  styleWeaponHead(element, item, card, uid, line);
}

function styleWeaponHead(element, item, card, uid, line = itemLine(item)) {
  const identified = item?.system?.identified !== false || game.user.isGM;
  const frame = makerFrame(card ? card.card?.frame : line);
  const maker = identified ? frame?.maker ?? (card ? "" : itemMaker(item)) : "";
  dressLegendary(element, card);
  brandCard(element, maker, uid, frame?.line ?? line, item?.system?.damage?.base?.types?.has?.("bludgeoning"));
  // These are cosmetic indicators only. Never infer a link from the weapon model.
  if (card && !frame && identified) element.dataset.hwBrand = itemMaker(item);
  element.classList.remove("hw-chrome", "hw-sightlink");
  const chrome = item?.actor?.items;
  if (element.classList.contains("hw-line-kt-hud") || element.classList.contains("hw-line-mn-lift")) {
    const enabled = chrome?.filter(implant => (implant.system?.identified !== false || game.user.isGM) && CyberwareManager.isOperational(implant)) ?? [];
    element.classList.toggle("hw-chrome", enabled.some(i => i.system.type.value === "hardwipe-arms"));
    element.classList.toggle("hw-sightlink", enabled.some(i => i._stats?.compendiumSource?.endsWith(".EHLJ5DOid2fgVtCN") || /\bsightlink pro\b/i.test(i.name)));
  }
}

// Use the same scoped CSS and DOM decorations as an item sheet without touching a ChatMessage.
setWeaponPreview((stage, item, card, tone, line) => {
  const plate = stage.ownerDocument.createElement("div");
  plate.className = "chat-message hardwipe-attack-message hardwipe-weapon-message";
  renderWeaponPlate(plate, item, stage.closest(".application")?.id ?? "preview", { card, tone, line, stage });
  stage.replaceChildren(plate);
});

/**
 * Weapon banner: type and rarity (not an unidentified weapon's rarity, for players), the name as the title,
 * attack type, property chips, verdict, targets, description.
 * A preview omits the result and description. Editors reserve the GM crown's space with an inert icon.
 */
function weaponHeadHTML(view, item, activity, card = null, { surface = "chat", message = null, saves = null } = {}) {
  const preview = surface !== "chat";
  const typeLabel = item?.system?.type?.label || (item ? game.i18n.localize(CONFIG.Item.typeLabels?.[item.type] ?? item.type) : "");
  const rarity = shownRarity(item, { isGM: game.user.isGM });
  const rarityLabel = rarity ? game.i18n.localize(CONFIG.DND5E.itemRarity?.[rarity] ?? rarity) : "";
  const parts = {
    tone: view.tone, name: escapeHTML(view.weapon), type: escapeHTML(typeLabel), rarity: escapeHTML(rarityLabel), status: escapeHTML(view.status),
    kind: view.isSave && message ? "" : kindRowHTML(view.kind, view.activity, view.weapon, true),
    props: view.isSave && message ? itemDetailsHTML(message, item, activity) : propertyChipsHTML(item, activity, { includeRange: false }),
    verdict: view.isSave ? weaponSaveStripHTML(message, activity, saves, view.kind === "melee")
      : attackStripHTML(preview ? { kind: view.kind, tone: "attack" } : view,
        itemDistance(view.kind, item, activity, game.i18n.localize("HARDWIPE.Cards.Reach"))),
    targets: preview ? "" : view.isSave ? '<div class="hardwipe-gear-saves"></div>' : targetsHTML(view),
    brief: preview ? "" : briefHTML(item, activity),
    meta: !preview && view.application === "gm" ? `<div class="hardwipe-chat-meta">${escapeHTML(game.i18n.localize("HARDWIPE.Attack.AppliedByGM"))}</div>` : "",
    control: surface === "cover" ? "" : legendControlHTML(item, { preview })
  };
  const frame = makerFrame(card?.card?.frame);
  if (card && !frame) return legendaryHeadHTML(card, parts, item);
  const rarityClass = rarityClasses(item);
  const title = `<div class="hardwipe-title-row">${rarityClass ? `<span class="hardwipe-gem ${rarityClass}"></span>` : ""}<div class="hardwipe-chat-title hardwipe-item-title ${rarityClass}" data-text="${parts.name}">${parts.name}</div></div>`;
  const face = frame ? studioBodyHTML(card.card, {
    ...parts, title, maker: escapeHTML(frame.maker), img: escapeHTML(item?.img), logo: escapeHTML(card.logo), serial: serialOf(item?.uuid)
  }) : title + (item?.img ? `<figure class="hardwipe-attack-kind-row hw-item-image"><img src="${escapeHTML(item.img)}" alt="" draggable="false"></figure>` : "");
  return `<div class="hardwipe-attack-head hardwipe-weapon-head is-${view.tone}">
    <div class="hardwipe-attack-namebar"><span class="hardwipe-attack-type">${[parts.type, parts.rarity].filter(Boolean).join(" · ")}</span>
      <span class="hardwipe-attack-status">${parts.status}</span>${parts.control}</div>
    ${face}
    ${parts.kind}
    ${parts.props}
    ${parts.verdict}
    ${parts.targets}
    ${parts.brief}
    ${parts.meta}
  </div>`;
}


function reviewHTML(data, { weapon, activity, rarity }) {
  const t = key => escapeHTML(game.i18n.localize(`HARDWIPE.Attack.${key}`));
  const title = t("ReviewTitle");
  const blocks = data.targets.map(target => {
    const hasAC = target.ac !== null && Number.isFinite(target.ac);
    const margin = hasAC ? target.total - target.ac : null;
    const chip = (value, key, extra = "") => `<span class="hardwipe-wall-chip ${extra}"><b>${escapeHTML(value)}</b>${t(key)}</span>`;
    const marginChip = margin === null ? "" : `<span class="hardwipe-wall-op">=</span>${chip(`${margin >= 0 ? "+" : ""}${margin}`, "Margin", "is-total is-margin")}`;
    const note = target.reason === "melee10" ? `<div class="hardwipe-review-note"><i class="fas fa-bolt" inert></i> ${t("NoteMelee")}</div>`
      : target.reason === "natural20" ? `<div class="hardwipe-review-note"><i class="fas fa-dice-d20" inert></i> ${t("NoteNatural20")}</div>`
        : target.reason === "natural1" ? `<div class="hardwipe-review-note"><i class="fas fa-dice-d20" inert></i> ${t("NoteNatural1")}</div>`
          : target.reason === "cover" ? `<div class="hardwipe-review-note"><i class="fas fa-block-brick" inert></i> ${t("NoteCover")}</div>` : "";
    return `<div class="hardwipe-review-target" data-uuid="${escapeHTML(target.uuid)}">
      <div class="hardwipe-review-head">${target.img ? `<img src="${escapeHTML(target.img)}" alt="">` : ""}<span>${escapeHTML(target.name)}</span>
        <small>${hasAC ? `${t("AC")} ${escapeHTML(target.ac)}` : t("FullCover")}</small></div>
      <div class="hardwipe-wall-math">${chip(target.total, "Total", "is-roll-total")}<span class="hardwipe-wall-op">${t("Versus")}</span>${chip(hasAC ? target.ac : "∞", "AC")}${marginChip}</div>
      ${note}
    </div>`;
  }).join("");
  return `<div class="hardwipe-chat-card hardwipe-review-card">
    ${nameBarHTML(weapon, rarity, game.i18n.localize("HARDWIPE.Attack.ReviewStatus"))}
    <div class="hardwipe-chat-title" data-text="${title}">${title}</div>
    ${kindRowHTML(data.kind, activity, weapon)}
    <div class="hardwipe-review-roll">${Number.isFinite(data.natural) ? `<span><i class="fas fa-dice-d20" inert></i><span class="hardwipe-review-natural">d20 ${escapeHTML(data.natural)}</span></span>` : ""}<span class="hardwipe-review-damage"></span></div>
    ${blocks}
    <div class="hardwipe-chat-meta">${t("ReviewMeta")}</div>
    <div class="hardwipe-review-actions"></div>
  </div>`;
}
