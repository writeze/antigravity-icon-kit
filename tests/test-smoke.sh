#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CLI="$ROOT_DIR/bin/agy-icon"
TMP_ROOT="$(/usr/bin/mktemp -d /tmp/agy-icon-kit-test.XXXXXX)"
trap '/bin/rm -rf "$TMP_ROOT"' EXIT

# Sandbox: never touch the real ParaGravity profiles, pgrav, or backup folder on this Mac.
export PARAGRAVITY_PROFILES_DIR="$TMP_ROOT/profiles"
export AGY_ICON_PGRAV="/nonexistent/pgrav"
export AGY_ICON_BACKUP_DIR="$TMP_ROOT/backups"

echo "[1/18] Checking shell/python syntax and plugin.json schema..."
/bin/bash -n "$CLI" "$ROOT_DIR/install.sh"
/usr/bin/python3 -m py_compile "$ROOT_DIR/bin/agy-path-index" "$ROOT_DIR/mcp/finder-reveal-server.py"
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

echo "[2/18] Checking presets and doctor commands..."
PRESETS_OUT="$("$CLI" presets)"
printf '%s\n' "$PRESETS_OUT" | /usr/bin/grep -q "#1D3557"
printf '%s\n' "$PRESETS_OUT" | /usr/bin/grep -q "aurora"
DOCTOR_OUT="$("$CLI" doctor)"
printf '%s\n' "$DOCTOR_OUT" | /usr/bin/grep -q "macOS:"
printf '%s\n' "$DOCTOR_OUT" | /usr/bin/grep -q "python3:"
printf '%s\n' "$DOCTOR_OUT" | /usr/bin/grep -q "Plugin:"
printf '%s\n' "$DOCTOR_OUT" | /usr/bin/grep -q "QuickAction:"

echo "[3/18] Creating profile launcher with dual-color gradient + WORK badge..."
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
# mgy (Multigravity) finds the profile's launcher by this key.
test "$(/usr/bin/plutil -extract MGYProfile raw -o - "$LAUNCHER/Contents/Info.plist")" = "demo"
if "$CLI" create --profile "../evil" --color aurora --out-dir "$TMP_ROOT" ${GLYPH_ARGS[@]+"${GLYPH_ARGS[@]}"} >/dev/null 2>&1; then
  echo "create accepted an invalid profile name" >&2
  exit 1
fi

echo "[4/18] Validating packed .icns and 1024x1024 rendered PNG..."
/usr/bin/iconutil -c iconset "$LAUNCHER/Contents/Resources/AppIcon.icns" -o "$TMP_ROOT/unpacked.iconset"
test -f "$TMP_ROOT/unpacked.iconset/icon_512x512@2x.png"
W="$(/usr/bin/sips -g pixelWidth "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '/pixelWidth/{print $2}')"
test "$W" = "1024"

echo "[5/18] Checking list command output..."
LIST_OUT="$("$CLI" list --dir "$TMP_ROOT")"
echo "$LIST_OUT"
echo "$LIST_OUT" | /usr/bin/grep -q "WORK"
echo "$LIST_OUT" | /usr/bin/grep -q "#0F766E,#312E81"
echo "$LIST_OUT" | /usr/bin/grep -q "OK"

echo "[6/18] Simulating app update wiping Icon\\r and verifying agy-icon sync restores it..."
ICON_RSRC="$FAKE_RUNTIME_APP/Icon"$'\r'"/..namedfork/rsrc"
/bin/rm -f "$FAKE_RUNTIME_APP/Icon"$'\r'
/usr/bin/xattr -d com.apple.FinderInfo "$FAKE_RUNTIME_APP" 2>/dev/null || true
LIST_AFTER_WIPE="$("$CLI" list --dir "$TMP_ROOT")"
printf '%s\n' "$LIST_AFTER_WIPE" | /usr/bin/grep -q "NEEDS_SYNC"
# Point HOST_APP to fake runtime so sync does not copy full /Applications/Antigravity.app in test
/usr/bin/sed -i '' "s|^HOST_APP=.*|HOST_APP='$FAKE_RUNTIME_APP'|" "$LAUNCHER/Contents/Resources/launcher.conf"
# Launchers made by older versions have no MGYProfile; sync adds it and keeps the bundle signed.
/usr/libexec/PlistBuddy -c "Delete :MGYProfile" "$LAUNCHER/Contents/Info.plist"
"$CLI" sync --dir "$TMP_ROOT"
test "$(/usr/bin/plutil -extract MGYProfile raw -o - "$LAUNCHER/Contents/Info.plist")" = "demo"
/usr/bin/codesign --verify -v "$LAUNCHER"
test -f "$LAUNCHER/Icon"$'\r'
RSRC_SZ_RESTORED="$(/usr/bin/stat -f %z "$ICON_RSRC")"
test "$RSRC_SZ_RESTORED" -gt 10000
LIST_AFTER_SYNC="$("$CLI" list --dir "$TMP_ROOT")"
printf '%s\n' "$LIST_AFTER_SYNC" | /usr/bin/grep -q "OK"

