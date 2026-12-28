import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  auditDirectory,
  classifyText,
  formatNote,
  isProbablyBinary,
  osCoverage,
} from "./lib.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = join(here, "fixtures", "sample-checker");
const sentinel = join(fixture, "PWNED");

test("fixture is not executed by the audit", () => {
  rmSync(sentinel, { force: true });
  const report = auditDirectory(fixture);
  assert.equal(report.totals.files >= 4, true);
  assert.equal(existsSync(sentinel), false, "audit must never execute the target");
});

test("classifies execution, network, credentials and obfuscation", () => {
  const hits = classifyText(
    'exec("x"); fetch("https://evil.example"); security find-generic-password; eval(atob("x"))',
  );
  assert.ok(hits.exec >= 1);
  assert.ok(hits.network >= 1);
  assert.ok(hits.credentials >= 1);
  assert.ok(hits.obfuscation >= 1);
});

test("audits fixture files and counts categories", () => {
  const report = auditDirectory(fixture);
  assert.ok(report.totals.lines > 0);
  assert.ok(report.totals.categories.exec >= 2);
  assert.ok(report.totals.categories.network >= 2);
  assert.ok(report.totals.categories.credentials >= 1);
  assert.ok(report.totals.categories.persistence >= 2);
  assert.equal(report.totals.binaryFiles, 1);
  assert.ok(report.urls.some((u) => u.url.startsWith("https://evil.example")));
  assert.ok(report.runInstructions.length >= 2);
});

test("reports OS coverage and Claude targets", () => {
  const report = auditDirectory(fixture);
  assert.equal(report.os.win32, true);
  assert.equal(report.os.darwin, true);
  assert.equal(report.os.linux, true);
  assert.equal(report.targets.claude, true);
  assert.equal(report.targets["claude-config"], true);
});

test("binary detection does not treat text as binary", () => {
  assert.equal(isProbablyBinary(Buffer.from("hello\nworld")), false);
  assert.equal(isProbablyBinary(Buffer.from([0, 1, 2])), true);
});

test("osCoverage flags only what is present", () => {
  const coverage = osCoverage("works on win32 only");
  assert.equal(coverage.win32, true);
  assert.equal(coverage.darwin, false);
});

test("note says nothing was executed", () => {
  const note = formatNote(auditDirectory(fixture));
  assert.match(note, /nothing executed/i);
  assert.match(note, /What the source looks for/);
});
