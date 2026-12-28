import { MODULE_ID, escapeHTML as esc } from "./hardwipe-state.js";
import { TRIGGERS, applyLook, canChangeLooks, imagePath, pickLook, readLooks } from "./hardwipe-looks.js";

const t = key => game.i18n.localize("HARDWIPE.Looks." + key);

export async function openLooks(actor) {
  if (!canChangeLooks(actor)) return;
  const state = readLooks(actor);
  const revision = () => JSON.stringify([actor.flags?.[MODULE_ID]?.looks, actor.flags?.[MODULE_ID]?.cardLook,
    actor.img, actor.prototypeToken?.texture?.src]);
  const original = revision();
  const add = (portrait = "", token = "", name = "") => {
    const row = { id: foundry.utils.randomID(), name, portrait, token };
    state.looks.push(row);
    return row;
  };
  if (!actor.flags?.[MODULE_ID]?.looks && imagePath(actor.img)) {
    add(actor.img, imagePath(actor.prototypeToken?.texture?.src), t("Original"));
  }

  const dialog = new foundry.applications.api.DialogV2({
    classes: ["hardwipe-dialog", "hw-looks"], window: { title: t("Title") + " · " + actor.name },
    position: { width: 640 }, content: "<div></div>", form: { closeOnSubmit: false },
    buttons: [{ action: "save", label: t("Save"), icon: "fas fa-check", callback: () => save() },
      { action: "cancel", label: t("Cancel"), callback: () => dialog.close() }]
  });
  await dialog.render({ force: true });
  const root = dialog.element.querySelector(".dialog-content");
  const form = root.closest("form");
  const upload = game.user.can("FILES_UPLOAD");
  const browse = game.user.can("FILES_BROWSE");
  let busy = false;
  let selected = state.current?.id ?? "";
  function options(value) {
    return state.looks.map((row, i) =>
      `<option value="${row.id}" ${value === row.id ? "selected" : ""}>${esc(row.name || t("Look") + " " + (i + 1))}</option>`).join("");
  }
  function field(row, key) {
    const src = imagePath(row[key]);
    return `<div class="hw-look-image">
      ${src ? `<img src="${esc(src)}" alt="">` : '<i class="fas fa-image" inert></i>'}
      <input type="text" data-field="${key}" aria-label="${t(key)}" placeholder="${t(key)}" value="${esc(row[key])}" ${key === "portrait" ? "required" : ""}>
      ${browse ? `<button type="button" data-pick="${key}" aria-label="${t("Browse")} · ${t(key)}"><i class="fas fa-folder-open" inert></i></button>` : ""}
      ${upload ? `<button type="button" data-upload="${key}" aria-label="${t("Upload")} · ${t(key)}"><i class="fas fa-upload" inert></i></button>` : ""}
    </div>`;
  }
  function showSelection() {
    root.querySelector("[data-now]").value = selected;
    for (const button of root.querySelectorAll("[data-look]")) {
      const active = button.dataset.look === selected;
      button.setAttribute("aria-pressed", String(active));
      if (active) button.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    for (const el of root.querySelectorAll("[data-row]")) {
      el.classList.toggle("chosen", state.looks[el.dataset.row].id === selected);
    }
  }
  function draw(scroll) {
    const top = root.querySelector(".hw-look-list")?.scrollTop ?? 0;
    root.innerHTML = `
      <label>${t("Scope")}<select data-scope>
        <option value="card">${t("Card")}</option><option value="sync" ${state.sync ? "selected" : ""}>${t("Sync")}</option>
      </select></label>
      <div class="hw-look-controls"><label>${t("Now")}<select data-now>
        <option value="">${t("Follow")}</option>${options(selected)}
      </select></label><button type="button" data-random ${state.looks.length ? "" : "disabled"}><i class="fas fa-shuffle" inert></i>${t("Shuffle")}</button></div>
      <div class="hw-look-strip">${state.looks.map((row, i) => {
        const path = imagePath(row.portrait);
        const name = esc(row.name || t("Look") + " " + (i + 1));
        return `<button type="button" data-look="${row.id}" title="${name}" aria-label="${name}">
          ${path ? `<img src="${esc(path)}" alt="">` : '<i class="fas fa-image" inert></i>'}</button>`;
      }).join("")}</div>
      <fieldset><legend>${t("Auto")}</legend><div class="hw-look-events">
        ${TRIGGERS.map(key => `<label>${t(key)}<select data-event="${key}">
          <option value="">${t("Off")}</option><option value="random" ${state.triggers[key] === "random" ? "selected" : ""}>${t("Random")}</option>
          ${options(state.triggers[key])}</select></label>`).join("")}
      </div></fieldset>
      <div class="hw-look-controls"><strong>${t("Collection")} (${state.looks.length})</strong>
      <button type="button" data-add><i class="fas fa-plus" inert></i>${t("Add")}</button>
      ${upload ? `<button type="button" data-upload="many"><i class="fas fa-upload" inert></i>${t("Many")}</button>` : ""}</div>
      <div class="hw-look-list">${state.looks.map((row, i) => `
        <div data-row="${i}" class="hw-look-row">
          <input type="text" data-field="name" aria-label="${t("Name")}" placeholder="${t("Look")} ${i+1}" maxlength="64" value="${esc(row.name)}">
          <button type="button" data-remove aria-label="${t("Remove")}"><i class="fas fa-trash" inert></i></button>
          ${field(row, "portrait")}${field(row, "token")}
        </div>`).join("")}</div>
      <p class="hint">${t("Hint")} ${upload ? t("UploadHint") : t("Permission")}</p>`;
    root.querySelector(".hw-look-list").scrollTop = scroll ? 1e7 : top;
    dialog.setPosition({ height: "auto" });
    showSelection();
  }
  draw();

  root.addEventListener("change", event => {
    const el = event.target;
    const row = state.looks[el.closest("[data-row]")?.dataset.row];
    if (el.hasAttribute("data-scope")) state.sync = el.value === "sync";
    else if (el.hasAttribute("data-now")) {
      selected = el.value;
      showSelection();
    } else if (el.dataset.event) state.triggers[el.dataset.event] = el.value;
    else if (row && el.dataset.field) {
      row[el.dataset.field] = el.value.trim();
      // Keep the original click target alive when leaving a text input.
      if (el.dataset.field === "name") {
        const tile = root.querySelector(`[data-look="${row.id}"]`);
        tile.title = tile.ariaLabel = row.name || t("Look") + " " + (state.looks.indexOf(row) + 1);
        for (const option of root.querySelectorAll(`option[value="${row.id}"]`)) {
          option.textContent = row.name || t("Look") + " " + (state.looks.indexOf(row) + 1);
        }
      } else {
        const preview = el.parentElement.firstElementChild;
        const path = imagePath(el.value);
        const node = el.ownerDocument.createElement(path ? "img" : "i");
        if (path) { node.src = path; node.alt = ""; }
        else node.className = "fas fa-image";
        preview.replaceWith(node);
        if (el.dataset.field === "portrait") root.querySelector(`[data-look="${row.id}"]`).replaceChildren(node.cloneNode());
      }
    }
  });

  root.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || busy) return;
    const row = state.looks[button.closest("[data-row]")?.dataset.row];
    const { pick, upload: field } = button.dataset;
    if (button.dataset.look) {
      selected = button.dataset.look;
      showSelection();
    }
    if (button.hasAttribute("data-add")) { add(); draw(true); }
    if (button.hasAttribute("data-remove")) {
      state.looks.splice(state.looks.indexOf(row), 1);
      if (selected === row.id) selected = "";
      for (const key of TRIGGERS) if (state.triggers[key] === row.id) state.triggers[key] = "";
      draw();
    }
    if (button.hasAttribute("data-random")) {
      const current = state.looks.find(look => look.id === selected);
      selected = pickLook({ ...state, current }, "random", actor)?.id ?? "";
      showSelection();
    }
    if (pick && browse) {
      const picker = new foundry.applications.apps.FilePicker.implementation({
        type: "image", current: imagePath(row[pick]), document: actor,
        callback: path => { row[pick] = path; draw(); }
      });
      picker.browse().catch(failed);
    }
    if (field && upload) {
      const input = button.ownerDocument.createElement("input");
      input.type = "file";
      input.accept = ".png,.webp,.jpg,.jpeg,.gif,.avif";
      input.multiple = field === "many";
      input.onchange = () => uploadFiles(input.files, field, row);
      input.click();
    }
  });

  function failed(error) {
    console.error(MODULE_ID, error);
    ui.notifications.error(t("Failed"));
  }

  async function uploadFiles(files, field, row) {
    if (!files.length || busy) return;
    busy = true;
    form.inert = true;
    try {
      for (const file of files) {
        if (!canChangeLooks(actor) || !game.user.can("FILES_UPLOAD")) throw Error("Upload permission required");
        const ext = file.name.match(/\.(png|webp|jpe?g|gif|avif)$/i)?.[0];
        if (!ext) throw Error("Unsupported image type");
        const saved = new File([file], "look-" + foundry.utils.randomID() + ext, { type: file.type });
        const result = await foundry.applications.apps.FilePicker.implementation.upload("data",
          "worlds/" + game.world.id, saved, {}, { notify: false });
        if (!imagePath(result?.path)) throw Error("Upload failed");
        if (field === "many") add(result.path, "", file.name.slice(0, -ext.length).slice(0, 64));
        else row[field] = result.path;
      }
    } catch (error) { failed(error); }
    finally { busy = false; form.inert = false; draw(field === "many"); }
  }

  async function save() {
    if (busy || !canChangeLooks(actor)) return;
    if (original !== revision()) return ui.notifications.warn(t("Stale"));
    if (state.looks.some(row => !imagePath(row.portrait) || (row.token && !imagePath(row.token)))) {
      return ui.notifications.warn(t("BadImage"));
    }
    busy = true;
    try {
      await applyLook(actor, state, pickLook(state, selected, actor), true);
      await dialog.close();
    } catch (error) { failed(error); }
    finally { busy = false; }
  }
}
