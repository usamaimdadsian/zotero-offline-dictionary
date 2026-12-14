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

function build(target, dirs) {
  const manifest = readJson(path.join(root, dirs[0], "manifest.json"));
  const out = path.join(dist, `wordpop-${target}-${manifest.version}.xpi`);
  const stage = path.join(dist, `stage-${target}`);

  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });

  const files = [];
  for (const dir of dirs) {
    for (const f of fs.readdirSync(path.join(root, dir))) {
      const src = path.join(root, dir, f);
      if (!fs.statSync(src).isFile()) continue;
      fs.copyFileSync(src, path.join(stage, f));
      files.push(f);
    }
  }
  files.sort();

  fs.rmSync(out, { force: true });
  execFileSync("zip", ["-X", "-q", out, ...files], { cwd: stage });
  fs.rmSync(stage, { recursive: true, force: true });

  console.log(`built ${path.relative(root, out)} (${files.length} files): ${files.join(", ")}`);
}

build("zotero", ["zotero", "shared"]);
build("firefox", ["firefox", "shared"]);