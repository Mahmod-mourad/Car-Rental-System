#!/usr/bin/env bash
# The Android checks, run by quality-gate.sh as one of its checks. Not a hook
# of its own.
#
# quality-gate.sh runs it from the repo root with CHANGED_FILES set. This script
# keeps the Kotlin files under ANDROID_ROOT (the folder that holds
# settings.gradle.kts; "." unless the app sits inside a monorepo), works out
# which Gradle modules they belong to, and runs one Gradle invocation:
#
#   detekt          size limits (40-line functions, complexity 10), code smells
#   ktlintCheck     formatting, the same .editorconfig the format hook uses
#   konsist-test    the layer rules: what each layer may import
#   unit tests      of the changed modules only, so a turn costs seconds, not minutes
#
# A change to build-logic/, a root build file, or the version catalog runs the
# unit tests of every module, since it can break any of them.
#
# No Kotlin change under ANDROID_ROOT: exits 0 at once, so a web or API change
# in the same monorepo never starts Gradle.
set -uo pipefail

root="${ANDROID_ROOT:-.}"
root="${root%/}"
prefix=""
[ "$root" != "." ] && prefix="$root/"

files=()
while IFS= read -r f; do
  [ -n "$f" ] || continue
  case "$f" in *.kt|*.kts|*libs.versions.toml) ;; *) continue ;; esac
  case "$f" in "$prefix"*) files+=("${f#"$prefix"}") ;; esac
done < <(printf '%s\n' "${CHANGED_FILES:-}" | tr ' ' '\n')
[ ${#files[@]} -eq 0 ] && exit 0

cd "$root" || { echo "gradle-gate: ANDROID_ROOT '$root' does not exist" >&2; exit 1; }
# Right after new-project.sh there are Kotlin templates (konsist-test/) but no
# Gradle project yet, so there is nothing to compile or check them against.
# That is "not created yet", not "misconfigured": say so and let it through.
# A settings file without a wrapper is misconfigured, and blocks below.
if [ ! -f settings.gradle.kts ] && [ ! -f settings.gradle ]; then
  echo "gradle-gate: no Gradle project in '$root' yet (no settings.gradle.kts); Kotlin not checked." >&2
  exit 0
fi
[ -x ./gradlew ] || {
  echo "gradle-gate: no ./gradlew in '$root'. Set ANDROID_ROOT in the Stop hook command to the folder with settings.gradle.kts." >&2
  exit 1
}

# Gradle needs a JDK. Android Studio ships one; use it when nothing else is set.
if [ -z "${JAVA_HOME:-}" ]; then
  for jbr in "/Applications/Android Studio.app/Contents/jbr/Contents/Home" "$HOME/Applications/Android Studio.app/Contents/jbr/Contents/Home"; do
    [ -d "$jbr" ] && { export JAVA_HOME="$jbr"; break; }
  done
fi
# And the SDK: Android Studio writes it to local.properties, but a hook's
# environment has no ANDROID_HOME and a fresh checkout has no local.properties.
if [ -z "${ANDROID_HOME:-}${ANDROID_SDK_ROOT:-}" ] && [ ! -f local.properties ]; then
  for sdk in "$HOME/Library/Android/sdk" "$HOME/Android/Sdk"; do
    [ -d "$sdk" ] && { export ANDROID_HOME="$sdk"; break; }
  done
fi

# The Gradle path of the nearest folder above $1 that has its own build file.
module_of() {
  local d
  d=$(dirname "$1")
  while [ "$d" != "." ] && [ ! -f "$d/build.gradle.kts" ]; do d=$(dirname "$d"); done
  [ "$d" = "." ] && return 1
  printf ':%s' "${d//\//:}"
}

# Android modules run testDebugUnitTest; plain Kotlin/JVM modules run test.
# A module is Android when it applies an Android plugin (com.android.*, or a
# plugin id like android.library or app.android.feature) or has an android {}
# block. A JVM module that only depends on androidx.* is not.
ANDROID_PLUGIN='com\.android\.|(^|[^[:alnum:]_])android([.-](application|library|feature|test|dynamic-feature)|Application|Library|Feature|Test|DynamicFeature)|^[[:space:]]*android[[:space:]]*\{'
test_task_of() {
  local dir="${1#:}"
  dir="${dir//://}"
  if grep -qE "$ANDROID_PLUGIN" "$dir/build.gradle.kts" 2>/dev/null; then
    printf '%s:testDebugUnitTest' "$1"
  else
    printf '%s:test' "$1"
  fi
}

everything=0
modules=()
for f in "${files[@]}"; do
  case "$f" in
    build-logic/*|gradle/*|build.gradle.kts|settings.gradle.kts) everything=1; continue ;;
  esac
  m=$(module_of "$f") || { everything=1; continue; }
  [ "$m" = ":konsist-test" ] && continue
  modules+=("$m")
done

if [ "$everything" -eq 1 ]; then
  modules=()
  while IFS= read -r b; do
    d=$(dirname "${b#./}")
    case "$d" in .|build-logic*|konsist-test) continue ;; esac
    modules+=(":${d//\//:}")
  done < <(find . -name build.gradle.kts -not -path '*/build/*' -not -path './.gradle/*')
fi

tasks=(detekt ktlintCheck)
[ -f konsist-test/build.gradle.kts ] && tasks+=(:konsist-test:test)
if [ ${#modules[@]} -gt 0 ]; then
  while IFS= read -r m; do
    [ -n "$m" ] && tasks+=("$(test_task_of "$m")")
  done < <(printf '%s\n' "${modules[@]}" | sort -u)
fi

# --continue: report every failing task in one turn, not the first one only.
./gradlew --quiet --continue "${tasks[@]}"
