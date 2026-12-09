#!/usr/bin/env bash
# Shared PreToolUse guard logic. Sourced by a pack's hooks/guard-bash.sh, never
# run directly and never wired into settings.json on its own.
# Requires: jq.
#
# A pack's guard-bash.sh sets GUARD_BASH_ARTIFACT_DIRS to its own list of build
# folders that are safe to delete, sources this file, and calls
# guard_bash_common "$command".
#
# Extra rules for one pack (terraform for platform, credential files for
# ai-integration) live in that pack's hooks/guard-rules.d/<pack>.sh. Each file
# adds a function name to GUARD_BASH_RULES and may append folders to
# GUARD_BASH_ARTIFACT_DIRS. new-project.sh copies the rules of every pack in the
# project, so `--with platform` brings the terraform rules along.
#
# What this guard is for: stopping an agent from doing something destructive
# by accident. It is not a sandbox. Each rule is written to block the
# dangerous case and let the everyday command through, because a guard that
# blocks normal work gets switched off, and then it protects nothing.
# tests/test-guard-bash.sh holds the allow/deny table. Change it with the rules.
set -uo pipefail

: "${GUARD_BASH_ARTIFACT_DIRS:?guard-bash.base.sh: set GUARD_BASH_ARTIFACT_DIRS before sourcing}"

# Env files that hold no secrets and may be read or copied freely.
GUARD_BASH_ENV_TEMPLATES='\.env\.(example|sample|template|dist|defaults)'

guard_bash_block() {
  jq -n --arg reason "$1" '{
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: $reason
    }
  }'
  exit 0
}

# Splits a command line on ; && || | and newlines, one segment per line.
# Good enough for the commands an agent writes. It does not parse quoting,
# so a separator inside a quoted string splits too, which only ever makes a
# segment shorter, never hides an rm.
guard_bash_segments() {
  local c="$1"
  c="${c//&&/$'\n'}"
  c="${c//||/$'\n'}"
  c="${c//;/$'\n'}"
  c="${c//|/$'\n'}"
  printf '%s\n' "$c"
}

# --- Destructive git -----------------------------------------------------------
# --force-with-lease and --force-if-includes are the safe forms of a force push
# and stay allowed. Plain --force, -f, and a bundled short flag like -uf are not.
guard_bash_git() {
  local c="$1"
  local git='(^|[^[:alnum:]_-])git([[:space:]]+-C[[:space:]]+[^[:space:]]+)?[[:space:]]+'
  grep -qE "${git}reset[[:space:]]+(.*[[:space:]])?--hard" <<<"$c" &&
    guard_bash_block "git reset --hard throws away uncommitted work. Stash it, or ask me to run it."
  grep -qE "${git}clean[[:space:]]+(.*[[:space:]])?-[a-zA-Z]*f" <<<"$c" &&
    guard_bash_block "git clean -f deletes untracked files for good. List them with git clean -n and ask me."
  grep -qE "${git}(checkout|restore)[[:space:]]+(.*[[:space:]])?(--[[:space:]]+)?\.([[:space:]]|$)" <<<"$c" &&
    guard_bash_block "Discarding every change in the working tree. Restore single files by name, or ask me."
  grep -qE "${git}push[[:space:]]+(.*[[:space:]])?(--force([[:space:]]|$)|-[a-zA-Z]*f[a-zA-Z]*([[:space:]]|$))" <<<"$c" &&
    guard_bash_block "Force push rewrites shared history. Use --force-with-lease, or ask me."
  grep -qE "${git}branch[[:space:]]+(.*[[:space:]])?-D([[:space:]]|$)" <<<"$c" &&
    guard_bash_block "git branch -D deletes a branch even if it is not merged. Use -d, or ask me."
  return 0
}

# --- Production data -----------------------------------------------------------
# "prod" has to be a word of its own: products, produce, and productivity are
# not production. Blocks only when that word shows up next to a tool that can
# change or read a database.
guard_bash_prod() {
  local c="$1"
  grep -qiE '(^|[^[:alnum:]])(prod|production)([^[:alnum:]]|$)' <<<"$c" || return 0
  grep -qiE '(^|[^[:alnum:]_])(psql|mysql|mongosh|supabase|migrate|migration|prisma|drop|truncate|delete[[:space:]]+from)([^[:alnum:]_]|$)' <<<"$c" &&
    guard_bash_block "This looks like it touches production data. Not allowed from an agent session."
  return 0
}

# --- Secrets in env files --------------------------------------------------------
# Blocks any command that names a real env file (.env, .env.local,
# config/.env.production). Templates like .env.example are fine, and so are
# `ls` and the setup step `cp .env.example .env`, because neither reveals a
# value. `process.env` is code, not a file, and does not match.

