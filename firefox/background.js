/* WordPop Dictionary (Modified) — Firefox background page.
 *
 * The dictionary (~13 MB, ~147,000 words) is loaded once into this
 * persistent background page and shared by all tabs. Content scripts ask
 * for lookups via runtime messaging, so the data is never parsed or kept
 * in individual tabs.
 */

importScripts("dict.js", "lookup.js");

browser.runtime.onMessage.addListener(function (msg) {
  if (!msg || msg.type !== "wordpop-lookup") return;
  try {
    return WordPopLookup.lookup(WORDPOP_DICT, {}, msg.text);
  } catch (e) {
    return null;
  }
});