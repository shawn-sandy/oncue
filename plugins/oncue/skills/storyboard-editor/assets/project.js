// Injected only by the loopback review server. Use the static editor's beat list and fields.
(() => {
  const toolbar = document.querySelector(".toolbar");
  toolbar.hidden = true;
  toolbar.style.display = "none";
  document.querySelector("details").hidden = true;
  document.querySelector("header div").textContent = "Project review · narration and order locked";
  for (const hint of document.querySelectorAll(".hint")) hint.hidden = true;
  const controls = el("div");
  controls.className = "toolbar";
  toolbar.after(controls);
  const notice = el("p");
  $("preview").before(notice);
  let state, busy = false;
  const buttons = {};
  for (const [op, label] of Object.entries({
    save: "Save draft", refresh: "Refresh preview", approve: "Approve beats"
  })) {
    const b = buttons[op] = el("button", label);
    b.onclick = () => request(op);
    controls.append(b);
  }
  function update() {
    const stale = dirty || !state?.fresh;
    notice.textContent = stale ? "Outdated · save changes and refresh preview" :
      (state.approved ? "Approved · " : "Engine preview · ") + state.revision.slice(0, 12);
    buttons.save.disabled = busy || !dirty;
    buttons.refresh.disabled = busy || dirty || !state;
    buttons.approve.disabled = busy || stale || state.approved;
    $("fields").inert = $("beats").inert = busy;
  }
  const originalRender = render;
  render = () => {
    originalRender();
    $("actions").replaceChildren();
    for (const field of $("fields").querySelectorAll("input,textarea"))
      field.disabled = spec.lines[selected].scene.kind === "html" ||
        !/^scene \/ (headline|sub|title|caption|follow|kicker)$/.test(field.parentNode.firstChild.textContent);
  };
  changed = () => {
    dirty = true;
    update();
    message("Unsaved changes. Save draft before refreshing.");
  };
  preview = () => {
    const box = $("preview");
    box.style.padding = "0";
    box.style.aspectRatio = spec.format.width + "/" + spec.format.height;
    box.replaceChildren();
    if (state.fresh) {
      const img = el("img");
      img.style.cssText = "width:100%;max-height:none;display:block";
      img.alt = "Beat " + (selected + 1) + " · " + spec.lines[selected].vo;
      img.src = String(selected);
      box.append(img);
    }
  };
  async function request(op) {
    busy = true;
    update();
    message("Working…");
    try {
      const result = await fetch(op, {method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({revision:state?.revision, spec:op === "save" ? spec : undefined})});
      const next = await result.json();
      if (!result.ok) throw Error(next.error);
      state = next;
      spec = next.spec;
      dirty = false;
      render();
      message(({load:"Loaded",save:"Saved",refresh:"Refreshed",approve:"Approved"})[op] +
        " · " + spec.title + " · " + state.revision.slice(0,12));
    } catch (e) {
      if (state) state.fresh = false;
      message(e.message);
    } finally {
      busy = false;
      update();
    }
  }
  request("load");
})();