# Prints the words of a jq call that name files, one per line: the arguments
# after the filter, and the file given to --rawfile, --slurpfile or -f. With
# --args or --jsonargs those arguments are strings, not files. Returns 1 when
# the quoting can't be split, so the caller scans the whole command instead.
# It also returns 1 on any substitution ($(..), `..`, <(..), >(..)): the shell
# runs it wherever it sits, even inside a word jq itself never opens.
guard_bash_jq_files() {
  local toks t i=1 filter=0 strargs=0
  local -a args=()
  case "$1" in *'$('*|*'`'*|*'<('*|*'>('*) return 1 ;; esac
  toks=$(printf '%s' "$1" | xargs -n1 printf '%s\n' 2>/dev/null) || return 1
  while IFS= read -r t; do args+=("$t"); done <<<"$toks"
  while [ "$i" -lt "${#args[@]}" ]; do
    t="${args[$i]}"
    case "$t" in
      --arg|--argjson) i=$((i + 3)); continue ;;
      --slurpfile|--rawfile) printf '%s\n' "${args[$((i + 2))]:-}"; i=$((i + 3)); continue ;;
      # -f alone, or inside a cluster of short flags (-nf, -fr): the next word
      # is the program file. Long options (--unbuffered) are not clusters.
      --from-file|-f*|-[!-]*f*) printf '%s\n' "${args[$((i + 1))]:-}"; filter=1; i=$((i + 2)); continue ;;
      --indent|-L) i=$((i + 2)); continue ;;
      --args|--jsonargs) strargs=1; i=$((i + 1)); continue ;;
      -*) i=$((i + 1)); continue ;;
    esac
    if [ "$filter" -eq 0 ]; then
      filter=1
    elif [ "$strargs" -eq 0 ]; then
      printf '%s\n' "$t"
    fi
    i=$((i + 1))
  done
}

guard_bash_env() {
  local c="$1" seg scan name names files
  while IFS= read -r seg; do
    scan="$seg"
    # A jq filter names keys, not files: `jq '.env' settings.json` reads no env
    # file. So in a jq call only the words that name files are scanned. If the
    # quoting can't be split, the whole segment is scanned (fail closed).
    if grep -qE '^[[:space:]]*jq([[:space:]]|$)' <<<"$seg" &&
      files=$(guard_bash_jq_files "$seg"); then
      scan=" $(tr '\n' ' ' <<<"$files")"
    fi
    names=$(printf '%s' "$scan" | grep -oE '(^|[^[:alnum:]_.-])\.env(\.[[:alnum:]_-]+)*' | sed -E 's/^[^.]*//' || true)
    [ -z "$names" ] && continue
    grep -qE '^[[:space:]]*ls([[:space:]]|$)' <<<"$seg" && continue
    grep -qE "^[[:space:]]*cp[[:space:]]+(-n[[:space:]]+)?(\./)?${GUARD_BASH_ENV_TEMPLATES}[[:space:]]+(\./)?\.env(\.local)?[[:space:]]*$" <<<"$seg" && continue
    while IFS= read -r name; do
      grep -qE "^${GUARD_BASH_ENV_TEMPLATES}$" <<<"$name" && continue
      guard_bash_block "Commands that read or change env files ($name) are not allowed. Ask me for the value you need."
    done <<< "$names"
  done < <(guard_bash_segments "$c")
  return 0
}

# --- Recursive delete --------------------------------------------------------------
# Every target of an `rm -r` has to be a build folder from the pack's list, at
# the root or nested (apps/web/node_modules). One unknown target blocks the
# whole command, so `rm -rf node_modules ~` is caught. Variables and globs
# can't be checked here, so they are blocked.
guard_bash_rm() {
  local c="$1" seg i w t recursive after_dashdash
  local -a words targets
  while IFS= read -r seg; do
    set -f
    read -ra words <<< "$seg"
    set +f
    [ "${#words[@]}" -eq 0 ] && continue
    i=0
    while [ "$i" -lt "${#words[@]}" ] && [[ "${words[$i]}" =~ ^(sudo|command|nohup|time|[A-Za-z_][A-Za-z0-9_]*=.*)$ ]]; do
      i=$((i + 1))
    done
    case "${words[$i]:-}" in rm|/bin/rm|/usr/bin/rm) ;; *) continue ;; esac
    recursive=0; after_dashdash=0; targets=()
    for w in "${words[@]:$((i + 1))}"; do
      if [ "$after_dashdash" -eq 1 ]; then targets+=("$w"); continue; fi
      case "$w" in
        --) after_dashdash=1 ;;
        --recursive) recursive=1 ;;
        --*) ;;
        -*) [[ "$w" == *[rR]* ]] && recursive=1 ;;
        *) targets+=("$w") ;;
      esac
    done
    [ "$recursive" -eq 1 ] || continue
    [ "${#targets[@]}" -eq 0 ] && continue
    for t in "${targets[@]}"; do
      t="${t//\"/}"; t="${t//\'/}"
      t="${t#./}"; t="${t%/}"
      if [[ "$t" == /* || "$t" == '~'* || "$t" == *'$'*|| "$t" == *'*'* || "$t" == *'?'* ]] ||
         [[ "/$t/" == */../* ]] ||
         ! [[ "$t" =~ ^([A-Za-z0-9_.@-]+/)*(${GUARD_BASH_ARTIFACT_DIRS})$ ]]; then
        guard_bash_block "Recursive delete of '$t', which is not a known build folder (${GUARD_BASH_ARTIFACT_DIRS//\\/}). Ask me to delete it."
      fi
    done
  done < <(guard_bash_segments "$c")
  return 0
}

# Pack rules, loaded once when this file is sourced.
GUARD_BASH_RULES=()
_guard_bash_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
for _rules in "$_guard_bash_dir"/guard-rules.d/*.sh; do
  # shellcheck source=/dev/null
  [ -f "$_rules" ] && source "$_rules"
done
unset _rules

guard_bash_common() {
  local command="$1" rule
  guard_bash_git "$command"
  guard_bash_prod "$command"
  guard_bash_env "$command"
  guard_bash_rm "$command"
  for rule in ${GUARD_BASH_RULES[@]+"${GUARD_BASH_RULES[@]}"}; do
    "$rule" "$command"
  done
  return 0
}
