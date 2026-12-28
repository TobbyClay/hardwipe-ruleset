/**
 * Jolt: the windshield fractures, the optics fail, and a pair of eyes fades away before reboot.
 * Nothing in the world changes and nothing is stored.
 *
 * GM only. Type /jolt in chat for everyone, or /jolt me to see it alone first. A macro can call
 * game.hardwipe.jolt.play() for everyone, play({ me: true }) for the GM alone, or play({ users: [ids] }).
 */
import { drawWindshield } from "./jolt-glass.js";
import { MODULE_ID } from "./hardwipe-state.js";

/** Length of the whole cut. styles/jolt.css runs every animation over the same time. */
export const JOLT_MS = 8000;
const ID = "hardwipe-jolt";

let socket = null;
let activeSource = null;

/** What a line typed in chat asks for: "all", "me", or null when it is not the command. */
export function joltCommand(text) {
  const match = /^\/jolt(?:\s+(me))?$/i.exec(String(text ?? "").replace(/<[^>]*>/g, "").trim());
  return match ? (match[1] ? "me" : "all") : null;
}

export function registerJolt() {
  registerSocket();
  Hooks.once("socketlib.ready", registerSocket);
  Hooks.once("ready", () => {
    // The interface context is created only after the first user gesture.
    game.audio.unlock.then(() => loadJoltSound(game.audio.interface)).catch(warnSound);
  });
  Hooks.on("chatMessage", (_log, text) => {
    const target = joltCommand(text);
    if (!target || !game.user.isGM) return;
    void sendJolt({ me: target === "me" });
    return false;
  });
  game.hardwipe ??= {};
  game.hardwipe.jolt = { play: options => sendJolt(options) };
}

function registerSocket() {
  if (socket || !globalThis.socketlib) return;
  socket = socketlib.registerModule(MODULE_ID);
  socket?.register("jolt", function () {
    if (game.users.get(this?.socketdata?.userId)?.isGM) playJolt();
  });
}

/** GM: play the cut here and on the other clients. `me` keeps it to this screen; `users` picks the others by id. */
export async function sendJolt({ me = false, users = null } = {}) {
  if (!game.user.isGM) return false;
  if (me) { playJolt(); return true; }
  registerSocket();
  if (!socket) {
    ui.notifications.error(game.i18n.localize("HARDWIPE.Jolt.NoSocket"));
    return false;
  }
  playJolt();
  if (Array.isArray(users)) await socket.executeForUsers("jolt", users.filter(id => id !== game.user.id));
  else await socket.executeForOthers("jolt");
  return true;
}

/** Play the cut on this client. A second call while one is running starts over. */
export function playJolt() {
  document.getElementById(ID)?.remove();
  const root = document.createElement("div");
  root.id = ID;
  root.className = "hardwipe-jolt";
  root.setAttribute("aria-hidden", "true");
  root.style.setProperty("--jolt-time", `${JOLT_MS}ms`);
  root.innerHTML = `
    <canvas class="hardwipe-jolt-glass"></canvas>
    <div class="hardwipe-jolt-dark"></div>
    <div class="hardwipe-jolt-signal"></div>
    <div class="hardwipe-jolt-boot"></div>
    <div class="hardwipe-jolt-eyes"></div>
    <div class="hardwipe-jolt-pale"></div>
    <svg width="0" height="0" aria-hidden="true">
      <defs>
        <filter id="hw-jolt-split" color-interpolation-filters="sRGB">
          <feOffset in="SourceGraphic" dx="-14" result="left"/>
          <feColorMatrix in="left" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red"/>
          <feOffset in="SourceGraphic" dx="10"/>
          <feColorMatrix values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"/>
          <feBlend in2="red" mode="screen"/>
        </filter>
      </defs>
    </svg>`;
  drawWindshield(root.querySelector("canvas"));
  document.body.append(root);
  // The top layer sits above every window and tooltip, whatever their z-index.
  try { root.popover = "manual"; root.showPopover(); } catch { /* the stylesheet's z-index still covers the page */ }
  setTimeout(() => root.remove(), JOLT_MS + 100);
  playJoltSound(root).catch(warnSound);
  return root;
}

function warnSound(error) {
  console.warn("Hardwipe Ruleset | Jolt sound", error);
}

function loadJoltSound(context) {
  return game.audio.create({ src: `modules/${MODULE_ID}/assets/jolt/optics.mp3`, context }).load();
}

async function playJoltSound(root) {
  activeSource?.stop();
  activeSource = null;
  const context = globalThis.game?.audio?.interface;
  if (context?.state !== "running") return;
  const start = context.currentTime;
  const { buffer } = await loadJoltSound(context);
  // A cold load can finish after a replay or dismissal. Never play a late impact.
  const elapsed = context.currentTime - start;
  if (!root.isConnected || !buffer || elapsed >= buffer.duration) return;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.gainNode);
  source.onended = () => {
    if (activeSource === source) activeSource = null;
  };
  activeSource = source;
  source.start(0, elapsed);
}
