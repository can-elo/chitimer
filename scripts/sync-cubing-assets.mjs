import fs from "node:fs";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const cubingLibDir = path.join(rootDir, "node_modules", "cubing", "dist", "lib", "cubing");
const randomUintFile = path.join(
  rootDir,
  "node_modules",
  "random-uint-below",
  "dist",
  "esm",
  "index.js"
);
const outDir = path.join(rootDir, "public", "vendor", "cubing");
const outScrambleDir = path.join(outDir, "scramble");
const outChunksDir = path.join(outDir, "chunks");

if (!fs.existsSync(cubingLibDir) || !fs.existsSync(randomUintFile)) {
  console.warn("[sync-cubing-assets] cubing dependencies not found; skipping.");
  process.exit(0);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outScrambleDir, { recursive: true });
fs.mkdirSync(outChunksDir, { recursive: true });

// Copy cubing/scramble entry
fs.copyFileSync(
  path.join(cubingLibDir, "scramble", "index.js"),
  path.join(outScrambleDir, "index.js")
);

// Copy random-uint-below runtime alongside chunks
fs.copyFileSync(randomUintFile, path.join(outChunksDir, "random-uint-below.js"));

// Copy all scramble/search/puzzle chunks (excluding twisty-dynamic-3d which bundles Three.js via Next)
const sourceChunksDir = path.join(cubingLibDir, "chunks");
const entries = fs.readdirSync(sourceChunksDir);

for (const file of entries) {
  if (!file.endsWith(".js") || file.startsWith("twisty-")) {
    continue;
  }
  const srcPath = path.join(sourceChunksDir, file);
  const destPath = path.join(outChunksDir, file);
  const content = fs.readFileSync(srcPath, "utf8");
  const rewritten = content.replaceAll(
    'from "random-uint-below"',
    'from "./random-uint-below.js"'
  );
  fs.writeFileSync(destPath, rewritten, "utf8");
}

console.log(
  `[sync-cubing-assets] Synced cubing scramble worker modules to public/vendor/cubing`
);
