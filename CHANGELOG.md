# Changelog

All notable changes to this project will be documented in this file.

## [0.7.3] - 2026-12-16

### Fixed
- **Finder Reveal card hit zones & scroll stability (`mcp-ui/src/main.js`, `mcp-ui/build.mjs`, `mcp/card.html`)**:
  - Eliminated full DOM rebuilds (`root.innerHTML`) on row clicks, selection changes, status updates, and context menu open/close — stopping scroll jumps, flicker, and swallowed/misfired clicks in multi-file cards.
  - Strictly isolated the left file area (`.row-left`) from the right action bar (`.actions`) and removed whole-row `draggable` interference: single-clicking a filename now only selects (never accidentally opens Finder/Quick Look); double-clicking a filename opens Quick Look preview (or Finder for folders); fast-clicking any button never leaks `dblclick` to the row.
  - Made **预览 / Preview** the primary row button alongside **访达 / Finder**, **复制文件 / Copy File** (1-click `⌘V` file sharing), and a compact **⋯** menu button (giving filenames ~65 px more horizontal width) with a sticky card header.

## [0.7.2] - 2026-12-16

### Added
- **Smart non-blocking macOS Quick Look HUD (`mcp/quick-look-hud.js`)**:
  - Pressing `Space` or clicking **预览 / Quick Look** opens a native macOS floating preview window in open screen space beside Antigravity (multi-monitor aware; when full-width, stays above the bottom chat composer so it never covers the input box and never opens a right-hand Antigravity pane).
  - Standard images render directly via native `NSImageView` (instant, zero blank/white-screen issues); videos, PDFs, audio, Markdown, and documents render via native Quartz `QLPreviewView`.
  - Built-in **Drag to Share (`⠿ 拖拽分享文件`)** via native macOS `NSDraggingSource` (plus dragging the image body or titlebar proxy icon), **Copy File** (`NSPasteboard` file URL object), **Share** (native macOS `NSSharingServicePicker`), and **Finder** actions.
- **Right-click menu & real file-object copy (`copy_file`) in Finder Reveal card**:
  - Right-click any row for **Copy File (`⇧⌘C`, paste directly via `⌘V` into WeChat, Finder, Slack, or Mail)**, **Copy Path (`⌘C`)**, **Copy Path Index**, **Quick Look (`Space`)**, **Reveal in Finder (`Enter`)**, and **Open**.
  - Added header **Copy File** quick button (supports single and batch file-object copy) and `draggable="true"` on file rows.

### Changed
- Removed inline per-row image thumbnails from the Finder Reveal card so the file list stays compact and crisp with clean file-type badges.
- Replaced `assets/hero.jpg` and `assets/social-preview.png` with the rendered 5-icon floating Antigravity showcase.

## [0.7.1] - 2026-12-16

### Improved
- **Finder-grade Quick Look & thumbnails in Finder Reveal MCP App** (`mcp/finder-reveal-server.py`, `mcp-ui/src/main.js`, `mcp/card.html`):
  - Image rows now display live local 88 px JPEG thumbnails generated via macOS `sips` directly inside the inline chat card (never opening a right-hand Antigravity pane).
  - Quick Look (`Space` or **预览 / Quick Look** button) automatically activates the floating macOS Quick Look panel to the front, toggles closed on a second `Space` or `Esc`, and switches files seamlessly when pressing `↑`/`↓` while preview is open.
- **macOS locale detection fix**: ignores `LANG=C.UTF-8` when detecting system language so Chinese macOS systems (`zh-Hans_*`) reliably render localized Chinese UI across the Finder Reveal card, `agy-path-index`, and `install-quick-action`.

## [0.7.0] - 2026-12-16

