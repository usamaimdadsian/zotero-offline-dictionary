/* WordPop Dictionary (Modified) — Firefox background page.
 *
 * The dictionary (~13 MB, ~147,000 words) ships as dict.bin (UTF-8 JSON):
 * AMO's validator refuses to parse non-binary files over 5 MB, but binary
 * data files pass untouched. It is fetched once here and kept in this
 * persistent background page, shared by all tabs. Content scripts ask for
 * lookups via runtime messaging.
 *
 * lookup.js (which defines WordPopLookup) is loaded BEFORE this script via
 * background.scripts in manifest.json. We must NOT use importScripts(): on
 * current Firefox the background scripts run as document-context scripts
 * (like a web page), not as a worker, so importScripts is undefined and
 * calling it throws before the listeners below are registered — the whole
 * add-on then looks dead. Listing the file in background.scripts works on
 * every Firefox version.
 */

var DICT = null;
var dictReady = fetch(browser.runtime.getURL("dict.bin"))
  .then(function (r) { return r.arrayBuffer(); })
  .then(function (buf) { DICT = JSON.parse(new TextDecoder().decode(buf)); });

browser.runtime.onMessage.addListener(function (msg) {
  if (!msg || msg.type !== "wordpop-lookup") return;
  return dictReady
    .then(function () { return WordPopLookup.lookup(DICT, {}, msg.text); })
    .catch(function () { return null; });
});