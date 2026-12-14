#!/usr/bin/env node
/* Renders README screenshots of the Firefox popup using the real popup.css
 * and real dictionary data (via shared/lookup.js).
 *
 * Requires: headless Chromium (`chromium`) on PATH.
 * Output:   docs/images/*.png
 *
 * Usage: node scripts/make-screenshots.js
 */
"use strict";

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const images = path.join(root, "docs", "images");
fs.mkdirSync(images, { recursive: true });

// Load the real dictionary + lookup into this process.
const ctx = { module: undefined };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, "shared", "dict.js"), "utf8"), ctx);
const dict = ctx.WORDPOP_DICT;
const lookup = require(path.join(root, "shared", "lookup.js")).lookup;

// ---- Popup markup, mirroring firefox/content.js rendering ----
const POS = { n: "noun", v: "verb", a: "adjective", s: "adjective", r: "adverb" };

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function renderWord(res) {
  let html = `<div class="wordpop-word">${esc(res.word)}</div>`;
  if (res.notFound) {
    html += `<div class="wordpop-missing">Not in the dictionary.</div>
      <a class="wordpop-link" href="#">Look up on Wiktionary</a>`;
  } else if (res.perWord) {
    res.perWord.forEach((pw) => {
      html += `<div class="wordpop-subword">${esc(pw.word)}</div><ol class="wordpop-senses">`;
      pw.senses.forEach((s) => {
        html += `<li>${esc(s[1])}${s[2] ? `<div class="wordpop-example">\u201C${esc(s[2])}\u201D</div>` : ""}</li>`;
      });
      html += "</ol>";
    });
  } else {
    const groups = {}, order = [];
    res.senses.forEach((s) => {
      const p = POS[s[0]] || s[0];
      if (!groups[p]) { groups[p] = []; order.push(p); }
      groups[p].push(s);
    });
    order.forEach((p) => {
      html += `<div class="wordpop-pos">${esc(p)}</div><ol class="wordpop-senses">`;
      groups[p].slice(0, 5).forEach((s) => {
        html += `<li>${esc(s[1])}${s[2] ? `<div class="wordpop-example">\u201C${esc(s[2])}\u201D</div>` : ""}</li>`;
      });
      html += "</ol>";
    });
  }
  html += `<div class="wordpop-foot"><a href="#">\u2615 WordPop is free. Fuel a PhD with co-op coffee</a></div>`;
  return html;
}

// A fake article backdrop so the popup has context. The selected word is
// highlighted inline; each demo word gets fitting surrounding text.
function articleHtml(word) {
  const w = word.replace(/\b\w/g, (c) => c.toUpperCase());
  const lead = /^wolves?$/i.test(word)
    ? "As cities expand, the boundaries between human settlements and natural\n    habitats grow increasingly blurred. Predators such as"
    : "As cities expand, the boundaries between human settlements and natural\n    habitats grow increasingly blurred. Debates about";
  const tail = /^wolves?$/i.test(word)
    ? "have adapted remarkably well to peri-urban landscapes, demonstrating\n    flexible foraging behavior that allows them to exploit both wild prey and\n    anthropogenic food sources. Understanding these adaptations is essential for\n    coexistence strategies in rapidly urbanizing regions, where conflicts between\n    wildlife and residents are likely to intensify in the coming decades."
    : "adaptation dominates urban planning conferences, yet the empirical evidence\n    for local-scale environmental change is often overlooked in favor of global\n    aggregates. Understanding these dynamics is essential for coexistence\n    strategies in rapidly urbanizing regions, where the effects are likely to\n    intensify in the coming decades.";
  return `
  <div class="page">
    <h1>Urban Wildlife Ecology</h1>
    <p class="meta">Journal of Applied Ecology &middot; 2024</p>
    <p>${lead}
    <span class="sel">${esc(w)}</span> ${tail}</p>
    <p>The study analyzed camera-trap data collected over three years across
    twelve metropolitan areas&hellip;</p>
  </div>`;
}

const CSS = fs.readFileSync(path.join(root, "firefox", "popup.css"), "utf8");

// Extract the dark-mode rules so the dark screenshot can force them
// (headless Chromium always reports prefers-color-scheme: light).
function extractDarkRules(css) {
  const marker = "@media (prefers-color-scheme: dark) {";
  const start = css.indexOf(marker);
  if (start < 0) return "";
  let i = start + marker.length, depth = 1;
  while (i < css.length && depth > 0) {
    if (css[i] === "{") depth++;
    else if (css[i] === "}") depth--;
    i++;
  }
  return css.slice(start + marker.length, i - 1);
}
const darkRules = extractDarkRules(CSS);

function demoHtml(word, dark) {
  const res = lookup(dict, {}, word);
  const popup = `<div class="wordpop-popup">${renderWord(res)}</div>`;
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
  body { margin: 0; font-family: Georgia, serif; background: ${dark ? "#1e1e1e" : "#fff"}; color: ${dark ? "#ddd" : "#222"}; }
  .page { max-width: 640px; margin: 40px auto; padding: 0 24px; }
  h1 { font-size: 26px; margin-bottom: 2px; }
  .meta { color: ${dark ? "#999" : "#767676"}; font-size: 13px; margin-top: 0; }
  p { line-height: 1.65; font-size: 16px; }
  .sel { background: ${dark ? "#3949ab66" : "#cfe0fc"}; border-radius: 2px; }
${CSS}
${dark ? darkRules : ""}
/* Demo-only: show the full popup (no internal scrolling) so the footer is visible. */
.wordpop-popup { max-height: none; }
</style></head>
<body>
${articleHtml(word)}
${popup}
<script>
  // Position the popup under the highlighted word (mirrors content.js).
  const sel = document.querySelector(".sel");
  const popup = document.querySelector(".wordpop-popup");
  const r = sel.getBoundingClientRect();
  popup.style.left = Math.round(r.left + r.width / 2 - popup.offsetWidth / 2) + "px";
  popup.style.top = Math.round(r.bottom + 8) + "px";
</script>
</body></html>`;
}

const shots = [
  { file: "firefox-popup-light.png", word: "wolves", dark: false, w: 720, h: 700 },
  { file: "firefox-popup-dark.png", word: "wolves", dark: true, w: 720, h: 700 },
  { file: "firefox-popup-phrase.png", word: "climate change", dark: false, w: 720, h: 560 },
];

for (const s of shots) {
  const htmlPath = path.join(images, s.file.replace(/\.png$/, ".html"));
  fs.writeFileSync(htmlPath, demoHtml(s.word, s.dark));
  execFileSync("chromium", [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
    `--window-size=${s.w},${s.h}`,
    `--screenshot=${path.join(images, s.file)}`,
    "file://" + htmlPath,
  ], { stdio: "ignore" });
  fs.rmSync(htmlPath);
  console.log(`wrote docs/images/${s.file} (lookup: "${s.word}")`);
}