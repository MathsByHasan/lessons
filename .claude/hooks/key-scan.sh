#!/usr/bin/env bash
# Looks for keys with gitleaks (the free program, 8.30.1). GitHub runs it (leak-check.yml), and so does a commit on the PC.
# The same file sits in hub, website, videos and skills. Change hub first, then copy it.
# Use: key-scan.sh planted   makes fake keys outside the repo and fails if one is missed
#      key-scan.sh repo      looks at every saved version of every file, and at the files as they are now
#      key-scan.sh staged    looks at what is about to be committed
# GITLEAKS = where the program is. Exit 0 = nothing found, 1 = a key was found or a planted one was missed, 3 = NOT CHECKED.
# Honest limits: it does not catch a password written in plain words, or a kind of key it does not know.
# If it finds a real key: stop, give the owner the file name only. The owner changes the key first.
set -u
GITLEAKS="${GITLEAKS:-gitleaks}"
self="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
unset GITLEAKS_CONFIG
# All the usual rules, plus Google's newer Gemini keys: they start with AQ. and gitleaks 8.30.1 misses them when they stand alone.
# Given here, so a .gitleaks.toml in the repo can't switch rules off.
export GITLEAKS_CONFIG_TOML='
[extend]
useDefault = true
[[rules]]
id = "gemini-new-key"
description = "Gemini key, newer kind"
regex = '"'''"'\b(AQ\.[A-Za-z0-9_-]{30,})(?:[^A-Za-z0-9_-]|$)'"'''"'
keywords = ["aq."]
'

# In: gitleaks words. Out: 0 clean, 42 found. Why 42: gitleaks also says 1 when it breaks, and broken must never look like "found" or "clean".
# --redact always, so a key is never shown. --ignore-gitleaks-allow, so a comment in a file can't hide a key.
scan() { "$GITLEAKS" "$@" --redact --no-banner --no-color --ignore-gitleaks-allow --exit-code 42; }

# In: scan's exit code. Out: ends the script with the right words.
answer() {
  case "$1" in
    0) return 0 ;;
    42) echo "KEY FOUND. Stop. Tell the owner the file name only, never the key. The owner changes the key first." >&2; exit 1 ;;
    *) echo "NOT CHECKED: gitleaks did not run properly (exit $1)." >&2; exit 3 ;;
  esac
}

# In: nothing. Out: NOT CHECKED if a .gitleaksignore file is here. Why: gitleaks always reads it, and it can hide a real key.
no_hiding() { [ ! -e .gitleaksignore ] || { echo "NOT CHECKED: a .gitleaksignore file can hide a key. Take it out." >&2; exit 3; }; }

# In: how many, which letters. Out: that many random letters. Why: the fake keys are new each time and never saved in the repo.
letters() { LC_ALL=C tr -dc "$2" < /dev/urandom 2>/dev/null | head -c "$1"; }

# In: nothing. Out: fails if any planted fake key is missed, if clean files are called bad, or if a key shows in the log.
planted() {
  dir="$(mktemp -d)" || exit 3          # not "local": the clean-up below runs after this function has ended
  trap 'rm -rf "$dir"' EXIT
  local old new git_key log missed=0 id
  old="AI""za$(letters 35 'A-Za-z0-9')"; new="AQ"".$(letters 50 'A-Za-z0-9')"; git_key="gh""p_$(letters 36 'A-Za-z0-9')"
  g() { git -C "$dir" -c user.name=test -c user.email=test@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"; }
  g init -q && echo "hello" > "$dir/clean.md" && g add . && g commit -qm "clean" || exit 3
  scan git "$dir" >/dev/null 2>&1; [ $? -eq 0 ] || { echo "WRONG: clean files were not passed"; exit 1; }
  echo "$old" > "$dir/a.txt"; echo "$new" > "$dir/b.txt"; echo "token = \"$git_key\"" > "$dir/c.py"
  { echo "-----BEGIN RSA PRIVATE"" KEY-----"; letters 400 'A-Za-z0-9' | fold -w 64; echo; echo "-----END RSA PRIVATE"" KEY-----"; } > "$dir/d.txt"
  g add .
  scan git "$dir" --pre-commit --staged >/dev/null 2>&1; [ $? -eq 42 ] || { echo "WRONG: missed before a commit"; missed=1; }
  # Saved, then deleted: a key in an old version must still be found
  g commit -qm "fake keys" && g rm -q a.txt b.txt c.py d.txt && g commit -qm "deleted" || exit 3
  log="$(scan git "$dir" -v 2>&1)"; [ $? -eq 42 ] || { echo "WRONG: missed in an old version"; missed=1; }
  for id in gcp-api-key gemini-new-key github-pat private-key; do
    if grep -q "$id" <<< "$log"; then echo "caught: $id"; else echo "MISSED: $id"; missed=1; fi
  done
  for id in "$old" "$new" "$git_key"; do ! grep -qF -- "$id" <<< "$log" || { echo "WRONG: a fake key shows in the log"; missed=1; }; done
  # A .gitleaksignore file can hide a key, so the look itself must refuse to run beside one
  cp "$self" "$dir/scan.sh"; echo "x" > "$dir/.gitleaksignore"
  (cd "$dir" && bash scan.sh repo) >/dev/null 2>&1; [ $? -eq 3 ] || { echo "WRONG: a .gitleaksignore file was accepted"; missed=1; }
  return "$missed"
}

case "${1:-}" in
  planted) planted ;;
  repo)
    no_hiding
    # Without the full history the old versions would be skipped, and that must not look clean
    [ "$(git rev-parse --is-shallow-repository)" = false ] || { echo "NOT CHECKED: the full history is not here." >&2; exit 3; }
    scan git . -v; answer $?
    scan dir . -v; answer $?        # also the files as they are now, because the history look skips what a merge itself changed
    echo "No key found." ;;
  staged) no_hiding; scan git . --pre-commit --staged -v; answer $? ;;
  *) echo "Use: key-scan.sh planted | repo | staged" >&2; exit 3 ;;
esac
