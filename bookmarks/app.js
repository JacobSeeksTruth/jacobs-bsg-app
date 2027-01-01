/* =====================================================================
   Jacob's Bookmarks & Notes — Front End
   Passcodes are NEVER stored here; they are verified by the Worker.
   ===================================================================== */

const API_BASE = "https://jacobs-bookmarks.jacobseekstruth.workers.dev";
const SESSION_KEY = "jacobsBookmarksSession";
const DARK_MODE_KEY = "mainMenuDarkMode";

function getApiBase() {
  if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
    const override = new URLSearchParams(location.search).get("api");
    if (override) return override.replace(/\/+$/, "");
  }
  return API_BASE;
}

function getSavePopupUrl() {
  const base = new URL("save.html", location.href);
  if (location.hostname === "127.0.0.1" || location.hostname === "localhost") {
    const override = new URLSearchParams(location.search).get("api");
    if (override) base.searchParams.set("api", override);
  }
  return base.href;
}

// ---------- State ----------
const state = {
  tab: "bookmarks",
  token: sessionStorage.getItem(SESSION_KEY) || "",
  backendOnline: false,
  bookmarks: [],
  notes: [],
  bmFilter: { starredOnly: false, label: "", search: "", sort: "order" },
  noteFilter: { starredOnly: false, category: "", search: "", sort: "order" },
  readerItem: null, // { type: 'bookmark' | 'note', id }
  pendingDelete: null, // { type: 'bookmark' | 'note', id, title }
  lockCountdownTimer: null,
};

// ---------- DOM Helpers ----------
const $ = (id) => document.getElementById(id);

function el(tag, attrs = {}, text) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null) continue;
    if (k === "class") node.className = v;
    else if (k === "dataset") {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2), v);
    } else {
      node.setAttribute(k, String(v));
    }
  }
  if (text !== undefined) node.textContent = text;
  return node;
}

function showToast(msg) {
  const toast = $("toast");
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { toast.hidden = true; }, 2600);
}

function formatChicagoTime(isoStr) {
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(d);
  } catch {
    return isoStr || "";
  }
}

// ---------- API Client ----------
async function apiRequest(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (state.token && !options.noAuth) {
    headers["Authorization"] = "Bearer " + state.token;
  }
  const res = await fetch(getApiBase() + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !options.noAuth) {
    clearSession();
    showLockGate("Your session expired. Please enter your passcode again.");
  }
  return { ok: res.ok, status: res.status, data };
}

function clearSession() {
  state.token = "";
  sessionStorage.removeItem(SESSION_KEY);
  $("lockMenuBtn").hidden = true;
}

// ---------- Theme & Menu ----------
function applyDarkMode(isDark) {
  document.body.classList.toggle("dark-mode", isDark);
  const btn = $("themeToggleBtn");
  btn.querySelector(".tt-icon").innerHTML = isDark ? "&#9728;" : "&#9790;";
  btn.querySelector(".tt-label").textContent = isDark ? "Light" : "Night";
  updateThemeColorMeta();
}

function updateThemeColorMeta() {
  const meta = $("themeColorMeta");
  if (!meta) return;
  const isDark = document.body.classList.contains("dark-mode");
  if (state.tab === "notes") {
    meta.setAttribute("content", isDark ? "#09090B" : "#18181B");
  } else {
    meta.setAttribute("content", isDark ? "#1F1908" : "#EAB308");
  }
}

function setupMenuAndTheme() {
  const savedDark = localStorage.getItem(DARK_MODE_KEY) === "true";
  applyDarkMode(savedDark);

  const menuBtn = $("menuBtn");
  const menuPanel = $("menuPanel");
  const closeMenu = () => {
    menuPanel.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
  };

  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const opening = menuPanel.hidden;
    menuPanel.hidden = !opening;
    menuBtn.setAttribute("aria-expanded", String(opening));
  });
  $("menuCloseBtn").addEventListener("click", closeMenu);
  document.addEventListener("click", (e) => {
    if (!menuPanel.hidden && !menuPanel.contains(e.target) && !menuBtn.contains(e.target)) {
      closeMenu();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeMenu();
      if (!$("confirmOverlay").hidden) closeConfirm();
      else if (!$("editBmOverlay").hidden) $("editBmOverlay").hidden = true;
      else if (!$("readerOverlay").hidden) closeReader();
    }
  });

  $("themeToggleBtn").addEventListener("click", () => {
    const next = !document.body.classList.contains("dark-mode");
    localStorage.setItem(DARK_MODE_KEY, String(next));
    applyDarkMode(next);
  });

  $("lockMenuBtn").addEventListener("click", async () => {
    closeMenu();
    try {
      await apiRequest("/api/lock", { method: "POST" });
    } catch { /* ignore */ }
    clearSession();
    state.bookmarks = [];
    state.notes = [];
    closeReader();
    showLockGate("Locked.");
  });
}

// ---------- Tabs ----------
function setActiveTab(tabName, updateHash = true) {
  const normalized = tabName === "notes" ? "notes" : "bookmarks";
  state.tab = normalized;
  document.body.dataset.tab = normalized;

  const isNotes = normalized === "notes";
  $("tabBookmarksBtn").classList.toggle("active", !isNotes);
  $("tabBookmarksBtn").setAttribute("aria-selected", String(!isNotes));
  $("tabNotesBtn").classList.toggle("active", isNotes);
  $("tabNotesBtn").setAttribute("aria-selected", String(isNotes));

  $("brandSection").textContent = isNotes ? "Notes" : "Bookmarks";
  $("heroTitle").textContent = isNotes ? "Jacob’s Notes" : "Jacob’s Bookmarks";
  $("heroSub").textContent = isNotes
    ? "Private study notes organized by your own categories, stars, and custom order."
    : "Save pages, highlights, and search findings from any computer for quick reference later.";

  $("bookmarksPanel").hidden = isNotes;
  $("notesPanel").hidden = !isNotes;
  updateThemeColorMeta();

  if (updateHash && !location.hash.startsWith("#bookmark/") && !location.hash.startsWith("#note/")) {
    const targetHash = isNotes ? "#notes" : "#bookmarks";
    if (location.hash !== targetHash) {
      history.replaceState(null, "", targetHash);
    }
  }
}

