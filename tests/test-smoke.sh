#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CLI="$ROOT_DIR/bin/agy-icon"
TMP_ROOT="$(/usr/bin/mktemp -d /tmp/agy-icon-kit-test.XXXXXX)"
trap '/bin/rm -rf "$TMP_ROOT"' EXIT

echo "[1/11] Checking shell syntax and plugin.json schema..."
/bin/bash -n "$CLI" "$ROOT_DIR/install.sh"
/usr/bin/python3 - "$ROOT_DIR/plugin.json" << 'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
allowed = {"name", "displayName", "version", "description", "logo", "suggestedPrompts", "author", "homepage", "repository", "disabled"}
extra = set(data.keys()) - allowed
assert not extra, f"Unexpected keys in plugin.json: {extra}"
assert data["name"] == "antigravity-icon-kit"
assert isinstance(data["suggestedPrompts"], list) and len(data["suggestedPrompts"]) == 3
print("plugin.json valid (v" + data["version"] + ")")
PY

echo "[2/11] Checking presets and doctor commands..."
PRESETS_OUT="$("$CLI" presets)"
printf '%s\n' "$PRESETS_OUT" | /usr/bin/grep -q "#1D3557"
printf '%s\n' "$PRESETS_OUT" | /usr/bin/grep -q "aurora"
DOCTOR_OUT="$("$CLI" doctor)"
printf '%s\n' "$DOCTOR_OUT" | /usr/bin/grep -q "macOS:"

echo "[3/11] Creating profile launcher with dual-color gradient + WORK badge..."
FAKE_RUNTIME_ROOT="$TMP_ROOT/Runtimes.noindex"
FAKE_RUNTIME_APP="$FAKE_RUNTIME_ROOT/Antigravity demo.app"
/bin/mkdir -p "$FAKE_RUNTIME_APP/Contents/MacOS"
/usr/bin/touch "$FAKE_RUNTIME_APP/Contents/MacOS/Antigravity"
/bin/chmod +x "$FAKE_RUNTIME_APP/Contents/MacOS/Antigravity"
/bin/cat > "$FAKE_RUNTIME_APP/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleShortVersionString</key>
	<string>2.39.0</string>
	<key>CFBundleVersion</key>
	<string>2.39.0</string>
</dict>
</plist>
EOF

GLYPH_ARGS=()
if [[ "${FORCE_SYNTHETIC_GLYPH:-0}" == "1" || ! -d "/Applications/Antigravity.app" ]]; then
  echo "  (using synthetic transparent PNG glyph)"
  SYNTH_GLYPH="$TMP_ROOT/synthetic_glyph.png"
  /usr/bin/python3 - "$SYNTH_GLYPH" << 'PY'
import struct, sys, zlib
w = h = 256
rows = bytearray()
for y in range(h):
    rows.append(0)
    for x in range(w):
        dx = abs(x - w / 2)
        dy = y - h * 0.2
        if 0 <= dy <= h * 0.6 and dx <= dy * 0.45:
            rows.extend((56, 189, 248, 255))
        else:
            rows.extend((0, 0, 0, 0))
def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(rows))) + chunk(b"IEND", b"")
open(sys.argv[1], "wb").write(png)
PY
  GLYPH_ARGS=(--glyph "$SYNTH_GLYPH")
fi

"$CLI" create \
  --profile demo \
  --color aurora \
  --badge WORK \
  --out-dir "$TMP_ROOT" \
  --runtime-root "$FAKE_RUNTIME_ROOT" \
  ${GLYPH_ARGS[@]+"${GLYPH_ARGS[@]}"}

LAUNCHER="$TMP_ROOT/Antigravity demo.app"
/usr/bin/plutil -lint "$LAUNCHER/Contents/Info.plist"
/bin/bash -n "$LAUNCHER/Contents/MacOS/launch" "$LAUNCHER/Contents/MacOS/ensure-icon" "$LAUNCHER/Contents/MacOS/set-icon-color"
/usr/bin/codesign --verify -v "$LAUNCHER"

echo "[4/11] Validating packed .icns and 1024x1024 rendered PNG..."
/usr/bin/iconutil -c iconset "$LAUNCHER/Contents/Resources/AppIcon.icns" -o "$TMP_ROOT/unpacked.iconset"
test -f "$TMP_ROOT/unpacked.iconset/icon_512x512@2x.png"
W="$(/usr/bin/sips -g pixelWidth "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '/pixelWidth/{print $2}')"
test "$W" = "1024"

echo "[5/11] Checking list command output..."
LIST_OUT="$("$CLI" list --dir "$TMP_ROOT")"
echo "$LIST_OUT"
echo "$LIST_OUT" | /usr/bin/grep -q "WORK"
echo "$LIST_OUT" | /usr/bin/grep -q "#0F766E,#312E81"
echo "$LIST_OUT" | /usr/bin/grep -q "OK"

