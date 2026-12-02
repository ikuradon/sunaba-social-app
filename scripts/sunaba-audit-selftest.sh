#!/usr/bin/env bash
#
# Positive controls for scripts/sunaba-audit.sh: an audit that passes is only
# worth something if it is shown to fail when it should. This builds a small
# fixture tree (a source root and a bundle) that passes, then breaks it one way
# at a time and checks that the audit exits non-zero each time.
#
#   scripts/sunaba-audit-selftest.sh
#
# Scratch space is $TMPDIR (default: under the repo, in .cache), never /tmp.

set -uo pipefail

SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$SELF_DIR/.." && pwd)"
CFG="$SELF_DIR/sunaba-audit"
AUDIT="$SELF_DIR/sunaba-audit.sh"

BASE="${TMPDIR:-$REPO/.cache}"
mkdir -p "$BASE"
W="$(mktemp -d "$BASE/sunaba-audit-selftest.XXXXXX")" || exit 2
trap 'rm -rf "$W"' EXIT
export TMPDIR="$W"

PASSED=0; FAILED=0
ok()  { PASSED=$((PASSED + 1)); echo "  ok    $1"; }
bad() { FAILED=$((FAILED + 1)); echo "  FAIL  $1"; }

OZONE=did:plc:sunabalocalozone234567ab

