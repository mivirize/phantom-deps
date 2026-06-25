#!/usr/bin/env node
"use strict";

const { readFileSync, readdirSync } = require("node:fs");
const { join, extname } = require("node:path");

const BUILTINS = new Set([
  "assert", "assert/strict", "async_hooks", "buffer", "child_process",
  "cluster", "console", "constants", "crypto", "dgram",
  "diagnostics_channel", "dns", "domain", "events", "fs", "http",
  "http2", "https", "inspector", "module", "net", "os", "path",
  "perf_hooks", "process", "punycode", "querystring", "readline",
  "repl", "stream", "string_decoder", "sys", "test", "timers", "tls",
  "trace_events", "tty", "url", "util", "v8", "vm", "wasi",
  "worker_threads", "zlib",
]);

const SOURCE_EXTS = new Set([
  ".js", ".ts", ".jsx", ".tsx", ".mjs", ".cjs", ".mts", ".cts",
]);

const IMPORT_RE =
  /(?:import\s+(?:[\s\S]*?\s+from\s+)?|require\s*\(\s*|import\s*\(\s*)['"]([^'"]+)['"]/g;

const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", "coverage", ".turbo",
]);

function getDeclaredDeps(pkgPath) {
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  const names = new Set();
  for (const field of [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
  ]) {
    if (pkg[field]) {
      for (const name of Object.keys(pkg[field])) names.add(name);
    }
  }
  return names;
}

function extractPackageName(specifier) {
  if (
    specifier.startsWith(".") ||
    specifier.startsWith("/") ||
    specifier.includes("://")
  ) {
    return null;
  }
  if (specifier.startsWith("node:")) return null;
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null;
  }
  return specifier.split("/")[0];
}

function walkFiles(dir) {
  const files = [];
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (SOURCE_EXTS.has(extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

function scan(rootDir) {
  const pkgPath = join(rootDir, "package.json");
  const declared = getDeclaredDeps(pkgPath);
  const phantoms = new Map();

  for (const file of walkFiles(rootDir)) {
    const content = readFileSync(file, "utf8");
    let match;
    IMPORT_RE.lastIndex = 0;
    while ((match = IMPORT_RE.exec(content)) !== null) {
      const pkg = extractPackageName(match[1]);
      if (!pkg || BUILTINS.has(pkg) || declared.has(pkg)) continue;
      if (!phantoms.has(pkg)) phantoms.set(pkg, new Set());
      phantoms.get(pkg).add(file);
    }
  }

  return phantoms;
}

module.exports = { scan, getDeclaredDeps, extractPackageName, walkFiles, BUILTINS };
