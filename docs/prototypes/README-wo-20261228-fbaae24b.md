# Prototype: read the Umber-Finch checker without running it

- Order: wo-20261228-fbaae24b
- Dispatch: claude-1798494216947-skrt3n
- Scope: docs and a small Node static reader. No runtime, UI or `.tsx`/`.css` changes.

## What this is

A quarantine-style reader for an untrusted "checker" repo. Given a directory, it
reads files as text and reports what the source appears to do:

- process/code execution
- network access and outbound URLs
- obfuscation or encoded payloads
- credential or secret access
- persistence or privilege change
- filesystem reads/writes
- Claude Desktop path references
- OS guards (`win32`, `darwin`, `linux`, `wsl`) and run/install instructions

It does not import, `require`, `eval`, install or spawn anything in the target
tree. The CLI takes only a directory path, and the tests assert that a sentinel
file inside the fixture is never created.

## Why it exists

The idea is a note on `LayoutXML/Umber-Finch-check`: what it scans for, whether
it covers Windows or WSL, and whether any signature belongs in Tribunal.

**This run could not get the source.** The sandbox has no outbound network and
the worktree holds no copy of the repo (0 of 4 tracked files reference it), so
0 lines of the real checker were read. The claim that an Anthropic engineer put
a trojan in Claude Desktop is therefore **unverified**, and this prototype does
not repeat it as fact. See `note-umber-finch-check.md`.

What ships instead is the part that does not need the source: a reader that will
produce the note the moment someone runs it against a real clone, plus
provisional generic rules for untrusted checkers.

## How to try it

From the repo root:

```
node --test docs/prototypes/checker-audit/audit.test.mjs
node docs/prototypes/checker-audit/audit.mjs docs/prototypes/checker-audit/fixtures/sample-checker
```

The first command runs the 7 tests. The second prints a Markdown audit of the
synthetic fixture; `--json` prints the raw report, and `--out <file>` writes it.

Against the real (and untrusted) repo, on a machine with network:

```
node docs/prototypes/checker-audit/audit.mjs <path-to-clone> --out docs/prototypes/note-umber-finch-check.generated.md
```

Read the generated file. Do not run the checker or its install recipe.

## What I would do next

1. Clone `LayoutXML/Umber-Finch-check` somewhere disposable and run the auditor
   on it. Replace the provisional section of the note with real signatures and
   a real OS verdict.
2. Check the three HN items against primary sources (Anthropic advisory,
   installer hash/diff, the author's own statement). If there is no primary
   source, keep the claim labelled unverified.
3. If the source confirms the install-pipe, privilege, credential or encoded
   payload patterns, add those as Tribunal rules behind a flag. Until then the
   rules in the note stay provisional.

## Files

- `checker-audit/lib.mjs` — static reader and Markdown formatter
- `checker-audit/audit.mjs` — CLI
- `checker-audit/audit.test.mjs` — 7 `node:test` tests
- `checker-audit/fixtures/sample-checker/` — synthetic text the tests read
- `note-umber-finch-check.md` — the note, including the unverified-claim statement
