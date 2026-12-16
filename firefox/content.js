/* WordPop Offline Dictionary — Firefox content script.
 *
 * Watches for text selections, asks the background page for the definition,
 * and shows a popup next to the selection. Styling lives in popup.css
 * (injected via the manifest) and positioning uses the CSSOM, so the popup
 * also works on pages with strict CSPs.
 */
(function () {
  "use strict";
  if (typeof browser === "undefined" || !browser.runtime) return;

  var DEBOUNCE_MS = 250;
  var POS = { n: "noun", v: "verb", a: "adjective", s: "adjective", r: "adverb" };

  var popup = null;      // currently visible popup element
  var shownText = "";    // selection text the popup was built from
  var lastRect = null;   // viewport rect the popup is anchored to
  var debounceTimer = null;

  function hide() {
    if (popup) {
      popup.remove();
      popup = null;
    }
    shownText = "";
    lastRect = null;
  }

  function isEditable(el) {
    while (el && el.nodeType === 1) {
      if (el.isContentEditable) return true;
      var tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      el = el.parentElement;
    }
    return false;
  }

  function isInsidePopup(node) {
    if (!popup || !node) return false;
    var el = node.nodeType === 1 ? node : node.parentElement;
    return !!(el && popup.contains(el));
  }

  // Returns { text, rect } for the current selection, or null when the
  // selection shouldn't trigger the popup (empty, in a form field, in the
  // popup itself, ...).
  function currentSelection() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
    if (isInsidePopup(sel.anchorNode) || isInsidePopup(sel.focusNode)) return null;
    var text = sel.toString();
    if (!text || !text.trim()) return null;
    var node = sel.anchorNode;
    var el = node && node.nodeType === 1 ? node : node && node.parentElement;
    if (el && isEditable(el)) return null;
    var rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return null;
    return { text: text, rect: rect };
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function link(url, label) {
    var a = el("a", "wordpop-link", label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    return a;
  }

  function senseList(senses, limit) {
    var groups = {}, order = [];
    senses.forEach(function (s) {
      var p = POS[s[0]] || s[0];
      if (!groups[p]) { groups[p] = []; order.push(p); }
      groups[p].push(s);
    });
    var frag = document.createDocumentFragment();
    order.forEach(function (p) {
      frag.appendChild(el("div", "wordpop-pos", p));
      var ol = el("ol", "wordpop-senses");
      groups[p].slice(0, limit).forEach(function (s) {
        var li = el("li", null, s[1]);
        if (s[2]) li.appendChild(el("div", "wordpop-example", "\u201C" + s[2] + "\u201D"));
        ol.appendChild(li);
      });
      frag.appendChild(ol);
    });
    return frag;
  }

  function buildPopup(res) {
    var box = el("div", "wordpop-popup");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "WordPop dictionary");
    box.appendChild(el("div", "wordpop-word", res.word));

    if (res.custom) {
      box.appendChild(el("div", null, res.custom));
    } else if (res.notFound) {
      box.appendChild(el("div", "wordpop-missing", "Not in the dictionary."));
      box.appendChild(link("https://en.wiktionary.org/wiki/" + encodeURIComponent(res.word),
        "Look up on Wiktionary"));
    } else if (res.perWord) {
      // Multi-word phrase not in the dictionary: define the individual words.
      res.perWord.forEach(function (pw) {
        box.appendChild(el("div", "wordpop-subword", pw.word));
        var ol = el("ol", "wordpop-senses");
        pw.senses.forEach(function (s) {
          var li = el("li", null, s[1]);
          if (s[2]) li.appendChild(el("div", "wordpop-example", "\u201C" + s[2] + "\u201D"));
          ol.appendChild(li);
        });
        box.appendChild(ol);
      });
    } else {
      box.appendChild(senseList(res.senses, 5));
    }

    var foot = el("div", "wordpop-foot");
    foot.appendChild(link("https://usamaimd.gumroad.com/l/wordpop-support",
      "\u2665 WordPop is free. Support this project"));
    box.appendChild(foot);
    return box;
  }

  function position() {
    if (!popup || !lastRect) return;
    var vw = window.innerWidth, vh = window.innerHeight;
    var w = popup.offsetWidth, h = popup.offsetHeight;
    var left = lastRect.left + lastRect.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, vw - w - 8));
    var top = lastRect.bottom + 8;
    if (top + h > vh - 8) top = lastRect.top - h - 8; // flip above the selection
    if (top < 8) top = 8;
    popup.style.left = Math.round(left) + "px";
    popup.style.top = Math.round(top) + "px";
  }

  function show(res, rect) {
    hide();
    if (!res) return;
    lastRect = rect; // hide() cleared it; position() needs the anchor rect
    popup = buildPopup(res);
    document.body.appendChild(popup);
    position();
  }

  function lookup(text, rect) {
    shownText = text;
    lastRect = rect;
    browser.runtime.sendMessage({ type: "wordpop-lookup", text: text })
      .then(function (res) {
        if (shownText !== text) return; // selection changed while we were asking
        show(res, rect);
      })
      .catch(function () { shownText = ""; });
  }

  function onSelectionChanged() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(function () {
      var sel = window.getSelection();
      // The user clicked into the popup (e.g. to copy a definition): leave
      // it alone, even though the page selection collapsed.
      if (sel && isInsidePopup(sel.anchorNode)) return;
      var cur = currentSelection();
      if (!cur) {
        hide();
        return;
      }
      if (popup && cur.text === shownText) {
        lastRect = cur.rect;
        position();
        return;
      }
      lookup(cur.text, cur.rect);
    }, DEBOUNCE_MS);
  }

  document.addEventListener("selectionchange", onSelectionChanged);

  document.addEventListener("mousedown", function (e) {
    if (popup && !popup.contains(e.target)) hide();
  }, true);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") hide();
  }, true);

  window.addEventListener("scroll", function () {
    if (!popup) return;
    var cur = currentSelection();
    if (cur && cur.text === shownText) {
      lastRect = cur.rect;
      position();
    } else {
      hide();
    }
  }, true);

  window.addEventListener("resize", position);
})();