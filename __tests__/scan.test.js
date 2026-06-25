"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { mkdirSync, writeFileSync, rmSync } = require("node:fs");
const { scan, extractPackageName } = require("../src/index.js");

const TMP = join(__dirname, ".tmp");

function setup(deps, files) {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  writeFileSync(
    join(TMP, "package.json"),
    JSON.stringify({ dependencies: deps }),
  );
  for (const [name, content] of Object.entries(files)) {
    const full = join(TMP, name);
    mkdirSync(join(full, ".."), { recursive: true });
    writeFileSync(full, content);
  }
}

function teardown() {
  rmSync(TMP, { recursive: true, force: true });
}

describe("extractPackageName", () => {
  it("returns null for relative imports", () => {
    assert.equal(extractPackageName("./foo"), null);
    assert.equal(extractPackageName("../bar"), null);
  });

  it("returns null for node: builtins", () => {
    assert.equal(extractPackageName("node:fs"), null);
    assert.equal(extractPackageName("node:path"), null);
  });

  it("extracts plain package name", () => {
    assert.equal(extractPackageName("lodash"), "lodash");
    assert.equal(extractPackageName("lodash/map"), "lodash");
  });

  it("extracts scoped package name", () => {
    assert.equal(extractPackageName("@org/pkg"), "@org/pkg");
    assert.equal(extractPackageName("@org/pkg/sub"), "@org/pkg");
  });

  it("returns null for absolute paths", () => {
    assert.equal(extractPackageName("/absolute/path"), null);
  });
});

describe("scan", () => {
  it("finds phantom deps from ESM imports", () => {
    setup({ react: "^18.0.0" }, {
      "app.ts": `import express from "express";\nimport React from "react";`,
    });
    const result = scan(TMP);
    assert.equal(result.size, 1);
    assert.ok(result.has("express"));
    assert.ok(!result.has("react"));
    teardown();
  });

  it("finds phantom deps from require calls", () => {
    setup({ lodash: "^4.0.0" }, {
      "index.js": `const chalk = require("chalk");\nconst _ = require("lodash");`,
    });
    const result = scan(TMP);
    assert.equal(result.size, 1);
    assert.ok(result.has("chalk"));
    teardown();
  });

  it("ignores Node builtins", () => {
    setup({}, {
      "index.js": `import fs from "fs";\nimport path from "node:path";`,
    });
    const result = scan(TMP);
    assert.equal(result.size, 0);
    teardown();
  });

  it("handles scoped packages", () => {
    setup({}, {
      "index.ts": `import { thing } from "@scope/lib/sub";`,
    });
    const result = scan(TMP);
    assert.equal(result.size, 1);
    assert.ok(result.has("@scope/lib"));
    teardown();
  });

  it("reports no phantoms when all deps declared", () => {
    setup({ express: "^4.0.0", chalk: "^5.0.0" }, {
      "index.js": `import express from "express";\nconst chalk = require("chalk");`,
    });
    const result = scan(TMP);
    assert.equal(result.size, 0);
    teardown();
  });

  it("checks devDependencies too", () => {
    setup({}, {
      "index.js": `import vitest from "vitest";`,
    });
    // vitest not in deps → phantom
    const result = scan(TMP);
    assert.equal(result.size, 1);

    // now declare as devDep
    writeFileSync(
      join(TMP, "package.json"),
      JSON.stringify({ devDependencies: { vitest: "^1.0.0" } }),
    );
    const result2 = scan(TMP);
    assert.equal(result2.size, 0);
    teardown();
  });

  it("tracks which files import each phantom", () => {
    setup({}, {
      "a.js": `import x from "phantom-pkg";`,
      "b.ts": `require("phantom-pkg");`,
    });
    const result = scan(TMP);
    assert.equal(result.get("phantom-pkg").size, 2);
    teardown();
  });

  it("handles dynamic imports", () => {
    setup({}, {
      "index.js": `const m = await import("dynamic-pkg");`,
    });
    const result = scan(TMP);
    assert.ok(result.has("dynamic-pkg"));
    teardown();
  });
});
