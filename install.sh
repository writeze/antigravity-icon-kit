#!/bin/bash
set -euo pipefail

# Use the account's real home. Inside a ParaGravity window $HOME points at the isolated profile,
# and installing there would hide agy-icon from the main account and every other profile.
REAL_HOME="$(/usr/bin/dscl . -read "/Users/$(/usr/bin/id -un)" NFSHomeDirectory 2>/dev/null | /usr/bin/awk '{print $2}' || true)"
REAL_HOME="${REAL_HOME:-$HOME}"
PROFILES_DIR="${PARAGRAVITY_PROFILES_DIR:-$REAL_HOME/.antigravity-profiles}"

REPO_URL="${AGY_ICON_REPO:-https://github.com/writeze/antigravity-icon-kit.git}"
INSTALL_DIR="${AGY_ICON_HOME:-$REAL_HOME/.local/share/antigravity-icon-kit}"
BIN_DIR="${AGY_ICON_BIN:-$REAL_HOME/.local/bin}"
WITH_PLUGIN=0
WITH_QUICK_ACTION=0

for arg in "$@"; do
  case "$arg" in
    --plugin)       WITH_PLUGIN=1 ;;
    --quick-action) WITH_QUICK_ACTION=1 ;;
    --all)          WITH_PLUGIN=1; WITH_QUICK_ACTION=1 ;;
    -h|--help)
      echo "Usage: install.sh [--plugin] [--quick-action] [--all]"
      echo "  --plugin        Also install the Antigravity plugin for the main account and every ParaGravity profile"
      echo "  --quick-action  Also install the zero-upload macOS Finder Quick Action"
      echo "  --all           Install CLI, Antigravity plugin, and Finder Quick Action"
      exit 0
      ;;
  esac
done

if ! command -v git >/dev/null 2>&1; then
  echo "Error: git is required. Install Command Line Tools with: xcode-select --install" >&2
  exit 1
fi

/bin/mkdir -p "$(dirname "$INSTALL_DIR")" "$BIN_DIR"

if [[ -d "$INSTALL_DIR/.git" ]]; then
  echo "Updating existing installation at $INSTALL_DIR..."
  git -C "$INSTALL_DIR" pull --ff-only
else
  /bin/rm -rf "$INSTALL_DIR"
  echo "Cloning $REPO_URL into $INSTALL_DIR..."
  git clone --depth 1 "$REPO_URL" "$INSTALL_DIR"
fi

/bin/chmod 755 "$INSTALL_DIR/bin/agy-icon" "$INSTALL_DIR/bin/agy-path-index" "$INSTALL_DIR/mcp/finder-reveal-server.py" "$INSTALL_DIR/mcp/quick-look-hud.js"
/bin/ln -sf "$INSTALL_DIR/bin/agy-icon" "$BIN_DIR/agy-icon"

# Make the same CLI available inside every ParaGravity profile ($HOME/.local/bin there).
if [[ -d "$PROFILES_DIR" ]]; then
  for profile_home in "$PROFILES_DIR"/*/home; do
    [[ -d "$profile_home" ]] || continue
    /bin/mkdir -p "$profile_home/.local/bin"
    /bin/ln -sf "$BIN_DIR/agy-icon" "$profile_home/.local/bin/agy-icon"
    echo "Linked agy-icon into profile: $profile_home/.local/bin/agy-icon"
  done
fi

if [[ "$WITH_PLUGIN" -eq 1 ]]; then
  "$BIN_DIR/agy-icon" install-plugin
fi

if [[ "$WITH_QUICK_ACTION" -eq 1 ]]; then
  "$BIN_DIR/agy-icon" install-quick-action
fi

echo ""
echo "Installed agy-icon to $BIN_DIR/agy-icon"
if [[ ":$PATH:" != *":$BIN_DIR:"* ]]; then
  echo "Tip: add $BIN_DIR to your PATH (e.g. export PATH=\"\$HOME/.local/bin:\$PATH\")."
fi
echo "Try: $BIN_DIR/agy-icon presets"