# --- a source root that passes -------------------------------------------------
make_root() { # dir
  local r="$1" t
  while IFS= read -r t; do [[ -n "$t" && "$t" != \#* ]] && mkdir -p "$r/$(dirname "$t")" && { [[ "$t" == *.* ]] && : >"$r/$t" || mkdir -p "$r/$t"; }; done <"$CFG/targets.txt"
  mkdir -p "$r/src/env"
  cat >"$r/src/env/sunaba.ts" <<'EOS'
export const CHAT_PROXY_DID = 'did:web:api.bsky.chat'
export const CHAT_URL = 'https://api.bsky.chat'
export const PLC = 'https://plc.directory',
EOS
}

# --- a bundle that passes (production) -----------------------------------------
make_bundle() { # dir env
  local b="$1" env="$2" js="$1/_expo/static/js/web/index-abc.js"
  mkdir -p "$(dirname "$js")"
  if [[ "$env" == production ]]; then
    cat >"$js" <<'EOS'
var a="https://sunaba.io",b="https://api.sunaba.network",c="did:web:api.sunaba.network",d="did:plc:hjhlwomi2kwyrss5w5i5l7xq";
var e="https://sunaba.network",f="https://embed.sunaba.network",g="https://cdn.sunaba.network";
var h="did:web:api.bsky.chat",i="https://api.bsky.chat",j="https://plc.directory";
EOS
  else
    cat >"$js" <<EOS
var a="https://pds.sunaba.test",b="https://api.sunaba.test",c="did:web:api.sunaba.test",d="https://plc.sunaba.test";
var e="https://app.sunaba.test",f="https://embed.sunaba.test",g="https://cdn.sunaba.test",o="$OZONE";
var h="did:web:chat.disabled.sunaba.test",i="https://chat.disabled.sunaba.test";
EOS
  fi
  cat >"$b/manifest.json" <<'EOS'
{
  "name": "sunaba",
  "theme_color": "#D9822B"
}
EOS
}

# run NAME EXPECT(pass|fail) ARGS...  -> runs the audit and compares
run() {
  local name="$1" expect="$2"; shift 2
  local out rc
  out="$("$AUDIT" "$@" 2>&1)"; rc=$?
  if [[ "$expect" == pass ]]; then
    if ((rc == 0)); then ok "$name"; else bad "$name (expected pass, exit $rc)"; echo "$out" | tail -n 12 | sed 's/^/        /'; fi
  else
    if ((rc != 0)); then ok "$name (exit $rc)"; else bad "$name (expected a failure, exit 0)"; fi
  fi
}

echo "== baseline: what must pass =="
R="$W/root"; make_root "$R"
PB="$W/prod"; make_bundle "$PB" production
LB="$W/local"; make_bundle "$LB" local
run "source passes"                         pass --root "$R"
run "production bundle passes"              pass --root "$R" --env production --bundle "$PB"
run "local bundle passes"                   pass --root "$R" --env local --ozone-did "$OZONE" --bundle "$LB"

echo "== usage and input: must fail =="
run "unknown --env"                         fail --root "$R" --env staging --bundle "$PB"
run "--bundle without --env"                fail --root "$R" --bundle "$PB"
run "--env without --bundle"                fail --root "$R" --env production
run "local without --ozone-did"             fail --root "$R" --env local --bundle "$LB"
run "malformed --ozone-did"                 fail --root "$R" --env local --ozone-did did:plc:nope --bundle "$LB"
run "bundle directory missing"              fail --root "$R" --env production --bundle "$W/nope"
mkdir -p "$W/empty"
run "bundle with nothing to scan"           fail --root "$R" --env production --bundle "$W/empty"
run "unknown argument"                      fail --root "$R" --frobnicate

echo "== scan errors: must fail =="
rm -rf "$W/badcfg"; cp -r "$CFG" "$W/badcfg"; printf 'official-host\t(unclosed\n' >"$W/badcfg/forbidden.txt"
run "invalid pattern in forbidden.txt"      fail --root "$R" --config "$W/badcfg"
rm -rf "$W/nocfg"; cp -r "$CFG" "$W/nocfg"; rm "$W/nocfg/allow.txt"
run "missing allow.txt"                     fail --root "$R" --config "$W/nocfg"
R2="$W/root-missing-target"; make_root "$R2"; rm -rf "$R2/bskyweb/static"
run "a scan target does not exist"          fail --root "$R2"
R3="$W/root-unreadable"; make_root "$R3"; echo "x" >"$R3/src/secret.ts"; chmod 000 "$R3/src/secret.ts"
if [[ -r "$R3/src/secret.ts" ]]; then echo "  skip  unreadable file (running as a user that can read it anyway)"; else
  run "an unreadable source file"           fail --root "$R3"
fi
chmod 644 "$R3/src/secret.ts" 2>/dev/null

echo "== findings in the source: must fail =="
R4="$W/root-official"; make_root "$R4"; echo "const u = 'https://api.bsky.app/xrpc'" >"$R4/src/x.ts"
run "an official host in source"            fail --root "$R4"
R5="$W/root-literal"; make_root "$R5"
# the file is allowed to hold plc.directory, but not another official literal on the same line
echo "const u = ['https://plc.directory', 'https://bsky.social']" >>"$R5/src/env/sunaba.ts"
run "an unlisted literal on an allowed line" fail --root "$R5"
R6="$W/root-dm"; make_root "$R6"; echo "const u = 'https://api.bsky.chat/xrpc/chat.bsky.convo.getLog'" >"$R6/src/y.ts"
run "a DM string outside the listed places" fail --root "$R6"
R7="$W/root-dm-did"; make_root "$R7"; sed -i "s#did:web:api.bsky.chat#did:web:other.bsky.chat#" "$R7/src/env/sunaba.ts"
run "a different DM DID in the listed file" fail --root "$R7"
R8="$W/root-stale"; make_root "$R8"; sed -i "/did:web:api.bsky.chat/d" "$R8/src/env/sunaba.ts"
run "a listed DM string that is gone (stale entry)" fail --root "$R8"
R9="$W/root-labeler"; make_root "$R9"; echo "const l = 'did:plc:ar7c4by46qjdydhdevvrndac'" >"$R9/src/z.ts"
run "an official labeler DID in source"     fail --root "$R9"
R10="$W/root-telemetry"; make_root "$R10"; echo "const k = 'https://events.bsky.app'" >"$R10/src/t.ts"
run "a telemetry host in source"            fail --root "$R10"
R11="$W/root-static"; make_root "$R11"; echo "<a href='https://bsky.app/profile/x'>" >"$R11/bskyweb/static/page.html"
run "an official host in a Go-served static file" fail --root "$R11"
R12="$W/root-iframe"; make_root "$R12"; mkdir -p "$R12/bskyweb/static/iframe"; echo "fetch('https://api.bsky.app/x')" >"$R12/bskyweb/static/iframe/y.js"
run "an official host in bskyweb/static/iframe" fail --root "$R12"

echo "== findings in a bundle: must fail =="
b="$W/b-official"; cp -r "$PB" "$b"; echo 'fetch("https://public.api.bsky.app/xrpc")' >>"$b/_expo/static/js/web/index-abc.js"
run "an official host in the bundle"        fail --root "$R" --env production --bundle "$b"
b="$W/b-dm"; cp -r "$PB" "$b"; echo 'var z="https://api.bsky.chat/xrpc/x";' >>"$b/_expo/static/js/web/index-abc.js"
run "an unlisted DM string in the bundle"   fail --root "$R" --env production --bundle "$b"
b="$W/b-dm-file"; cp -r "$PB" "$b"; mkdir -p "$b/_expo/static/js/web"; echo 'var z="https://api.bsky.chat";' >"$b/_expo/static/js/web/other-1.js"
run "a listed DM string in an unlisted file" fail --root "$R" --env production --bundle "$b"
b="$W/b-dm-local"; cp -r "$LB" "$b"; echo 'var z="https://api.bsky.chat";' >>"$b/_expo/static/js/web/index-abc.js"
run "any DM string in a local bundle"       fail --root "$R" --env local --ozone-did "$OZONE" --bundle "$b"
b="$W/b-plc-local"; cp -r "$LB" "$b"; echo 'var z="https://plc.directory";' >>"$b/_expo/static/js/web/index-abc.js"
run "plc.directory in a local bundle"       fail --root "$R" --env local --ozone-did "$OZONE" --bundle "$b"
b="$W/b-localaddr"; cp -r "$PB" "$b"; echo 'var z="https://api.sunaba.test";' >>"$b/_expo/static/js/web/index-abc.js"
run "a local address in a production bundle" fail --root "$R" --env production --bundle "$b"
b="$W/b-map"; cp -r "$PB" "$b"; echo '{}' >"$b/_expo/static/js/web/index-abc.js.map"
run "a source map file in the bundle"       fail --root "$R" --env production --bundle "$b"
b="$W/b-mapref"; cp -r "$PB" "$b"; printf '//# sourceMappingURL=index-abc.js.map\n' >>"$b/_expo/static/js/web/index-abc.js"
run "a sourceMappingURL comment"            fail --root "$R" --env production --bundle "$b"
b="$W/b-nomanifest"; cp -r "$PB" "$b"; rm "$b/manifest.json"
run "no web manifest"                       fail --root "$R" --env production --bundle "$b"
b="$W/b-badmanifest"; cp -r "$PB" "$b"; echo '{"name": "Bluesky", "theme_color": "#1083fe"}' >"$b/manifest.json"
run "a manifest that is not sunaba's"       fail --root "$R" --env production --bundle "$b"
b="$W/b-needle"; cp -r "$PB" "$b"; echo 'var m="a post by @someone.bsky.social";' >"$b/_expo/static/js/web/messages-1.js"
run "an allowed literal in a context the entry does not name" fail --root "$R" --env production --bundle "$b"
b="$W/b-needle-ok"; cp -r "$PB" "$b"; echo 'var m="a post by @jcsalterego.bsky.social";' >"$b/_expo/static/js/web/messages-1.js"
run "the same literal in the context it is allowed for" pass --root "$R" --env production --bundle "$b"
b="$W/b-missing"; cp -r "$PB" "$b"; sed -i 's#https://cdn.sunaba.network##' "$b/_expo/static/js/web/index-abc.js"
run "an expected address missing"           fail --root "$R" --env production --bundle "$b"
b="$W/b-noozone"; cp -r "$LB" "$b"; sed -i "s#$OZONE#did:plc:aaaaaaaaaaaaaaaaaaaaaaaa#" "$b/_expo/static/js/web/index-abc.js"
run "the local Ozone DID missing"           fail --root "$R" --env local --ozone-did "$OZONE" --bundle "$b"
b="$W/b-nochat"; cp -r "$LB" "$b"; sed -i 's#chat.disabled.sunaba.test#chat.somewhere.sunaba.test#g' "$b/_expo/static/js/web/index-abc.js"
run "the disabled chat URL/DID missing"     fail --root "$R" --env local --ozone-did "$OZONE" --bundle "$b"

echo
echo "self test: $PASSED ok, $FAILED failed"
((FAILED == 0))
