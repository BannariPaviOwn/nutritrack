/**
 * Windows Smart App Control can block @next/swc-win32-x64-msvc.
 * Next then falls back to WASM under node_modules/next/wasm — but a failed
 * download can leave an empty folder that blocks retries. Copy the installed
 * package there after every install.
 */
const fs = require("fs");
const path = require("path");

const src = path.join(__dirname, "..", "node_modules", "@next", "swc-wasm-nodejs");
const dest = path.join(
  __dirname,
  "..",
  "node_modules",
  "next",
  "wasm",
  "@next",
  "swc-wasm-nodejs",
);

if (!fs.existsSync(src)) {
  console.warn("[copy-swc-wasm] @next/swc-wasm-nodejs not installed; skip");
  process.exit(0);
}

fs.mkdirSync(dest, { recursive: true });
for (const name of fs.readdirSync(src)) {
  fs.copyFileSync(path.join(src, name), path.join(dest, name));
}
console.log("[copy-swc-wasm] synced WASM SWC fallback for Next.js");