### Added
- **Account-aware Finder routing (`--profile <name>`)**: `agy-icon install-quick-action --profile work` and `agy-icon send-path --profile work` target the exact running Antigravity profile process (or `main` for the primary account) by matching isolated runtime / `--user-data-dir` arguments, bringing that specific account window to front and pasting without uploading bytes (auto-launches the profile launcher if idle).
- **Live local Icon Studio (`agy-icon studio`)**: generates and opens a self-contained local preview (`src/studio.html`) using the real extracted `Antigravity.app` glyph at 32 / 64 / 128 px against both Light and Dark macOS Docks, displays existing launchers side-by-side, checks 32 px badge legibility, copies exact CLI commands, and exports 1024×1024 PNGs.
- **Independently verifiable resilience (`agy-icon verify [--json]`)**: checks `codesign --verify`, launcher & target `Icon\r` presence, host/runtime `CFBundleShortVersionString` parity, and `MGYProfile` Info.plist matching across managed launchers, with machine-readable JSON output.
- **Bilingual (English / Chinese) auto-localization & keyboard shortcuts**:
  - `mcp/finder-reveal-server.py` and `mcp-ui/src/main.js` automatically adapt to English or Chinese based on macOS / host locale instead of hardcoding Chinese strings.
  - Finder Reveal MCP cards now support `↑`/`↓` row selection, `Space` for Quick Look preview, `Enter` to reveal in Finder, and `⌘C` to copy the selected path.
  - `bin/agy-path-index` and `install-quick-action` auto-detect system language (`--lang auto|en|zh`), formatting `[Local File Index]` in English and `[本地文件索引]` in Chinese.
- Expanded smoke tests (`tests/test-smoke.sh`) to 18 end-to-end checks verifying profile-aware Finder routing, bilingual MCP cards, `agy-icon verify --json`, and `agy-icon studio --no-open`.

## [0.6.2] - 2026-12-16

### Changed
- Redesigned README top showcase with a clean centered Loop/Ice-style layout and studio-rendered macOS squircle hero (`assets/hero.jpg`) + 1280×640 GitHub Social Preview (`assets/social-preview.png`), removing the synthetic mockup GIF.

## [0.6.1] - 2026-12-16

### Added
- **Homebrew distribution (`brew install writeze/tap/agy-icon`)**: documented Homebrew installation as the primary quick-install path alongside `install.sh`.
- **Animated workflow showcase (`assets/demo-workflow.gif`)** and **GitHub social preview (`assets/social-preview.png`)** in `README.md` and `README.zh-CN.md`, plus a quick feature comparison table and GitHub issue/PR templates (`.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`).

### Fixed
- Explicitly set bare remote `HEAD` to `main` in smoke test `[16/16]` so macOS CI runners with default `master` branch pass reliably.

## [0.6.0] - 2026-12-16

### Added
- **Zero-Upload macOS Finder Quick Action** (`agy-icon install-quick-action` / `uninstall-quick-action`, powered by `bin/agy-path-index` + `~/Library/Services/发送路径索引到 Antigravity.workflow`): right-click any 20MB+ file or folder in Finder (or bind a macOS Services shortcut) to copy its `[本地文件索引] /path/to/file (size)` reference (0 bytes read/uploaded), activate the frontmost running Antigravity window (including ParaGravity profile windows), and paste directly into the prompt text box.
- CLI helper `agy-icon send-path [--plain] [--copy-only] [--print-only] <paths...>` for Terminal or automation workflows.
- **Finder Reveal MCP App upgrades** (`mcp/finder-reveal-server.py`, `mcp-ui/src/main.js`, `mcp/card.html`):
  - Added macOS Quick Look preview button (`quick_look`, non-blocking `/usr/bin/qlmanage -p`) for existing files.
  - Added multi-file header batch actions **Copy All** (`plain`) and **Copy Index** (`[本地文件索引]` format) via `copy_all_paths`.
  - Dynamically reports `plugin.json` version in MCP `serverInfo.version`.
- **One-command plugin & CLI self-updater** (`agy-icon update [--check] [--no-plugin] [--no-quick-action]`): safely fast-forwards the git checkout, re-syncs the Antigravity plugin across the main account and every ParaGravity profile, and refreshes the Finder Quick Action if installed.
- **Expanded `agy-icon doctor` diagnostics**: now reports `/usr/bin/python3`, main plugin version & Finder Reveal MCP readiness, per-profile plugin version sync status, and Finder Quick Action installation state.
- `install.sh` now supports `--quick-action` and `--all` (`--plugin --quick-action`) and sets executable permissions on `bin/agy-path-index` and `mcp/finder-reveal-server.py`.
- Updated `rules/AGENTS.md`, `skills/antigravity-icon/SKILL.md`, and `AGENT_SETUP.md` to cover Finder Reveal cards, zero-upload `[本地文件索引]` references, Quick Action installation, and `agy-icon update`.
- Expanded smoke test suite to 16 end-to-end checks (`tests/test-smoke.sh`), including Python `py_compile`, MCP `copy_all_paths` & `quick_look` protocol verification, Finder Quick Action `plutil -lint` & 20 MiB zero-upload formatting, and local bare-repo `agy-icon update` testing.

