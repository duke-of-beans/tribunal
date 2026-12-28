#!/usr/bin/env node
import { writeFileSync, statSync } from "node:fs";
import { auditDirectory, formatNote } from "./lib.mjs";

function usage() {
  process.stderr.write(
    "Usage: node audit.mjs <checker-dir> [--json] [--out <file>]\n" +
      "Reads the target statically. Never executes, imports or installs it.\n",
  );
}

const args = process.argv.slice(2);
const root = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--out");
const json = args.includes("--json");
const outIndex = args.indexOf("--out");
const outFile = outIndex >= 0 ? args[outIndex + 1] : null;

if (!root) {
  usage();
  process.exit(2);
}

let info;
try {
  info = statSync(root);
} catch {
  process.stderr.write(`Not found: ${root}\n`);
  process.exit(1);
}
if (!info.isDirectory()) {
  process.stderr.write(`Not a directory: ${root}\n`);
  process.exit(1);
}

const report = auditDirectory(root);
const output = json ? `${JSON.stringify(report, null, 2)}\n` : formatNote(report);

if (outFile) {
  writeFileSync(outFile, output);
  process.stderr.write(`Wrote ${outFile}\n`);
} else {
  process.stdout.write(output);
}
