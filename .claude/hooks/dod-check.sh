#!/usr/bin/env bash
# Definition-of-done checklist. Not a hook of its own: quality-gate.sh runs it
# after the checks pass and relays what it prints, once per change. Claude then
# has to deal with each flag or say why it doesn't apply, so a flag costs one
# extra reply, never a loop.
#
# This script always exits 0 and only greps the working diff. It never runs a
# build, tests, or lint, so it adds no real time.
# Full checklist: _core/standards/definition-of-done.md
set -uo pipefail

cd "$(git rev-parse --show-toplevel 2>/dev/null)" 2>/dev/null || exit 0

# Untracked files count too: a new feature usually lives in new files, and
# `git diff HEAD` alone never sees them. --no-index reads them without touching
# the index.
untracked=$(git ls-files --others --exclude-standard 2>/dev/null)

diff=$( {
  git diff HEAD
  git diff --cached
  printf '%s\n' "$untracked" | while IFS= read -r f; do
    [ -n "$f" ] && git diff --no-index -- /dev/null "$f"
  done
} 2>/dev/null )
[ -z "$diff" ] && exit 0

changed_files=$( { git diff HEAD --name-only; git diff --cached --name-only; printf '%s\n' "$untracked"; } 2>/dev/null | grep -v '^$' | sort -u )
[ -z "$changed_files" ] && exit 0

flags=()

echo "$diff" | grep -qE '^\+.*\b(console\.log|debugger)\s*\(' && \
  flags+=("Housekeeping: debug output left in the diff (console.log / debugger).")

echo "$diff" | grep -qE '^\+.*(\bLog\.[vd]\(|\bprintln\(|\.printStackTrace\(\))' && \
  flags+=("Housekeeping: debug output left in the diff (Log.d / println / printStackTrace). Use the app's logger, which is stripped from release builds.")

echo "$diff" | grep -qE '^\+.*\b(TODO|FIXME)\b' && \
  flags+=("Housekeeping: a TODO/FIXME in the diff — does it reference an issue?")

echo "$diff" | grep -qiE '^\+.*\b(password|secret|api[_-]?key|token)\s*[:=]\s*[`"'"'"'][A-Za-z0-9_\-]{8,}' && \
  flags+=("Security: a literal that looks like a secret is in the diff.")

if echo "$changed_files" | grep -qE '\.(ts|tsx|js|jsx|cs|py|kt)$'; then
  code_files=$(echo "$changed_files" | grep -E '\.(ts|tsx|js|jsx|cs|py|kt)$' | grep -vE '\.(test|spec)\.|__tests__|/tests?/|/androidTest/')
  test_files=$(echo "$changed_files" | grep -E '\.(test|spec)\.|__tests__|/tests?/|/androidTest/')
  [ -n "$code_files" ] && [ -z "$test_files" ] && \
    flags+=("Tests: source changed, no test file touched in this diff.")
fi

echo "$changed_files" | grep -qiE 'migrat' && \
  flags+=("Data: migration touched — check the Data section (indexed FKs, no float money, fail-closed tenant filter).")

echo "$changed_files" | grep -qiE '(auth|jwt|session|permission)' && \
  flags+=("Security: auth-adjacent file touched — is there a per-resource authorization test?")

# Error handling (error-handling.md). An empty catch is a lint error already;
# these are the swallows a linter can't see: a catch that hands back a default.
added=$(echo "$diff" | grep -E '^\+' | grep -vE '^\+\+\+')
echo "$added" | grep -qE 'catch[[:space:]]*(\([^)]*\))?[[:space:]]*\{[[:space:]]*return[[:space:]]+(\[\]|null|undefined|false|0|default|""|Array\.Empty|Enumerable\.Empty)' && \
  flags+=("Errors: a catch returns a default (empty list, null, false). That turns an outage into wrong data — see error-handling.md, \"Never swallow an error\".")
echo "$added" | grep -qE '\.catch\([[:space:]]*\(\)[[:space:]]*=>[[:space:]]*(\[\]|null|undefined|\{[[:space:]]*\}|false)' && \
  flags+=("Errors: a promise .catch() swallows the failure — see error-handling.md, \"Never swallow an error\".")
# Kotlin: try/catch is an expression, so the swallow has no `return`.
echo "$added" | grep -qE 'catch[[:space:]]*\([^)]*\)[[:space:]]*\{[[:space:]]*(null|false|emptyList\(\)|emptyMap\(\)|listOf\(\))[[:space:]]*\}' && \
  flags+=("Errors: a Kotlin catch evaluates to a default (null, emptyList()). Return a typed AppError instead — see error-handling.md, \"Never swallow an error\".")

# Access control (access-control.md).
echo "$added" | grep -qE '@(Get|Post|Put|Patch|Delete)\(|\.Map(Get|Post|Put|Patch|Delete|Methods)\(' && \
  flags+=("Access control: a new endpoint. Does it declare one permission from the matrix, and is there a test where another owner's id gets 404? See access-control.md.")
echo "$added" | grep -qiE "(role|roles)[[:space:]]*(===?|!==?|\.includes\()[[:space:]]*['\"]|IsInRole\(|RequireRole\(|@Roles\(" && \
  flags+=("Access control: code checks a role name. Check a permission instead, and keep role names in the permission matrix — see access-control.md, \"RBAC\".")

# Supply chain (supply-chain.md).
echo "$changed_files" | grep -qE '(^|/)(package\.json|pnpm-lock\.yaml|package-lock\.json|yarn\.lock|[^/]+\.csproj|Directory\.Packages\.props|Directory\.Build\.props|requirements[^/]*\.txt|pyproject\.toml|build\.gradle(\.kts)?|settings\.gradle(\.kts)?|libs\.versions\.toml|gradle-wrapper\.properties)$' && \
  flags+=("Supply chain: a dependency manifest changed. Run the supply-chain-auditor agent: real package name, maintained, no surprise install scripts, lockfile updated — see supply-chain.md.")
echo "$changed_files" | grep -qE '^\.github/workflows/|azure-pipelines\.yml$' && \
  flags+=("Supply chain: CI changed. Actions pinned by commit SHA, permissions read-only by default, no secrets for fork PRs — see supply-chain.md, \"The build pipeline is production\".")

[ ${#flags[@]} -eq 0 ] && exit 0

echo "Definition-of-done checklist (see ~/.claude/standards/definition-of-done.md):"
for f in "${flags[@]}"; do echo "  - $f"; done
exit 0
