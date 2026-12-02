#!/usr/bin/env bash
#
# Checks that nothing in the sunaba web build talks to a Bluesky-operated
# service, an official labeler or a telemetry vendor, other than what is
# deliberately kept (the DM service). The rules, exclusions and allow-lists are
# files in scripts/sunaba-audit/ so that what the audit accepts is reviewable:
#
#   targets.txt        Paths of the source scan. All must exist.
#   forbidden.txt      label <TAB> PCRE. What must not appear.
#   forbidden-bundle-<env>.txt  Extra rules for one environment's bundle.
#   exclude.txt        glob <TAB> reason. Paths the source scan skips.
#   allow.txt          label <TAB> path glob <TAB> literal <TAB> line needle <TAB> reason.
#                      One matched literal is accepted when its label, the file
#                      and the literal itself equal the entry (and, unless the
#                      needle is `*`, the line also contains the needle).
#                      Every other literal on the same line is judged on its own.
#   allow-bundle.txt   Same columns, for the built bundle (path is relative to
#                      it). The needle must be in every occurrence of the literal.
#   allow-bundle-<env>.txt  Extra entries for one environment's bundle.
#   dm-intentional.txt scope (source|bundle) <TAB> path <TAB> token <TAB> reason.
#                      The DM service (api.bsky.chat) is kept on purpose in
#                      production; this is the exact list of the URL and DID
#                      strings, and of the places they may be. Any other string
#                      that contains bsky.chat fails.
#   expect-<env>.txt   Strings the built bundle MUST contain, to show the
#                      build took the intended addresses.
#
# Usage:
#   scripts/sunaba-audit.sh                      source only
#   scripts/sunaba-audit.sh --env production|local --bundle DIR [--bundle DIR]...
#                           [--ozone-did DID] [--report FILE]
#
#   --bundle  A directory of build output to scan (JS, HTML, JSON, CSS...).
#             Repeat for several. It must hold scannable files, no *.map and a
#             sunaba web manifest.
#   --env     Which build the bundle is. Required with --bundle. `local` must
#             have no DM destination at all and must contain the local
#             addresses, the disabled chat URL/DID and the Ozone DID given with
#             --ozone-did (required); `production` keeps only the DM strings
#             listed in dm-intentional.txt.
#   --root    Repo root to scan (default: this script's). For the self test.
#
# Exit status: 0 when everything passed. Anything else is a failure: a finding
# (1), or bad usage, a missing input, an unknown --env, or a scan that could
# not be completed (2/1). A scan error is never treated as "nothing found".

set -uo pipefail

SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SELF_DIR/.." && pwd)"
CFG="$SELF_DIR/sunaba-audit"
ENVNAME=
OZONE_DID=
REPORT=
BUNDLES=()

