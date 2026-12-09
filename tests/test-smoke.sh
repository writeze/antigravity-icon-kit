#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CLI="$ROOT_DIR/bin/agy-icon"
TMP_ROOT="$(/usr/bin/mktemp -d /tmp/agy-icon-kit-test.XXXXXX)"
trap '/bin/rm -rf "$TMP_ROOT"' EXIT

echo "[1/7] Checking shell syntax and plugin.json schema..."
/bin/bash -n "$CLI"
/usr/bin/python3 - "$ROOT_DIR/plugin.json" << 'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
allowed = {"name", "displayName", "version", "description", "logo", "suggestedPrompts", "author", "homepage", "repository", "disabled"}
extra = set(data.keys()) - allowed
assert not extra, f"Unexpected keys in plugin.json: {extra}"
assert data["name"] == "antigravity-icon-kit"
assert isinstance(data["suggestedPrompts"], list) and len(data["suggestedPrompts"]) == 3
print("plugin.json valid")
PY

echo "[2/7] Checking presets command..."
"$CLI" presets | /usr/bin/grep -q "#1D3557"

echo "[3/7] Creating isolated dummy host/runtime and testing profile launcher creation..."
FAKE_RUNTIME_ROOT="$TMP_ROOT/Runtimes.noindex"
FAKE_RUNTIME_APP="$FAKE_RUNTIME_ROOT/Antigravity demo.app"
/bin/mkdir -p "$FAKE_RUNTIME_APP/Contents/MacOS"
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
  echo "  (using synthetic 1024x1024 transparent PNG glyph)"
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
  --color midnight \
  --out-dir "$TMP_ROOT" \
  --runtime-root "$FAKE_RUNTIME_ROOT" \
  ${GLYPH_ARGS[@]+"${GLYPH_ARGS[@]}"}

LAUNCHER="$TMP_ROOT/Antigravity demo.app"
/usr/bin/plutil -lint "$LAUNCHER/Contents/Info.plist"
/bin/bash -n "$LAUNCHER/Contents/MacOS/launch" "$LAUNCHER/Contents/MacOS/ensure-icon" "$LAUNCHER/Contents/MacOS/set-icon-color"
/usr/bin/codesign --verify -v "$LAUNCHER"

echo "[4/7] Validating packed .icns and 1024x1024 rendered PNG..."
/usr/bin/iconutil -c iconset "$LAUNCHER/Contents/Resources/AppIcon.icns" -o "$TMP_ROOT/unpacked.iconset"
test -f "$TMP_ROOT/unpacked.iconset/icon_512x512@2x.png"
W="$(/usr/bin/sips -g pixelWidth "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '/pixelWidth/{print $2}')"
test "$W" = "1024"

echo "[5/7] Checking runtime Icon\\r and ensure-icon idempotency..."
ICON_RSRC="$FAKE_RUNTIME_APP/Icon"$'\r'"/..namedfork/rsrc"
RSRC_SZ="$(/usr/bin/stat -f %z "$ICON_RSRC")"
test "$RSRC_SZ" -gt 10000
STATE_BEFORE="$(/bin/cat "$FAKE_RUNTIME_ROOT/.icon-guard-state")"
"$LAUNCHER/Contents/MacOS/ensure-icon"
STATE_AFTER="$(/bin/cat "$FAKE_RUNTIME_ROOT/.icon-guard-state")"
test "$STATE_BEFORE" = "$STATE_AFTER"

echo "[6/7] Simulating app update wiping Icon\\r and verifying auto-restore..."
/bin/rm -f "$FAKE_RUNTIME_APP/Icon"$'\r'
/usr/bin/xattr -d com.apple.FinderInfo "$FAKE_RUNTIME_APP" 2>/dev/null || true
"$LAUNCHER/Contents/MacOS/ensure-icon"
RSRC_SZ_RESTORED="$(/usr/bin/stat -f %z "$ICON_RSRC")"
test "$RSRC_SZ_RESTORED" -gt 10000

echo "[7/7] Testing recolor and reset..."
SHA_OLD="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
"$CLI" recolor "$LAUNCHER" --color "#115E59"
SHA_NEW="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
test "$SHA_OLD" != "$SHA_NEW"
"$CLI" reset "$FAKE_RUNTIME_APP"
test ! -f "$FAKE_RUNTIME_APP/Icon"$'\r'

echo "ALL SMOKE TESTS PASSED"
