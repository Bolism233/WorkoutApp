// Runs on `npm ci` / `npm install`: points git at the committed hooks in .githooks/.
import { execFileSync } from "node:child_process";
try {
  execFileSync("git", ["config", "core.hooksPath", ".githooks"], { stdio: "ignore" });
} catch {
  // not a git checkout (or git missing): nothing to install
}