die() { echo "sunaba-audit: $*" >&2; exit 2; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env) [[ $# -ge 2 ]] || die "--env needs a value"; ENVNAME="$2"; shift 2 ;;
    --bundle) [[ $# -ge 2 ]] || die "--bundle needs a value"; BUNDLES+=("$2"); shift 2 ;;
    --ozone-did) [[ $# -ge 2 ]] || die "--ozone-did needs a value"; OZONE_DID="$2"; shift 2 ;;
    --report) [[ $# -ge 2 ]] || die "--report needs a value"; REPORT="$2"; shift 2 ;;
    --root) [[ $# -ge 2 ]] || die "--root needs a value"; ROOT="$(cd "$2" 2>/dev/null && pwd)" || die "--root: not a directory: $2"; shift 2 ;;
    --config) [[ $# -ge 2 ]] || die "--config needs a value"; CFG="$(cd "$2" 2>/dev/null && pwd)" || die "--config: not a directory: $2"; shift 2 ;;
    -h|--help) sed -n '2,/^set -uo/p' "$0" | sed '$d'; exit 0 ;;
    *) die "unknown argument: $1" ;;
  esac
done

# ---------------------------------------------------------------------------
# Inputs: everything the run depends on must be there and make sense.
# ---------------------------------------------------------------------------
if [[ -n "$ENVNAME" && "$ENVNAME" != production && "$ENVNAME" != local ]]; then
  die "unknown --env '$ENVNAME' (expected production or local)"
fi
if ((${#BUNDLES[@]})); then
  [[ -n "$ENVNAME" ]] || die "--bundle needs --env production|local: without it the build cannot be checked against the right expectations"
else
  [[ -z "$ENVNAME" ]] || die "--env without --bundle: there is nothing to apply it to"
  [[ -z "$OZONE_DID" ]] || die "--ozone-did without --bundle: there is nothing to check it in"
fi
if [[ -n "$OZONE_DID" && ! "$OZONE_DID" =~ ^did:plc:[a-z2-7]{24}$ ]]; then
  die "--ozone-did is not a did:plc: '$OZONE_DID'"
fi
if [[ "$ENVNAME" == local && -z "$OZONE_DID" ]]; then
  die "--env local needs --ozone-did: the local build must be checked for the Ozone it was built with"
fi

for f in targets.txt forbidden.txt exclude.txt allow.txt allow-bundle.txt dm-intentional.txt; do
  [[ -r "$CFG/$f" ]] || die "missing or unreadable config: $CFG/$f"
done
if [[ -n "$ENVNAME" ]]; then
  [[ -r "$CFG/expect-$ENVNAME.txt" ]] || die "missing or unreadable config: $CFG/expect-$ENVNAME.txt"
fi

if [[ -n "$REPORT" ]]; then
  mkdir -p "$(dirname "$REPORT")"
  exec > >(tee "$REPORT") 2>&1
fi

WORK="$(mktemp -d "${TMPDIR:-$ROOT/.cache}/sunaba-audit.XXXXXX" 2>/dev/null)" \
  || { mkdir -p "${TMPDIR:-$ROOT/.cache}" && WORK="$(mktemp -d "${TMPDIR:-$ROOT/.cache}/sunaba-audit.XXXXXX")"; } \
  || die "cannot create a scratch directory"
trap 'rm -rf "$WORK"' EXIT

FAILURES=0
fail() { FAILURES=$((FAILURES + 1)); }
scan_error() { echo "    FAIL scan error: $*"; fail; }

# Reads a tab-separated config file, skipping blanks and comments.
cfg_lines() { grep -vE '^\s*(#|$)' "$1"; }

glob_match() { # path glob
  # shellcheck disable=SC2053
  [[ "$1" == $2 ]]
}

is_comment_line() { # text of a source line
  local t="${1#"${1%%[![:space:]]*}"}"
  [[ "$t" == //* || "$t" == \** || "$t" == /\** || "$t" == '{/*'* || "$t" == '#'* || "$t" == '<!--'* || "$t" == '-->'* ]]
}

# Loads rules (label <TAB> PCRE) from a file into the named arrays.
declare -A RULE_RE
RULES=()
load_rules() { # file
  local label re
  while IFS=$'\t' read -r label re; do
    [[ -n "$label" && -n "$re" ]] || { echo "sunaba-audit: bad rule line in $1: '$label'" >&2; exit 2; }
    # an invalid pattern is an error, not "matches nothing"
    grep -qP -- "$re" </dev/null 2>/dev/null; (($? <= 1)) || { echo "sunaba-audit: invalid pattern for $label in $1" >&2; exit 2; }
    RULES+=("$label")
    RULE_RE["$label"]="$re"
  done < <(cfg_lines "$1")
}
load_rules "$CFG/forbidden.txt"
((${#RULES[@]})) || die "no rules in $CFG/forbidden.txt"
SOURCE_RULES=("${RULES[@]}")
if [[ -n "$ENVNAME" && -r "$CFG/forbidden-bundle-$ENVNAME.txt" ]]; then
  load_rules "$CFG/forbidden-bundle-$ENVNAME.txt"
fi
BUNDLE_RULES=("${RULES[@]}")

ALL_SOURCE_RE="$(for l in "${SOURCE_RULES[@]}"; do printf '%s\n' "${RULE_RE[$l]}"; done | paste -sd'|')"

# A token is a whole string-like word around bsky.chat (URL, DID...).
DM_TOKEN_RE='[^"'"'"'`\s,;()<>{}\[\]\\]*bsky\.chat[^"'"'"'`\s,;()<>{}\[\]\\]*'

# Exclusions and DM entries are read once.
EXCL_GLOBS=(); EXCL_REASONS=()
while IFS=$'\t' read -r g r; do EXCL_GLOBS+=("$g"); EXCL_REASONS+=("$r"); done < <(cfg_lines "$CFG/exclude.txt")

excluded_reason() { # path -> prints reason when excluded
  local i
  for i in "${!EXCL_GLOBS[@]}"; do
    if glob_match "$1" "${EXCL_GLOBS[$i]}"; then printf '%s' "${EXCL_REASONS[$i]}"; return 0; fi
  done
  return 1
}

# allowed_literal FILE LABEL PATH LITERAL [CONTEXT...]  (prints the reason when allowed)
# Both file kinds have: label, path glob, literal, needle, reason. The needle is
# `*` (any context) or text that must be in the context of the literal. In the
# source scan the context is the line; in a bundle it is every occurrence of the
# literal in that file (a window of 40 characters either side), and all of them
# must contain the needle.
allowed_literal() {
  local file="$1" label="$2" path="$3" lit="$4" lab glob l needle reason
  shift 4
  while IFS=$'\t' read -r lab glob l needle reason; do
    [[ "$lab" == "$label" ]] || continue
    glob_match "$path" "$glob" || continue
    [[ "$l" == "$lit" ]] || continue
    if [[ "$needle" != '*' ]]; then
      local c
      for c in "$@"; do [[ "$c" == *"$needle"* ]] || continue 2; done
      (($#)) || continue
    fi
    printf '%s' "$reason"; return 0
  done < <(cfg_lines "$file")
  return 1
}

# DM entries: scope|path|token|reason
DM_SCOPE=(); DM_PATH=(); DM_TOKEN=(); DM_REASON=(); DM_HITS=()
while IFS=$'\t' read -r sc p tk r; do
  [[ "$sc" == source || "$sc" == bundle ]] || { echo "sunaba-audit: bad scope '$sc' in dm-intentional.txt" >&2; exit 2; }
  DM_SCOPE+=("$sc"); DM_PATH+=("$p"); DM_TOKEN+=("$tk"); DM_REASON+=("$r"); DM_HITS+=(0)
done < <(cfg_lines "$CFG/dm-intentional.txt")

# Sets DM_WHY and counts the use, so it must not run in a subshell.
DM_WHY=
dm_allowed() { # scope path token
  local i
  for i in "${!DM_SCOPE[@]}"; do
    [[ "${DM_SCOPE[$i]}" == "$1" && "${DM_TOKEN[$i]}" == "$3" ]] || continue
    glob_match "$2" "${DM_PATH[$i]}" || continue
    DM_HITS[$i]=$(( ${DM_HITS[$i]} + 1 ))
    DM_WHY="${DM_REASON[$i]}"; return 0
  done
  return 1
}

echo "sunaba-audit  env=${ENVNAME:-source-only}  $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "rules: ${SOURCE_RULES[*]}"
echo

# ---------------------------------------------------------------------------
# 1. Source
# ---------------------------------------------------------------------------
echo "== 1. Source scan =="
cd "$ROOT" || die "cannot enter $ROOT"
n_files=0; n_hits=0; n_excl=0; n_comment=0; n_allowed=0; n_dm=0; n_fail=0
declare -A EXCL_COUNT ALLOW_COUNT
declare -a DM_LINES=() FAIL_LINES=() ALLOW_LINES=()

EXISTING=()
while IFS= read -r t; do
  [[ -z "$t" ]] && continue
  if [[ -e "$t" ]]; then EXISTING+=("$t"); else scan_error "scan target does not exist: $t (targets.txt)"; fi
done < <(cfg_lines "$CFG/targets.txt")
((${#EXISTING[@]})) || die "no scan targets"

GREP_EX=(--exclude-dir=node_modules --exclude-dir=.git)

grep -rlIP "${GREP_EX[@]}" -e '' "${EXISTING[@]}" >"$WORK/files" 2>"$WORK/files.err"; rc=$?
if ((rc > 1)) || [[ -s "$WORK/files.err" ]]; then scan_error "listing the files: $(head -c 300 "$WORK/files.err")"; fi
n_files=$(wc -l <"$WORK/files")

grep -rnIP "${GREP_EX[@]}" -e "$ALL_SOURCE_RE" "${EXISTING[@]}" >"$WORK/hits.raw" 2>"$WORK/hits.err"; rc=$?
if ((rc > 1)) || [[ -s "$WORK/hits.err" ]]; then scan_error "searching the source: $(head -c 300 "$WORK/hits.err")"; fi
sort -u "$WORK/hits.raw" >"$WORK/hits"

while IFS= read -r hit; do
  [[ -z "$hit" ]] && continue
  path="${hit%%:*}"; rest="${hit#*:}"; lineno="${rest%%:*}"; text="${rest#*:}"
  n_hits=$((n_hits + 1))
  if reason="$(excluded_reason "$path")"; then
    n_excl=$((n_excl + 1)); EXCL_COUNT["$reason"]=$(( ${EXCL_COUNT["$reason"]:-0} + 1 )); continue
  fi
  if is_comment_line "$text"; then n_comment=$((n_comment + 1)); continue; fi
  matched_any=0
  for label in "${SOURCE_RULES[@]}"; do
    if [[ "$label" == dm-host ]]; then
      # judged per string around bsky.chat, not per rule
      lits="$(grep -oP -- "$DM_TOKEN_RE" <<<"$text")"
      [[ -z "$lits" ]] && continue
      matched_any=1
      while IFS= read -r lit; do
        [[ -z "$lit" ]] && continue
        if dm_allowed source "$path" "$lit"; then
          n_dm=$((n_dm + 1)); DM_LINES+=("$path:$lineno  [$DM_WHY]  $lit")
        else
          n_fail=$((n_fail + 1)); fail; FAIL_LINES+=("$label  $path:$lineno  '$lit' is not a listed DM string/place  ${text:0:100}")
        fi
      done <<<"$lits"
      continue
    fi
    lits="$(grep -oP -- "${RULE_RE[$label]}" <<<"$text")"
    [[ -z "$lits" ]] && continue
    matched_any=1
    while IFS= read -r lit; do
      [[ -z "$lit" ]] && continue
      if reason="$(allowed_literal "$CFG/allow.txt" "$label" "$path" "$lit" "$text")"; then
        n_allowed=$((n_allowed + 1)); ALLOW_COUNT["$reason"]=$(( ${ALLOW_COUNT["$reason"]:-0} + 1 ))
        ALLOW_LINES+=("$label  $path:$lineno  '$lit'  [$reason]")
      else
        n_fail=$((n_fail + 1)); fail; FAIL_LINES+=("$label  $path:$lineno  '$lit'  ${text:0:120}")
      fi
    done <<<"$lits"
  done
  # a line the combined pattern found but no single rule explains: do not drop it silently
  if ((matched_any == 0)); then n_fail=$((n_fail + 1)); fail; FAIL_LINES+=("unattributed  $path:$lineno  ${text:0:140}"); fi
done <"$WORK/hits"

echo "files scanned: $n_files   matching lines: $n_hits"
echo "  excluded by path:        $n_excl"
for r in "${!EXCL_COUNT[@]}"; do echo "      ${EXCL_COUNT[$r]}  $r"; done | sort -rn
echo "  comment-only lines:      $n_comment (documentation, nothing runs)"
echo "  allowed literals (allow.txt): $n_allowed"
for r in "${!ALLOW_COUNT[@]}"; do echo "      ${ALLOW_COUNT[$r]}  $r"; done | sort -rn
echo "  intentional DM strings:  $n_dm"
echo "  FAILURES:                $n_fail"
if ((${#FAIL_LINES[@]})); then printf '    FAIL %s\n' "${FAIL_LINES[@]}"; fi
echo
echo "-- Intentionally kept: DM service (exact places) --"
if ((${#DM_LINES[@]})); then printf '    %s\n' "${DM_LINES[@]}"; else echo "    (none)"; fi

# Every source entry of dm-intentional.txt must still match: a stale entry would
# hide a moved or removed destination.
for i in "${!DM_SCOPE[@]}"; do
  [[ "${DM_SCOPE[$i]}" == source ]] || continue
  if ((DM_HITS[i] == 0)); then
    echo "    FAIL stale dm-intentional entry: ${DM_PATH[$i]}  '${DM_TOKEN[$i]}'"; fail
  fi
done

# ---------------------------------------------------------------------------
# 2. Built bundle
# ---------------------------------------------------------------------------
INCLUDES=(--include='*.js' --include='*.mjs' --include='*.html' --include='*.json' --include='*.css' --include='*.txt' --include='*.svg' --include='*.xml' --include='*.webmanifest')

scan_bundle() {
  local -a ctxs=()
  local off m start
  local dir="$1" n_files n_b_hits=0 n_b_allowed=0 n_b_fail=0 n_b_dm=0 label rel lit cnt ctx reason i
  echo
  echo "== 2. Bundle scan: $dir  (env=$ENVNAME) =="
  if [[ ! -d "$dir" ]]; then echo "    FAIL not a directory"; fail; return; fi
  dir="$(cd "$dir" && pwd)"

  n_files="$(find "$dir" -type f \( -name '*.js' -o -name '*.mjs' -o -name '*.html' -o -name '*.json' -o -name '*.css' \) | wc -l)"
  echo "files scanned: $n_files (js/html/json/css)"
  if ((n_files == 0)); then echo "    FAIL the bundle holds no scannable file"; fail; return; fi

  # Source maps: not served, not in the artifact.
  local maps refs
  maps="$(find "$dir" -type f -name '*.map' | wc -l)"
  if ((maps)); then echo "    FAIL $maps source map file(s) (*.map) in the bundle"; fail; fi
  refs="$(grep -rlIaP "${INCLUDES[@]}" -e '(?m)^\s*(?://|/\*)[#@]\s*sourceMappingURL=' "$dir" 2>"$WORK/refs.err" | wc -l)"
  if [[ -s "$WORK/refs.err" ]]; then scan_error "looking for sourceMappingURL: $(head -c 200 "$WORK/refs.err")"; fi
  if ((refs)); then echo "    FAIL $refs file(s) still carry a sourceMappingURL comment"; fail; fi
  echo "  source maps: $maps files, $refs references"

  # Web manifest: sunaba's own.
  if [[ ! -f "$dir/manifest.json" ]]; then
    echo "    FAIL manifest.json is not in the bundle"; fail
  elif ! grep -q '"name": "sunaba"' "$dir/manifest.json" || ! grep -q '"theme_color": "#D9822B"' "$dir/manifest.json"; then
    echo "    FAIL manifest.json is not sunaba's (name sunaba, theme_color #D9822B)"; fail
  else
    echo "  web manifest: sunaba, theme_color #D9822B"
  fi

  local -a B_FAIL=() B_ALLOW=() B_DM=()
  for label in "${BUNDLE_RULES[@]}"; do
    [[ "$label" == dm-host ]] && continue
    grep -rIaoP "${INCLUDES[@]}" -e "${RULE_RE[$label]}" "$dir" >"$WORK/b.raw" 2>"$WORK/b.err"; rc=$?
    if ((rc > 1)) || [[ -s "$WORK/b.err" ]]; then scan_error "$label: $(head -c 300 "$WORK/b.err")"; continue; fi
    while IFS= read -r row; do
      [[ -z "$row" ]] && continue
      cnt="${row%% *}"; row="${row#* }"
      rel="${row%%:*}"; lit="${row#*:}"; rel="${rel#"$dir"/}"
      n_b_hits=$((n_b_hits + 1))
      # The places the rule matched this literal (not every textual occurrence:
      # "@bsky.app/alf" is no match), each with 40 characters either side.
      ctxs=()
      while IFS=: read -r off m; do
        [[ "$m" == "$lit" ]] || continue
        start=$((off > 40 ? off - 40 : 0))
        ctxs+=("$(tail -c +$((start + 1)) "$dir/$rel" | head -c $((off - start + ${#lit} + 40)) | tr -d '\000')")
      done < <(grep -aboP -- "${RULE_RE[$label]}" "$dir/$rel" 2>/dev/null)
      if reason="$(allowed_literal "$CFG/allow-bundle.txt" "$label" "$rel" "$lit" "${ctxs[@]}")" \
        || { [[ -f "$CFG/allow-bundle-$ENVNAME.txt" ]] && reason="$(allowed_literal "$CFG/allow-bundle-$ENVNAME.txt" "$label" "$rel" "$lit" "${ctxs[@]}")"; }; then
        n_b_allowed=$((n_b_allowed + 1)); B_ALLOW+=("$label  '$lit' x$cnt  [$reason]")
        continue
      fi
      ctx="$(grep -aoP -m1 ".{0,50}\Q$lit\E.{0,50}" "$dir/$rel" 2>/dev/null | head -1)"
      n_b_fail=$((n_b_fail + 1)); fail; B_FAIL+=("$label  $rel  '$lit' x$cnt  ...${ctx:0:130}...")
    done < <(sed 's/\r$//' "$WORK/b.raw" | sort | uniq -c | sed 's/^ *//')
  done

  # The DM service: every string around bsky.chat is judged on its own.
  grep -rIaoP "${INCLUDES[@]}" -e "$DM_TOKEN_RE" "$dir" >"$WORK/dm.raw" 2>"$WORK/dm.err"; rc=$?
  if ((rc > 1)) || [[ -s "$WORK/dm.err" ]]; then scan_error "dm-host: $(head -c 300 "$WORK/dm.err")"; fi
  while IFS= read -r row; do
    [[ -z "$row" ]] && continue
    cnt="${row%% *}"; row="${row#* }"
    rel="${row%%:*}"; lit="${row#*:}"; rel="${rel#"$dir"/}"
    n_b_hits=$((n_b_hits + 1))
    if [[ "$ENVNAME" == local ]]; then
      n_b_fail=$((n_b_fail + 1)); fail; B_FAIL+=("dm-host  $rel  '$lit' x$cnt  (a local build must have no DM destination)")
    elif dm_allowed bundle "$rel" "$lit"; then
      n_b_dm=$((n_b_dm + 1)); B_DM+=("$rel  '$lit' x$cnt  [$DM_WHY]")
    else
      n_b_fail=$((n_b_fail + 1)); fail; B_FAIL+=("dm-host  $rel  '$lit' x$cnt  (not a listed DM string/place)")
    fi
  done < <(sed 's/\r$//' "$WORK/dm.raw" | sort | uniq -c | sed 's/^ *//')

  echo "  distinct hits:           $n_b_hits"
  echo "  allowed (allow-bundle):  $n_b_allowed"
  if ((n_b_allowed)); then printf '      %s\n' "${B_ALLOW[@]}" | sort | uniq -c | sort -rn; fi
  echo "  intentional DM strings:  $n_b_dm"
  if ((n_b_dm)); then printf '      %s\n' "${B_DM[@]}"; fi
  echo "  FAILURES:                $n_b_fail"
  if ((n_b_fail)); then printf '    FAIL %s\n' "${B_FAIL[@]}"; fi

  # In production every bundle DM entry must be present (the DM service is kept on purpose).
  if [[ "$ENVNAME" == production ]]; then
    for i in "${!DM_SCOPE[@]}"; do
      [[ "${DM_SCOPE[$i]}" == bundle ]] || continue
      if ((DM_HITS[i] == 0)); then echo "    FAIL expected DM string not in the bundle: ${DM_PATH[$i]}  '${DM_TOKEN[$i]}'"; fail; fi
    done
  fi

  # The build must contain the addresses it was meant to be built with.
  local expect="$CFG/expect-$ENVNAME.txt" needle
  echo "  expected strings ($(basename "$expect")):"
  while IFS= read -r needle; do
    needle="${needle//@OZONE_DID@/$OZONE_DID}"
    if [[ -z "$needle" || "$needle" == *'@OZONE_DID@'* ]]; then continue; fi
    if grep -rIqaF "${INCLUDES[@]}" -- "$needle" "$dir"; then
      echo "      ok    $needle"
    else
      echo "      FAIL  missing: $needle"; fail
    fi
  done < <(cfg_lines "$expect")
  if [[ -n "$OZONE_DID" ]]; then
    if grep -rIqaF "${INCLUDES[@]}" -- "$OZONE_DID" "$dir"; then echo "      ok    Ozone DID $OZONE_DID"; else echo "      FAIL  missing: Ozone DID $OZONE_DID"; fail; fi
  fi
}

# DM bundle entries count as used only within one bundle scan at a time.
for b in "${BUNDLES[@]+"${BUNDLES[@]}"}"; do
  for i in "${!DM_HITS[@]}"; do [[ "${DM_SCOPE[$i]}" == bundle ]] && DM_HITS[$i]=0; done
  scan_bundle "$b"
done

echo
if ((FAILURES)); then
  echo "RESULT: FAIL ($FAILURES)"
  exit 1
fi
echo "RESULT: PASS"
