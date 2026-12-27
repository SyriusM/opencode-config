#!/bin/bash
# Behaviour tests of the plugins. Each test runs with HOME set to a fresh fake home directory,
# so nothing depends on (or touches) the real one.
# Usage: tests/plugins/run.sh [PLUGINS_DIR]   (default: plugins/ of this repository)
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
PLUGINS=$(cd "${1:-$HERE/../../plugins}" && pwd)
NODE=(node --experimental-strip-types --no-warnings)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
fail=0

# fake home: the paths the case files and hints expect to exist
new_home() {
  local h
  h=$(mktemp -d "$WORK/XXXXXX")/home/tester
  mkdir -p "$h/Projekty/ed-trade-overlay" "$h/tmp-opencode" "$h/Pobrane" "$h/oc-audyt/kopalnia" "$h/.config/opencode"
  touch "$h/CLAUDE.md" "$h/Projekty/ed-trade-overlay/README.md"
  cp "$HERE"/lessons/*.md "$h/oc-audyt/kopalnia/"
  echo "$h"
}

# plugins are imported from a copy, so a test can never write next to the source
cp "$PLUGINS/tool-input-fix/index.ts" "$WORK/tool-input-fix.ts"
cp "$PLUGINS/no-call-guard/index.ts" "$WORK/no-call-guard.ts"
cp "$PLUGINS/power-cost/tariff.ts" "$WORK/power-cost-tariff.ts"
cp "$PLUGINS/power-cost/strata.ts" "$WORK/power-cost-strata.ts"
cp "$PLUGINS/danger-guard/index.ts" "$WORK/danger-guard.ts"
cp "$PLUGINS/work-mode/index.ts" "$WORK/work-mode.ts"
cp "$PLUGINS/auto-thinking/index.ts" "$WORK/auto-thinking.ts"
cp "$PLUGINS/adversary-guard/index.ts" "$WORK/adversary-guard.ts"
cp "$PLUGINS/syntax-check/index.ts" "$WORK/syntax-check.ts"
cp "$PLUGINS/edit-lines/lines.ts" "$WORK/edit-lines.ts"

run() {
  local name=$1 out
  shift
  if out=$(HOME=$(new_home) "$@" 2>&1) && ! grep -q FAIL <<<"$out"; then
    echo "PASS $name: $(tail -1 <<<"$out" | cut -c1-90)"
  else
    echo "FAIL $name"
    tail -15 <<<"$out"
    fail=1
  fi
}

run cases "${NODE[@]}" "$HERE/cases.test.mjs" "$WORK/tool-input-fix.ts" "$HERE/cases.json"
for t in hint-text invisible-ws multi-match-hint block-note loop-escalation hard-abort nochanges-stop nonblockable-deliver read-first-hint shell-syntax-note similar-name lesson-generic permission-denied; do
  run "$t" "${NODE[@]}" "$HERE/$t.test.mjs" "$WORK/tool-input-fix.ts"
done
run no-call-guard "${NODE[@]}" "$HERE/no-call-guard.test.mjs" "$WORK/no-call-guard.ts"
run no-call-guard-report "${NODE[@]}" "$HERE/no-call-guard-report.test.mjs" "$WORK/no-call-guard.ts"
run no-call-guard-announce "${NODE[@]}" "$HERE/no-call-guard-announce.test.mjs" "$WORK/no-call-guard.ts"
run no-call-guard-act env NO_CALL_GUARD=act "${NODE[@]}" "$HERE/no-call-guard.test.mjs" "$WORK/no-call-guard.ts"
run power-cost-tariff "${NODE[@]}" "$HERE/power-cost-tariff.test.mjs" "$WORK/power-cost-tariff.ts"
run power-cost-strata "${NODE[@]}" "$HERE/power-cost-strata.test.mjs" "$WORK/power-cost-strata.ts"
run danger-guard "${NODE[@]}" "$HERE/danger-guard.test.mjs" "$WORK/danger-guard.ts"
run work-mode "${NODE[@]}" "$HERE/work-mode.test.mjs" "$WORK/work-mode.ts"
run auto-thinking "${NODE[@]}" "$HERE/auto-thinking.test.mjs" "$WORK/auto-thinking.ts"
run adversary-guard "${NODE[@]}" "$HERE/adversary-guard.test.mjs" "$WORK/adversary-guard.ts"
run edit-lines "${NODE[@]}" "$HERE/edit-lines.test.mjs" "$WORK/edit-lines.ts"
run syntax-check "${NODE[@]}" "$HERE/syntax-check.test.mjs" "$WORK/syntax-check.ts"
run freecode-tune python3 "$HERE/../freecode-tune.test.py"
run freecode python3 "$HERE/../freecode.test.py"
exit $fail
