# phantom-deps

[![npm version](https://img.shields.io/npm/v/phantom-deps)](https://www.npmjs.com/package/phantom-deps)
[![license](https://img.shields.io/npm/l/phantom-deps)](./LICENSE)
[![node](https://img.shields.io/node/v/phantom-deps)](https://nodejs.org)

Find imports referencing packages **not declared** in your `package.json`.

These "phantom" dependencies work locally (installed as transitive deps) but **break on clean install or CI**. This is the complement to [unused-deps](https://github.com/mivirize/unused-deps).

## Install

```bash
npm install -g phantom-deps
# or run directly
npx phantom-deps
```

## Usage

```bash
# Scan current directory
phantom-deps

# Scan a specific project
phantom-deps ./my-app

# JSON output (for CI / scripting)
phantom-deps --json
```

### Example output

```
Found 3 phantom deps:

  chalk
    src/logger.ts
  dotenv
    src/config.ts
    src/server.ts
  zod
    src/schema.ts

These packages are imported but not in package.json.
Run: npm install <package> to fix.
```

### CI integration

`phantom-deps` exits with code **1** when phantoms are found, making it easy to add to CI:

```yaml
# GitHub Actions
- run: npx phantom-deps
```

## What it checks

- `import ... from "pkg"` (ESM static)
- `require("pkg")` (CJS)
- `import("pkg")` (dynamic)
- Scoped packages (`@org/pkg`)
- Skips Node builtins, relative imports, and `node:` prefixed imports
- Checks all of: `dependencies`, `devDependencies`, `peerDependencies`, `optionalDependencies`

## Why

> "Works on my machine" is the #1 onboarding blocker.

A package installed transitively by another dependency will resolve locally but fail on:
- Fresh `npm install` / `pnpm install` without the transitive parent
- Docker builds with clean `node_modules`
- CI runners without cache
- A teammate cloning the repo for the first time

## Zero dependencies

`phantom-deps` uses only Node.js built-in modules. No install overhead.

## License

MIT