function handleHashNavigation() {
  const h = location.hash || "";
  if (h === "#notes" || h.startsWith("#note/")) {
    setActiveTab("notes", false);
  } else if (h === "#bookmarks" || h.startsWith("#bookmark/")) {
    setActiveTab("bookmarks", false);
  }
  if (state.token) {
    if (h.startsWith("#bookmark/")) {
      const id = h.slice("#bookmark/".length);
      if (state.bookmarks.some((b) => b.id === id)) openReader("bookmark", id, false);
    } else if (h.startsWith("#note/")) {
      const id = h.slice("#note/".length);
      if (state.notes.some((n) => n.id === id)) openReader("note", id, false);
    } else if (!$("readerOverlay").hidden) {
      $("readerOverlay").hidden = true;
      state.readerItem = null;
    }
  }
}

// ---------- Startup & Unlock ----------
function showOfflineState() {
  $("offlineBanner").hidden = false;
  $("lockGate").hidden = true;
  $("appShell").hidden = true;
  $("lockMenuBtn").hidden = true;
}

function showLockGate(message = "") {
  $("offlineBanner").hidden = true;
  $("lockGate").hidden = false;
  $("appShell").hidden = true;
  $("lockMenuBtn").hidden = true;
  $("unlockMsg").textContent = message;
  $("unlockCodeInput").value = "";
  setTimeout(() => $("unlockCodeInput").focus(), 40);
}

function startLockCountdown(seconds) {
  clearInterval(state.lockCountdownTimer);
  let remaining = seconds;
  const render = () => {
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    $("unlockMsg").textContent = `Locked out after too many wrong tries. Try again in ${mins}m ${String(secs).padStart(2, "0")}s.`;
  };
  render();
  state.lockCountdownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(state.lockCountdownTimer);
      $("unlockMsg").textContent = "You can try unlocking again now.";
    } else {
      render();
    }
  }, 1000);
}

