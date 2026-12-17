#!/usr/bin/env node
/* Builds distributable .xpi packages for Zotero and Firefox into dist/.
 *
 * Both packages are flat (all files at the archive root), as each ecosystem
 * expects. Requires the `zip` command.
 *
 * Usage: node scripts/build.js
 */
"use strict";

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
fs.mkdirSync(dist, { recursive: true });

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function build(target, dirs, extra) {
  const manifest = readJson(path.join(root, dirs[0], "manifest.json"));
  const out = path.join(dist, `wordpop-${target}-${manifest.version}.xpi`);
  const stage = path.join(dist, `stage-${target}`);

  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });

  // Copy source trees into the stage, recursing into subdirectories (e.g.
  // firefox/icons/) and keeping the relative layout intact.
  const skip = (extra && extra.skip) || [];
  function copyTree(relDir, relOut) {
    for (const f of fs.readdirSync(path.join(root, relDir))) {
      const src = path.join(root, relDir, f);
      const dstRel = relOut ? relOut + "/" + f : f;
      if (fs.statSync(src).isDirectory()) {
        copyTree(relDir + "/" + f, dstRel);
        continue;
      }
      if (skip.includes(f)) continue;
      fs.mkdirSync(path.dirname(path.join(stage, dstRel)), { recursive: true });
      fs.copyFileSync(src, path.join(stage, dstRel));
    }
  }
  for (const dir of dirs) copyTree(dir, "");
  if (extra && extra.generate) extra.generate(stage);

  // Collect what actually ended up in the stage (incl. generated files).
  const files = [];
  function collect(rel) {
    for (const f of fs.readdirSync(path.join(stage, rel))) {
      const r = rel ? rel + "/" + f : f;
      if (fs.statSync(path.join(stage, r)).isDirectory()) collect(r);
      else files.push(r);
    }
  }
  collect("");
  files.sort();

  fs.rmSync(out, { force: true });
  execFileSync("zip", ["-X", "-q", out, ...files], { cwd: stage });
  fs.rmSync(stage, { recursive: true, force: true });

  console.log(`built ${path.relative(root, out)} (${files.length} files): ${files.join(", ")}`);
}

build("zotero", ["zotero", "shared"]);

// Firefox: ship the dictionary as a binary data file instead of a 13 MB
// JS/JSON file — AMO's validator refuses to parse any non-binary file
// larger than 5 MB (MAX_FILE_SIZE_TO_PARSE_MB), but binary files are not
// parsed at all. background.js fetches it, decodes UTF-8, JSON.parses it
// once at startup (same cost as before, done in the shared background page).
build("firefox", ["firefox", "shared"], {
  skip: ["dict.js"],
  generate: (stage) => {
    const src = fs.readFileSync(path.join(root, "shared", "dict.js"), "utf8");
    const json = src.slice(src.indexOf("=") + 1).trim().replace(/;$/, "");
    JSON.parse(json); // sanity check before shipping
    fs.writeFileSync(path.join(stage, "dict.bin"), Buffer.from(json, "utf8"));
  },
});