## [0.5.0] - 2026-12-14

### Added
- Built-in **Finder Reveal** MCP App (`mcp/finder-reveal-server.py` + `mcp/card.html`) and global rule (`rules/AGENTS.md`): renders an inline interactive file card in Antigravity chat with double-click-to-reveal, **Finder** (`open -R`), **Open** (`open`, with executable extensions blocked), and **Copy Path** (`pbcopy`).
- Zero external runtime dependencies: runs directly on macOS `/usr/bin/python3` with a pre-bundled single-file HTML card (source and build script included under `mcp-ui/`).
- `agy-icon install-plugin` and `setup-profile` now copy `mcp_config.json`, `rules/`, and `mcp/` into both the main Antigravity account and every existing ParaGravity isolated profile automatically.
- Profile launchers declare their profile in `Info.plist` as `MGYProfile` (string). Multigravity (`mgy`) uses this key to find the launcher for a profile and opens it for remote wake instead of the primary `Antigravity.app`. `create`, `setup-profile` and `adopt` write the key; `agy-icon sync` adds it to launchers made before this version and re-signs them, keeping the custom icon.
- Added smoke test `[14/14]` verifying `mcp_config.json`, plugin profile distribution of MCP/rules assets, and JSON-RPC end-to-end execution of `finder-reveal-server.py`.

### Changed
- `create --profile` rejects profile names mgy would not accept (allowed: letters, digits, `.`, `_`, `-`, up to 32 characters, not ending with `.`).

## [0.4.1] - 2026-12-09

### Fixed
- Backups of replaced launchers are no longer complete `.app` bundles that Spotlight, Launchpad and Apps list as extra copies of the launcher. They now go to `~/Library/Application Support/antigravity-icon-kit/Backups.noindex/` with an `.app-backup` suffix (rename back to `.app` to restore) and are unregistered from LaunchServices.

## [0.4.0] - 2026-12-09

### Added
- `agy-icon adopt <Launcher.app>` takes over launchers made by hand or before 0.4 (no `launcher.conf`). It reads the profile from the old `pgrav launch <name>` line, keeps the current icon unless `--color` is given, keeps the same path so Dock pins keep working, and moves the old bundle to a backup folder. `--dry-run` shows what it detects without changing anything.
- `agy-icon list` and `agy-icon doctor` point out unmanaged launchers and print the matching `adopt` command. `doctor` also warns when it runs inside an isolated profile.
- `setup-profile` links Skills, the `agy-icon` CLI and the plugin into the new profile (`--no-link` to skip).
- Profile launchers show one macOS notification after syncing a new Antigravity version. Dialogs follow the system language (Chinese or English) and pass text to `osascript` as arguments instead of building AppleScript strings.
- Environment overrides `PARAGRAVITY_PROFILES_DIR`, `AGY_ICON_PGRAV` and `AGY_ICON_BACKUP_DIR`.

### Changed
- `install.sh` and `install-plugin` install into the real home folder (resolved with `dscl`), not `$HOME`, so running them from an agent inside a ParaGravity window no longer hides the tool from the main account. Both then distribute to every existing profile (`--no-profiles` to skip).
- `create` builds the launcher in a hidden staging bundle and swaps it in only after signing. A failed build leaves the existing launcher untouched, files from older launchers no longer linger, and the previous bundle goes to `~/Library/Application Support/antigravity-icon-kit/Backups.noindex/` instead of being overwritten.
- Launchers store `PROFILES_DIR` and `PGRAV` in `launcher.conf`; `recolor` keeps them.

### Fixed
- When macOS App Management blocks writing into an app bundle, agy-icon now checks before it removes anything, so the existing icon stays. The launcher sends one notification naming the setting to allow (System Settings › Privacy & Security › App Management). Before, the fallback path deleted the old icon first and then failed to write the new one.
- `adopt` keeps the old launcher's bundle identifier (new `--bundle-id` option on `create`), so App Management, notification and Dock settings carry over.
- `agy-icon` called through the `~/.local/bin` symlink that `install.sh` creates now finds its repository. Before, `install-plugin` and `create` failed that way because the root was taken as `~/.local`.
- The smoke tests no longer touch real ParaGravity profiles on a Mac that has `pgrav` installed. They now run in a temporary profiles root with a fake `pgrav` path. 13 tests (was 11).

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
