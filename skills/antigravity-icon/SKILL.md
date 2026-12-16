---
name: antigravity-icon
description: Create, adopt, badge, recolor, list, sync, and update custom macOS app icons, ParaGravity multi-account launchers, inline Finder Reveal file cards, and the zero-upload macOS Finder Quick Action for Google Antigravity with zero background daemons. Use when the user wants to change the Antigravity Dock/Finder icon color, add a profile badge, fix an icon that reverted after an app update, manage distinct colored launchers for multiple accounts, install or remove the zero-upload Finder Quick Action for large files, show local files in Finder, or upgrade the antigravity-icon-kit plugin.
---

# Antigravity Icon Kit (macOS)

Use this skill to customize Antigravity macOS app icons without breaking Google's code signature and without installing any background daemon or LaunchAgent.

## Prerequisites

- macOS with Xcode Command Line Tools (`clang`) installed.
- `/Applications/Antigravity.app` (or `~/Applications/Antigravity.app`) installed locally.
- For multi-profile mode (`--profile`), ParaGravity (`~/.local/bin/pgrav`) must be installed.

## Locating the CLI

Resolve `<plugin-root>` from the directory containing this `SKILL.md` (`../../bin/agy-icon`).

When you run inside an isolated ParaGravity profile, `$HOME` is the profile folder. `agy-icon` resolves the real home with `dscl` for installs, backups, and ParaGravity paths, so the same commands work from any account.

## Workflow

0. **Check for unmanaged launchers first.** If `list` shows an "Unmanaged launchers" section, offer `adopt` instead of creating a second launcher. Run it with `--dry-run`, show the user the output, and adopt only after they agree:
   ```bash
   "<plugin-root>/bin/agy-icon" adopt "/Applications/Antigravity work.app" --dry-run
   "<plugin-root>/bin/agy-icon" adopt "/Applications/Antigravity work.app"            # keeps current icon
   "<plugin-root>/bin/agy-icon" adopt "/Applications/Antigravity work.app" --color dusk # re-render
   ```
   The path stays the same (Dock pin keeps working) and the old bundle is moved to `~/Library/Application Support/antigravity-icon-kit/Backups.noindex/`.

1. **Inspect environment or existing launchers if helpful**
   ```bash
   "<plugin-root>/bin/agy-icon" doctor
   "<plugin-root>/bin/agy-icon" list
   ```

2. **Confirm target, color, and optional badge**
   - Ask the user for their preferred background color if not specified:
     - Solid presets: `graphite` (`#1C1F26`), `midnight` (`#1D3557`), `indigo` (`#4C3A9E`), `forest` (`#115E59`), `slate`, `plum`, `teal`, `crimson`
     - Dual-stop gradient presets: `aurora` (`#0F766E,#312E81`), `ocean` (`#1D4ED8,#0F766E`), `dusk` (`#4C1D95,#9D174D`), `carbon` (`#334155,#0F172A`)
     - Or any `#RRGGBB` solid / `#RRGGBB,#RRGGBB` dual gradient.
   - Ask if they want an optional short corner pill badge (`--badge WORK`, `--badge DEV`, `--badge 2`).
   - Determine mode:
     - **Single-app mode** (default): creates a lightweight launcher that checks and restores `/Applications/Antigravity.app`'s icon on launch.
     - **Multi-profile mode** (`--profile <name>`): creates `/Applications/Antigravity <name>.app` with an isolated runtime copy that auto-syncs newer host versions and restores the icon on launch.

3. **Run the CLI**
   - One-command MultiClaude-style multi-account setup (creates ParaGravity profile if needed, copies signed runtime, builds custom launcher, flushes macOS icon caches):
     ```bash
     "<plugin-root>/bin/agy-icon" setup-profile work --color aurora --badge WORK
     ```
   - Create a single-app launcher:
     ```bash
     "<plugin-root>/bin/agy-icon" create --color midnight --name "Antigravity Midnight"
     "<plugin-root>/bin/agy-icon" flush-cache
     ```
   - Recolor or update badge on an existing launcher:
     ```bash
     "<plugin-root>/bin/agy-icon" recolor "/Applications/Antigravity work.app" --color forest --badge PRO
     "<plugin-root>/bin/agy-icon" recolor "/Applications/Antigravity work.app" --clear-badge
     "<plugin-root>/bin/agy-icon" flush-cache
     ```
   - Sync all launchers without opening windows:
     ```bash
     "<plugin-root>/bin/agy-icon" sync
     ```
   - Directly apply or reset an icon once without creating a launcher:
     ```bash
     "<plugin-root>/bin/agy-icon" apply --color "#1C1F26" --target "/Applications/Antigravity.app"
     "<plugin-root>/bin/agy-icon" reset "/Applications/Antigravity.app"
     ```
   - Open the live local Icon Studio (previews 32/64/128 px icons on Light & Dark Docks) or verify launcher resilience:
     ```bash
     "<plugin-root>/bin/agy-icon" studio
     "<plugin-root>/bin/agy-icon" verify --json
     ```
   - Install or remove the zero-upload macOS Finder Quick Action globally or routed to a specific account profile:
     ```bash
     "<plugin-root>/bin/agy-icon" install-quick-action
     "<plugin-root>/bin/agy-icon" install-quick-action --profile work
     "<plugin-root>/bin/agy-icon" send-path --profile work /path/to/large-video.mp4
     "<plugin-root>/bin/agy-icon" uninstall-quick-action --profile work
     ```
   - Check for or install plugin & CLI updates across the main account and all ParaGravity profiles:
     ```bash
     "<plugin-root>/bin/agy-icon" update --check
     "<plugin-root>/bin/agy-icon" update
     ```

## Built-in Finder Reveal File Cards

This plugin also ships the `finder-reveal` MCP App (`show_file_card`). When delivering exported videos, images, archives, PDFs, or folders to the user, call `show_file_card` with the local paths so they can double-click to reveal in Finder, preview via Quick Look, open with the default app, or copy single/all paths (including `[本地文件索引]` format).

4. **Verify and inform the user**
   - Verify code signature validity with `codesign --verify -v <target_app>`.
   - Remind the user about avoiding same-account collision: always open the second account via `/Applications/Antigravity <profile>.app`, and explicitly select the second Google account during browser OAuth login.
   - Remind the user that macOS caches the Dock icon of an already-running process: quit (`⌘Q`) and reopen via the launcher for the running Dock tile to refresh.
   - Confirm that zero background LaunchAgents or daemons are installed.
