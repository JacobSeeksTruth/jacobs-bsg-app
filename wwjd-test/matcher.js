/* WWJD matcher — normalization, crisis detection, boundary detection, category search.
   Pure logic, no DOM. Shared shape so a future Worker (Option B) could reuse it.
   Implements spec sections 6.1, 6.3 and the Option A matching algorithm. */
(function (root) {
  "use strict";

  var APOSTROPHES = /[\u0027\u2018\u2019\u02BC\u02B9\u0060\u00B4]/g;

  function normalize(text) {
    var s = String(text == null ? "" : text);
    try { s = s.normalize("NFKC"); } catch (e) { /* older engines */ }
    s = s.toLowerCase();
    s = s.replace(APOSTROPHES, "");
    // Replace anything that is not a letter, number or whitespace with a space.
    s = s.replace(/[^\p{L}\p{N}\s]/gu, " ");
    s = s.replace(/\s+/g, " ").trim();
    return s;
  }

  // Whole-word / whole-phrase occurrences of a normalized keyword in normalized text.
  function occurrences(paddedText, normKeyword) {
    var hits = [];
    if (!normKeyword) return hits;
    var needle = " " + normKeyword + " ";
    var from = 0, idx;
    while ((idx = paddedText.indexOf(needle, from)) !== -1) {
      hits.push([idx, idx + needle.length - 1]); // span in padded coordinates
      from = idx + 1;
    }
    return hits;
  }

  function overlaps(a, b) { return a[0] < b[1] && b[0] < a[1]; }

  function createMatcher(data) {
    var categories = data.categories.map(function (c, i) {
      var seen = {};
      var kws = [];
      (c.keywords || []).forEach(function (k) {
        var n = normalize(k);
        if (n && !seen[n]) { seen[n] = 1; kws.push({ raw: k, norm: n, multi: n.indexOf(" ") !== -1 }); }
      });
      return { cat: c, index: i, labelNorm: normalize(c.label), keywords: kws };
    });

    var crisis = (data.safety.crisisCategories || []).map(function (c) {
      var kws = [];
      var seen = {};
      (c.keywords || []).forEach(function (k) {
        var n = normalize(k);
        if (n && !seen[n]) { seen[n] = 1; kws.push(n); }
      });
      var pats = (c.patterns || []).map(function (p) {
        try { return new RegExp(p, "iu"); } catch (e) { return new RegExp(p, "i"); }
      });
      return { def: c, keywords: kws, patterns: pats };
    }).sort(function (a, b) { return a.def.priority - b.def.priority; });

    var boundaries = Object.keys(data.safety.boundaries || {}).map(function (id) {
      var b = data.safety.boundaries[id];
      return { id: id, def: b, keywords: (b.keywords || []).map(normalize).filter(Boolean) };
    });

    // Also honor the healing/deliverance redirects if any are not already listed in safety.boundaries.
    var redirects = (data.safety.healingDeliverance && data.safety.healingDeliverance.redirects) || {};
    Object.keys(redirects).forEach(function (id) {
      if (data.safety.boundaries && data.safety.boundaries[id]) return;
      boundaries.push({ id: id, def: redirects[id], keywords: (redirects[id].keywords || []).map(normalize).filter(Boolean) });
    });

    var prayerIntent = (data.matching.prayerIntentKeywords || []).map(normalize).filter(Boolean);
    var scoring = data.matching.scoring || {};
    var S_LABEL = scoring.exactCategoryLabel || 10;
    var S_SINGLE = scoring.singleWordKeyword || 2;
    var S_MULTI = scoring.multiWordKeyword || 4;
    var S_BONUS = scoring.categoryIntentBonus || 1;
    var MIN = data.matching.minimumScore || 2;
    var MARGIN = data.matching.ambiguityMargin == null ? 1 : data.matching.ambiguityMargin;

    // Prayer intent for an advice topic -> most relevant prayer, from the content JSON.
    var PRAYER_MAP = data.matching.adviceToPrayerMap || {};
    var BEREAVEMENT = ["died", "dies", "passed away", "funeral", "miscarriage"].map(normalize);

    function detectCrisis(norm) {
      var padded = " " + norm + " ";
      var matched = [];
      crisis.forEach(function (c) {
        var hit = c.keywords.some(function (k) { return occurrences(padded, k).length > 0; });
        if (!hit) hit = c.patterns.some(function (re) { re.lastIndex = 0; return re.test(norm); });
        if (hit) matched.push(c.def);
      });
      return matched; // sorted by priority
    }

    function detectBoundary(norm) {
      var padded = " " + norm + " ";
      for (var i = 0; i < boundaries.length; i++) {
        if (boundaries[i].keywords.some(function (k) { return occurrences(padded, k).length > 0; })) return boundaries[i];
      }
      return null;
    }

    function hasPrayerIntent(norm) {
      var padded = " " + norm + " ";
      return prayerIntent.some(function (k) { return occurrences(padded, k).length > 0; });
    }

    function scoreCategory(entry, norm, padded) {
      var score = 0;
      if (norm === entry.labelNorm) score += S_LABEL;
      // Collect matched keyword spans, then drop matches overlapped by a longer match.
      var matches = [];
      entry.keywords.forEach(function (k) {
        occurrences(padded, k.norm).forEach(function (span) {
          matches.push({ span: span, len: k.norm.length, pts: k.multi ? S_MULTI : S_SINGLE, kw: k.norm });
        });
      });
      matches.sort(function (a, b) { return b.len - a.len; });
      var kept = [];
      var counted = {};
      matches.forEach(function (m) {
        if (kept.some(function (k) { return overlaps(k.span, m.span); })) return;
        kept.push(m);
        if (!counted[m.kw]) { counted[m.kw] = 1; score += m.pts; }
      });
      return { score: score, matched: kept.map(function (m) { return m.kw; }) };
    }

    function byId(id) {
      for (var i = 0; i < categories.length; i++) if (categories[i].cat.id === id) return categories[i];
      return null;
    }

    /* mode: "advice" | "prayer" (active tab) */
    function search(text, mode) {
      var norm = normalize(text);
      var result = { normalized: norm, kind: "fallback", category: null, alternatives: [], scores: [] };
      if (!norm) { result.kind = "empty"; return result; }

      var crisisHits = detectCrisis(norm);
      if (crisisHits.length) { result.kind = "crisis"; result.crisis = crisisHits; return result; }

      var boundary = detectBoundary(norm);
      if (boundary) { result.kind = "boundary"; result.boundary = boundary; return result; }

      var intent = hasPrayerIntent(norm);
      var wantsPrayer = mode === "prayer" || intent;
      var padded = " " + norm + " ";

      var scored = categories.map(function (e) {
        var s = scoreCategory(e, norm, padded);
        return { entry: e, base: s.score, score: s.score, matched: s.matched };
      });

      scored.forEach(function (s) {
        if (s.base <= 0) return;
        var isPrayer = s.entry.cat.type === "prayer";
        if (wantsPrayer ? isPrayer : !isPrayer) s.score += S_BONUS;
      });

      if (wantsPrayer) {
        // Map a matched advice topic to its related prayer.
        var bestAdvice = null;
        scored.forEach(function (s) {
          if (s.entry.cat.type === "advice" && s.base > 0 && (!bestAdvice || s.base > bestAdvice.base)) bestAdvice = s;
        });
        if (bestAdvice && Object.prototype.hasOwnProperty.call(PRAYER_MAP, bestAdvice.entry.cat.id) && PRAYER_MAP[bestAdvice.entry.cat.id]) {
          var target = byId(PRAYER_MAP[bestAdvice.entry.cat.id]);
          scored.forEach(function (s) {
            if (s.entry === target) s.score += Math.max(S_MULTI, bestAdvice.base) + (s.base > 0 ? 0 : S_BONUS);
          });
        }
      }

      var bereaved = BEREAVEMENT.some(function (k) { return occurrences(padded, k).length > 0; });
      if (bereaved) {
        var gid = intent ? "prayer-comfort" : "grief-loss";
        scored.forEach(function (s) { if (s.entry.cat.id === gid) s.score += 5; });
      }

      var preferred = mode === "prayer" ? "prayer" : "advice";
      scored.sort(function (a, b) {
        if (b.score !== a.score) return b.score - a.score;
        var ap = a.entry.cat.type === preferred ? 0 : 1, bp = b.entry.cat.type === preferred ? 0 : 1;
        if (ap !== bp) return ap - bp;
        return a.entry.index - b.entry.index;
      });

      result.scores = scored.filter(function (s) { return s.score > 0; }).map(function (s) { return [s.entry.cat.id, s.score]; });
      var best = scored[0];
      if (!best || best.score < MIN) { result.kind = "fallback"; return result; }
      result.kind = "category";
      result.category = best.entry.cat;
      result.alternatives = scored.slice(1).filter(function (s) {
        return s.score >= MIN && best.score - s.score <= MARGIN;
      }).slice(0, 2).map(function (s) { return s.entry.cat; });
      // Fill any remaining alternative slots with related categories from the content.
      (best.entry.cat.relatedCategories || []).forEach(function (id) {
        var e = byId(id);
        if (e && result.alternatives.length < 2 && e.cat !== best.entry.cat && result.alternatives.indexOf(e.cat) === -1) {
          result.alternatives.push(e.cat);
        }
      });
      return result;
    }

    return { normalize: normalize, search: search, detectCrisis: detectCrisis, detectBoundary: detectBoundary };
  }

  root.WWJDMatcher = { createMatcher: createMatcher, normalize: normalize };
  if (typeof module !== "undefined" && module.exports) module.exports = root.WWJDMatcher;
})(typeof window !== "undefined" ? window : globalThis);
