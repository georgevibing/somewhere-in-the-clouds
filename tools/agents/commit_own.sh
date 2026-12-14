#!/bin/sh
# Commit ONLY the given paths, through a private index: other sessions' staged or unstaged work
# in the shared index is never swept into the commit, and the shared index is resynced afterwards.
# usage: commit_own.sh "message (with the session's attribution trailer)" path [path...]
# For shared files with other sessions' edits (AGENTS.md, licenses/asset_licenses.json,
# workspace.json), do not pass them whole: build the blob from HEAD + your hunks first.
# Does not push.
if [ $# -lt 2 ]; then sed -n 2,8p "$0"; exit 2; fi
MSG=$1; shift
ROOT=$(git rev-parse --show-toplevel) || exit 1
cd "$ROOT" || exit 1
IDX=$(mktemp "${TMPDIR:-/tmp}/own_index.XXXXXX")
GIT_INDEX_FILE=$IDX git read-tree HEAD || exit 1
GIT_INDEX_FILE=$IDX git add -- "$@" || { rm -f "$IDX"; exit 1; }
T=$(GIT_INDEX_FILE=$IDX git write-tree)
if [ "$T" = "$(git rev-parse HEAD^{tree})" ]; then echo "nothing to commit for: $*"; rm -f "$IDX"; exit 1; fi
C=$(printf '%s\n' "$MSG" | git commit-tree "$T" -p HEAD) || { rm -f "$IDX"; exit 1; }
git update-ref -m "commit_own: $(printf '%s' "$MSG" | head -1)" HEAD "$C" "$(git rev-parse HEAD)" || { rm -f "$IDX"; exit 1; }
git reset -q -- "$@"
rm -f "$IDX"
git log --oneline -1
git show --stat --format= HEAD | tail -n +1