echo "[6/11] Simulating app update wiping Icon\\r and verifying agy-icon sync restores it..."
ICON_RSRC="$FAKE_RUNTIME_APP/Icon"$'\r'"/..namedfork/rsrc"
/bin/rm -f "$FAKE_RUNTIME_APP/Icon"$'\r'
/usr/bin/xattr -d com.apple.FinderInfo "$FAKE_RUNTIME_APP" 2>/dev/null || true
LIST_AFTER_WIPE="$("$CLI" list --dir "$TMP_ROOT")"
printf '%s\n' "$LIST_AFTER_WIPE" | /usr/bin/grep -q "NEEDS_SYNC"
# Point HOST_APP to fake runtime so sync does not copy full /Applications/Antigravity.app in test
/usr/bin/sed -i '' "s|^HOST_APP=.*|HOST_APP='$FAKE_RUNTIME_APP'|" "$LAUNCHER/Contents/Resources/launcher.conf"
"$CLI" sync --dir "$TMP_ROOT"
RSRC_SZ_RESTORED="$(/usr/bin/stat -f %z "$ICON_RSRC")"
test "$RSRC_SZ_RESTORED" -gt 10000
LIST_AFTER_SYNC="$("$CLI" list --dir "$TMP_ROOT")"
printf '%s\n' "$LIST_AFTER_SYNC" | /usr/bin/grep -q "OK"

echo "[7/11] Testing recolor with badge update and --clear-badge..."
SHA_1="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
"$CLI" recolor "$LAUNCHER" --color "#1E3A8A,#6D28D9" --badge PRO
SHA_2="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
test "$SHA_1" != "$SHA_2"
LIST_AFTER_RECOLOR="$("$CLI" list --dir "$TMP_ROOT")"
printf '%s\n' "$LIST_AFTER_RECOLOR" | /usr/bin/grep -q "PRO"
"$CLI" recolor "$LAUNCHER" --clear-badge
SHA_3="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
test "$SHA_2" != "$SHA_3"

echo "[8/11] Testing flush-cache (--no-restart) and install-plugin..."
"$CLI" flush-cache --no-restart --dir "$TMP_ROOT"
"$CLI" install-plugin --plugin-dir "$TMP_ROOT/test-plugin"
test -f "$TMP_ROOT/test-plugin/plugin.json"
test -x "$TMP_ROOT/test-plugin/bin/agy-icon"
test -f "$TMP_ROOT/test-plugin/skills/antigravity-icon/SKILL.md"

echo "[9/11] Testing setup-profile (MultiClaude-style one-command flow)..."
SETUP_RUNTIME_ROOT="$TMP_ROOT/SetupRuntimes.noindex"
/bin/mkdir -p "$SETUP_RUNTIME_ROOT/Antigravity team.app/Contents/MacOS"
/bin/cat > "$SETUP_RUNTIME_ROOT/Antigravity team.app/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleShortVersionString</key>
	<string>2.39.0</string>
	<key>CFBundleVersion</key>
	<string>2.39.0</string>
</dict>
</plist>
EOF
"$CLI" setup-profile team \
  --color forest \
  --badge TEAM \
  --out-dir "$TMP_ROOT" \
  --runtime-root "$SETUP_RUNTIME_ROOT" \
  --no-restart \
  ${GLYPH_ARGS[@]+"${GLYPH_ARGS[@]}"}
test -d "$TMP_ROOT/Antigravity team.app"
SETUP_LIST="$("$CLI" list --dir "$TMP_ROOT")"
printf '%s\n' "$SETUP_LIST" | /usr/bin/grep -q "TEAM"

echo "[10/11] Testing link-shared (skills + shared files without touching .gemini/antigravity)..."
FAKE_SRC_HOME="$TMP_ROOT/fake-src-home"
FAKE_PROFILES="$TMP_ROOT/fake-profiles"
/bin/mkdir -p "$FAKE_SRC_HOME/.agents/skills" "$FAKE_SRC_HOME/.gemini/config/skills" "$FAKE_SRC_HOME/Documents"
/usr/bin/touch "$FAKE_SRC_HOME/.gitconfig"
"$CLI" link-shared team --all --profiles-dir "$FAKE_PROFILES" --source-home "$FAKE_SRC_HOME"
test -L "$FAKE_PROFILES/team/home/.agents"
test -L "$FAKE_PROFILES/team/home/.gemini/config/skills"
test -L "$FAKE_PROFILES/team/home/Documents"
test -L "$FAKE_PROFILES/team/home/.gitconfig"
test ! -e "$FAKE_PROFILES/team/home/.gemini/antigravity"

echo "[11/11] Testing reset..."
"$CLI" reset "$FAKE_RUNTIME_APP"
test ! -f "$FAKE_RUNTIME_APP/Icon"$'\r'

echo "ALL 11 SMOKE TESTS PASSED"
