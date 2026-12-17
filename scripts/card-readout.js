// The readout only uses text already rendered for this viewer. Never read private rolls or hidden DCs.
export function itemDistance(kind, item, activity, reach = "Reach") {
  const range = (activity?.range?.override ? activity.range : item?.system?.range) ?? {};
  const distance = value => Number.isFinite(Number(value)) && Number(value) > 0;
  const unit = range.units || "ft";
  const label = activity?.labels?.range || item?.labels?.range;
  if (!["ft", "m", "mi", "km"].includes(unit)) return label || "";
  if (kind === "melee") {
    const length = range.reach || (activity?.range?.override && range.value) || 5;
    return distance(length) ? `${reach} ${length} ${unit}` : label || "";
  }
  if (kind !== "ranged") return label || "";
  // D&D5e can format an empty weapon range as "0 ft".
  if (!distance(range.value)) return label && !/^0\s*(?:ft|m|mi|km)\.?$/i.test(String(label).trim()) ? label : "—";
  // D&D5e 6 stores only the first distance on an equipment activity.
  const long = range.long ?? activity?.flags?.["hardwipe-ruleset"]?.longRange;
  return `${range.value}${distance(long) ? "/" + Number(long) : ""} ${unit}`;
}

// Animate the artwork surrounding a public result. Never transform the totals or controls.
export function impactDuration(tone) {
  switch (tone) {
    case "hit": return 340;
    case "miss": return 400;
    case "critical": return 740;
    case "fumble": return 660;
    default: return 0;
  }
}

export function showImpact(content, tone, remaining = impactDuration(tone)) {
  const duration = impactDuration(tone);
  if (!duration || remaining <= 0 || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    delete content.dataset.hwImpact;
    return;
  }
  content.style.setProperty("--hw-impact-time", duration + "ms");
  content.style.setProperty("--hw-impact-delay", (remaining - duration) + "ms");
  content.dataset.hwImpact = tone;
}

export function waitingOnCard(message, flags) {
  // The review flags arrive before the GM's action buttons have necessarily been drawn.
  return flags?.attackReview?.status === "pending"
    || !!(flags?.attackReviewGM && !flags.attackReviewGM.decision)
    || message.classList.contains("hardwipe-review-pending")
    || !!message.querySelector(".kg-live details[open], .kg-card .hardwipe-gear-actions button[data-action=rollAttack]:not(:disabled), .hardwipe-save-row.is-pending, .hardwipe-save-button:not(:disabled), .hardwipe-verdict.is-pending, .hardwipe-program-status.is-running, .hardwipe-wall-card.is-review:not(.is-resolved), .hardwipe-review-card:not(.is-resolved), .hardwipe-review-actions button:not(:disabled), .hardwipe-contest-roll");
}

