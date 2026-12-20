// Opt-in diagnostics for the main chat log. No document edits, socket traffic or persistent storage.
const LIMIT = 200;
const TIMEOUT = 10000;
const now = () => performance.now();
const clock = value => Math.round(performance.timeOrigin + value);
const round = value => Math.round(value);
let session;

// Only record the package hosting slow code. Never include full URLs, user
// script names, stacks, arguments or the contents of the chat message.
function packageName(script) {
  const source = script?.sourceURL ?? "";
  const pkg = source.match(/\/(modules|systems)\/([\w-]+)\//);
  return pkg ? pkg[2] : source.includes("/scripts/foundry.mjs") ? "core" : "other";
}

export function frameCost(frame) {
  const scripts = [...(frame.scripts ?? [])].sort((a, b) => b.duration - a.duration);
  const largest = scripts[0];
  // The script that flushes layout may differ from the one that invalidated it.
  const flush = scripts.reduce((max, s) =>
    s.forcedStyleAndLayoutDuration > (max?.forcedStyleAndLayoutDuration ?? 0) ? s : max, null);
  return {
    at: clock(frame.startTime), duration: round(frame.duration),
    layout: frame.styleAndLayoutStart ? round(frame.startTime + frame.duration - frame.styleAndLayoutStart) : 0,
    scripts: round(scripts.reduce((sum, s) => sum + s.duration, 0)),
    forced: round(scripts.reduce((sum, s) => sum + (s.forcedStyleAndLayoutDuration || 0), 0)),
    owner: packageName(largest), longest: round(largest?.duration ?? 0),
    flushOwner: flush ? packageName(flush) : null, longestFlush: round(flush?.forcedStyleAndLayoutDuration ?? 0)
  };
}

export function summarize(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  return {
    n, median: (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2,
    p95: sorted[Math.ceil(n * 0.95) - 1], max: sorted[n - 1]
  };
}

function report() {
  if (!game.user.isGM) return ui.notifications.info("Your local timings are in the browser console under HardwipeTiming.");
  const rows = session?.rows ?? [];
  let body = "";
  for (const kind of ["dice", "skill", "received", "weapon to damage", "received to damage", "weapon to completion", "card to attack", "attack to damage", "damage to decision"]) {
    const group = rows.filter(r => r.kind === kind && !r.status);
    for (const key of ["total", "inputQueue", "prepare", "create", "render", "insert", "firstFrame", "frames"]) {
      const stats = summarize(group.map(r => r[key]).filter(Number.isFinite));
      if (!stats) continue;
      body += `<tr><td>${kind}</td><td>${key}</td><td>${stats.n}</td><td>${stats.median}</td><td>${stats.p95}</td><td>${stats.max}</td></tr>`;
    }
  }
  void foundry.applications.api.DialogV2.wait({
    window: { title: "Hardwipe · Roll timing" }, position: { width: 565 },
    content: `<p>Local timings in ms. The total ends at the second animation frame after insertion.
      Received rolls start at local receipt. Weapon to completion measures Midi finishing the workflow, including any decision.
      Damage to decision includes GM response and delivery.</p>
      <table><thead><tr><th>Roll</th><th>Stage</th><th>N</th><th>Median</th><th>95th</th><th>Max</th></tr></thead>
      <tbody>${body}</tbody></table>
      <p>${rows.filter(r => r.status).length} incomplete or hidden samples excluded.
      Use /hwperf start on each client to reset and capture for ten minutes. Use /hwperf stop to finish.</p>`,
    buttons: [{ action: "close", label: "Close" }], rejectClose: false
  });
}

function start() {
  session?.stop();
  let log = document.querySelector("#chat .chat-log");
  if (!log) return ui.notifications.warn("Open Chat Messages before starting roll timing.");
  const rows = [];
  const controller = new AbortController();
  const { signal } = controller;
  const listeners = [];
  function on(name, fn) { listeners.push([name, Hooks.on(name, fn)]); }
  const pending = new Map();
  const usage = new Map();
  let framesObserver;
  if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes("long-animation-frame")) {
    framesObserver = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const end = entry.startTime + entry.duration;
        if (!pending.size && !preparing && !rows.slice(-5).some(r => r.end >= clock(entry.startTime) && r.at <= clock(end))) continue;
        console.info("HardwipeFrame " + JSON.stringify(frameCost(entry)));
      }
    });
    framesObserver.observe({ type: "long-animation-frame" });
  }
  let input, preparing, weapon;
  function record(row) {
    if (rows.length >= LIMIT) rows.shift();
    rows.push(row);
    console.info("HardwipeTiming " + JSON.stringify(row));
  }
  function discard(sample, status) {
    if (sample) record({ kind: sample.kind, at: clock(sample.start), status });
  }
  // Only fast-forward skill clicks and explicit dice commands have an unambiguous input.
  function capture(event) {
    if (event.repeat) return;
    const skill = event.type === "click" && event.shiftKey && event.target.closest?.(".skill-name[data-action=roll]");
    const dice = event.type === "keydown" && event.key === "Enter" && !event.shiftKey
      && event.target.closest?.("#chat-message");
    if (!skill && !dice) return;
    if (input?.confirmed) discard(input, "superseded");
    const handler = now();
    input = { kind: skill ? "skill" : "dice", start: event.timeStamp, handler, hidden: document.hidden };
  }
  document.addEventListener("click", capture, { capture: true, signal });
  document.addEventListener("keydown", capture, { capture: true, signal });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    for (const state of usage.values()) state.hidden = true;
    for (const sample of [input, preparing, weapon, ...pending.values()]) if (sample) sample.hidden = true;
  }, { signal });
  on("dnd5e.preUseActivity", (activity, config) => {
    const event = config?.event;
    weapon = activity?.attack && activity.uuid && event?.isTrusted && event.timeStamp > 0
      ? { uuid: activity.uuid, start: event.timeStamp, hidden: document.hidden } : null;
  });
  on("chatMessage", (_log, text) => {
    if (input?.kind === "dice") input.confirmed = /^\/(?:r|roll|gmroll|gmr|publicroll|pr|selfroll|sr)\s/i.test(text.replace(/^<p>/i, ""));
  });
  on("dnd5e.preRollSkillV2", () => {
    if (input?.kind === "skill") { input.skillAt = now(); input.confirmed = true; }
  });
  on("preCreateChatMessage", message => {
    if (!message.rolls?.length) return;
    const pre = now();
    const attempt = input;
    input = null;
    if (preparing) {
      const overlap = pre - preparing.pre < TIMEOUT;
      discard(preparing, overlap ? "ambiguous" : "timeout");
      preparing = null;
      if (overlap) {
        if (attempt?.confirmed) discard(attempt, "ambiguous");
        return;
      }
    }
    if (!attempt?.confirmed) return;
    if (pre - attempt.handler >= TIMEOUT) return discard(attempt, "timeout");
    preparing = { ...attempt, type: message.type, pre };
  });
  function finish(sample, status) {
    if (!pending.delete(sample.id)) return;
    clearTimeout(sample.timer);
    const { id, kind, start, handler, skillAt, pre, received, rendered, inserted, end } = sample;
    const row = { id, kind, at: clock(start), receipt: clock(received) };
    if (status || sample.hidden) row.status = status || "background";
    if (pre != null) {
      row.inputQueue = round(handler - start);
      row.prepare = round(pre - handler);
      if (skillAt != null) row.skillToPre = round(pre - skillAt);
      row.create = round(received - pre);
    }
    if (rendered != null) row.render = round(rendered - received);
    if (inserted != null) row.insert = round(inserted - (rendered ?? received));
    if (end != null) {
      row.frames = round(end - inserted);
      row.firstFrame = round(sample.firstFrame - inserted);
      row.total = round(end - start);
      row.end = clock(end);
    }
    record(row);
  }
  on("createChatMessage", (message, _options, userId) => {
    if (message.type === "usage" && message.visible && message.isContentVisible) {
      if (usage.size >= LIMIT) usage.delete(usage.keys().next().value);
      const local = userId === game.user.id;
      const received = now();
      const click = local && weapon && received - weapon.start < TIMEOUT && received >= weapon.start
        && message.getAssociatedActivity?.()?.uuid === weapon.uuid ? weapon : null;
      if (local) weapon = null;
      usage.set(message.id, { hidden: document.hidden || !!click?.hidden, received,
        start: local ? click?.start : received, kind: local ? "weapon to damage" : "received to damage" });
      if (!log.isConnected) observeLog();
      return; // A weapon may already include both rolls on its first insertion.
    }
    if (!message.rolls?.length) return;
    const received = now();
    const local = userId === game.user.id;
    const sample = local ? preparing : { start: received, kind: "received" };
    if (local) preparing = null;
    if (!sample || !message.visible || !message.isContentVisible) return;
    if (!log.isConnected) observeLog();
    if (pending.size >= LIMIT) return;
    sample.received = received;
    sample.id = message.id;
    sample.hidden ||= document.hidden;
    pending.set(message.id, sample);
    if (local && (sample.type !== message.type || received - sample.pre >= TIMEOUT)) {
      finish(sample, "ambiguous");
      return;
    }
    sample.timer = setTimeout(() => finish(sample, "timeout"), TIMEOUT);
  });
  on("midi-qol.RollComplete", workflow => {
    const id = workflow.itemCardId;
    const state = usage.get(id);
    if (state?.kind !== "weapon to damage" || state.start == null || state.complete) return;
    state.complete = true;
    const end = now();
    record({ id, kind: "weapon to completion", at: clock(state.start), end: clock(end),
      total: round(end - state.start), status: state.hidden ? "background" : workflow.aborted ? "aborted" : undefined });
  });
  on("renderChatMessageHTML", message => {
    const sample = pending.get(message.id);
    if (sample && sample.inserted == null) sample.rendered ??= now();
  });
  // Midi replaces one usage card repeatedly. Ignore updates that do not advance the roll.
  function observeUsage(node, state) {
    const id = node.dataset.messageId;
    const message = game.messages.get(id);
    if (!message?.isContentVisible || !message.visible) return;
    const time = now();
    state.card ??= time;
    const gap = (kind, start) => record({
      id, kind, at: clock(start), end: clock(time), total: round(time - start),
      status: state.hidden ? "background" : undefined
    });
    if (!state.attack && message.rolls.some(r => r instanceof CONFIG.Dice.D20Roll)) {
      state.attack = time;
      gap("card to attack", state.card);
    }
    if (state.attack && !state.damage && message.rolls.some(r => r instanceof CONFIG.Dice.DamageRoll)) {
      state.damage = time;
      gap("attack to damage", state.attack);
      if (state.start != null && !state.hidden) {
        const sample = { id, kind: state.kind, start: state.start, received: state.received };
        if (!pending.has(id) && pending.size < LIMIT) {
          pending.set(id, sample);
          sample.timer = setTimeout(() => finish(sample, "timeout"), TIMEOUT);
        }
      }
    }
    if (state.damage && !state.resolved && message.flags?.["hardwipe-ruleset"]?.attackReview?.status === "resolved") {
      gap("damage to decision", state.damage);
      state.resolved = true;
    }
  }
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      const state = usage.get(node.dataset?.messageId);
      if (state) observeUsage(node, state);
      const sample = pending.get(node.dataset?.messageId);
      if (!sample || sample.inserted != null) continue;
      sample.inserted = now();
      if (sample.hidden || document.hidden) { finish(sample, "background"); continue; }
      requestAnimationFrame(() => {
        if (signal.aborted || !pending.has(sample.id)) return;
        sample.firstFrame = now();
        requestAnimationFrame(() => {
          if (signal.aborted || !pending.has(sample.id)) return;
          sample.end = now();
          // A follow-up Midi update can replace the entire card before paint.
          const current = node.isConnected ? node : log.querySelector(`[data-message-id="${CSS.escape(sample.id)}"]`);
          const card = current?.getBoundingClientRect();
          const view = log.parentElement?.getBoundingClientRect();
          const visible = current?.isConnected && view && card.bottom > view.top && card.top < view.bottom
            && current.checkVisibility({ opacityProperty: true, visibilityProperty: true });
          finish(sample, visible ? null : "hidden");
        });
      });
    }
  });
  function observeLog() {
    observer.disconnect();
    log = document.querySelector("#chat .chat-log") ?? log;
    observer.observe(log, { childList: true });
  }
  observeLog();
  function stop() {
    if (signal.aborted) return;
    controller.abort();
    framesObserver?.disconnect();
    observer.disconnect();
    for (const [name, id] of listeners) Hooks.off(name, id);
    usage.clear();
    for (const sample of pending.values()) finish(sample, "stopped");
    discard(preparing, "stopped");
    if (input?.confirmed) discard(input, "stopped");
    input = preparing = weapon = null;
    clearTimeout(timer);
    ui.notifications.info("Hardwipe roll timing stopped.");
  }
  const timer = setTimeout(stop, 600000);
  session = { stop, rows };
  ui.notifications.info("Hardwipe roll timing on for 10 minutes. Use /hwperf stop to finish.");
}

export function registerRollTiming() {
  Hooks.once("ready", () => {
    ui.chat.constructor.CHAT_COMMANDS.hwperf = {
      rgx: /^\/hwperf(?:\s+(start|stop|report))?$/i,
      fn(_name, match) {
        switch (match[1]?.toLowerCase()) {
          case "start": start(); break;
          case "stop": session?.stop(); break;
          default: report();
        }
        return false;
      }
    };
  });
}
