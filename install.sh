#!/bin/bash
set -euo pipefail

REPO_URL="${AGY_ICON_REPO:-https://github.com/zhengze0528-cmd/antigravity-icon-kit.git}"
INSTALL_DIR="${AGY_ICON_HOME:-$HOME/.local/share/antigravity-icon-kit}"
BIN_DIR="${AGY_ICON_BIN:-$HOME/.local/bin}"
WITH_PLUGIN=0

for arg in "$@"; do
  case "$arg" in
    --plugin) WITH_PLUGIN=1 ;;
    -h|--help)
      echo "Usage: install.sh [--plugin]"
      echo "  --plugin  Also install as an Antigravity plugin into ~/.gemini/config/plugins/antigravity-icon-kit"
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

/bin/chmod 755 "$INSTALL_DIR/bin/agy-icon"
/bin/ln -sf "$INSTALL_DIR/bin/agy-icon" "$BIN_DIR/agy-icon"

if [[ "$WITH_PLUGIN" -eq 1 ]]; then
  "$BIN_DIR/agy-icon" install-plugin
fi

echo ""
echo "Installed agy-icon to $BIN_DIR/agy-icon"
if [[ ":$PATH:" != *":$BIN_DIR:"* ]]; then
  echo "Tip: add $BIN_DIR to your PATH (e.g. export PATH=\"\$HOME/.local/bin:\$PATH\")."
fi
echo "Try: $BIN_DIR/agy-icon presets"
