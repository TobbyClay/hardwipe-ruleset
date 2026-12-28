/**
 * Jolt: a windshield fractures, the view cuts to black, and red optics light up in the dark.
 * Nothing in the world changes and nothing is stored.
 *
 * GM only. Type /jolt in chat for everyone, or /jolt me to see it alone first. A macro can call
 * game.hardwipe.jolt.play() for everyone, play({ me: true }) for the GM alone, or play({ users: [ids] }).
 */
import { drawWindshield } from "./jolt-glass.js";
import { MODULE_ID } from "./hardwipe-state.js";

/** Length of the whole cut. styles/jolt.css runs every animation over the same time. */
export const JOLT_MS = 5200;
// Fractions of the cut, matching the keyframes: the optics come on at 30% and go out at 90%.
const ON = 0.30;
const OFF = 0.90;
const ID = "hardwipe-jolt";

let socket = null;

/** What a line typed in chat asks for: "all", "me", or null when it is not the command. */
export function joltCommand(text) {
  const match = /^\/jolt(?:\s+(me))?$/i.exec(String(text ?? "").replace(/<[^>]*>/g, "").trim());
  return match ? (match[1] ? "me" : "all") : null;
}

export function registerJolt() {
  registerSocket();
  Hooks.once("socketlib.ready", registerSocket);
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
    <div class="hardwipe-jolt-eyes"></div>
    <div class="hardwipe-jolt-pale"></div>`;
  drawWindshield(root.querySelector("canvas"));
  document.body.append(root);
  // The top layer sits above every window and tooltip, whatever their z-index.
  try { root.popover = "manual"; root.showPopover(); } catch { /* the stylesheet's z-index still covers the page */ }
  setTimeout(() => root.remove(), JOLT_MS + 100);
  try {
    const context = globalThis.game?.audio?.interface;
    if (context?.gainNode && context.state === "running") joltSound(context, context.gainNode);
  } catch (error) {
    console.warn("Hardwipe Ruleset | Jolt sound", error);
  }
  return root;
}

/**
 * The cut's sound, scheduled on an audio context: a thump and a crack as the picture dies, silence, then a low
 * drone for as long as the optics are lit. `output` is where it plays: Foundry's interface gain, so the
 * Interface volume slider applies.
 */
export function joltSound(context, output, start = context.currentTime) {
  const seconds = JOLT_MS / 1000;
  const on = start + ON * seconds;
  const off = start + OFF * seconds;
  const master = context.createGain();
  master.gain.value = 0.8;
  master.connect(output);

  const thump = context.createOscillator();
  const thumpGain = context.createGain();
  thump.frequency.setValueAtTime(92, start);
  thump.frequency.exponentialRampToValueAtTime(36, start + 0.24);
  thumpGain.gain.setValueAtTime(0.95, start);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
  thump.connect(thumpGain).connect(master);
  thump.start(start);
  thump.stop(start + 0.55);

  const length = Math.floor(context.sampleRate * 0.48);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  // Short, staggered snaps follow the first impact as the cracks travel.
  for (const delay of [0, 0.035, 0.081, 0.092, 0.16, 0.23, 0.34]) {
    const offset = Math.floor(context.sampleRate * delay);
    for (let i = offset; i < length; i++) {
      const age = (i - offset) / context.sampleRate;
      samples[i] += (Math.random() * 2 - 1) * Math.exp(-age * (delay ? 90 : 23) - delay * 6);
    }
  }
  const crack = context.createBufferSource();
  const crackFilter = context.createBiquadFilter();
  const crackGain = context.createGain();
  crack.buffer = buffer;
  crackFilter.type = "highpass";
  crackFilter.frequency.value = 1700;
  crackGain.gain.value = 0.3;
  crack.connect(crackFilter).connect(crackGain).connect(master);
  crack.start(start);

  const drone = context.createGain();
  const droneFilter = context.createBiquadFilter();
  droneFilter.type = "lowpass";
  droneFilter.frequency.value = 230;
  drone.gain.setValueAtTime(0, start);
  drone.gain.setValueAtTime(0, on);
  drone.gain.linearRampToValueAtTime(0.34, on + 0.06);
  drone.gain.setValueAtTime(0.34, off - 0.01);
  drone.gain.linearRampToValueAtTime(0, off + 0.015);
  droneFilter.connect(drone).connect(master);
  // Two saws a fraction apart beat slowly against each other.
  for (const frequency of [49, 49.6]) {
    const saw = context.createOscillator();
    saw.type = "sawtooth";
    saw.frequency.value = frequency;
    saw.connect(droneFilter);
    saw.start(on);
    saw.stop(off + 0.05);
  }
  const whine = context.createOscillator();
  const whineGain = context.createGain();
  whine.frequency.value = 3150;
  whineGain.gain.value = 0.035;
  whine.connect(whineGain).connect(drone);
  whine.start(on);
  whine.stop(off + 0.05);
  return off + 0.05 - start;
}
