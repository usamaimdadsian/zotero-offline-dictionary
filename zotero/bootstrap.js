var WordPop = { id: null, dict: null, custom: {}, ns: "http://www.w3.org/1999/xhtml" };
// Support page link (Gumroad). Leave empty to hide the footer.
var SUPPORT_URL = "https://usamaimd.gumroad.com/l/wordpop-support";
// Zotero caps the text-selection popup at 198px; widen it so definitions have room.
// Set to "" to keep Zotero's default width.
var POPUP_MAX_WIDTH = "360px";
var POS = { n: "noun", v: "verb", a: "adjective", s: "adjective", r: "adverb" };

function log(m) { Zotero.debug("WordPop: " + m); }
function install() {}
function uninstall() {}

async function startup({ id, version, rootURI }) {
  WordPop.id = id;
  var scope = {};
  Services.scriptloader.loadSubScript(rootURI + "lookup.js", scope);
  Services.scriptloader.loadSubScript(rootURI + "dict.js", scope);
  WordPop.lookup = scope.WordPopLookup;
  WordPop.dict = scope.WORDPOP_DICT;
  await loadCustom();
  Zotero.Reader.registerEventListener("renderTextSelectionPopup", onPopup, id);
  log("started, " + Object.keys(WordPop.dict.i).length + " words");
}

function shutdown() {
  try { Zotero.Reader.unregisterEventListener("renderTextSelectionPopup", onPopup); } catch (e) {}
  WordPop.dict = null;
}

// Optional personal word list: <Zotero data folder>/wordpop-words.json  {"word": "definition", ...}
async function loadCustom() {
  try {
    var path = PathUtils.join(Zotero.DataDirectory.dir, "wordpop-words.json");
    if (await IOUtils.exists(path)) {
      var raw = JSON.parse(await Zotero.File.getContentsAsync(path));
      WordPop.custom = {};
      for (var k in raw) WordPop.custom[k.toLowerCase().trim()] = raw[k];
      log("loaded " + Object.keys(WordPop.custom).length + " custom words");
    }
  } catch (e) { log("custom list error: " + e); }
}

function el(doc, tag, style, text) {
  var e = doc.createElementNS(WordPop.ns, tag);
  if (style) e.setAttribute("style", style);
  if (text != null) e.textContent = text;
  return e;
}

// Widen Zotero's selection popup (max-width: 198px by default) so the
// definitions aren't squeezed. Injected once per reader document.
function widenPopup(doc) {
  if (!POPUP_MAX_WIDTH || doc.getElementById("wordpop-style")) return;
  var st = doc.createElementNS(WordPop.ns, "style");
  st.id = "wordpop-style";
  st.textContent = ".selection-popup { max-width: " + POPUP_MAX_WIDTH + " !important; }";
  doc.documentElement.appendChild(st);
}

function onPopup(event) {
  try {
    var { doc, params, append } = event;
    var text = params && params.annotation && params.annotation.text;
    if (!text || !WordPop.dict) return;
    var res = WordPop.lookup.lookup(WordPop.dict, WordPop.custom, text);
    if (!res) return; // longer passage: stay quiet
    widenPopup(doc);

    var box = el(doc, "div",
      "margin:4px 0;padding:6px 8px;border-top:1px solid rgba(128,128,128,.35);" +
      "max-height:220px;overflow-y:auto;font-size:12.5px;line-height:1.4;user-select:text;");
    box.appendChild(el(doc, "div", "font-weight:600;font-size:13.5px;margin-bottom:3px;", res.word));

    if (res.custom) {
      box.appendChild(el(doc, "div", "", res.custom));
    } else if (res.notFound) {
      box.appendChild(el(doc, "div", "opacity:.7;", "Not in the dictionary."));
      var a = el(doc, "a", "cursor:pointer;color:#4a9eff;text-decoration:underline;", "Look up on Wiktionary");
      a.addEventListener("click", function () {
        Zotero.launchURL("https://en.wiktionary.org/wiki/" + encodeURIComponent(res.word));
      });
      box.appendChild(a);
    } else if (res.perWord) {
      // Multi-word phrase not in the dictionary: define the individual words.
      res.perWord.forEach(function (pw) {
        box.appendChild(el(doc, "div", "font-weight:600;margin-top:5px;", pw.word));
        var ol = el(doc, "ol", "margin:0 0 0 18px;padding:0;");
        pw.senses.forEach(function (s) {
          var li = el(doc, "li", "margin:1px 0;", s[1]);
          if (s[2]) li.appendChild(el(doc, "div", "opacity:.6;font-size:11.5px;", "\u201C" + s[2] + "\u201D"));
          ol.appendChild(li);
        });
        box.appendChild(ol);
      });
    } else {
      var groups = {}, order = [];
      res.senses.forEach(function (s) {
        var p = POS[s[0]] || s[0];
        if (!groups[p]) { groups[p] = []; order.push(p); }
        groups[p].push(s);
      });
      order.forEach(function (p) {
        box.appendChild(el(doc, "div", "font-style:italic;opacity:.7;margin-top:4px;", p));
        var ol = el(doc, "ol", "margin:0 0 0 18px;padding:0;");
        groups[p].slice(0, 5).forEach(function (s) {
          var li = el(doc, "li", "margin:1px 0;", s[1]);
          if (s[2]) li.appendChild(el(doc, "div", "opacity:.6;font-size:11.5px;", "\u201C" + s[2] + "\u201D"));
          ol.appendChild(li);
        });
        box.appendChild(ol);
      });
    }
    if (SUPPORT_URL) {
      var foot = el(doc, "div", "margin-top:6px;padding-top:4px;border-top:1px dashed rgba(128,128,128,.3);font-size:11px;opacity:.65;");
      var tip = el(doc, "a", "cursor:pointer;color:inherit;text-decoration:underline;", "\u2665 WordPop is free. Support this project");
      tip.setAttribute("title", "Support the development of WordPop Offline Dictionary");
      tip.addEventListener("click", function () { Zotero.launchURL(SUPPORT_URL); });
      foot.appendChild(tip);
      box.appendChild(foot);
    }
    append(box);
  } catch (e) { log("popup error: " + e); }
}