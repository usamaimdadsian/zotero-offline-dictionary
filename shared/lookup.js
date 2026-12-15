/* Word lookup with WordNet-style morphology. Shared by plugin and tests. */
var WordPopLookup = (function () {
  var MAX_WORDS = 6;        // selections with more words than this are ignored
  var MAX_PER_WORD = 3;     // max words defined in the multi-word fallback
  var SENSES_PER_WORD = 2;  // senses shown per word in the multi-word fallback

  var RULES = {
    n: [["ses","s"],["xes","x"],["zes","z"],["ches","ch"],["shes","sh"],["men","man"],
        ["ves","f"],["ves","fe"],["ies","y"],["s",""]],
    v: [["ies","y"],["ied","y"],["es","e"],["es",""],["ed","e"],["ed",""],["ing","e"],["ing",""],["s",""]],
    a: [["ier","y"],["iest","y"],["er",""],["est",""],["er","e"],["est","e"]],
    r: [["ly",""],["ily","y"]]
  };
  var IRREG = {children:"child",men:"man",women:"woman",people:"person",feet:"foot",teeth:"tooth",mice:"mouse",
    geese:"goose",oxen:"ox",lice:"louse",brethren:"brother",dice:"die",bacteria:"bacterium",
    was:"be",were:"be",is:"be",been:"be",went:"go",gone:"go",did:"do",done:"do",had:"have",has:"have",made:"make",
    took:"take",taken:"take",gave:"give",given:"give",saw:"see",seen:"see",thought:"think",brought:"bring",
    bought:"buy",sought:"seek",taught:"teach",fought:"fight",held:"hold",left:"leave",lost:"lose",led:"lead",
    ran:"run",began:"begin",begun:"begin",wrote:"write",written:"write",spoke:"speak",spoken:"speak",
    told:"tell",bled:"bleed",fled:"flee",threw:"throw",grew:"grow",flew:"fly",blew:"blow",stood:"stand",
    drank:"drink",rang:"ring",swam:"swim",woke:"wake",shone:"shine",arose:"arise",sank:"sink",stank:"stink",
    hid:"hide",froze:"freeze",chose:"choose",slept:"sleep",met:"meet",slid:"slide",sped:"speed",spun:"spin",
    swung:"swing",knelt:"kneel",learnt:"learn",dreamt:"dream",spilt:"spill",leapt:"leap",wore:"wear",
    swore:"swear",flown:"fly",swum:"swim",stolen:"steal",ridden:"ride",eaten:"eat",gotten:"get",
    overtaken:"overtake",undertaken:"undertake",withheld:"withhold",beheld:"behold",sprung:"spring",
    stunk:"stink",shrunk:"shrink",shrank:"shrink",swollen:"swell",borne:"bear",
    media:"medium",curricula:"curriculum",alumni:"alumnus",nuclei:"nucleus",foci:"focus",
    radii:"radius",stimuli:"stimulus",spectra:"spectrum",strata:"stratum",genera:"genus",
    corpora:"corpus",phyla:"phylum",larvae:"larva",vertebrae:"vertebra",antennae:"antenna",
    ova:"ovum",algae:"alga",bacilli:"bacillus",indices:"index",stigmata:"stigma",
    neuroses:"neurosis",psychoses:"psychosis",diagnoses:"diagnosis",prognoses:"prognosis",
    symposia:"symposium",millennia:"millennium",
    better:"good",best:"good",worse:"bad",worst:"bad",phenomena:"phenomenon",criteria:"criterion",
    analyses:"analysis",theses:"thesis",hypotheses:"hypothesis",crises:"crisis",data:"datum"};
  var STOP = {the:1,a:1,an:1,of:1,in:1,on:1,at:1,to:1,for:1,from:1,by:1,with:1,and:1,or:1,but:1,
    is:1,are:1,was:1,were:1,be:1,been:1,being:1,it:1,its:1,this:1,that:1,these:1,those:1,as:1};
  // WordNet omits modal auxiliaries. Built-in definitions: "fill" is used when
  // the word is missing from the dictionary entirely; "prepend" adds a modal
  // sense ahead of WordNet's noun senses for may/might/must. User custom words
  // still take precedence over everything here.
  var BUILTIN = {
    shall:  { mode: "fill", def: "modal verb — expresses future, obligation, or necessity (formal); in questions, makes offers or suggestions" },
    should: { mode: "fill", def: "modal verb — expresses duty, correctness, or advisability; past tense of shall" },
    would:  { mode: "fill", def: "modal verb — expresses the conditional, past habit, or polite offers and requests; past tense of will" },
    could:  { mode: "fill", def: "modal verb — past tense of can; expresses ability, possibility, or polite requests" },
    ought:  { mode: "fill", def: "modal verb — expresses duty or correctness; usually followed by to (you ought to go)" },
    may:    { mode: "prepend", def: "modal verb — expresses permission or possibility" },
    might:  { mode: "prepend", def: "modal verb — expresses possibility; past tense of may" },
    must:   { mode: "prepend", def: "modal verb — expresses necessity or strong obligation" }
  };

  function clean(s) {
    s = String(s || "").replace(/[\u00AD\u200B]/g, "")       // soft hyphens, zero-width spaces
      .replace(/\u00A0/g, " ")                                // non-breaking spaces
      .replace(/\uFB00/g, "ff").replace(/\uFB01/g, "fi").replace(/\uFB02/g, "fl")
      .replace(/\uFB03/g, "ffi").replace(/\uFB04/g, "ffl")
      .replace(/\uFB05/g, "st").replace(/\uFB06/g, "st")     // typographic ligatures
      .replace(/([A-Za-z])-\s*\n\s*([a-z])/g, "$1$2")        // line-break hyphens
      .replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim()
      .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");     // strip edge punctuation (unicode-aware: café keeps its é)
    return s.toLowerCase().replace(/'s$/, "");
  }
  function ruleCands(w, out) {
    for (var p in RULES) RULES[p].forEach(function (r) {
      if (w.length > r[0].length + 1 && w.slice(-r[0].length) === r[0]) {
        var base = w.slice(0, -r[0].length) + r[1];
        out.push(base);
        // doubled consonant: stopped -> stopp -> stop
        if (/(ed|ing|er|est)$/.test(r[0]) && r[1] === "" && /([bdfgklmnprtz])\1$/.test(base)) out.push(base.slice(0, -1));
      }
    });
  }
  function candidates(w) {
    var out = [w], k = w.replace(/ /g, "_");
    if (k !== w) out.unshift(k);
    if (IRREG[w]) out.push(IRREG[w]);
    ruleCands(w, out);
    if (w.indexOf("-") > -1) out.push(w.replace(/-/g, ""), w.replace(/-/g, "_"));
    // British -> American spellings
    if (/our/.test(w)) out.push(w.replace(/our/g, "or"));
    if (/is(e|ed|es|ing|ation)$/.test(w)) out.push(w.replace(/is(e|ed|es|ing|ation)$/, "iz$1"));
    // diacritics / ligatures: café→cafe, naïve→naive, résumé→resume, æsthetic→aesthetic
    if (/[^\x20-\x7E]/.test(w)) {
      var folded = w.replace(/\u00E6/g, "ae").replace(/\u0153/g, "oe");
      if (folded.normalize) folded = folded.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (folded !== w) { out.push(folded); ruleCands(folded, out); }
    }
    return out;
  }
  // Look one word (or phrase-as-entry) up in custom list + dictionary, with morphology.
  function lookupSingle(dict, custom, w) {
    var cands = candidates(w), seen = {};
    for (var c = 0; c < cands.length; c++) {
      var k = cands[c];
      if (seen[k]) continue; seen[k] = 1;
      var key = k.replace(/_/g, " ");
      if (custom && custom[key]) return { word: key, custom: custom[key], senses: [] };
      var ids = dict.i[k];
      if (ids && ids.length) {
        var senses = [], s = {};
        ids.forEach(function (i) { if (!s[i]) { s[i] = 1; senses.push(dict.g[i]); } });
        if (c === 0 && BUILTIN[w] && BUILTIN[w].mode === "prepend") senses.unshift(["v", BUILTIN[w].def, ""]);
        return { word: key, senses: senses };
      }
    }
    if (BUILTIN[w] && BUILTIN[w].mode === "fill") return { word: w, senses: [["v", BUILTIN[w].def, ""]] };
    return null;
  }
  // Multi-word fallback: define the individual content words of a phrase.
  function perWord(dict, custom, w) {
    var words = w.split(" ");
    var content = words.filter(function (x) { return !STOP[x]; });
    if (!content.length) content = words;
    var out = [], seen = {};
    for (var i = 0; i < content.length && out.length < MAX_PER_WORD; i++) {
      var r = lookupSingle(dict, custom, content[i]);
      if (r && !r.notFound && !seen[r.word]) {
        seen[r.word] = 1;
        out.push({ word: r.word, senses: r.senses.slice(0, SENSES_PER_WORD) });
      }
    }
    return out.length ? out : null;
  }
  function lookup(dict, custom, text) {
    var w = clean(text);
    if (!w || w.split(" ").length > MAX_WORDS) return null;
    var res = lookupSingle(dict, custom, w);
    if (res) return res;
    if (w.indexOf(" ") > -1) {
      var per = perWord(dict, custom, w);
      if (per) return { word: w, perWord: per, senses: [] };
    }
    return { word: w, senses: [], notFound: true };
  }
  return { lookup: lookup, clean: clean };
})();
if (typeof module !== "undefined") module.exports = WordPopLookup;