async function checkBackendAndBoot() {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    const res = await fetch(getApiBase() + "/api/health", { signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error("Unhealthy");
    const data = await res.json().catch(() => ({}));
    if (!data.ok) throw new Error("Bad health payload");
    state.backendOnline = true;
  } catch {
    state.backendOnline = false;
    showOfflineState();
    return;
  }

  if (state.token) {
    const loaded = await loadAllData();
    if (loaded) {
      showAppShell();
      return;
    }
  }
  showLockGate();
}

async function loadAllData() {
  const [bmRes, noteRes] = await Promise.all([
    apiRequest("/api/bookmarks"),
    apiRequest("/api/notes"),
  ]);
  if (!bmRes.ok || !noteRes.ok) return false;
  state.bookmarks = bmRes.data.bookmarks || [];
  state.notes = noteRes.data.notes || [];
  renderBookmarks();
  renderNotes();
  return true;
}

function showAppShell() {
  $("offlineBanner").hidden = true;
  $("lockGate").hidden = true;
  $("appShell").hidden = false;
  $("lockMenuBtn").hidden = false;
  setupBookmarkletCode();
  handleHashNavigation();
}

// ---------- Bookmarklet Builder (Shadow DOM + CSP Fallback) ----------
function buildBookmarkletHref() {
  const apiSaveUrl = getApiBase() + "/api/bookmarklet/save";
  const popupUrl = getSavePopupUrl();

  const fnSrc = function (API_SAVE_URL, POPUP_URL) {
    try {
      const sel = (window.getSelection ? window.getSelection().toString() : "").trim();
      let text = sel;
      if (!text) {
        const root = document.querySelector("article, main, [role=main]") || document.body;
        text = (root && root.innerText ? root.innerText : "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 40000);
      }
      const pageTitle = (document.title || "Saved Page").trim();
      const pageUrl = location.href;

      const openFallback = function (t, u, c) {
        const p = new URLSearchParams();
        p.set("title", t.slice(0, 300));
        p.set("url", u.slice(0, 2048));
        p.set("content", c.slice(0, 6000));
        window.open(POPUP_URL + "#" + p.toString(), "jacobsSaveWin", "width=520,height=680,resizable=yes,scrollbars=yes");
      };

      const old = document.getElementById("__jacobs_bm_host__");
      if (old) old.remove();

      const host = document.createElement("div");
      host.id = "__jacobs_bm_host__";
      host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(24,19,6,0.62);padding:12px;";
      const shadow = host.attachShadow({ mode: "open" });

      const style = document.createElement("style");
      style.textContent =
        "*{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;}" +
        ".box{width:100%;max-width:480px;max-height:92vh;overflow:auto;background:#FFFDF7;color:#1F1906;border:2px solid #EAB308;border-radius:16px;box-shadow:0 20px 55px rgba(0,0,0,0.35);}" +
        ".head{display:flex;align-items:center;justify-content:space-between;background:linear-gradient(160deg,#FDE047,#FACC15);padding:12px 16px;font-weight:800;font-size:16px;color:#1F1906;}" +
        ".x{border:1px solid rgba(31,25,6,0.25);background:rgba(255,255,255,0.4);color:#1F1906;border-radius:8px;width:30px;height:30px;font-size:20px;line-height:1;cursor:pointer;}" +
        "form{padding:14px 16px;display:flex;flex-direction:column;gap:10px;}" +
        "label{display:block;font-size:12px;font-weight:700;margin-bottom:3px;color:#3D310A;}" +
        "input,textarea{width:100%;padding:8px 10px;border-radius:9px;border:1.5px solid #E5C95C;background:#FFFFFF;color:#1F1906;font-size:14px;}" +
        "textarea{resize:vertical;}" +
        ".row{display:flex;gap:8px;flex-wrap:wrap;}" +
        ".btn{min-height:40px;padding:8px 14px;border-radius:9px;border:1.5px solid #CA8A04;background:#FACC15;color:#1F1906;font-weight:700;font-size:14px;cursor:pointer;}" +
        ".btn.ghost{background:transparent;border-color:#D6C378;}" +
        ".msg{font-size:13px;font-weight:700;color:#B91C1C;min-height:1.2em;}" +
        ".msg.ok{color:#15803D;}";

      const box = document.createElement("div");
      box.className = "box";

      const head = document.createElement("div");
      head.className = "head";
      const hTitle = document.createElement("span");
      hTitle.textContent = "\u2726 Save to Jacob's Bookmarks";
      const xBtn = document.createElement("button");
      xBtn.type = "button";
      xBtn.className = "x";
      xBtn.textContent = "\u00d7";
      xBtn.onclick = function () { host.remove(); };
      head.append(hTitle, xBtn);

      const form = document.createElement("form");
      form.autocomplete = "off";

      const mkField = function (lbl, elNode) {
        const w = document.createElement("div");
        const l = document.createElement("label");
        l.textContent = lbl;
        w.append(l, elNode);
        return w;
      };

      const titleIn = document.createElement("input");
      titleIn.type = "text";
      titleIn.required = true;
      titleIn.value = pageTitle;

      const textIn = document.createElement("textarea");
      textIn.rows = 5;
      textIn.value = text;

      const labelsIn = document.createElement("input");
      labelsIn.type = "text";
      labelsIn.placeholder = "e.g. Research, Bible, History";

      const noteIn = document.createElement("textarea");
      noteIn.rows = 2;
      noteIn.placeholder = "Optional personal note...";

      const codeIn = document.createElement("input");
      codeIn.type = "password";
      codeIn.inputMode = "numeric";
      codeIn.required = true;
      codeIn.placeholder = "Enter save passcode";

      const msg = document.createElement("div");
      msg.className = "msg";

      const row = document.createElement("div");
      row.className = "row";
      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "btn";
      saveBtn.textContent = "Save Bookmark";
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn ghost";
      cancelBtn.textContent = "Cancel";
      cancelBtn.onclick = function () { host.remove(); };
      row.append(saveBtn, cancelBtn);

      form.append(
        mkField("Title", titleIn),
        mkField(sel ? "Highlighted Text (editable)" : "Captured Page Text (editable)", textIn),
        mkField("Labels (comma-separated)", labelsIn),
        mkField("Optional Note", noteIn),
        mkField("Save Passcode", codeIn),
        row,
        msg
      );

      form.onsubmit = function (ev) {
        ev.preventDefault();
        msg.className = "msg";
        msg.textContent = "";
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
        fetch(API_SAVE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: titleIn.value.trim(),
            url: pageUrl,
            content: textIn.value,
            labels: labelsIn.value,
            note: noteIn.value,
            code: codeIn.value.trim(),
          }),
        })
          .then(function (r) {
            return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; });
          })
          .then(function (res) {
            if (!res.ok) {
              msg.textContent = res.data.error || ("Save failed (" + res.status + ").");
              saveBtn.disabled = false;
              saveBtn.textContent = "Save Bookmark";
            } else {
              msg.className = "msg ok";
              msg.textContent = "Saved to Jacob's Bookmarks!";
              codeIn.value = "";
              setTimeout(function () { host.remove(); }, 1100);
            }
          })
          .catch(function () {
            // Likely blocked by host page's Content-Security-Policy -> open popup fallback!
            host.remove();
            openFallback(titleIn.value.trim(), pageUrl, textIn.value);
          });
      };

      box.append(head, form);
      shadow.append(style, box);
      document.documentElement.appendChild(host);
      codeIn.focus();
    } catch (e) {
      const sel2 = (window.getSelection ? window.getSelection().toString() : "").trim();
      const p2 = new URLSearchParams();
      p2.set("title", (document.title || "Saved Page").slice(0, 300));
      p2.set("url", location.href.slice(0, 2048));
      p2.set("content", (sel2 || (document.body ? document.body.innerText : "")).slice(0, 6000));
      window.open(POPUP_URL + "#" + p2.toString(), "jacobsSaveWin", "width=520,height=680,resizable=yes,scrollbars=yes");
    }
  };

  return "javascript:(" + fnSrc.toString() + ")(" + JSON.stringify(apiSaveUrl) + "," + JSON.stringify(popupUrl) + ");";
}

function setupBookmarkletCode() {
  const code = buildBookmarkletHref();
  const dragLink = $("dragBookmarkletLink");
  dragLink.setAttribute("href", code);
  $("copyBookmarkletBtn").onclick = async () => {
    try {
      await navigator.clipboard.writeText(code);
      $("copyBookmarkletMsg").textContent = "Copied! Paste it into a new bookmark's URL box.";
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      $("copyBookmarkletMsg").textContent = "Copied! Paste it into a new bookmark's URL box.";
    }
  };
}

