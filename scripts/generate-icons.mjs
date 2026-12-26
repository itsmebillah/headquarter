// Regenerates every Headquarter app icon (Android mipmap, Windows ico,
// macOS icns, iOS, Store logos, public logo, extension icons) from the
// approved AI HeadQ icon stored base64 in headq-icons.json.
// Binary icons cannot be pushed through the text-only GitHub connector,
// so the build materializes them here before bundling.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "scripts/headq-icons.json"), "utf8"));
let written = 0;
for (const [rel, b64] of Object.entries(manifest)) {
  const dest = join(root, rel);
  const buf = Buffer.from(b64, "base64");
  if (existsSync(dest) && readFileSync(dest).equals(buf)) continue;
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
  written++;
}
console.log(`headq icons: ${written} written, ${Object.keys(manifest).length} total`);
