# Changelog

All notable changes to this project will be documented in this file.

## [0.3.0] - 2026-12-09

### Added
- `agy-icon setup-profile <name>` one-command MultiClaude-style multi-account setup (ensures ParaGravity profile, creates isolated signed runtime copy, builds custom-colored launcher, and refreshes macOS icon caches).
- `agy-icon link-shared <profile>` to safely sync Skills (`~/.agents`, `~/.gemini/config/skills`) and shared user directories/configs (`Desktop`, `Documents`, `Downloads`, `.gitconfig`, `.ssh`, `.zshrc`) into isolated profiles without touching `~/.gemini/antigravity`.
- `agy-icon flush-cache [--no-restart]` to flush macOS LaunchServices, user `IconServices`, and Dock/Launchpad icon caches so Launchpad/Apps, Finder, and Dock always show matching icons.
- Automatic `CFBundleVersion` bump during `recolor` so macOS LaunchServices invalidates stale cached thumbnails.
- `AGENT_SETUP.md`, one-sentence AI Agent setup prompts, explicit **macOS only** platform badges/callouts, and documentation on avoiding same-account collisions when multi-opening Antigravity.

## [0.2.0] - 2026-12-09

### Added
- Optional frosted corner pill badge (`--badge <text>`, `--clear-badge`) for distinguishing multiple accounts at a glance in the Dock and App Switcher.
- Dual-stop diagonal gradient backgrounds (`#RRGGBB,#RRGGBB`) plus four gradient presets (`aurora`, `ocean`, `dusk`, `carbon`).
- Lifecycle commands: `agy-icon list`, `agy-icon sync` (`--sync-only` headless restore/sync), `agy-icon doctor`, and `agy-icon install-plugin`.
- One-line curl installer (`install.sh`, with `--plugin` option).
- Forward-compatible asset extraction fallback (`icon.icns` white-matte removal) and `~/Applications/Antigravity.app` auto-discovery.
- CI status, release, and license badges in `README.md` and `README.zh-CN.md`.

## [0.1.0] - 2026-12-09

### Added
- Native macOS Objective-C helper (`src/agy-icon-helper.m`) to extract the transparent foreground mark from a local `Antigravity.app`, render 1024×1024 macOS squircle icons in any `#RRGGBB` color, and apply or clear custom bundle icons.
- Zero-dependency CLI (`bin/agy-icon`) supporting `create` (single-instance and ParaGravity multi-profile modes), `recolor`, `apply`, `reset`, and `presets`.
- Launch-time version sync and icon self-healing with zero background daemons or LaunchAgents.
- Standard Antigravity Plugin manifest (`plugin.json`), skill instructions (`skills/antigravity-icon/SKILL.md`), and original SVG logo (`assets/logo.svg`).
- End-to-end smoke test suite (`tests/test-smoke.sh`) and macOS GitHub Actions CI workflow.
- English (`README.md`) and Simplified Chinese (`README.zh-CN.md`) documentation.
