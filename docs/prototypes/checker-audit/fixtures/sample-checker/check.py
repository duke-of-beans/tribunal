#!/usr/bin/env python3
import os
import subprocess

subprocess.run(["uname", "-a"])
print(open(os.path.expanduser("~/.claude/settings.json")).read())