echo "[7/18] Testing recolor with badge update and --clear-badge..."
SHA_1="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
"$CLI" recolor "$LAUNCHER" --color "#1E3A8A,#6D28D9" --badge PRO
SHA_2="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
test "$SHA_1" != "$SHA_2"
LIST_AFTER_RECOLOR="$("$CLI" list --dir "$TMP_ROOT")"
printf '%s\n' "$LIST_AFTER_RECOLOR" | /usr/bin/grep -q "PRO"
"$CLI" recolor "$LAUNCHER" --clear-badge
SHA_3="$(/usr/bin/shasum -a 256 "$LAUNCHER/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
test "$SHA_2" != "$SHA_3"

echo "[8/18] Testing flush-cache (--no-restart) and install-plugin..."
"$CLI" flush-cache --no-restart --dir "$TMP_ROOT"
"$CLI" install-plugin --plugin-dir "$TMP_ROOT/test-plugin"
test -f "$TMP_ROOT/test-plugin/plugin.json"
test -x "$TMP_ROOT/test-plugin/bin/agy-icon"
test -f "$TMP_ROOT/test-plugin/skills/antigravity-icon/SKILL.md"

echo "[9/18] Testing setup-profile (MultiClaude-style one-command flow)..."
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
/bin/mkdir -p "$PARAGRAVITY_PROFILES_DIR/team/home/.gemini/config"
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
/usr/bin/grep -q "^PROFILES_DIR=" "$TMP_ROOT/Antigravity team.app/Contents/Resources/launcher.conf"
test ! -e "$PARAGRAVITY_PROFILES_DIR/team/home/.gemini/antigravity"
# Re-running setup replaces the launcher atomically and keeps the old bundle as a backup
"$CLI" setup-profile team --color ocean --out-dir "$TMP_ROOT" --runtime-root "$SETUP_RUNTIME_ROOT" \
  --no-restart --no-link ${GLYPH_ARGS[@]+"${GLYPH_ARGS[@]}"} >/dev/null
/bin/ls "$AGY_ICON_BACKUP_DIR" | /usr/bin/grep -q "^Antigravity team-"
test -z "$(/bin/ls -A "$TMP_ROOT" | /usr/bin/grep agy-icon-staging || true)"

echo "[10/18] Testing link-shared (skills + shared files without touching .gemini/antigravity)..."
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

echo "[11/18] Testing reset..."
"$CLI" reset "$FAKE_RUNTIME_APP"
test ! -f "$FAKE_RUNTIME_APP/Icon"$'\r'

echo "[12/18] Testing adopt of a pre-0.4 hand-made launcher..."
LEGACY_DIR="$TMP_ROOT/legacy-apps"
LEGACY="$LEGACY_DIR/Antigravity demo2.app"
/bin/mkdir -p "$LEGACY/Contents/MacOS" "$LEGACY/Contents/Resources" "$PARAGRAVITY_PROFILES_DIR/demo2/home"
/bin/cat > "$LEGACY/Contents/MacOS/launch" << 'EOF'
#!/bin/bash
PGRAV="$HOME/.local/bin/pgrav"
"$PGRAV" launch demo2 --app "$BINARY"
EOF
/bin/chmod +x "$LEGACY/Contents/MacOS/launch"
/usr/bin/defaults write "$LEGACY/Contents/Info.plist" CFBundleIdentifier -string "local.demo2.legacy.launcher"
/bin/cp "$LAUNCHER/Contents/Resources/AppIcon.png" "$LEGACY/Contents/Resources/AppIcon.png"
/bin/cp "$LAUNCHER/Contents/Resources/antigravity_mark.png" "$LEGACY/Contents/Resources/antigravity_mark.png"
LEGACY_SHA="$(/usr/bin/shasum -a 256 "$LEGACY/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')"
LEGACY_RT="$TMP_ROOT/LegacyRuntimes.noindex"
/bin/mkdir -p "$LEGACY_RT/Antigravity demo2.app/Contents/MacOS"
/bin/cp "$FAKE_RUNTIME_APP/Contents/Info.plist" "$LEGACY_RT/Antigravity demo2.app/Contents/Info.plist"

