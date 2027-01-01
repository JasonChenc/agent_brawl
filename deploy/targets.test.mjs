import assert from "node:assert/strict";
import { targets } from "./targets.mjs";
assert.deepEqual(targets(["admin.tsx", "admin.css"]), ["admin"]);
assert.deepEqual(targets(["main.tsx", "style.css", "assets/test.webp"]), [
  "game",
]);
assert.deepEqual(targets(["atlasWorker.ts"]), ["worker"]);
assert.deepEqual(targets(["server.ts"]), ["api", "worker"]);
assert.deepEqual(targets(["engine.ts"]), ["game", "admin", "api", "worker"]);
assert.deepEqual(targets(["BattleLab.tsx"]), ["admin"]);
assert.deepEqual(targets(["career.ts"]), ["game", "admin", "api", "worker"]);
assert.deepEqual(targets(["docs/admin-setup.md"]), []);
assert.deepEqual(targets(["deleted.ts"]), ["game", "admin", "api", "worker"]);
console.log("Service selection checks passed");
