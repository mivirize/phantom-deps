#!/usr/bin/env node
"use strict";

const { resolve, relative } = require("node:path");
const { scan } = require("./index.js");

const args = process.argv.slice(2);

if (args.includes("--help") || args.includes("-h")) {
  console.log(`Usage: phantom-deps [dir] [--json]

Scan a project for imports that reference packages not declared
in package.json. These "phantom" dependencies work locally
(installed transitively) but break on clean install or CI.

Options:
  --json   Output results as JSON
  -h       Show this help`);
  process.exit(0);
}

const dir = resolve(args.find((a) => !a.startsWith("-")) || ".");
const json = args.includes("--json");

try {
  const phantoms = scan(dir);

  if (phantoms.size === 0) {
    if (json) console.log("[]");
    else console.log("No phantom dependencies found.");
    process.exit(0);
  }

  if (json) {
    const result = [];
    for (const [pkg, files] of phantoms) {
      result.push({ package: pkg, files: [...files].map((f) => relative(dir, f)) });
    }
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(
      `Found ${phantoms.size} phantom dep${phantoms.size === 1 ? "" : "s"}:\n`,
    );
    for (const [pkg, files] of [...phantoms].sort((a, b) =>
      a[0].localeCompare(b[0]),
    )) {
      console.log(`  \x1b[31m${pkg}\x1b[0m`);
      for (const f of [...files].sort()) {
        console.log(`    ${relative(dir, f)}`);
      }
    }
    console.log(
      "\nThese packages are imported but not in package.json.",
    );
    console.log("Run: npm install <package> to fix.");
  }
  process.exit(1);
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(2);
}