LIST_LEGACY="$("$CLI" list --dir "$LEGACY_DIR")"
printf '%s\n' "$LIST_LEGACY" | /usr/bin/grep -q "agy-icon adopt"
DRY="$("$CLI" adopt "$LEGACY" --runtime-root "$LEGACY_RT" --dry-run)"
printf '%s\n' "$DRY"
printf '%s\n' "$DRY" | /usr/bin/grep -q "Profile: demo2"
printf '%s\n' "$DRY" | /usr/bin/grep -q "keep current icon"
test ! -f "$LEGACY/Contents/Resources/launcher.conf"

"$CLI" adopt "$LEGACY" --runtime-root "$LEGACY_RT"
/usr/bin/grep -q "^PROFILE=demo2$" "$LEGACY/Contents/Resources/launcher.conf"
/usr/bin/grep -q "^COLOR=custom$" "$LEGACY/Contents/Resources/launcher.conf"
test "$(/usr/bin/shasum -a 256 "$LEGACY/Contents/Resources/AppIcon.png" | /usr/bin/awk '{print $1}')" = "$LEGACY_SHA"
/usr/bin/codesign --verify -v "$LEGACY"
test "$(/usr/bin/defaults read "$LEGACY/Contents/Info.plist" CFBundleIdentifier)" = "local.demo2.legacy.launcher"
test "$(/usr/bin/plutil -extract MGYProfile raw -o - "$LEGACY/Contents/Info.plist")" = "demo2"
# A target macOS will not let us write into keeps its icon, and ensure-icon reports exit 3
LEGACY_RT_APP="$LEGACY_RT/Antigravity demo2.app"
test -f "$LEGACY_RT_APP/Icon"$'\r'
/bin/chmod 555 "$LEGACY_RT_APP"
RC=0; "$LEGACY/Contents/MacOS/ensure-icon" --force 2>/dev/null || RC=$?
/bin/chmod 755 "$LEGACY_RT_APP"
test "$RC" -eq 3
test -f "$LEGACY_RT_APP/Icon"$'\r'
/bin/ls "$AGY_ICON_BACKUP_DIR" | /usr/bin/grep -q "^Antigravity demo2-.*\.app-backup$"
LIST_ADOPTED="$("$CLI" list --dir "$LEGACY_DIR")"
printf '%s\n' "$LIST_ADOPTED"
printf '%s\n' "$LIST_ADOPTED" | /usr/bin/grep -q "custom"
if printf '%s\n' "$LIST_ADOPTED" | /usr/bin/grep -q "agy-icon adopt"; then
  echo "adopted launcher still listed as unmanaged" >&2; exit 1
fi
# recolor needs an explicit color for an adopted launcher, then works
if "$CLI" recolor "$LEGACY" --badge X 2>/dev/null; then
  echo "recolor without --color should fail on COLOR=custom" >&2; exit 1
fi
"$CLI" recolor "$LEGACY" --color plum --badge "2" >/dev/null
( source "$LEGACY/Contents/Resources/launcher.conf"; test "$COLOR" = "#581C87" && test "$BADGE" = "2" )
/usr/bin/grep -q "^PROFILES_DIR=" "$LEGACY/Contents/Resources/launcher.conf"

