# AI Agent Setup Guide (macOS Only)

> **Platform**: macOS only (Apple Silicon & Intel). Do not run on Windows or Linux.

This document is designed to be read directly by an AI coding agent (Google Antigravity, Claude Code, Cursor, Codex, etc.) so the user can set up custom-colored, update-proof Antigravity launchers — including **MultiClaude-style multi-account isolated profiles** — in one conversation.

## Step 1: Verify macOS prerequisites

Check that the user is on macOS, has `clang` (Xcode Command Line Tools), and has `Antigravity.app` installed:

```bash
uname -s
command -v clang
ls -d /Applications/Antigravity.app ~/Applications/Antigravity.app 2>/dev/null || true
```

- If `uname -s` is not `Darwin`, stop and inform the user that `antigravity-icon-kit` is macOS-only.
- If `clang` is missing, ask the user to run `xcode-select --install`.

## Step 2: Install `antigravity-icon-kit` (CLI + Antigravity Plugin + Optional Finder Quick Action)

With Homebrew (if available):

```bash
brew install writeze/tap/agy-icon
agy-icon install-plugin
agy-icon install-quick-action   # optional: zero-upload Finder Quick Action
```

Or with the one-line installer:

```bash
curl -fsSL https://raw.githubusercontent.com/writeze/antigravity-icon-kit/main/install.sh | bash -s -- --all
```

Use `--plugin` instead of `--all` if the user does not want the zero-upload macOS Finder Quick Action (`发送路径索引到 Antigravity`). The installer always targets the user's real home folder (resolved with `dscl`), even if you run inside an isolated ParaGravity profile where `$HOME` points elsewhere. It also links the CLI and copies the plugin (including the zero-dependency Finder Reveal MCP App) into every existing profile, so you do not need to install per account.

Verify installation (checks macOS, `clang`, `python3`, Antigravity, plugin version/MCP sync across profiles, and Quick Action status):

```bash
~/.local/bin/agy-icon doctor
~/.local/bin/agy-icon presets
```

To upgrade later from GitHub and sync all profiles in one command:

```bash
~/.local/bin/agy-icon update
```

## Step 2.5: Check for launchers made earlier

```bash
~/.local/bin/agy-icon list
```

If the output has an "Unmanaged launchers" section, the user already has a hand-made or pre-0.4 launcher. Show them the dry run first, then adopt it only after they agree (same path, Dock pin keeps working, old bundle is moved to a backup folder):

```bash
~/.local/bin/agy-icon adopt "/Applications/Antigravity <profile>.app" --dry-run
~/.local/bin/agy-icon adopt "/Applications/Antigravity <profile>.app"
```

Do not create a second launcher for a profile that already has one.

## Step 3: Ask the user two quick questions (if not already specified)

1. **Single account or multi-account?**
   - **Single account**: only recolor their existing `/Applications/Antigravity.app` with an update-proof launcher.
   - **Multi-account (MultiClaude-style)**: create a second (or third) completely isolated Antigravity account with its own app launcher, own Dock icon & color, and optional pill badge (e.g. `WORK`, `DEV`, `2`).
2. **Color & optional badge**:
   - Solid presets: `graphite` (`#1C1F26`), `midnight` (`#1D3557`), `indigo` (`#4C3A9E`), `forest` (`#115E59`), `slate`, `plum`, `teal`, `crimson`.
   - Dual-stop gradients: `aurora` (`#0F766E,#312E81`), `ocean` (`#1D4ED8,#0F766E`), `dusk`, `carbon`.
   - Or any `#RRGGBB` / `#RRGGBB,#RRGGBB` + optional `--badge <TEXT>`.

## Step 4A: Single-account setup

```bash
~/.local/bin/agy-icon create --color midnight --name "Antigravity Midnight"
~/.local/bin/agy-icon flush-cache
```

## Step 4B: Multi-account setup (like MultiClaude)

Multi-account isolation uses [ParaGravity](https://github.com/edison-land/paragravity) (`~/.local/bin/pgrav`).

1. Check whether `~/.local/bin/pgrav` is installed:
   ```bash
   ls -la ~/.local/bin/pgrav 2>/dev/null || echo "PARAGRAVITY_NOT_INSTALLED"
   ```
   If not installed, ask the user for confirmation before installing ParaGravity from `https://github.com/edison-land/paragravity`.

2. Run the one-command multi-account setup (creates ParaGravity profile if missing, clones a signed runtime copy, builds the custom-colored launcher in `/Applications`, links Skills + the agy-icon CLI and plugin into the profile, and flushes Finder/Launchpad/Dock icon caches):
   ```bash
   ~/.local/bin/agy-icon setup-profile work --color aurora --badge WORK
   ```

3. Optionally sync Skills (`~/.agents`, `~/.gemini/config/skills`) and shared workspace files (`Desktop`, `Documents`, `Downloads`, `.gitconfig`, `.ssh`, `.zshrc`) into the isolated profile while keeping `~/.gemini/antigravity` strictly isolated:
   ```bash
   ~/.local/bin/agy-icon link-shared work --all
   ```

## Important: Avoiding Same-Account Collision

Remind the user of these two rules when setting up a second account:
- Always open the second account via `/Applications/Antigravity <profile>.app` (never via `/Applications/Antigravity.app`).
- When the Google OAuth sign-in page opens in the browser for the second account, explicitly select the **second Google account** (do not accidentally click through with Account 1's active browser session, or both isolated profiles will log into the same account).
- Do not symlink `~/.gemini` between profiles when separate Google accounts are desired.

## Step 5: Verify and explain next steps

1. Verify launcher list and code signatures:
   ```bash
   ~/.local/bin/agy-icon list
   codesign --verify -v "/Applications/Antigravity work.app"
   ```
2. Tell the user:
   - Open `/Applications/Antigravity work.app` from Spotlight, Launchpad/Apps, or drag it to the Dock.
   - Sign in with their second Google account inside that window (completely isolated from the primary account).
   - Whenever `/Applications/Antigravity.app` updates in the future, opening the launcher automatically syncs the runtime copy and re-applies the custom icon — with **zero background processes**.
   - If an already-running Dock tile still shows an old cached icon, quit (`⌘Q`) and reopen via the launcher once.
