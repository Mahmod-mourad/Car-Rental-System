#!/usr/bin/env bash
# PreToolUse guard for the mobile-android pack. The rules are shared and live in
# guard-bash.base.sh. This file only names the build folders that are safe to
# delete with rm -r. Pack-specific rules live in guard-rules.d/.
# Requires: jq.
set -Eeuo pipefail

# Fail closed. If this script breaks (jq missing, a bad edit), block the command
# instead of letting it run unchecked. Exit 2 blocks a PreToolUse call and
# shows stderr to Claude.
trap 'echo "guard-bash.sh failed at line $LINENO, so the command was blocked to be safe. Check that jq is installed, then run tests/run.sh in claude-stacks." >&2; exit 2' ERR

# A project's own .gradle and .kotlin folders are caches. ~/.gradle is not in
# this list on purpose: an absolute path never matches, so it stays blocked.
# This repo also holds the Next.js web app and the NestJS API, so their build
# folders are listed too.
export GUARD_BASH_ARTIFACT_DIRS='build|\.gradle|\.kotlin|\.cxx|node_modules|dist|\.next|coverage'
source "$(dirname "${BASH_SOURCE[0]}")/guard-bash.base.sh"

command=$(jq -r '.tool_input.command // ""')
guard_bash_common "$command"
exit 0