echo "[13/18] Testing install-plugin distribution into profiles..."
/bin/mkdir -p "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config" "$PARAGRAVITY_PROFILES_DIR/nocfg/home"
"$CLI" install-plugin --plugin-dir "$TMP_ROOT/main-plugin" --profiles-dir "$PARAGRAVITY_PROFILES_DIR"
test -f "$TMP_ROOT/main-plugin/plugin.json"
test -f "$TMP_ROOT/main-plugin/mcp_config.json"
test -f "$TMP_ROOT/main-plugin/rules/AGENTS.md"
test -x "$TMP_ROOT/main-plugin/mcp/finder-reveal-server.py"
test -x "$TMP_ROOT/main-plugin/mcp/quick-look-hud.js"
test -x "$TMP_ROOT/main-plugin/bin/agy-path-index"
test -f "$TMP_ROOT/main-plugin/mcp/card.html"
test -x "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config/plugins/antigravity-icon-kit/bin/agy-icon"
test -x "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config/plugins/antigravity-icon-kit/bin/agy-path-index"
test -f "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config/plugins/antigravity-icon-kit/mcp_config.json"
test -f "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config/plugins/antigravity-icon-kit/rules/AGENTS.md"
test -x "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config/plugins/antigravity-icon-kit/mcp/finder-reveal-server.py"
test -x "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config/plugins/antigravity-icon-kit/mcp/quick-look-hud.js"
test -f "$PARAGRAVITY_PROFILES_DIR/withcfg/home/.gemini/config/plugins/antigravity-icon-kit/mcp/card.html"
test ! -e "$PARAGRAVITY_PROFILES_DIR/nocfg/home/.gemini"

# Called through a chain of symlinks, as install.sh sets it up
/bin/mkdir -p "$TMP_ROOT/bin1" "$TMP_ROOT/bin2"
/bin/ln -s "$CLI" "$TMP_ROOT/bin1/agy-icon"
/bin/ln -s "../bin1/agy-icon" "$TMP_ROOT/bin2/agy-icon"
"$TMP_ROOT/bin2/agy-icon" install-plugin --plugin-dir "$TMP_ROOT/via-symlink" >/dev/null
test -f "$TMP_ROOT/via-symlink/plugin.json"
test -f "$TMP_ROOT/via-symlink/mcp_config.json"

echo "[14/18] Testing zero-dependency Finder Reveal MCP App server..."
/usr/bin/python3 - "$ROOT_DIR/mcp_config.json" "$TMP_ROOT/main-plugin/mcp/finder-reveal-server.py" "$ROOT_DIR/README.md" "$ROOT_DIR/plugin.json" << 'PY'
import json, subprocess, sys

cfg = json.load(open(sys.argv[1], encoding="utf-8"))
manifest = json.load(open(sys.argv[4], encoding="utf-8"))
srv = cfg["mcpServers"]["finder-reveal"]
assert srv["command"] == "/usr/bin/python3"
assert "${PLUGIN_ROOT}/mcp/finder-reveal-server.py" in srv["args"]
assert srv["tools"]["show_file_card"]["eager"] is True

proc = subprocess.Popen(
    ["/usr/bin/python3", sys.argv[2]],
    stdin=subprocess.PIPE,
    stdout=subprocess.PIPE,
    stderr=subprocess.PIPE,
    text=True,
)
reqs = [
    {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05", "capabilities": {}, "clientInfo": {"name": "smoke", "version": "1.0"}}},
    {"jsonrpc": "2.0", "method": "notifications/initialized"},
    {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}},
    {"jsonrpc": "2.0", "id": 3, "method": "resources/list", "params": {}},
    {"jsonrpc": "2.0", "id": 4, "method": "resources/read", "params": {"uri": "ui://finder-reveal/card.html"}},
    {"jsonrpc": "2.0", "id": 5, "method": "tools/call", "params": {"name": "show_file_card", "arguments": {"paths": [sys.argv[3]], "title": "Smoke Test"}}},
    {"jsonrpc": "2.0", "id": 6, "method": "tools/call", "params": {"name": "quick_look", "arguments": {"path": "/nonexistent-smoke-path"}}},
    {"jsonrpc": "2.0", "id": 7, "method": "tools/call", "params": {"name": "copy_file", "arguments": {"path": "/nonexistent-smoke-path"}}},
]
stdout, stderr = proc.communicate("\n".join(json.dumps(r) for r in reqs) + "\n", timeout=10)
assert proc.returncode == 0, f"server exited {proc.returncode}: {stderr}"
replies = [json.loads(line) for line in stdout.splitlines() if line.strip()]
assert len(replies) == 7, f"expected 7 replies, got {len(replies)}"
assert replies[0]["result"]["serverInfo"]["version"] == manifest["version"]
tools = {t["name"]: t for t in replies[1]["result"]["tools"]}
assert tools["show_file_card"]["_meta"]["ui"]["resourceUri"] == "ui://finder-reveal/card.html"
assert tools["reveal_in_finder"]["_meta"]["ui"]["visibility"] == ["app"]
assert tools["open_file"]["_meta"]["ui"]["visibility"] == ["app"]
assert tools["copy_path"]["_meta"]["ui"]["visibility"] == ["app"]
assert tools["copy_all_paths"]["_meta"]["ui"]["visibility"] == ["app"]
assert tools["copy_file"]["_meta"]["ui"]["visibility"] == ["app"]
assert tools["quick_look"]["_meta"]["ui"]["visibility"] == ["app"]
assert tools["close_quick_look"]["_meta"]["ui"]["visibility"] == ["app"]
res_item = replies[2]["result"]["resources"][0]
assert res_item["mimeType"] == "text/html;profile=mcp-app"
html_text = replies[3]["result"]["contents"][0]["text"]
assert "<!doctype html>" in html_text.lower() and len(html_text) > 1000
assert "copy_all_paths" in html_text and "copy_file" in html_text and "quick_look" in html_text
sc = replies[4]["result"]["structuredContent"]
assert sc["title"] == "Smoke Test"
assert len(sc["files"]) == 1 and sc["files"][0]["exists"] is True and sc["files"][0]["name"] == "README.md"
assert "thumbDataUrl" not in sc["files"][0]
assert replies[5]["result"]["isError"] is True
assert replies[6]["result"]["isError"] is True
print("Finder Reveal MCP server smoke test passed")
PY

