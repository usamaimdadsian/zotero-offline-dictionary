// Test harness: load dict.js + lookup.js in a VM context and probe lookups
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const dir = __dirname;

const ctx = { module: undefined };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir, "..", "shared", "dict.js"), "utf8"), ctx);
const dict = ctx.WORDPOP_DICT;
const lookup = require(path.join(dir, "..", "shared", "lookup.js"));

let fails = 0;
function show(label, r, expect) {
  let status = r ? (r.notFound ? "NOT FOUND" : r.perWord ? "PERWORD(" + r.perWord.map(p => p.word).join(",") + ")" : "OK (" + r.senses.length + " senses)") : "NULL (skipped)";
  let pass = expect === undefined ? true : (expect === "ok" ? (r && !r.notFound) : expect === "null" ? r === null : expect === "nf" ? (r && r.notFound) : true);
  if (!pass) fails++;
  console.log((pass ? "  " : "FAIL ") + label.padEnd(30), status);
}

console.log("dictionary loaded, words:", Object.keys(dict.i).length);

console.log("\n== plurals / morphology ==");
for (const [w, e] of [["dogs","ok"],["cats","ok"],["children","ok"],["men","ok"],["women","ok"],["cities","ok"],
  ["analyses","ok"],["phenomena","ok"],["data","ok"],["criteria","ok"],["hypotheses","ok"],["people","ok"],
  ["feet","ok"],["mice","ok"],["studies","ok"],["boxes","ok"],["dishes","ok"],["buses","ok"],
  ["wolves","ok"],["leaves","ok"],["geese","ok"],["knives","ok"],["wives","ok"],["lives","ok"],
  ["shelves","ok"],["halves","ok"],["calves","ok"],["loaves","ok"],["selves","ok"],["thieves","ok"],
  ["dwarves","ok"],["scarves","ok"],["lice","ok"],["brethren","ok"],["dice","ok"],["oxen","ok"],
  ["happier","ok"],["happiest","ok"],["easier","ok"],["earlier","ok"],["bigger","ok"],["running","ok"],
  ["stopped","ok"],["quickly","ok"],["went","ok"],["saw","ok"],["better","ok"],["worse","ok"],
  ["potatoes","ok"],["heroes","ok"],["tomatoes","ok"],["senses","ok"],["databases","ok"]]) {
  show(w, lookup.lookup(dict, {}, w), e);
}

console.log("\n== phrases: in-dict entries ==");
for (const [w, e] of [["climate change","ok"],["artificial intelligence","ok"],["time series","ok"],
  ["natural language","ok"],["machine learning","ok"]]) { // machine_learning missing -> per-word fallback expected
  show(w, lookup.lookup(dict, {}, w), e);
}

console.log("\n== phrases: per-word fallback ==");
for (const [w, e] of [["the cat","ok"],["machine learning","ok"],["deep learning","ok"],
  ["data science","ok"],["state-owned enterprise","ok"],["socio-economic","ok"],
  ["a theory of everything","ok"],["of the people","ok"]]) {
  show(w, lookup.lookup(dict, {}, w), e);
}

console.log("\n== edge cases ==");
show("single gibberish word", lookup.lookup(dict, {}, "flurblesnort"), "nf");
show("verb of real word", lookup.lookup(dict, {}, "xylophoning"), "ok");
show("long passage (>6 words)", lookup.lookup(dict, {}, "this is a fairly long passage of text here"), "null");
show("empty", lookup.lookup(dict, {}, "   "), "null");
show("ligature: ofﬁce", lookup.lookup(dict, {}, "of\uFB01ce"), "ok");
show("ligature: ﬂood", lookup.lookup(dict, {}, "\uFB02ood"), "ok");
show("punctuated: dogs.", lookup.lookup(dict, {}, "dogs."), "ok");
show("quoted: \u201Ccats\u201D", lookup.lookup(dict, {}, "\u201Ccats\u201D"), "ok");
// custom list check
const custom = { "bbps": "Basic Blocker Programming System" };
show("custom: bbps", lookup.lookup(dict, custom, "bbps"), "ok");

console.log("\n== sample per-word output ==");
const r = lookup.lookup(dict, {}, "machine learning");
console.log(JSON.stringify(r, null, 1).slice(0, 800));

console.log(fails ? "\n" + fails + " FAILURES" : "\nALL PASS");
process.exit(fails ? 1 : 0);