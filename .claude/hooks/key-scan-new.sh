#!/usr/bin/env bash
# Looks for keys in new commits only. This repo is too big to look through all of its history each time.
# The full history was looked at once, on 25 Dec 2026, with the same rules. This keeps it covered from there.
# It does no looking of its own: it hands each new commit to key-scan.sh, the shared file, as if it was about to be committed.
# The same file sits in academic-resources and lessons.
# Use: key-scan-new.sh planted                 makes fake keys outside the repo and fails if one is missed
#      key-scan-new.sh commits <new> <old>     looks at every commit that is in <new> and not in <old>
# Exit 0 = nothing found, 1 = a key was found or a planted one was missed, 3 = NOT CHECKED.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
empty=4b825dc642cb6eb9a060e54bf8d69288fbee4904        # git's own name for "no files"

# In: why. Out: ends the script. Why: a look that did not happen must never seem clean.
not_checked() { echo "NOT CHECKED: $1" >&2; exit 3; }

# In: the newest commit, and the commit already checked. Out: 0 clean, 1 key found, 3 not checked.
commits() {
  local new="$1" old="$2" list c parent got result=0
  git cat-file -e "$new^{commit}" 2>/dev/null || not_checked "the new commit is not here."
  git cat-file -e "$old^{commit}" 2>/dev/null || not_checked "the commit to start from is not here."
  # The same rule as key-scan.sh: a .gitleaksignore file can hide a key. Looked for in the commit itself, because the side folder is empty
  [ -z "$(git ls-tree --name-only "$new" .gitleaksignore)" ] || not_checked "a .gitleaksignore file can hide a key. Take it out."
  [ "$(git rev-parse --is-shallow-repository)" = false ] || not_checked "the list of commits is cut short."
  list="$(git rev-list --reverse "$new" --not "$old")" || not_checked "git could not list the commits."
  [ -n "$list" ] || { echo "No new commits."; return 0; }
  # An empty side folder, so the real files are never touched
  side="$(mktemp -d)" || not_checked "no temporary folder."
  trap 'git worktree remove --force "$side/w" 2>/dev/null; rm -rf "$side"' EXIT
  git worktree add -q --detach --no-checkout "$side/w" "$new" || not_checked "git could not make the side folder."
  # A .gitattributes file can call a text file "binary", which would hide it. So those files are not read.
  export GIT_ATTR_SOURCE="$empty"
  git hash-object -t tree -w /dev/null >/dev/null || not_checked "git could not save the empty list."
  for c in $list; do
    # Before = the commit's first parent, or nothing for a first commit. After = the commit.
    parent="$(git rev-parse -q --verify "$c^1")" \
      || parent="$(git -c user.name=check -c user.email=check@example.invalid commit-tree "$empty" -m empty)" || not_checked "no start for $c."
    git -C "$side/w" update-ref --no-deref HEAD "$parent" && git -C "$side/w" read-tree "$c" || not_checked "git could not open $c."
    # Get the changed files first. If that fails, gitleaks could see nothing and call it clean
    git -C "$side/w" diff --cached -U0 --no-ext-diff >/dev/null || not_checked "git could not get the files of $c."
    (cd "$side/w" && bash "$here/key-scan.sh" staged) >"$side/log" 2>&1; got=$?
    case "$got" in
      0) ;;
      1) echo "In commit $c:"; cat "$side/log"; result=1 ;;
      *) cat "$side/log" >&2; not_checked "commit $c." ;;
    esac
  done
  [ "$result" -ne 0 ] || echo "No key found in $(wc -w <<< "$list") new commits."
  return "$result"
}

# In: nothing. Out: fails if a fake key is missed, if clean commits are called bad, or if a key shows in the log.
planted() {
  local fake base log missed=0
  dir="$(mktemp -d)" || not_checked "no temporary folder."
  trap 'rm -rf "$dir"' EXIT
  # New each time and never saved in this repo
  fake="AI""za$(LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom 2>/dev/null | head -c 35)"
  g() { git -C "$dir" -c user.name=test -c user.email=test@example.invalid -c commit.gpgsign=false -c core.hooksPath=/dev/null "$@"; }
  # In: where to stop, the exit code wanted, what is being tested. Out: counts a miss, and checks the key stays hidden.
  try() {
    log="$(cd "$dir" && bash "$here/key-scan-new.sh" commits "$(g rev-parse HEAD)" "$1" 2>&1)"
    if [ $? -eq "$2" ]; then echo "right: $3"; else echo "WRONG: $3"; missed=1; fi
    ! grep -qF -- "$fake" <<< "$log" || { echo "WRONG: the fake key shows in the log"; missed=1; }
  }
  g init -q -b main && echo hello > "$dir/a.md" && g add . && g commit -qm first || exit 3
  base="$(g rev-parse HEAD)"
  echo more >> "$dir/a.md" && g commit -qam clean || exit 3
  try "$base" 0 "clean commits pass"
  echo "k = $fake" > "$dir/b.txt" && g add . && g commit -qm key && g rm -q b.txt && g commit -qm deleted || exit 3
  try "$base" 1 "a key that was saved, then deleted, is caught"
  try HEAD 0 "commits already checked are left out"
  base="$(g rev-parse HEAD)"
  echo "* -diff" > "$dir/.gitattributes" && echo "k = $fake" > "$dir/c.txt" && g add . && g commit -qm hidden || exit 3
  try "$base" 1 "a key in a file marked as binary is caught"
  g rm -q c.txt .gitattributes && g commit -qm clean && base="$(g rev-parse HEAD)" || exit 3
  g checkout -q -b side && echo side > "$dir/s.md" && g add . && g commit -qm side && g checkout -q main \
    && echo main > "$dir/m.md" && g add . && g commit -qm main && g merge -q --no-commit side >/dev/null 2>&1 \
    && echo "k = $fake" > "$dir/d.txt" && g add . && g commit -qm merge || exit 3
  try "$base" 1 "a key added inside a merge is caught"
  g rm -q d.txt && g commit -qm clean && base="$(g rev-parse HEAD)" && echo "k = $fake" > "$dir/e.txt" && echo x > "$dir/.gitleaksignore" && g add . && g commit -qm ignore || exit 3
  try "$base" 3 "a fake key beside a .gitleaksignore file is not passed"
  g rm -q e.txt && g commit -qm "only the ignore file" || exit 3
  try HEAD~1 3 "a .gitleaksignore file on its own is refused"
  try 0000000000000000000000000000000000000000 3 "a missing start is NOT CHECKED, not clean"
  return "$missed"
}

case "${1:-}" in
  planted) planted ;;
  commits) [ $# -eq 3 ] || not_checked "say the new and the old commit."; commits "$2" "$3" ;;
  *) echo "Use: key-scan-new.sh planted | commits <new> <old>" >&2; exit 3 ;;
esac