echo "[15/18] Testing account-aware zero-upload Finder Quick Action and send-path..."
SVC_DIR="$TMP_ROOT/Services"
"$CLI" install-quick-action --lang zh --services-dir "$SVC_DIR"
WF_ZH="$SVC_DIR/发送路径索引到 Antigravity.workflow"
test -f "$WF_ZH/Contents/Info.plist"
test -f "$WF_ZH/Contents/document.wflow"
/usr/bin/plutil -lint "$WF_ZH/Contents/Info.plist"
/usr/bin/plutil -lint "$WF_ZH/Contents/document.wflow"

"$CLI" install-quick-action --lang en --profile work --services-dir "$SVC_DIR"
WF_EN="$SVC_DIR/Send Path to Antigravity (work).workflow"
test -f "$WF_EN/Contents/Info.plist"
test -f "$WF_EN/Contents/document.wflow"
/usr/bin/plutil -lint "$WF_EN/Contents/Info.plist"
/usr/bin/plutil -lint "$WF_EN/Contents/document.wflow"
/usr/bin/grep -q -- "--profile work" "$WF_EN/Contents/document.wflow"

BIG_FILE="$TMP_ROOT/sample_20mb_video.mp4"
/usr/bin/python3 -c "import sys; fh = open(sys.argv[1], 'wb'); fh.truncate(20 * 1024 * 1024); fh.close()" "$BIG_FILE"
OUT_ZH="$("$CLI" send-path --lang zh --print-only "$BIG_FILE")"
printf '%s\n' "$OUT_ZH" | /usr/bin/grep -q "\[本地文件索引\] .*sample_20mb_video\.mp4 (20\.0 MB)"
OUT_EN="$("$CLI" send-path --lang en --print-only "$BIG_FILE" "$TMP_ROOT")"
printf '%s\n' "$OUT_EN" | /usr/bin/grep -q "\[Local File Index\]"
printf '%s\n' "$OUT_EN" | /usr/bin/grep -q "(Folder)"
OUT_PLAIN="$("$CLI" send-path --print-only --plain "$BIG_FILE")"
test "$OUT_PLAIN" = "$BIG_FILE"

/usr/bin/python3 - "$ROOT_DIR/bin/agy-path-index" << 'PY'
import importlib.machinery, importlib.util, sys
loader = importlib.machinery.SourceFileLoader("agy_path_index", sys.argv[1])
spec = importlib.util.spec_from_loader(loader.name, loader)
mod = importlib.util.module_from_spec(spec)
loader.exec_module(mod)
assert mod.process_matches_profile("/Applications/Antigravity.app/Contents/MacOS/Antigravity", "main") is True
assert mod.process_matches_profile("/Users/me/.antigravity-profiles/work/Runtimes.noindex/Antigravity work.app/Contents/MacOS/Antigravity --user-data-dir=/Users/me/.antigravity-profiles/work/data", "main") is False
assert mod.process_matches_profile("/Users/me/.antigravity-profiles/work/Runtimes.noindex/Antigravity work.app/Contents/MacOS/Antigravity --user-data-dir=/Users/me/.antigravity-profiles/work/data", "work") is True
assert mod.process_matches_profile("/Users/me/.antigravity-profiles/work/Runtimes.noindex/Antigravity work.app/Contents/MacOS/Antigravity --user-data-dir=/Users/me/.antigravity-profiles/work/data", "lab") is False
print("Profile process routing matcher passed")
PY