// ---------- Tag Helpers ----------
function collectTagCounts(items, field) {
  const map = new Map();
  for (const item of items) {
    for (const t of item[field] || []) {
      const key = t.toLowerCase();
      if (!map.has(key)) map.set(key, { name: t, count: 0 });
      map.get(key).count += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function appendTagToInput(inputEl, tagName) {
  const parts = inputEl.value.split(",").map((s) => s.trim()).filter(Boolean);
  if (!parts.some((p) => p.toLowerCase() === tagName.toLowerCase())) {
    parts.push(tagName);
  }
  inputEl.value = parts.join(", ");
}

function renderTagSuggestions(container, tags, targetInput) {
  container.textContent = "";
  for (const t of tags) {
    const chip = el("button", {
      type: "button",
      class: "suggest-chip",
      onclick: () => appendTagToInput(targetInput, t.name),
    }, "+ " + t.name);
    container.appendChild(chip);
  }
}

// ---------- Filtering & Sorting ----------
function filterAndSortItems(items, filter, type) {
  const q = filter.search.trim().toLowerCase();
  const tagField = type === "bookmark" ? "labels" : "categories";
  const activeTag = (type === "bookmark" ? filter.label : filter.category).toLowerCase();

  let list = items.filter((item) => {
    if (filter.starredOnly && !item.starred) return false;
    if (activeTag) {
      const hasTag = (item[tagField] || []).some((t) => t.toLowerCase() === activeTag);
      if (!hasTag) return false;
    }
    if (q) {
      const hay = type === "bookmark"
        ? [item.title, item.content, item.note, item.url, ...(item.labels || [])].join(" ").toLowerCase()
        : [item.title, item.body, ...(item.categories || [])].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filter.sort === "newest") {
    list = [...list].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  } else if (filter.sort === "oldest") {
    list = [...list].sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
  } else if (filter.sort === "az") {
    list = [...list].sort((a, b) => (a.title || "").localeCompare(b.title || "", undefined, { sensitivity: "base" }));
  } else {
    list = [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }
  return list;
}

// ---------- Pointer + Touch Drag-and-Drop Reorder ----------
function attachDragHandle(handleEl, listEl, itemId, canDrag, onReorder) {
  if (!canDrag) {
    handleEl.classList.add("disabled");
    handleEl.title = "Switch sort to My order and clear filters to reorder";
    return;
  }

  let activeDrag = null;

  const startDrag = (clientY, pointerId) => {
    const row = handleEl.closest(".item-card");
    if (!row) return;
    activeDrag = { row, pointerId, moved: false, startY: clientY };
    row.classList.add("dragging");
    document.body.classList.add("is-reordering");
  };

  const moveDrag = (clientY) => {
    if (!activeDrag) return;
    if (Math.abs(clientY - activeDrag.startY) > 4) activeDrag.moved = true;
    const rows = Array.from(listEl.querySelectorAll(".item-card:not(.dragging)"));
    let inserted = false;
    for (const other of rows) {
      const rect = other.getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (clientY < mid) {
        listEl.insertBefore(activeDrag.row, other);
        inserted = true;
        break;
      }
    }
    if (!inserted) {
      listEl.appendChild(activeDrag.row);
    }
  };

  const endDrag = () => {
    if (!activeDrag) return;
    const wasMoved = activeDrag.moved;
    activeDrag.row.classList.remove("dragging");
    document.body.classList.remove("is-reordering");
    activeDrag = null;
    if (wasMoved) {
      const orderedIds = Array.from(listEl.querySelectorAll(".item-card")).map((li) => li.dataset.id);
      onReorder(orderedIds);
    }
  };

  handleEl.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    handleEl.setPointerCapture?.(e.pointerId);
    startDrag(e.clientY, e.pointerId);

    const onPointerMove = (ev) => {
      if (activeDrag && ev.pointerId === activeDrag.pointerId) {
        ev.preventDefault();
        moveDrag(ev.clientY);
      }
    };
    const onPointerUp = (ev) => {
      if (activeDrag && ev.pointerId === activeDrag.pointerId) {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        endDrag();
      }
    };
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  });

  // Fallback for touch-only simulation environments where PointerEvent may not fire on touchstart
  handleEl.addEventListener("touchstart", (e) => {
    if (activeDrag || e.touches.length !== 1) return;
    e.preventDefault();
    startDrag(e.touches[0].clientY, "touch");

    const onTouchMove = (ev) => {
      if (activeDrag && ev.touches.length === 1) {
        ev.preventDefault();
        moveDrag(ev.touches[0].clientY);
      }
    };
    const onTouchEnd = () => {
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      endDrag();
    };
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);
  }, { passive: false });
}

// ---------- Render Bookmarks ----------
function renderBookmarks() {
  const filterRow = $("bmFilterRow");
  filterRow.textContent = "";

  const allLabels = collectTagCounts(state.bookmarks, "labels");
  renderTagSuggestions($("qsLabelSuggestions"), allLabels, $("qsLabels"));

  const starredCount = state.bookmarks.filter((b) => b.starred).length;
  filterRow.appendChild(el("button", {
    type: "button",
    class: "filter-pill" + (!state.bmFilter.starredOnly && !state.bmFilter.label ? " active" : ""),
    onclick: () => { state.bmFilter.starredOnly = false; state.bmFilter.label = ""; renderBookmarks(); },
  }, `All (${state.bookmarks.length})`));

  filterRow.appendChild(el("button", {
    type: "button",
    class: "filter-pill" + (state.bmFilter.starredOnly ? " active" : ""),
    onclick: () => { state.bmFilter.starredOnly = !state.bmFilter.starredOnly; renderBookmarks(); },
  }, `★ Starred (${starredCount})`));

  for (const lbl of allLabels) {
    const active = state.bmFilter.label.toLowerCase() === lbl.name.toLowerCase();
    filterRow.appendChild(el("button", {
      type: "button",
      class: "filter-pill" + (active ? " active" : ""),
      onclick: () => {
        state.bmFilter.label = active ? "" : lbl.name;
        renderBookmarks();
      },
    }, `${lbl.name} (${lbl.count})`));
  }

  const visible = filterAndSortItems(state.bookmarks, state.bmFilter, "bookmark");
  const canDrag = state.bmFilter.sort === "order" && !state.bmFilter.search && !state.bmFilter.starredOnly && !state.bmFilter.label;

  $("bmCountLabel").textContent = `${visible.length} ${visible.length === 1 ? "bookmark" : "bookmarks"}`;
  $("bmDragHint").textContent = canDrag ? "Drag ⋮⋮ to reorder" : "Switch to My order & All to drag";

  const listEl = $("bmList");
  listEl.textContent = "";
  $("bmEmpty").hidden = visible.length > 0;

  for (const bm of visible) {
    const li = el("li", { class: "item-card", dataset: { id: bm.id } });

    const starBtn = el("button", {
      type: "button",
      class: "star-btn" + (bm.starred ? " starred" : ""),
      "aria-label": bm.starred ? "Unstar bookmark" : "Star bookmark",
      onclick: () => toggleStar("bookmark", bm.id),
    }, bm.starred ? "★" : "☆");

    const main = el("div", { class: "item-main" });
    main.appendChild(el("button", {
      type: "button",
      class: "item-title-btn",
      onclick: () => openReader("bookmark", bm.id, true),
    }, bm.title));

    main.appendChild(el("div", { class: "item-time" }, formatChicagoTime(bm.createdAt)));

    if (bm.content) {
      main.appendChild(el("p", { class: "item-preview" }, bm.content));
    }

    if (bm.labels && bm.labels.length > 0) {
      const tags = el("div", { class: "tag-list" });
      for (const lbl of bm.labels) {
        tags.appendChild(el("button", {
          type: "button",
          class: "tag-chip",
          onclick: () => {
            state.bmFilter.label = state.bmFilter.label.toLowerCase() === lbl.toLowerCase() ? "" : lbl;
            renderBookmarks();
          },
        }, lbl));
      }
      main.appendChild(tags);
    }

    const actions = el("div", { class: "item-actions" });
    actions.appendChild(el("button", {
      type: "button",
      class: "mini-btn",
      onclick: () => openReader("bookmark", bm.id, true),
    }, "Open"));

    if (bm.url) {
      actions.appendChild(el("a", {
        class: "mini-btn mini-btn-link",
        href: bm.url,
        target: "_blank",
        rel: "noopener noreferrer",
      }, "Link ↗"));
    }

    actions.appendChild(el("button", {
      type: "button",
      class: "mini-btn",
      onclick: () => openEditBookmark(bm.id),
    }, "Edit"));

    actions.appendChild(el("button", {
      type: "button",
      class: "mini-btn mini-btn-del",
      onclick: () => askDelete("bookmark", bm.id, bm.title),
    }, "Delete"));

    main.appendChild(actions);

    const handle = el("div", {
      class: "drag-handle",
      role: "button",
      tabindex: "0",
      "aria-label": "Drag to reorder " + bm.title,
    });
    handle.appendChild(el("span", { class: "drag-grip", "aria-hidden": "true" }, "⋮⋮"));
    attachDragHandle(handle, listEl, bm.id, canDrag, persistBookmarkOrder);

    li.append(starBtn, main, handle);
    listEl.appendChild(li);
  }
}

async function persistBookmarkOrder(orderedIds) {
  const rankMap = new Map(orderedIds.map((id, i) => [id, i]));
  state.bookmarks.forEach((b) => {
    if (rankMap.has(b.id)) b.sortOrder = rankMap.get(b.id);
  });
  state.bookmarks.sort((a, b) => a.sortOrder - b.sortOrder);
  const res = await apiRequest("/api/bookmarks/reorder", {
    method: "POST",
    body: JSON.stringify({ ids: orderedIds }),
  });
  if (res.ok) showToast("Order saved");
}

// ---------- Render Notes ----------
function renderNotes() {
  const filterRow = $("noteFilterRow");
  filterRow.textContent = "";

  const allCats = collectTagCounts(state.notes, "categories");
  renderTagSuggestions($("noteCategorySuggestions"), allCats, $("noteCategoriesInput"));

  const starredCount = state.notes.filter((n) => n.starred).length;
  filterRow.appendChild(el("button", {
    type: "button",
    class: "filter-pill" + (!state.noteFilter.starredOnly && !state.noteFilter.category ? " active" : ""),
    onclick: () => { state.noteFilter.starredOnly = false; state.noteFilter.category = ""; renderNotes(); },
  }, `All (${state.notes.length})`));

  filterRow.appendChild(el("button", {
    type: "button",
    class: "filter-pill" + (state.noteFilter.starredOnly ? " active" : ""),
    onclick: () => { state.noteFilter.starredOnly = !state.noteFilter.starredOnly; renderNotes(); },
  }, `★ Starred (${starredCount})`));

  for (const cat of allCats) {
    const active = state.noteFilter.category.toLowerCase() === cat.name.toLowerCase();
    filterRow.appendChild(el("button", {
      type: "button",
      class: "filter-pill" + (active ? " active" : ""),
      onclick: () => {
        state.noteFilter.category = active ? "" : cat.name;
        renderNotes();
      },
    }, `${cat.name} (${cat.count})`));
  }

  const visible = filterAndSortItems(state.notes, state.noteFilter, "note");
  const canDrag = state.noteFilter.sort === "order" && !state.noteFilter.search && !state.noteFilter.starredOnly && !state.noteFilter.category;

  $("noteCountLabel").textContent = `${visible.length} ${visible.length === 1 ? "note" : "notes"}`;
  $("noteDragHint").textContent = canDrag ? "Drag ⋮⋮ to reorder" : "Switch to My order & All to drag";

  const listEl = $("noteList");
  listEl.textContent = "";
  $("noteEmpty").hidden = visible.length > 0;

  for (const note of visible) {
    const li = el("li", { class: "item-card", dataset: { id: note.id } });

    const starBtn = el("button", {
      type: "button",
      class: "star-btn" + (note.starred ? " starred" : ""),
      "aria-label": note.starred ? "Unstar note" : "Star note",
      onclick: () => toggleStar("note", note.id),
    }, note.starred ? "★" : "☆");

    const main = el("div", { class: "item-main" });
    main.appendChild(el("button", {
      type: "button",
      class: "item-title-btn",
      onclick: () => openReader("note", note.id, true),
    }, note.title));

    main.appendChild(el("div", { class: "item-time" }, formatChicagoTime(note.createdAt)));

    if (note.body) {
      main.appendChild(el("p", { class: "item-preview" }, note.body));
    }

    if (note.categories && note.categories.length > 0) {
      const tags = el("div", { class: "tag-list" });
      for (const cat of note.categories) {
        tags.appendChild(el("button", {
          type: "button",
          class: "tag-chip",
          onclick: () => {
            state.noteFilter.category = state.noteFilter.category.toLowerCase() === cat.toLowerCase() ? "" : cat;
            renderNotes();
          },
        }, cat));
      }
      main.appendChild(tags);
    }

    const actions = el("div", { class: "item-actions" });
    actions.appendChild(el("button", {
      type: "button",
      class: "mini-btn",
      onclick: () => openReader("note", note.id, true),
    }, "Open"));
    actions.appendChild(el("button", {
      type: "button",
      class: "mini-btn",
      onclick: () => openEditNote(note.id),
    }, "Edit"));
    actions.appendChild(el("button", {
      type: "button",
      class: "mini-btn mini-btn-del",
      onclick: () => askDelete("note", note.id, note.title),
    }, "Delete"));
    main.appendChild(actions);

    const handle = el("div", {
      class: "drag-handle",
      role: "button",
      tabindex: "0",
      "aria-label": "Drag to reorder " + note.title,
    });
    handle.appendChild(el("span", { class: "drag-grip", "aria-hidden": "true" }, "⋮⋮"));
    attachDragHandle(handle, listEl, note.id, canDrag, persistNoteOrder);

    li.append(starBtn, main, handle);
    listEl.appendChild(li);
  }
}

async function persistNoteOrder(orderedIds) {
  const rankMap = new Map(orderedIds.map((id, i) => [id, i]));
  state.notes.forEach((n) => {
    if (rankMap.has(n.id)) n.sortOrder = rankMap.get(n.id);
  });
  state.notes.sort((a, b) => a.sortOrder - b.sortOrder);
  const res = await apiRequest("/api/notes/reorder", {
    method: "POST",
    body: JSON.stringify({ ids: orderedIds }),
  });
  if (res.ok) showToast("Note order saved");
}

// ---------- Star, Reader, Edit, Delete ----------
async function toggleStar(type, id) {
  if (type === "bookmark") {
    const bm = state.bookmarks.find((b) => b.id === id);
    if (!bm) return;
    const next = !bm.starred;
    bm.starred = next;
    renderBookmarks();
    if (state.readerItem?.type === "bookmark" && state.readerItem.id === id) {
      $("readerStarBtn").textContent = next ? "★" : "☆";
    }
    await apiRequest(`/api/bookmarks/${id}`, {
      method: "PUT",
      body: JSON.stringify({ starred: next }),
    });
  } else {
    const note = state.notes.find((n) => n.id === id);
    if (!note) return;
    const next = !note.starred;
    note.starred = next;
    renderNotes();
    if (state.readerItem?.type === "note" && state.readerItem.id === id) {
      $("readerStarBtn").textContent = next ? "★" : "☆";
    }
    await apiRequest(`/api/notes/${id}`, {
      method: "PUT",
      body: JSON.stringify({ starred: next }),
    });
  }
}

function openReader(type, id, updateHash = true) {
  const item = type === "bookmark"
    ? state.bookmarks.find((b) => b.id === id)
    : state.notes.find((n) => n.id === id);
  if (!item) return;

  state.readerItem = { type, id };
  $("readerTitle").textContent = item.title;
  $("readerMeta").textContent = "Saved " + formatChicagoTime(item.createdAt);
  $("readerStarBtn").textContent = item.starred ? "★" : "☆";

  const tagsEl = $("readerTags");
  tagsEl.textContent = "";
  const tags = type === "bookmark" ? (item.labels || []) : (item.categories || []);
  for (const t of tags) {
    tagsEl.appendChild(el("span", { class: "tag-chip" }, t));
  }

  if (type === "bookmark" && item.url) {
    $("readerLinkWrap").hidden = false;
    $("readerLinkBtn").setAttribute("href", item.url);
    $("readerUrlHint").textContent = item.url;
  } else {
    $("readerLinkWrap").hidden = true;
  }

  if (type === "bookmark" && item.note) {
    $("readerNoteBox").hidden = false;
    $("readerNoteText").textContent = item.note;
  } else {
    $("readerNoteBox").hidden = true;
  }

  $("readerBody").textContent = type === "bookmark" ? (item.content || "(No saved text)") : (item.body || "");
  $("readerOverlay").hidden = false;

  if (updateHash) {
    history.pushState(null, "", type === "bookmark" ? `#bookmark/${id}` : `#note/${id}`);
  }
}

function closeReader() {
  $("readerOverlay").hidden = true;
  state.readerItem = null;
  if (location.hash.startsWith("#bookmark/") || location.hash.startsWith("#note/")) {
    history.replaceState(null, "", state.tab === "notes" ? "#notes" : "#bookmarks");
  }
}

function openEditBookmark(id) {
  const bm = state.bookmarks.find((b) => b.id === id);
  if (!bm) return;
  $("editBmId").value = bm.id;
  $("editBmTitle").value = bm.title;
  $("editBmUrl").value = bm.url || "";
  $("editBmLabels").value = (bm.labels || []).join(", ");
  $("editBmNote").value = bm.note || "";
  $("editBmContent").value = bm.content || "";
  $("editBmMsg").textContent = "";
  $("editBmOverlay").hidden = false;
}

function openEditNote(id) {
  const note = state.notes.find((n) => n.id === id);
  if (!note) return;
  $("noteEditId").value = note.id;
  $("noteFormTitle").textContent = "Edit Study Note";
  $("noteTitleInput").value = note.title;
  $("noteCategoriesInput").value = (note.categories || []).join(", ");
  $("noteBodyInput").value = note.body || "";
  $("noteFormMsg").textContent = "";
  $("noteFormCard").hidden = false;
  $("noteTitleInput").focus();
}

function askDelete(type, id, title) {
  state.pendingDelete = { type, id, title };
  $("confirmTitle").textContent = type === "bookmark" ? "Delete Bookmark?" : "Delete Note?";
  $("confirmText").textContent = `Are you sure you want to permanently delete "${title}"?`;
  $("confirmOverlay").hidden = false;
}

function closeConfirm() {
  $("confirmOverlay").hidden = true;
  state.pendingDelete = null;
}

// ---------- Event Wiring ----------
function wireEvents() {
  $("tabBookmarksBtn").addEventListener("click", () => setActiveTab("bookmarks", true));
  $("tabNotesBtn").addEventListener("click", () => setActiveTab("notes", true));
  window.addEventListener("hashchange", handleHashNavigation);

  $("retryConnBtn").addEventListener("click", checkBackendAndBoot);

  // Unlock form
  $("unlockForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = $("unlockCodeInput").value.trim();
    if (!code) return;
    clearInterval(state.lockCountdownTimer);
    $("unlockMsg").textContent = "";
    $("unlockSubmitBtn").disabled = true;
    $("unlockSubmitBtn").textContent = "Checking...";
    try {
      const res = await apiRequest("/api/unlock", {
        method: "POST",
        noAuth: true,
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        if (res.status === 429 && res.data.retryAfterSeconds) {
          startLockCountdown(res.data.retryAfterSeconds);
        } else {
          $("unlockMsg").textContent = res.data.error || "Wrong passcode.";
        }
        $("unlockCodeInput").value = "";
        $("unlockCodeInput").focus();
      } else {
        state.token = res.data.token;
        sessionStorage.setItem(SESSION_KEY, state.token);
        await loadAllData();
        showAppShell();
      }
    } catch {
      $("unlockMsg").textContent = "Could not reach private storage.";
    } finally {
      $("unlockSubmitBtn").disabled = false;
      $("unlockSubmitBtn").textContent = "Unlock";
    }
  });

  // Quick Save drawer
  $("toggleQuickSaveBtn").addEventListener("click", () => {
    $("bookmarkletCard").hidden = true;
    $("quickSaveCard").hidden = !$("quickSaveCard").hidden;
    if (!$("quickSaveCard").hidden) $("qsTitle").focus();
  });
  const closeQs = () => { $("quickSaveCard").hidden = true; $("qsMsg").textContent = ""; };
  $("closeQuickSaveBtn").addEventListener("click", closeQs);
  $("qsCancelBtn").addEventListener("click", closeQs);

  $("quickSaveForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("qsMsg").textContent = "";
    $("qsSubmitBtn").disabled = true;
    const res = await apiRequest("/api/bookmarks", {
      method: "POST",
      body: JSON.stringify({
        title: $("qsTitle").value.trim(),
        url: $("qsUrl").value.trim(),
        content: $("qsContent").value,
        labels: $("qsLabels").value,
        note: $("qsNote").value,
      }),
    });
    $("qsSubmitBtn").disabled = false;
    if (!res.ok) {
      $("qsMsg").textContent = res.data.error || "Could not save bookmark.";
      return;
    }
    state.bookmarks.unshift(res.data.bookmark);
    $("quickSaveForm").reset();
    closeQs();
    renderBookmarks();
    showToast("Bookmark saved");
  });

  // Bookmarklet drawer
  $("toggleBookmarkletBtn").addEventListener("click", () => {
    $("quickSaveCard").hidden = true;
    $("bookmarkletCard").hidden = !$("bookmarkletCard").hidden;
  });
  $("closeBookmarkletBtn").addEventListener("click", () => { $("bookmarkletCard").hidden = true; });

  // Bookmark search & sort
  $("bmSearchInput").addEventListener("input", (e) => {
    state.bmFilter.search = e.target.value;
    renderBookmarks();
  });
  $("bmSortSelect").addEventListener("change", (e) => {
    state.bmFilter.sort = e.target.value;
    renderBookmarks();
  });

  // Edit bookmark modal
  $("closeEditBmBtn").addEventListener("click", () => { $("editBmOverlay").hidden = true; });
  $("editBmCancelBtn").addEventListener("click", () => { $("editBmOverlay").hidden = true; });
  $("editBmForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = $("editBmId").value;
    $("editBmMsg").textContent = "";
    $("editBmSubmitBtn").disabled = true;
    const res = await apiRequest(`/api/bookmarks/${id}`, {
      method: "PUT",
      body: JSON.stringify({
        title: $("editBmTitle").value.trim(),
        url: $("editBmUrl").value.trim(),
        labels: $("editBmLabels").value,
        note: $("editBmNote").value,
        content: $("editBmContent").value,
      }),
    });
    $("editBmSubmitBtn").disabled = false;
    if (!res.ok) {
      $("editBmMsg").textContent = res.data.error || "Could not update bookmark.";
      return;
    }
    const idx = state.bookmarks.findIndex((b) => b.id === id);
    if (idx !== -1) state.bookmarks[idx] = res.data.bookmark;
    $("editBmOverlay").hidden = true;
    renderBookmarks();
    if (state.readerItem?.type === "bookmark" && state.readerItem.id === id) {
      openReader("bookmark", id, false);
    }
    showToast("Bookmark updated");
  });

  // Notes form
  $("newNoteBtn").addEventListener("click", () => {
    $("noteEditId").value = "";
    $("noteFormTitle").textContent = "New Study Note";
    $("noteForm").reset();
    $("noteFormMsg").textContent = "";
    $("noteFormCard").hidden = false;
    $("noteTitleInput").focus();
  });
  const closeNoteForm = () => { $("noteFormCard").hidden = true; $("noteFormMsg").textContent = ""; };
  $("closeNoteFormBtn").addEventListener("click", closeNoteForm);
  $("noteCancelBtn").addEventListener("click", closeNoteForm);

  $("noteForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = $("noteEditId").value;
    $("noteFormMsg").textContent = "";
    $("noteSubmitBtn").disabled = true;
    const payload = {
      title: $("noteTitleInput").value.trim(),
      categories: $("noteCategoriesInput").value,
      body: $("noteBodyInput").value,
    };
    const res = editId
      ? await apiRequest(`/api/notes/${editId}`, { method: "PUT", body: JSON.stringify(payload) })
      : await apiRequest("/api/notes", { method: "POST", body: JSON.stringify(payload) });
    $("noteSubmitBtn").disabled = false;
    if (!res.ok) {
      $("noteFormMsg").textContent = res.data.error || "Could not save note.";
      return;
    }
    if (editId) {
      const idx = state.notes.findIndex((n) => n.id === editId);
      if (idx !== -1) state.notes[idx] = res.data.note;
      if (state.readerItem?.type === "note" && state.readerItem.id === editId) {
        openReader("note", editId, false);
      }
      showToast("Note updated");
    } else {
      state.notes.unshift(res.data.note);
      showToast("Note saved");
    }
    $("noteForm").reset();
    closeNoteForm();
    renderNotes();
  });

  // Note search & sort
  $("noteSearchInput").addEventListener("input", (e) => {
    state.noteFilter.search = e.target.value;
    renderNotes();
  });
  $("noteSortSelect").addEventListener("change", (e) => {
    state.noteFilter.sort = e.target.value;
    renderNotes();
  });

  // Reader actions
  $("readerBackBtn").addEventListener("click", closeReader);
  $("readerStarBtn").addEventListener("click", () => {
    if (state.readerItem) toggleStar(state.readerItem.type, state.readerItem.id);
  });
  $("readerEditBtn").addEventListener("click", () => {
    if (!state.readerItem) return;
    if (state.readerItem.type === "bookmark") {
      openEditBookmark(state.readerItem.id);
    } else {
      const id = state.readerItem.id;
      closeReader();
      openEditNote(id);
    }
  });
  $("readerDeleteBtn").addEventListener("click", () => {
    if (!state.readerItem) return;
    const { type, id } = state.readerItem;
    const item = type === "bookmark"
      ? state.bookmarks.find((b) => b.id === id)
      : state.notes.find((n) => n.id === id);
    if (item) askDelete(type, id, item.title);
  });

  // Confirm delete modal
  $("confirmCancelBtn").addEventListener("click", closeConfirm);
  $("confirmDeleteBtn").addEventListener("click", async () => {
    if (!state.pendingDelete) return;
    const { type, id } = state.pendingDelete;
    $("confirmDeleteBtn").disabled = true;
    const path = type === "bookmark" ? `/api/bookmarks/${id}` : `/api/notes/${id}`;
    const res = await apiRequest(path, { method: "DELETE" });
    $("confirmDeleteBtn").disabled = false;
    closeConfirm();
    if (!res.ok) {
      showToast("Could not delete item.");
      return;
    }
    if (type === "bookmark") {
      state.bookmarks = state.bookmarks.filter((b) => b.id !== id);
      renderBookmarks();
    } else {
      state.notes = state.notes.filter((n) => n.id !== id);
      renderNotes();
    }
    if (state.readerItem?.type === type && state.readerItem.id === id) {
      closeReader();
    }
    showToast("Deleted");
  });
}

// ---------- Boot ----------
setupMenuAndTheme();
wireEvents();
if (location.hash === "#notes" || location.hash.startsWith("#note/")) {
  setActiveTab("notes", false);
} else {
  setActiveTab("bookmarks", false);
}
checkBackendAndBoot();