// Collapse into a real button. The original nodes stay mounted with their native action handlers.
export function compactReadout(root, folded, label) {
  const content = root.querySelector(".message-content");
  if (!content) return;
  const old = content.querySelector(":scope > .hw-recap");
  if (old) old.remove();
  root.classList.remove("hw-condensed");
  if (!folded || waitingOnCard(root)) return;
  delete content.dataset.hwImpact;
  const text = selector => content.querySelector(selector)?.textContent?.trim() ?? "";
  const title = text(".hardwipe-item-title, .hardwipe-chat-title, .hwl-title, .hardwipe-program-name, .hardwipe-attack-name");
  if (!title) return; // Other system cards retain the module's specialized fold.
  const doc = root.ownerDocument;
  const recap = doc.createElement("button");
  recap.type = "button";
  recap.className = "hw-recap";
  recap.title = label;
  if (root.classList.contains("kg-card")) {
    const mark = content.querySelector(".kg-graft .kg-mask");
    if (mark) recap.append(mark.cloneNode(true));
  }
  const part = (cls, value) => {
    if (!value) return;
    const node = doc.createElement("span");
    node.className = "hw-" + cls;
    node.textContent = value;
    recap.append(node);
  };
  const maker = text(".hwm-mark, .hwl-kicker, .hardwipe-implant-region, .hardwipe-gear-tag, .hardwipe-chat-kicker > span:first-of-type");
  const verdict = content.querySelector(".hardwipe-verdict");
  const tone = ["critical", "hit", "miss", "fumble", "mixed"].find(v => verdict?.classList.contains("is-" + v));
  if (tone) recap.classList.add("is-" + tone);
  part("maker", root.dataset.hwBrand || maker || text(".hardwipe-attack-type, .hardwipe-implant-kind"));
  const save = verdict?.classList.contains("is-save");
  part("outcome", save ? text(".hw-attack-strip .hardwipe-attack-kind") : text(".hardwipe-verdict b, .hardwipe-request-verdict b") || text(".hw-attack-strip .hardwipe-attack-kind"));
  part("title", title);
  part("mini-range", [text(".hw-distance"), save && text(".hw-attack-strip b")].filter(Boolean).join(" · "));
  const names = content.querySelectorAll(".hardwipe-target-name");
  part("who", text(".hardwipe-target-name") + (names.length > 1 ? " +" + (names.length - 1) : ""));
  // Ready Set Midi puts the natural d20 alongside the modified total in the same <strong>.
  const total = content.querySelector(".midi-qol-attack-roll .rsr-multiroll > .total:not(.ignored)");
  const attack = total?.querySelector(".rsm-modified-total")?.textContent?.trim()
    || total?.firstChild?.nodeValue?.trim() || text(".midi-qol-attack-roll .dice-total");
  const stats = attack ? ["ATK " + attack] : [];
  for (const total of content.querySelectorAll(".hardwipe-damage-summary .hardwipe-damage-box strong")) {
    if (total.closest(".is-stale")) continue;
    stats.push((total.closest(".is-healing") ? "HP +" : "DMG ") + total.textContent.trim());
  }
  const saves = content.querySelectorAll(".hardwipe-save-row");
  if (saves.length) {
    const rows = [...saves].map(row => [".hardwipe-save-who", "em", "b"]
      .map(selector => row.querySelector(selector)?.textContent?.trim()).filter(Boolean).join(" "));
    stats.push([text(".hardwipe-save-title b"), ...rows.slice(0, 3), rows.length > 3 ? "+" + (rows.length - 3) : ""].filter(Boolean).join(" · "));
  }
  part("sums", stats.filter(Boolean).join("   "));
  if (!stats.length) part("detail", text(".hardwipe-gear-activity, .hardwipe-implant-uses, .hardwipe-program-info, .hardwipe-request-reason"));
  content.prepend(recap);
  root.classList.add("hw-condensed");
}


// Small faceted silhouettes. Paths and numbers are local, so opening a roll needs no image or font request.
const DIE_SHAPES = {
  4:  ["M16 2 31 29H1Z", "M16 2v7M1 29l7-5m23 5-7-5"],
  6:  ["M3 5 16 1l13 4v22l-13 4-13-4Z", "M3 5l5 3h16l5-3M3 27l5-3h16l5 3M8 8v16M24 8v16"],
  8:  ["M16 1 30 16 16 31 2 16Z", "M2 16l7-8h14l7 8-7 8H9Z M9 8v16M23 8v16"],
  10: ["M16 1 30 12 27 23 16 31 5 23 2 12Z", "M16 1 8 9 2 12M16 1l8 8 6 3M5 23l11 2 11-2M16 25v6"],
  12: ["M16 1 25 4 31 12 29 23 22 30H10L3 23 1 12 7 4Z", "M16 5 27 13 22 25H10L5 13Z M16 1v4M1 12l4 1m22 0 4-1M3 23l7 2 0 5m12 0v-5l7-2"],
  20: ["M16 1 29 8v16l-13 7-13-7V8Z", "M3 8h26L16 31ZM3 24l5-16 8-7 8 7 5 16H3Z"]
};

export function dieIconHTML(faces, result, dropped = false) {
  const sides = Number(faces), number = Number(result);
  if (!Number.isInteger(sides) || sides <= 0 || !Number.isFinite(number)) return "";
  const [edge, facets] = DIE_SHAPES[sides === 100 ? 10 : sides] ?? ["M2 4H30V28H2Z", ""];
  const state = dropped ? " is-dropped" : sides === 20 && number === 20 ? " is-max" : sides === 20 && number === 1 ? " is-min" : "";
  const label = `d${sides} · ${number}${dropped ? " (×)" : ""}`;
  return `<span class="hardwipe-die hw-die-icon d${sides}${state}" role="img" aria-label="${label}" title="${label}">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path d="${edge}"/><path d="${facets}"/></svg><span>${number}</span></span>`;
}