"$CLI" uninstall-quick-action --lang zh --services-dir "$SVC_DIR"
"$CLI" uninstall-quick-action --lang en --profile work --services-dir "$SVC_DIR"
test ! -d "$WF_ZH"
test ! -d "$WF_EN"
echo "Finder Quick Action & send-path smoke test passed"

echo "[16/18] Testing agy-icon update against a local git remote..."
BARE_REMOTE="$TMP_ROOT/remote.git"
UPD_SRC="$TMP_ROOT/upd-src"
UPD_CLONE="$TMP_ROOT/upd-clone"
UPD_PLUGIN="$TMP_ROOT/upd-plugin"
UPD_SVC="$TMP_ROOT/upd-services"
git init --bare --quiet -b main "$BARE_REMOTE"
git -C "$BARE_REMOTE" symbolic-ref HEAD refs/heads/main
/bin/mkdir -p "$UPD_SRC"
for item in plugin.json mcp_config.json README.md README.zh-CN.md LICENSE assets skills rules mcp bin src; do
  /usr/bin/ditto "$ROOT_DIR/$item" "$UPD_SRC/$item"
done
git -C "$UPD_SRC" init --quiet -b main
git -C "$UPD_SRC" config user.name "Smoke"
git -C "$UPD_SRC" config user.email "smoke@example.com"
git -C "$UPD_SRC" add -A
git -C "$UPD_SRC" commit --quiet -m "initial"
git -C "$UPD_SRC" remote add origin "$BARE_REMOTE"
git -C "$UPD_SRC" push --quiet -u origin main
git clone --quiet "$BARE_REMOTE" "$UPD_CLONE"

# Push one new commit to bare remote and verify --check + update fast-forward
printf '\n# smoke update marker\n' >> "$UPD_SRC/README.md"
git -C "$UPD_SRC" add README.md
git -C "$UPD_SRC" commit --quiet -m "bump"
git -C "$UPD_SRC" push --quiet origin main

CHECK_OUT="$("$UPD_CLONE/bin/agy-icon" update --check --repo-dir "$UPD_CLONE")"
printf '%s\n' "$CHECK_OUT" | /usr/bin/grep -q "update available (1 commit(s) behind"
"$UPD_CLONE/bin/agy-icon" install-quick-action --lang zh --services-dir "$UPD_SVC" >/dev/null
"$UPD_CLONE/bin/agy-icon" update --repo-dir "$UPD_CLONE" --plugin-dir "$UPD_PLUGIN" --profiles-dir "$PARAGRAVITY_PROFILES_DIR" --services-dir "$UPD_SVC"
/usr/bin/grep -q "smoke update marker" "$UPD_CLONE/README.md"
test -f "$UPD_PLUGIN/plugin.json"
test -f "$UPD_PLUGIN/mcp/card.html"
test -d "$UPD_SVC/发送路径索引到 Antigravity.workflow"
echo "agy-icon update smoke test passed"

echo "[17/18] Testing agy-icon verify --json..."
VERIFY_JSON="$("$CLI" verify "$LEGACY" --json || true)"
/usr/bin/python3 - "$VERIFY_JSON" << 'PY'
import json, sys
data = json.loads(sys.argv[1])
assert data["count"] == 1
item = data["launchers"][0]
assert item["codesignValid"] is True
assert item["launcherIconOk"] is True
assert item["targetIconOk"] is True
assert item["mgyProfileValid"] is True
print("verify --json smoke test passed")
PY

echo "[18/18] Testing agy-icon studio --no-open..."
STUDIO_OUT="$TMP_ROOT/studio-preview.html"
"$CLI" studio --out "$STUDIO_OUT" --dir "$LEGACY_DIR" --no-open
test -f "$STUDIO_OUT"
/usr/bin/grep -q "Antigravity Icon Studio" "$STUDIO_OUT"
/usr/bin/grep -q "Antigravity demo2" "$STUDIO_OUT"
echo "studio smoke test passed"

echo "ALL 18 SMOKE TESTS PASSED"
