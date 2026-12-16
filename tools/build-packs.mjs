// Compile the compendium packs from their JSON sources, or extract them back.
//   npm run packs          packs/_source/<pack>/*.json  →  packs/<pack> (LevelDB, what Foundry loads)
//   npm run packs:extract  packs/<pack>                 →  packs/_source/<pack>/*.json
// Close Foundry (or at least the world) first: it locks the LevelDB files while a world is open.
import { compilePack, extractPack } from "@foundryvtt/foundryvtt-cli";
import { readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const manifest = JSON.parse(readFileSync(join(root, "module.json"), "utf8"));
const extract = process.argv.includes("--extract");
const slug = name => String(name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

for (const pack of manifest.packs ?? []) {
  const src = join(root, "packs/_source", pack.name);
  const dest = join(root, pack.path);
  if (extract) {
    await extractPack(dest, src, { clean: true, transformName: doc => `${doc._key?.startsWith("!folders!") ? "_folder-" : ""}${slug(doc.name)}.json` });
  } else {
    rmSync(dest, { recursive: true, force: true });
    await compilePack(src, dest, { recursive: true });
  }
  const count = extract ? readdirSync(src).length : null;
  console.log(`${extract ? "Extracted" : "Compiled"} ${pack.name}${count === null ? "" : ` (${count} files)`}`);
}
