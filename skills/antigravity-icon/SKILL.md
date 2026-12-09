---
name: antigravity-icon
description: Create and recolor update-proof custom macOS app icons for Google Antigravity (both single-instance and ParaGravity multi-profile setups) with zero background daemons. Use when the user wants to change the Antigravity Dock/Finder icon color, fix an icon that reverted after an app update, or set up distinct colored launchers for multiple Antigravity accounts.
---

# Antigravity Icon Kit (macOS)

Use this skill to customize Antigravity macOS app icons without breaking Google's code signature and without installing any background daemon or LaunchAgent.

## Prerequisites

- macOS with Xcode Command Line Tools (`clang`) installed.
- `/Applications/Antigravity.app` installed locally (the transparent foreground mark is extracted from the user's local `Assets.car` at runtime).
- For multi-profile mode (`--profile`), ParaGravity (`~/.local/bin/pgrav`) must be installed.

## Locating the CLI

The CLI script lives in the same plugin root as this `SKILL.md`:

```text
<plugin-root>/bin/agy-icon
```

Resolve `<plugin-root>` from the path where this `SKILL.md` was read (`../../bin/agy-icon`).

## Workflow

1. **Confirm target and color**
   - Ask the user for their preferred background color if not specified. Offer presets (`graphite` `#1C1F26`, `midnight` `#1D3557`, `indigo` `#4C3A9E`, `forest` `#115E59`) or any `#RRGGBB` hex code.
   - Determine whether they want:
     - **Single-app mode** (default): creates a self-healing launcher app (e.g. `/Applications/Antigravity Custom.app`) that verifies and re-applies the icon on `/Applications/Antigravity.app` before launching it.
     - **Multi-profile mode** (`--profile <name>`): creates `/Applications/Antigravity <name>.app` backed by an isolated runtime copy in `~/Library/Application Support/Antigravity <name>/Runtimes.noindex/` that auto-syncs host updates and re-applies the custom icon on every launch.

2. **Run the CLI**
   - Create a single-app launcher:
     ```bash
     "<plugin-root>/bin/agy-icon" create --color "#1D3557" --name "Antigravity Midnight"
     ```
   - Create a multi-profile launcher:
     ```bash
     "<plugin-root>/bin/agy-icon" create --profile work --color "#115E59"
     ```
   - Recolor an existing launcher created by this tool:
     ```bash
     "<plugin-root>/bin/agy-icon" recolor "/Applications/Antigravity work.app" --color "#4C3A9E"
     ```
   - Directly apply a color once without creating a launcher:
     ```bash
     "<plugin-root>/bin/agy-icon" apply --color "#1C1F26" --target "/Applications/Antigravity.app"
     ```
   - Restore the default icon:
     ```bash
     "<plugin-root>/bin/agy-icon" reset "/Applications/Antigravity.app"
     ```

3. **Verify and inform the user**
   - Verify code signature validity with `codesign --verify -v <target_app>`.
   - Remind the user that macOS caches the Dock icon of an already-running process: they should quit (`⌘Q`) and reopen Antigravity via the launcher for the running Dock icon to update.
   - Confirm that no background LaunchAgent or daemon is installed; all checks run only at launch time and exit immediately.
