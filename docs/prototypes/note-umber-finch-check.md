# Note: LayoutXML/Umber-Finch-check

- Date: 2026-12-28
- Order: wo-20261228-fbaae24b
- Dispatch: claude-1798494216947-skrt3n

## Bottom line

**The underlying claim is unverified.** Three Hacker News items are not primary
evidence that an Anthropic engineer put a trojan in Claude Desktop, and the
linked checker is not evidence either. Treat the claim as an allegation of
unknown provenance until Anthropic or a reproducible installer diff says
otherwise.

**The checker's source was not obtained in this run.** The sandbox has no
outbound network, and no copy of `LayoutXML/Umber-Finch-check` exists in the
worktree (0 of the 4 tracked files reference it). Nothing was executed. So this
note cannot honestly list that repo's actual signatures or its real OS coverage;
any such list would be invention.

## What can be said without the source

- A repository named `Umber-Finch-check` has not been validated as the work of
  Anthropic, of a security researcher, or of anyone with access to Claude
  Desktop internals.
- A checker is not proof of the thing it claims to check. Its own install and
  run instructions are part of its attack surface.
- The OS question (Windows or WSL) cannot be answered from the name. WSL is
  Linux userland on a Windows host: a Linux-only checker cannot see the Windows
  Claude Desktop install unless it deliberately reads `/mnt/c/Users/...`, and a
  Windows-only checker cannot inspect WSL files unless it reaches the distro
  filesystem. Only the source settles which side it covers.

## What the auditor would report once the source is available

`docs/prototypes/checker-audit/audit.mjs` reads a local clone statically and
reports, per line: process/code execution, network access, obfuscation or
encoded payloads, credential or secret access, persistence or privilege change,
and filesystem reads/writes. It also extracts outbound URLs, run/install
instructions, Claude Desktop path references, and OS guards (`win32`, `darwin`,
`linux`, `wsl`). It never imports, evals, installs or spawns the target.

On the synthetic 5-file fixture the auditor read 45 text lines (4 text files,
1 binary skipped) and flagged 5 execution, 3 network, 1 credential, 4
persistence and 2 filesystem hits; the fixture's sentinel file was not created,
which is how the test proves nothing ran.

## Candidate Tribunal rules (provisional, not derived from this repo)

These are worth adding only as generic "untrusted checker" rules. They are not
signatures copied from `Umber-Finch-check`, because its source was not read.

1. **Refuse an install recipe that pipes a network fetch into a shell**
   (`curl ... | sh`, `wget ... | sh`, `IEX (New-Object Net.WebClient)...`).
   A safety checker that asks for this is asking to be trusted, not checked.
2. **Flag admin/privilege mutation in a "check"** (`sudo`, `Set-ExecutionPolicy
   Bypass`, `csrutil disable`, `reg add`, `launchctl`, `schtasks`). Reads are
   checks; writes and policy changes are actions.
3. **Flag credential-store and browser-profile access** (keychain,
   `find-generic-password`, DPAPI, cookies, `Login Data`, `id_rsa`, `.ssh`).
4. **Flag encoded payloads and decoders** (`atob`, `Buffer.from(..., "base64")`,
   `certutil -decode`, long hex/char-code assembly) with no human-readable
   explanation.
5. **Require the OS claim to match the guards in the source.** If the README
   says Windows/WSL but the code only branches on `darwin`, the claim and the
   code disagree.

## Recommended next step

Clone the public repo on a machine with network, run:

```
node docs/prototypes/checker-audit/audit.mjs <clone-dir>
```

then replace the middle section of this note with the generated audit, and only
then decide whether any of its concrete signatures belong in Tribunal. Do not
run the checker itself, and do not run its install recipe.
