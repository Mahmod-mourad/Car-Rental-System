#!/usr/bin/env bash
# Stop hook: the blocking half of the definition of done.
#
# Runs every check passed as an argument. If one fails, it exits 2 with the
# tail of that check's output on stderr. Claude Code feeds a Stop hook's stderr
# back to Claude and keeps the turn going, so "done" can't be declared over a
# red typecheck, lint, architecture, or test run.
#
# When it runs. The gate fingerprints the source files that differ from HEAD
# (their diff, plus the contents of new files) and remembers the fingerprint
# of the last run that passed, and of the last time it gave up. If the
# fingerprint hasn't changed since either one, it exits at once. So a question,
# or any turn that doesn't touch source, costs nothing, even on a branch with
# hours of uncommitted work.
#
# Why not `pnpm typecheck 2>&1 | tail -20` (what every pack used before): the
# pipe's exit code is tail's, always 0, and a Stop hook's stdout on exit 0
# never reaches Claude. That hook ran on every turn and blocked nothing.
#
# After the checks pass, it relays dod-check.sh's flags once for that
# fingerprint, so Claude has to deal with them or say why they don't apply.
#
# Gives up after QUALITY_GATE_MAX_BLOCKS blocks in a row (default 3) and tells
# the human instead, so a broken environment can't trap Claude in a loop. It
# won't retry the same failing code until something changes.
#
# Every outcome is appended as one JSON line to QUALITY_GATE_LOG (default
# ~/.claude/logs/quality-gate.jsonl; set it to "off" to disable).
# scripts/gate-stats.sh turns that log into numbers.
#
# Usage in settings.json (single-quote each check so $CHANGED_FILES is expanded
# here, not by the shell that launches the hook):
#   "$CLAUDE_PROJECT_DIR"/.claude/hooks/quality-gate.sh 'pnpm typecheck' 'pnpm lint'
# Each check runs from the repo root and sees CHANGED_FILES, a space-separated
# list of the changed source files.
#
# Requires: jq, git.
set -uo pipefail

MAX_BLOCKS="${QUALITY_GATE_MAX_BLOCKS:-3}"
TAIL_LINES="${QUALITY_GATE_TAIL_LINES:-40}"
LOG_FILE="${QUALITY_GATE_LOG:-$HOME/.claude/logs/quality-gate.jsonl}"
SOURCE_EXT='ts|tsx|js|jsx|mjs|cjs|cs|py|tf|kt|kts|versions\.toml'
SOURCE_PATHSPECS=('*.ts' '*.tsx' '*.js' '*.jsx' '*.mjs' '*.cjs' '*.cs' '*.py' '*.tf' '*.kt' '*.kts' '*.versions.toml')

input=$(cat)
session=$(printf '%s' "$input" | jq -r '.session_id // "default"' 2>/dev/null | tr -cd 'A-Za-z0-9_-')
session="${session:-default}"
stop_active=$(printf '%s' "$input" | jq -r '.stop_hook_active // false' 2>/dev/null)
hook_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

root=$(git rev-parse --show-toplevel 2>/dev/null) || exit 0
cd "$root" || exit 0

untracked=$(git ls-files --others --exclude-standard 2>/dev/null | grep -E "\.(${SOURCE_EXT})$" || true)
changed=$( {
  git diff HEAD --name-only --diff-filter=ACMR -- "${SOURCE_PATHSPECS[@]}" 2>/dev/null
  printf '%s\n' "$untracked"
} | grep -v '^$' | sort -u || true )
[ -z "$changed" ] && exit 0

# Same source state as the last pass or the last give-up: nothing new to check.
fingerprint=$( {
  git diff HEAD --binary -- "${SOURCE_PATHSPECS[@]}" 2>/dev/null
  printf '%s\n' "$untracked" | while IFS= read -r f; do
    [ -n "$f" ] && printf '%s %s\n' "$f" "$(git hash-object -- "$f" 2>/dev/null)"
  done
} | git hash-object --stdin)

state_dir="${TMPDIR:-/tmp}/claude-quality-gate"
mkdir -p "$state_dir" 2>/dev/null
state="$state_dir/$(printf '%s' "$root" | git hash-object --stdin | cut -c1-12)-${session}"
last_pass=$(cat "$state.pass" 2>/dev/null || true)
last_gave_up=$(cat "$state.gaveup" 2>/dev/null || true)
[ "$fingerprint" = "$last_pass" ] && exit 0
[ "$fingerprint" = "$last_gave_up" ] && exit 0

CHANGED_FILES=$(printf '%s\n' "$changed" | tr '\n' ' ')
export CHANGED_FILES

log_outcome() {
  [ "$LOG_FILE" = "off" ] && return 0
  mkdir -p "$(dirname "$LOG_FILE")" 2>/dev/null || return 0
  jq -cn --arg outcome "$1" --arg failed "$2" --arg project "$root" --arg session "$session" \
    --argjson files "$(printf '%s\n' "$changed" | grep -c .)" --argjson secs "$3" \
    '{ts: (now | todate), project: $project, session: $session, outcome: $outcome,
      failed: ($failed | split("\n") | map(select(. != ""))), changed_files: $files, seconds: $secs}' \
    >> "$LOG_FILE" 2>/dev/null || true
}

started=$(date +%s)
failures=""
failed_checks=""
for check in "$@"; do
  output=$(bash -c "$check" 2>&1)
  code=$?
  if [ "$code" -ne 0 ]; then
    failures+=$'\n'"--- FAILED: ${check} (exit ${code}) ---"$'\n'"$(printf '%s\n' "$output" | tail -n "$TAIL_LINES")"$'\n'
    failed_checks+="${check}"$'\n'
  fi
done
elapsed=$(( $(date +%s) - started ))

if [ -n "$failures" ]; then
  blocks=$(( $(cat "$state.blocks" 2>/dev/null || echo 0) + 1 ))
  if [ "$blocks" -gt "$MAX_BLOCKS" ]; then
    rm -f "$state.blocks"
    printf '%s' "$fingerprint" > "$state.gaveup"
    log_outcome gave_up "$failed_checks" "$elapsed"
    jq -n --arg m "Quality gate still failing after ${MAX_BLOCKS} fix attempts. Stopping so you can look. It won't run again until the code changes.${failures}" \
      '{systemMessage: $m}'
    exit 0
  fi
  printf '%s' "$blocks" > "$state.blocks"
  log_outcome blocked "$failed_checks" "$elapsed"
  {
    echo "Definition of done not met (attempt ${blocks} of ${MAX_BLOCKS}). Fix these before finishing."
    echo "Do not weaken a check, skip or delete a test, or add an ignore/disable comment to get past this."
    echo "If a failure was not caused by your change, say so explicitly in your final message."
    printf '%s' "$failures"
  } >&2
  exit 2
fi

rm -f "$state.blocks"
printf '%s' "$fingerprint" > "$state.pass"
log_outcome passed "" "$elapsed"

# Checklist flags, once per fingerprint. On the follow-up stop the fingerprint
# matches $state.pass and the gate exits before reaching this point.
if [ "$stop_active" != "true" ] && [ -x "$hook_dir/dod-check.sh" ]; then
  flags=$("$hook_dir/dod-check.sh" </dev/null 2>/dev/null)
  if [ -n "$flags" ]; then
    log_outcome checklist "" 0
    {
      printf '%s\n' "$flags"
      echo "Address each item, or state in your final message why it does not apply."
    } >&2
    exit 2
  fi
fi

exit 0
