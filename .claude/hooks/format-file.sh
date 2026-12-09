#!/usr/bin/env bash
# PostToolUse hook for Edit|Write|MultiEdit: formats the one file just written.
#
# The path comes from the hook's stdin JSON (.tool_input.file_path). Earlier
# packs used "$CLAUDE_FILE_PATHS", which Claude Code does not document and which
# arrives empty, so the formatter ran on nothing and `|| true` hid it.
#
# Picks the formatter by extension and only uses one the project already has.
# Never blocks: a formatting problem shows up in the lint step of the Stop gate.
#
# Requires: jq.
set -uo pipefail

file=$(jq -r '.tool_input.file_path // empty' 2>/dev/null) || exit 0
[ -n "$file" ] && [ -f "$file" ] || exit 0

root=$(git -C "$(dirname "$file")" rev-parse --show-toplevel 2>/dev/null || printf '%s' "${CLAUDE_PROJECT_DIR:-.}")
cd "$root" 2>/dev/null || exit 0

case "$file" in
  *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.json|*.css|*.scss|*.md|*.mdx|*.yml|*.yaml|*.html)
    # Prettier skips files listed in .prettierignore even when passed by name.
    [ -x node_modules/.bin/prettier ] && node_modules/.bin/prettier --write --log-level warn "$file" >/dev/null 2>&1
    ;;
  *.cs)
    command -v dotnet >/dev/null 2>&1 && dotnet format --include "$file" >/dev/null 2>&1
    ;;
  *.tf)
    command -v terraform >/dev/null 2>&1 && terraform fmt "$file" >/dev/null 2>&1
    ;;
  *.kt|*.kts)
    # The ktlint CLI, not the Gradle task: a Gradle run per edit costs seconds
    # of daemon start-up. It reads the same .editorconfig, so both agree.
    command -v ktlint >/dev/null 2>&1 && ktlint --format --log-level=none "$file" >/dev/null 2>&1
    ;;
esac

exit 0
