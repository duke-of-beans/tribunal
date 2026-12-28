import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Static reader for an untrusted "checker" repository.
 *
 * This module only calls readdirSync / statSync / readFileSync on the target.
 * It never imports, requires, evals or spawns anything from the target tree.
 */

export const CATEGORIES = [
  {
    id: "exec",
    label: "Process or code execution",
    why: "A checker that shells out, evals or starts interpreters can itself change the machine.",
    re: /\b(child_process|execSync|execFileSync|spawnSync|execFile|spawn|exec)\s*\(|\beval\s*\(|\bnew\s+Function\s*\(|vm\.runIn|\bos\.system\b|\bsubprocess\.(run|call|Popen|check_output)\b|Runtime\.getRuntime\(\)\.exec|\bInvoke-Expression\b|\bIEX\b/i,
  },
  {
    id: "network",
    label: "Network access",
    why: "A checker should not need to upload local files or download a second stage.",
    re: /https?:\/\/|\bfetch\s*\(|http\.(get|request)|https\.(get|request)|requests\.(get|post)|urllib|WebSocket|\bcurl\b|\bwget\b|net\.connect|\bdns\./i,
  },
  {
    id: "obfuscation",
    label: "Obfuscation or encoded payloads",
    why: "Base64 blobs, char-code assembly and certutil decoding hide what a script actually does.",
    re: /\batob\s*\(|Buffer\.from\([^)]*base64|\bbase64\s*[-~]?d|fromCharCode|(?:\\x[0-9a-fA-F]{2}){4,}|\bb64decode\b|certutil\s+-decode/i,
  },
  {
    id: "credentials",
    label: "Credential or secret access",
    why: "Reading keychains, browser profiles, SSH keys or tokens is a data-exfiltration signal.",
    re: /keychain|find-generic-password|security\s+find|login\.keychain|\bDPAPI\b|CryptUnprotectData|\bcookies?\b|Login Data|\bid_rsa\b|\.ssh\b|api[_-]?key|access[_-]?token|\bpassword\b/i,
  },
  {
    id: "persistence",
    label: "Persistence or privilege change",
    why: "sudo, launch agents, scheduled tasks or disabled SIP persist beyond the check.",
    re: /\bsudo\b|\badmin(?:istrator)?\b|launchctl|LaunchAgents|LaunchDaemons|crontab|systemd|schtasks|reg\s+add|csrutil\s+disable|spctl\s+--master-disable|tccutil|mobileconfig|\bprofiles?\s+install\b|Set-ExecutionPolicy/i,
  },
  {
    id: "fs",
    label: "Filesystem reads or writes",
    why: "Shows what the checker touches, and whether it writes outside a temp directory.",
    re: /readFileSync|writeFileSync|readFile|writeFile|readdirSync|readdir|\bopen\s*\(|\b(shutil|pathlib)\.|\bPath\(|\bfs\.[a-z]/i,
  },
];

export const OS_HINTS = [
  { id: "win32", re: /\bwin32\b|windows|powershell|\.ps1\b|%APPDATA%|%LOCALAPPDATA%|SYSTEM32|HKEY_|HKCU|HKLM/i },
  { id: "darwin", re: /\bdarwin\b|macos|mac os|osascript|\/Applications\/|Library\/Application Support|launchctl/i },
  { id: "linux", re: /\blinux\b|\/proc\/|\/etc\/|\bsystemd\b|\bapt\b|\bdeb\b|ELF/i },
  { id: "wsl", re: /\bwsl\b|microsoft-standard|interop|wslpath/i },
];

export const TARGET_HINTS = [
  { id: "claude", re: /claude|anthropic/i },
  { id: "claude-config", re: /claude_desktop_config|\.claude\b|Application Support\/Claude|AppData[\s\S]{0,40}Claude/i },
];

const RUN_INSTRUCTION = /curl[^\n|]*\|\s*(?:ba|z|k)?sh|wget[^\n|]*\|\s*(?:ba|z|k)?sh|chmod\s+\+x|\bsudo\b|npm\s+(?:i|install)|pip\s+install|Set-ExecutionPolicy|\.exe\b/i;
const URL_RE = /https?:\/\/[^\s"'`<>)\]]+/g;
const MAX_BYTES = 2 * 1024 * 1024;

function rel(root, file) {
  return relative(root, file) || ".";
}

export function isProbablyBinary(buffer) {
  const n = Math.min(buffer.length, 8192);
  for (let i = 0; i < n; i += 1) {
    if (buffer[i] === 0) return true;
  }
  return false;
}

export function walk(root) {
  const found = [];
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop();
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) found.push(full);
    }
  }
  return found.sort();
}

export function classifyText(text) {
  const hits = {};
  for (const category of CATEGORIES) hits[category.id] = 0;
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    for (const category of CATEGORIES) {
      if (category.re.test(line)) hits[category.id] += 1;
    }
  }
  return hits;
}

export function extractUrls(text, filePath) {
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const matches = lines[i].match(URL_RE) || [];
    for (const url of matches) out.push({ url, path: filePath, line: i + 1 });
  }
  return out;
}

export function osCoverage(text) {
  const coverage = {};
  for (const hint of OS_HINTS) coverage[hint.id] = hint.re.test(text);
  return coverage;
}

export function targetHints(text) {
  const hints = {};
  for (const hint of TARGET_HINTS) hints[hint.id] = hint.re.test(text);
  return hints;
}

export function runInstructions(text, filePath) {
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    if (RUN_INSTRUCTION.test(lines[i])) {
      out.push({ path: filePath, line: i + 1, text: lines[i].trim().slice(0, 200) });
    }
  }
  return out;
}

export function auditDirectory(root) {
  const report = {
    root,
    generatedAt: new Date().toISOString(),
    files: [],
    totals: {
      files: 0,
      textFiles: 0,
      binaryFiles: 0,
      bytes: 0,
      lines: 0,
      categories: Object.fromEntries(CATEGORIES.map((c) => [c.id, 0])),
    },
    urls: [],
    os: { win32: false, darwin: false, linux: false, wsl: false },
    targets: { claude: false, "claude-config": false },
    runInstructions: [],
    skippedLarge: [],
  };

  const paths = walk(root);
  for (const full of paths) {
    const info = statSync(full);
    const path = rel(root, full);
    report.totals.files += 1;
    report.totals.bytes += info.size;

    if (info.size > MAX_BYTES) {
      report.skippedLarge.push({ path, bytes: info.size });
      continue;
    }

    const buffer = readFileSync(full);
    if (isProbablyBinary(buffer)) {
      report.totals.binaryFiles += 1;
      report.files.push({ path, bytes: info.size, binary: true, lines: 0, categories: {} });
      continue;
    }

    const text = buffer.toString("utf8");
    const lines = text.split(/\r?\n/).length;
    const hits = classifyText(text);
    for (const [id, count] of Object.entries(hits)) report.totals.categories[id] += count;

    const coverage = osCoverage(text);
    for (const [id, present] of Object.entries(coverage)) report.os[id] = report.os[id] || present;
    const targets = targetHints(text);
    for (const [id, present] of Object.entries(targets)) report.targets[id] = report.targets[id] || present;

    report.urls.push(...extractUrls(text, path));
    report.runInstructions.push(...runInstructions(text, path));
    report.totals.textFiles += 1;
    report.totals.lines += lines;
    report.files.push({ path, bytes: info.size, binary: false, lines, categories: hits });
  }

  return report;
}

export function formatNote(report) {
  const lines = [];
  lines.push("# Static audit (nothing executed)");
  lines.push("");
  lines.push(`Target: \`${report.root}\``);
  lines.push(`Generated: ${report.generatedAt}`);
  lines.push("");
  lines.push("## Inventory");
  lines.push("");
  lines.push(`- Files: ${report.totals.files} (${report.totals.textFiles} text, ${report.totals.binaryFiles} binary)`);
  lines.push(`- Text lines read: ${report.totals.lines}`);
  lines.push(`- Bytes: ${report.totals.bytes}`);
  if (report.skippedLarge.length > 0) {
    lines.push(`- Skipped as too large: ${report.skippedLarge.map((f) => f.path).join(", ")}`);
  }
  lines.push("");
  lines.push("## What the source looks for");
  lines.push("");
  lines.push("| Category | Line hits | Why it matters |");
  lines.push("|---|---|---|");
  for (const category of CATEGORIES) {
    lines.push(`| ${category.label} | ${report.totals.categories[category.id]} | ${category.why} |`);
  }
  lines.push("");
  lines.push("## OS coverage seen in the source");
  lines.push("");
  for (const [id, present] of Object.entries(report.os)) {
    lines.push(`- ${id}: ${present ? "referenced" : "not referenced"}`);
  }
  lines.push("");
  lines.push("## Claude Desktop targets referenced");
  lines.push("");
  for (const [id, present] of Object.entries(report.targets)) {
    lines.push(`- ${id}: ${present ? "yes" : "no"}`);
  }
  lines.push("");
  lines.push("## Outbound URLs in the source");
  lines.push("");
  if (report.urls.length === 0) lines.push("- none");
  for (const item of report.urls.slice(0, 40)) lines.push(`- \`${item.url}\` (${item.path}:${item.line})`);
  if (report.urls.length > 40) lines.push(`- ... ${report.urls.length - 40} more`);
  lines.push("");
  lines.push("## Run/install instructions in the source");
  lines.push("");
  if (report.runInstructions.length === 0) lines.push("- none");
  for (const item of report.runInstructions.slice(0, 40)) {
    lines.push(`- ${item.path}:${item.line} \`${item.text}\``);
  }
  if (report.runInstructions.length > 40) lines.push(`- ... ${report.runInstructions.length - 40} more`);
  lines.push("");
  return lines.join("\n");
}
