/* WWJD Bible guide (test preview) — UI and rendering. Option A: static, no AI.
   Conversation stays in memory only: nothing is written to URLs, cookies, storage or logs. */
(function () {
  "use strict";

  // Feature flag for a possible later Option B (Cloudflare Workers AI). Off, and no AI code is included.
  var WWJD_CONFIG = { aiEnabled: false, showLostBooksNotes: true };

  var root = document.getElementById("jst-wwjd");
  if (!root) return;

  var ALLOWED_PARENT_ORIGINS = [
    "https://jacobseekstruth.com",
    "https://www.jacobseekstruth.com",
    "https://jacobseekstruth.github.io"
  ];
  var QUICK_EXIT_URL = "https://www.google.com/";
  var inFrame = false;
  try { inFrame = window.self !== window.top; } catch (e) { inFrame = true; }
  if (inFrame) document.body.classList.add("jw-in-frame");

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    helpBtn: $("jwHelpBtn"), themeBtn: $("jwThemeBtn"), welcome: $("jwWelcome"),
    pin: $("jwCrisisPin"), tabs: Array.prototype.slice.call(root.querySelectorAll(".jw-tab")),
    cats: $("jwCatPanel"), catsTitle: $("jwCatsTitle"), catGrid: $("jwCatGrid"),
    chat: $("jwChat"), alert: $("jwAlert"), form: $("jwForm"), input: $("jwInput"), count: $("jwCount"),
    transOpts: $("jwTransOpts"), disclaimer: $("jwDisclaimer"), privacy: $("jwPrivacy"), emergency: $("jwEmergency"),
    footer: $("jwFooter"), modal: $("jwHelpModal"), helpBody: $("jwHelpBody"), helpClose: $("jwHelpClose")
  };

  var state = {
    data: null, matcher: null, mode: "advice", translation: "KJV",
    crisisSeen: null, lastFocus: null, catsCollapsed: false
  };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function srNote(text) { var s = el("span", "jw-sr", " " + text); return s; }

  function safeUrl(url) {
    if (/^(https:\/\/|tel:|sms:)/i.test(url)) return url;
    return "#";
  }
  function link(url, text, external) {
    var a = el("a", null, text);
    a.href = safeUrl(url);
    if (external !== false && /^https:/i.test(url)) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.appendChild(srNote("(opens in a new tab)"));
    }
    return a;
  }

  /* ---------- parent bridge (resize + quick exit), no visitor text is ever sent ---------- */
  function parentOrigin() {
    try {
      if (document.referrer) {
        var o = new URL(document.referrer).origin;
        if (ALLOWED_PARENT_ORIGINS.indexOf(o) !== -1) return o;
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function postToParent(msg) {
    if (!inFrame) return;
    var o = parentOrigin();
    var targets = o ? [o] : ALLOWED_PARENT_ORIGINS;
    targets.forEach(function (t) {
      try { window.parent.postMessage(msg, t); } catch (e) { /* ignore */ }
    });
  }
  var lastHeight = 0;
  function reportHeight() {
    if (!inFrame) return;
    var h = Math.ceil(root.getBoundingClientRect().height);
    if (document.body.classList.contains("jw-in-frame")) h = Math.ceil(root.scrollHeight);
    if (h && h !== lastHeight) {
      lastHeight = h;
      postToParent({ source: "jst-wwjd", type: "resize", height: h });
    }
  }

  function quickExit() {
    // Clear the conversation first, then leave.
    clearConversation(true);
    if (inFrame) {
      postToParent({ source: "jst-wwjd", type: "quick-exit" });
      // If the parent page has no bridge, at least replace the guide itself.
      setTimeout(function () { try { window.location.replace(QUICK_EXIT_URL); } catch (e) { /* ignore */ } }, 400);
    } else {
      window.location.replace(QUICK_EXIT_URL);
    }
  }

  /* ---------- theme (kept in memory only) ---------- */
  function setTheme(dark) {
    root.setAttribute("data-theme", dark ? "dark" : "light");
    els.themeBtn.setAttribute("aria-pressed", dark ? "true" : "false");
    els.themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to night mode");
    els.themeBtn.querySelector(".jw-tt-icon").innerHTML = dark ? "&#9728;" : "&#9790;";
    els.themeBtn.querySelector(".jw-tt-label").textContent = dark ? "Light" : "Night";
  }

  /* ---------- categories ---------- */
  var catsToggle = el("button", "jw-cats-toggle", "Show topics");
  catsToggle.type = "button";
  catsToggle.setAttribute("aria-expanded", "true");
  catsToggle.setAttribute("aria-controls", "jwCatGrid");

  function renderCategories() {
    var d = state.data;
    els.catGrid.textContent = "";
    d.categories.filter(function (c) { return c.type === state.mode; }).forEach(function (c) {
      var b = el("button", "jw-cat");
      b.type = "button";
      b.setAttribute("data-cat", c.id);
      b.appendChild(el("span", "jw-cat-label", c.label));
      b.appendChild(el("span", "jw-cat-desc", c.description));
      b.addEventListener("click", function () { chooseCategory(c, c.label); });
      els.catGrid.appendChild(b);
    });
    els.catsTitle.textContent = state.mode === "prayer" ? "Choose a prayer" : "Choose a topic";
    els.cats.setAttribute("aria-labelledby", state.mode === "prayer" ? "jwTabPrayer" : "jwTabAdvice");
  }

  function setCatsCollapsed(collapsed) {
    state.catsCollapsed = collapsed;
    els.cats.classList.toggle("has-toggle", collapsed || els.chat.children.length > 0);
    els.cats.classList.toggle("is-collapsed", collapsed);
    catsToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    catsToggle.textContent = collapsed ? (state.mode === "prayer" ? "Show prayers" : "Show topics") : "Hide topics";
    if (!collapsed) catsToggle.textContent = els.chat.children.length ? "Hide topics" : "";
    if (!els.chat.children.length && !collapsed) els.cats.classList.remove("has-toggle");
  }

  function setMode(mode, focusTab) {
    state.mode = mode;
    els.tabs.forEach(function (t) {
      var on = t.getAttribute("data-mode") === mode;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      if (on && focusTab) t.focus();
    });
    renderCategories();
    if (state.catsCollapsed) setCatsCollapsed(false);
  }

  /* ---------- translations ---------- */
  function renderTranslations() {
    var t = state.data.translations;
    els.transOpts.textContent = "";
    t.available.forEach(function (tr) {
      var b = el("button", "jw-trans-btn", tr.id);
      b.type = "button";
      b.title = tr.name;
      b.setAttribute("aria-label", tr.name + " (" + tr.id + ")");
      b.setAttribute("aria-pressed", tr.id === state.translation ? "true" : "false");
      b.setAttribute("data-trans", tr.id);
      b.addEventListener("click", function () { setTranslation(tr.id); });
      els.transOpts.appendChild(b);
    });
  }
  function setTranslation(id) {
    state.translation = id;
    Array.prototype.forEach.call(els.transOpts.children, function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-trans") === id ? "true" : "false");
    });
    // Swap only the displayed Scripture text and its translation label.
    Array.prototype.forEach.call(root.querySelectorAll(".jw-verse"), function (fig) {
      var ref = fig.getAttribute("data-ref");
      var v = state.data.verses[ref];
      if (!v) return;
      fig.querySelector(".jw-verse-text").textContent = "\u201C" + v[id] + "\u201D";
      fig.querySelector(".jw-verse-ref").textContent = ref + " (" + id + ")";
    });
  }

  function verseFigure(ref) {
    var v = state.data.verses[ref];
    var fig = el("figure", "jw-verse");
    fig.setAttribute("data-ref", ref);
    if (!v) { fig.appendChild(el("p", "jw-verse-text", "")); return fig; }
    fig.appendChild(el("p", "jw-verse-text", "\u201C" + v[state.translation] + "\u201D"));
    fig.appendChild(el("footer", "jw-verse-ref", ref + " (" + state.translation + ")"));
    return fig;
  }

  /* ---------- conversation ---------- */
  function addUserMessage(text) {
    if (!text) return;
    els.chat.appendChild(el("div", "jw-msg-user", text));
  }

  function prayerBlock(text, title) {
    var box = el("div", "jw-prayer");
    box.appendChild(el("span", "jw-prayer-title", title || "A prayer"));
    box.appendChild(el("p", null, text));
    return box;
  }

  function resourceLine(resourceId) {
    if (!resourceId) return null;
    var r = state.data.resources[resourceId];
    if (!r) return null;
    var p = el("p", "jw-resource");
    p.appendChild(document.createTextNode(r.intro + " "));
    p.appendChild(link(r.url, r.linkText));
    p.appendChild(document.createTextNode("."));
    return p;
  }

  function actionButton(label, cls, fn) {
    var b = el("button", "jw-btn" + (cls ? " " + cls : ""), label);
    b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }

  function answerText(card) {
    var parts = [];
    Array.prototype.forEach.call(card.querySelectorAll(".jw-topic, .jw-copy, .jw-verse, .jw-lost-panel:not([hidden]) .jw-lost-copy, .jw-prayer:not([hidden]) *, .jw-resource"), function (n) {
      if (n.classList.contains("jw-verse")) {
        parts.push(n.querySelector(".jw-verse-text").textContent + " \u2014 " + n.querySelector(".jw-verse-ref").textContent);
      } else if (n.classList.contains("jw-prayer-title")) {
        parts.push(n.textContent);
      } else if (n.tagName === "P" || n.tagName === "H3") {
        var t = n.innerText.trim();
        if (n.classList.contains("jw-resource")) {
          var a = n.querySelector("a");
          if (a) t += " " + a.href;
        }
        parts.push(t);
      }
    });
    return parts.join("\n\n");
  }

  function copyAnswer(card, status) {
    var text = answerText(card);
    function done(ok) {
      status.textContent = ok ? "Copied" : "Couldn't copy. You can select the text instead.";
      setTimeout(function () { status.textContent = ""; }, 3000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed"; ta.style.opacity = "0";
      root.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      root.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function addStandardActions(card, opts) {
    opts = opts || {};
    var actions = el("div", "jw-actions");
    actions.appendChild(actionButton(opts.chooseLabel || "Choose another topic", "", function () {
      setCatsCollapsed(false);
      els.cats.scrollIntoView({ block: "start", behavior: "smooth" });
      var first = els.catGrid.querySelector("button");
      if (first) first.focus({ preventScroll: true });
    }));
    var status = el("span", "jw-status");
    status.setAttribute("role", "status");
    actions.appendChild(actionButton("Copy", "", function () { copyAnswer(card, status); }));
    actions.appendChild(actionButton("Clear conversation", "", function () { clearConversation(false); }));
    actions.appendChild(status);
    card.appendChild(actions);
  }

  function addAlternatives(card, alts) {
    if (!alts || !alts.length) return;
    var box = el("div", "jw-also");
    box.appendChild(el("span", "jw-also-label", "You might also mean\u2026"));
    var row = el("div", "jw-actions");
    alts.forEach(function (c) {
      row.appendChild(actionButton(c.label, "", function () { chooseCategory(c, null); }));
    });
    box.appendChild(row);
    card.appendChild(box);
  }

  // Renders a category answer (advice or prayer) or the fallback.
  var lostId = 0;
  function findSource(id) {
    var reg = state.data.nonCanonicalSources;
    if (!reg) return null;
    var list = reg.sources || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function lostBooksNote(cat) {
    var note = cat.lostBooksNote;
    var reg = state.data.nonCanonicalSources;
    if (!WWJD_CONFIG.showLostBooksNotes || !note || !reg) return null;
    var display = reg.display || {};
    var max = display.maxPassages || 2;
    var passages = (note.passages || []).filter(function (ps) {
      var src = findSource(ps.sourceId);
      // Only show labeled passages from the registry; never quote an unapproved translation.
      return src && src.quotable === true && src.usageStatus !== "not used" && ps.attributedTo === "Jesus";
    }).slice(0, max);
    if (!passages.length) return null;

    var wrap = el("div", "jw-lost");
    var panel = el("div", "jw-lost-panel");
    panel.id = "jwLost" + (++lostId);
    var collapsed = display.defaultCollapsed !== false;
    panel.hidden = collapsed;

    var btn = el("button", "jw-lost-btn");
    btn.type = "button";
    btn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    btn.setAttribute("aria-controls", panel.id);
    var label = note.label || reg.noteLabel;
    var buttonLabel = display.buttonLabel || label;
    btn.appendChild(el("span", "jw-lost-btn-label", buttonLabel));
    var arrow = el("span", "jw-lost-arrow", collapsed ? "\u25BE" : "\u25B4");
    arrow.setAttribute("aria-hidden", "true");
    btn.appendChild(arrow);
    btn.addEventListener("click", function () {
      panel.hidden = !panel.hidden;
      btn.setAttribute("aria-expanded", panel.hidden ? "false" : "true");
      arrow.textContent = panel.hidden ? "\u25BE" : "\u25B4";
      reportHeight();
    });

    panel.appendChild(el("p", "jw-lost-copy jw-lost-heading", label));
    panel.appendChild(el("p", "jw-lost-copy jw-lost-disclaimer", note.disclaimer || reg.noteDisclaimer));
    passages.forEach(function (ps) {
      var src = findSource(ps.sourceId);
      var item = el("div", "jw-lost-passage");
      item.setAttribute("data-source", ps.sourceId);
      var text;
      if (ps.mode === "paraphrase") {
        text = /^in this passage/i.test(ps.text) ? ps.text : "In this passage, " + ps.text;
      } else if (/^[\"\u201C][\s\S]*[\"\u201D]$/.test(ps.text)) {
        text = ps.text; // already wrapped in quotation marks in the source
      } else {
        text = "\u201C" + ps.text + "\u201D";
      }
      item.appendChild(el("p", "jw-lost-copy jw-lost-text", text));
      var format = display.citationFormat || "{reference} \u2014 {text name}, trans. {translator} ({licenseShort}), not Scripture";
      // Avoid repeating the book name when the reference already starts with it (spec 4A example).
      var shortTitle = src.title.replace(/ \(.*\)$/, "");
      if (ps.reference === shortTitle || ps.reference.indexOf(shortTitle + ",") === 0) {
        format = "{reference}, trans. {translator} ({licenseShort}), not Scripture";
      }
      var citation = format
        .replace("{reference}", ps.reference)
        .replace("{text name}", src.title)
        .replace("{translator}", src.translator)
        .replace("{licenseShort}", src.licenseShort);
      item.appendChild(el("p", "jw-lost-copy jw-lost-cite", citation));
      if (ps.connection) item.appendChild(el("p", "jw-lost-copy jw-lost-connection", ps.connection));
      panel.appendChild(item);
    });
    wrap.appendChild(btn);
    wrap.appendChild(panel);
    return wrap;
  }

  function careNotice(cat, visitorText) {
    var h = state.data.safety.healingDeliverance;
    if (!h || !h.notice || h.noticeAppliesToAnswers === false) return null;
    var show = !!(cat && (h.appliesTo || []).indexOf(cat.id) !== -1);
    if (!show && visitorText) {
      var padded = " " + state.matcher.normalize(visitorText) + " ";
      show = (h.topicKeywords || []).some(function (k) {
        var n = state.matcher.normalize(k);
        return n && padded.indexOf(" " + n + " ") !== -1;
      });
    }
    if (!show) return null;
    var box = el("div", "jw-care");
    box.appendChild(el("p", "jw-copy", h.notice));
    return box;
  }

  function categoryCard(cat, alts, isFallback, visitorText) {
    var sr = isFallback ? state.data.fallback : cat.sampleResponse;
    var isPrayer = !isFallback && cat.type === "prayer";
    var card = el("div", "jw-answer");
    card.setAttribute("data-kind", isFallback ? "fallback" : cat.type);
    if (!isFallback) card.setAttribute("data-cat", cat.id);

    var head = el("p", "jw-answer-head", isFallback ? "Bible guide" : (isPrayer ? "Pray with me" : "Bible guide"));
    card.appendChild(head);
    if (!isFallback) card.appendChild(el("h3", "jw-topic", cat.label));
    card.appendChild(el("p", "jw-copy", sr.opening));

    // Scripture: default verses, with optional "Show another verse" cycling through the rest.
    var shown = (sr.verseReferences || []).slice(0, 3);
    var pool = isFallback ? shown.slice() : (cat.verses || []).map(function (v) { return v.reference; });
    var verseWrap = el("div", "jw-verses");
    shown.forEach(function (ref) { verseWrap.appendChild(verseFigure(ref)); });
    card.appendChild(verseWrap);
    var extras = pool.filter(function (r) { return shown.indexOf(r) === -1; });
    if (extras.length) {
      var more = el("div", "jw-more-verses");
      var idx = 0;
      var btn = el("button", "jw-linkbtn", "Show another verse");
      btn.type = "button";
      btn.addEventListener("click", function () {
        var next = extras[idx % extras.length];
        idx++;
        var figs = verseWrap.querySelectorAll(".jw-verse");
        var slot = (idx - 1) % figs.length;
        // Replace the oldest displayed verse, never showing more than 3.
        verseWrap.replaceChild(verseFigure(next), figs[figs.length - 1 - slot]);
      });
      more.appendChild(btn);
      card.appendChild(more);
    }

    card.appendChild(el("p", "jw-copy", sr.explanation));

    if (!isFallback) {
      var lost = lostBooksNote(cat);
      if (lost) card.appendChild(lost);
    }

    var prayerText = isPrayer ? (cat.prayer || sr.prayer) : sr.prayer;
    if (prayerText) {
      if (sr.prayerDefaultVisible || isPrayer) {
        card.appendChild(prayerBlock(prayerText, isPrayer ? "Pray this prayer" : "A prayer"));
      } else {
        var pb = prayerBlock(prayerText, "A prayer");
        pb.hidden = true;
        var show = el("button", "jw-linkbtn", "Show a prayer");
        show.type = "button";
        show.setAttribute("aria-expanded", "false");
        show.addEventListener("click", function () {
          pb.hidden = !pb.hidden;
          show.setAttribute("aria-expanded", pb.hidden ? "false" : "true");
          show.textContent = pb.hidden ? "Show a prayer" : "Hide the prayer";
        });
        var wrap = el("div", "jw-more-verses");
        wrap.appendChild(show);
        card.appendChild(wrap);
        card.appendChild(pb);
      }
    }

    var res = resourceLine(sr.resourceId);
    if (res) card.appendChild(res);

    var care = careNotice(isFallback ? null : cat, visitorText);
    if (care) card.appendChild(care);

    addStandardActions(card);
    addAlternatives(card, alts);
    return card;
  }

  function boundaryCard(b) {
    var card = el("div", "jw-answer");
    card.setAttribute("data-kind", "boundary");
    card.setAttribute("data-boundary", b.id);
    card.appendChild(el("p", "jw-answer-head", "Bible guide"));
    card.appendChild(el("p", "jw-copy", b.def.response));
    var res = resourceLine(b.def.resourceId);
    if (res) card.appendChild(res);
    addStandardActions(card);
    return card;
  }

  function contactItem(id) {
    var c = state.data.safety.contacts[id];
    if (!c) return null;
    var li = el("li", "jw-contact");
    li.setAttribute("data-contact", id);
    li.appendChild(el("span", "jw-contact-label", c.label));
    li.appendChild(el("span", "jw-contact-detail", c.detail));
    var links = el("div", "jw-contact-links");
    (c.links || []).forEach(function (l) { links.appendChild(link(l.url, l.label)); });
    li.appendChild(links);
    return li;
  }

  function crisisCard(list, pinned) {
    var primary = list[0];
    var card = el("div", "jw-crisis");
    card.setAttribute("data-kind", "crisis");
    card.setAttribute("data-crisis", list.map(function (c) { return c.id; }).join(" "));
    card.appendChild(el("h3", null, list.length > 1 ? "Help is available right now" : primary.label));
    card.appendChild(el("p", "jw-crisis-msg", primary.message));

    // Union of contacts, keeping the primary response's order first.
    var ids = [];
    list.forEach(function (c) { (c.contacts || []).forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); }); });
    var anyAbuse = list.some(function (c) { return c.id === "abuse-domestic-violence" || c.showQuickExit; });
    if (anyAbuse && ids.indexOf("dv") === -1) ids.unshift("dv");
    var ul = el("ul", "jw-contacts");
    ids.forEach(function (id) { var li = contactItem(id); if (li) ul.appendChild(li); });
    card.appendChild(ul);

    if (anyAbuse) {
      var qx = el("button", "jw-quick-exit", "Quick exit");
      qx.type = "button";
      qx.addEventListener("click", quickExit);
      card.appendChild(qx);
      card.appendChild(el("p", "jw-quick-note", "Quick exit leaves this page right away. It does not erase your browser history."));
    }

    list.forEach(function (c, i) {
      if (i > 0) card.appendChild(el("p", "jw-crisis-msg", c.message));
    });

    var trusted = [];
    list.forEach(function (c) { if (c.trustedPerson && trusted.indexOf(c.trustedPerson) === -1) trusted.push(c.trustedPerson); });
    trusted.forEach(function (t) { card.appendChild(el("p", null, t)); });
    if (anyAbuse && state.data.safety.minorSafety) card.appendChild(el("p", null, state.data.safety.minorSafety));

    // Scripture comes after the hotline actions.
    var refs = [];
    list.forEach(function (c) { (c.verseReferences || []).forEach(function (r) { if (refs.indexOf(r) === -1) refs.push(r); }); });
    refs.slice(0, 3).forEach(function (r) { card.appendChild(verseFigure(r)); });

    if (primary.optionalPrayer) {
      var pb = prayerBlock(primary.optionalPrayer, "An optional prayer");
      pb.hidden = true;
      var show = el("button", "jw-linkbtn", "Show an optional prayer");
      show.type = "button";
      show.setAttribute("aria-expanded", "false");
      show.addEventListener("click", function () {
        pb.hidden = !pb.hidden;
        show.setAttribute("aria-expanded", pb.hidden ? "false" : "true");
        show.textContent = pb.hidden ? "Show an optional prayer" : "Hide the prayer";
      });
      var wrap = el("div");
      wrap.appendChild(show);
      card.appendChild(wrap);
      card.appendChild(pb);
    }

    if (!pinned) {
      var actions = el("div", "jw-actions");
      actions.appendChild(actionButton("Choose a topic", "", function () {
        setCatsCollapsed(false);
        els.cats.scrollIntoView({ block: "start", behavior: "smooth" });
      }));
      actions.appendChild(actionButton("Clear conversation", "", function () { clearConversation(false); }));
      card.appendChild(actions);
    }
    return card;
  }

  function updatePin() {
    els.pin.textContent = "";
    if (!state.crisisSeen) { els.pin.hidden = true; return; }
    var ids = state.crisisSeen.contacts;
    var box = el("div", "jw-crisis");
    box.appendChild(el("p", "jw-pin-title", "Help is still available"));
    var ul = el("ul", "jw-contacts");
    ids.forEach(function (id) { var li = contactItem(id); if (li) ul.appendChild(li); });
    box.appendChild(ul);
    if (state.crisisSeen.abuse) {
      var qx = el("button", "jw-quick-exit", "Quick exit");
      qx.type = "button";
      qx.addEventListener("click", quickExit);
      box.appendChild(qx);
    }
    els.pin.appendChild(box);
    els.pin.hidden = false;
  }

  function scrollToCard(node) {
    setTimeout(function () {
      try { node.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) { node.scrollIntoView(); }
    }, 30);
  }

  function finishAnswer(card, isCrisis) {
    els.chat.appendChild(card);
    if (isCrisis) {
      els.alert.textContent = "";
      els.alert.textContent = card.textContent.replace(/\s+/g, " ").trim();
    }
    setCatsCollapsed(true);
    scrollToCard(card.previousSibling && card.previousSibling.classList && card.previousSibling.classList.contains("jw-msg-user") ? card.previousSibling : card);
    reportHeight();
  }

  function chooseCategory(cat, userLabel) {
    if (userLabel) addUserMessage(userLabel);
    finishAnswer(categoryCard(cat, [], false), false);
  }

  function submitText(raw) {
    var text = String(raw || "").slice(0, 600);
    if (!state.matcher.normalize(text)) return;
    var hadCrisisBefore = !!state.crisisSeen;
    var r = state.matcher.search(text, state.mode);
    addUserMessage(text.trim());
    els.input.value = "";
    updateCount();

    if (r.kind === "crisis") {
      var card = crisisCard(r.crisis, false);
      var ids = [];
      r.crisis.forEach(function (c) { (c.contacts || []).forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); }); });
      var abuse = r.crisis.some(function (c) { return c.id === "abuse-domestic-violence" || c.showQuickExit; });
      if (abuse && ids.indexOf("dv") === -1) ids.unshift("dv");
      state.crisisSeen = { contacts: ids, abuse: abuse };
      finishAnswer(card, true);
      return;
    }
    var card2;
    if (r.kind === "boundary") card2 = boundaryCard(r.boundary);
    else if (r.kind === "category") card2 = categoryCard(r.category, r.alternatives, false, text);
    else card2 = categoryCard(null, [], true, text);
    finishAnswer(card2, false);
    // After a crisis earlier in this session, keep the crisis resources visible above the conversation.
    if (hadCrisisBefore) updatePin();
  }

  function clearConversation(silent) {
    els.chat.textContent = "";
    els.alert.textContent = "";
    state.crisisSeen = null;
    updatePin();
    setCatsCollapsed(false);
    if (!silent) {
      els.input.value = "";
      updateCount();
      els.input.focus({ preventScroll: true });
    }
    reportHeight();
  }

  function updateCount() {
    els.count.textContent = els.input.value.length + " / 600";
  }

  /* ---------- help modal ---------- */
  function openHelp() {
    state.lastFocus = document.activeElement;
    var g = state.data.safety.generalHelp;
    els.helpBody.textContent = "";
    els.helpBody.appendChild(el("p", null, g.message));
    var ul = el("ul", "jw-contacts");
    g.contacts.forEach(function (id) { var li = contactItem(id); if (li) ul.appendChild(li); });
    els.helpBody.appendChild(ul);
    els.helpBody.appendChild(el("p", null, state.data.disclaimers.emergency));
    els.modal.hidden = false;
    els.helpClose.focus();
  }
  function closeHelp() {
    els.modal.hidden = true;
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
  }

  /* ---------- init ---------- */
  function init(data) {
    state.data = data;
    state.matcher = window.WWJDMatcher.createMatcher(data);
    state.translation = data.translations.default || "KJV";
    root.setAttribute("data-ai-enabled", WWJD_CONFIG.aiEnabled ? "true" : "false");

    els.welcome.textContent = data.welcome;
    els.helpBtn.textContent = data.disclaimers.helpButton || "Need help now?";
    // No-AI launch uses the prewritten-guide disclaimer. The AI wording is only for builds where AI answers are offered.
    els.disclaimer.textContent = WWJD_CONFIG.aiEnabled ? data.disclaimers.ai : data.disclaimers.noAI;
    els.privacy.textContent = WWJD_CONFIG.aiEnabled ? data.disclaimers.privacyAI : data.disclaimers.privacyNoAI;
    els.emergency.textContent = data.disclaimers.emergency;

    els.cats.insertBefore(catsToggle, els.catGrid);
    catsToggle.addEventListener("click", function () { setCatsCollapsed(!state.catsCollapsed); });

    renderCategories();
    renderTranslations();

    var f = el("span", null, "More from Jacob: ");
    els.footer.appendChild(f);
    ["app", "blog", "faith-resources"].forEach(function (id, i) {
      var r = data.resources[id];
      if (!r) return;
      if (i > 0) els.footer.appendChild(document.createTextNode(" \u00B7 "));
      els.footer.appendChild(link(r.url, r.linkText));
    });

    els.tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { setMode(t.getAttribute("data-mode"), false); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          var next = els.tabs[(i + 1) % els.tabs.length];
          setMode(next.getAttribute("data-mode"), true);
        }
      });
    });

    els.form.addEventListener("submit", function (e) { e.preventDefault(); submitText(els.input.value); });
    els.input.addEventListener("input", updateCount);
    els.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        submitText(els.input.value);
      }
    });
    updateCount();

    els.themeBtn.addEventListener("click", function () { setTheme(root.getAttribute("data-theme") !== "dark"); });
    try {
      if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) setTheme(true);
    } catch (e) { /* ignore */ }

    els.helpBtn.addEventListener("click", openHelp);
    els.helpClose.addEventListener("click", closeHelp);
    els.modal.addEventListener("click", function (e) { if (e.target && e.target.getAttribute("data-close")) closeHelp(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !els.modal.hidden) closeHelp();
      if (e.key === "Tab" && !els.modal.hidden) {
        var f2 = els.modal.querySelectorAll("a, button");
        if (!f2.length) return;
        var first = f2[0], last = f2[f2.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    if (inFrame && window.ResizeObserver) {
      try { new ResizeObserver(reportHeight).observe(root); } catch (e) { /* ignore */ }
    }
    reportHeight();
    root.setAttribute("data-ready", "true");
  }

  fetch("wwjd-content.json?v=3", { credentials: "omit" })
    .then(function (r) { if (!r.ok) throw new Error("content " + r.status); return r.json(); })
    .then(init)
    .catch(function () {
      els.chat.appendChild(el("p", "jw-answer", "Sorry, the Bible guide couldn't load. Please refresh the page."));
    });
})();
