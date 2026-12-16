<div align="center">
  <img src="assets/logo.svg" width="92" height="92" alt="antigravity-icon-kit logo" />
  <h1>antigravity-icon-kit</h1>
  <p><b>One Antigravity. Multiple accounts. Distinct Dock icons.</b><br/>Update-proof macOS icons, isolated multi-account launchers, account-aware zero-upload Finder routing, live Icon Studio, and an inline Finder Reveal MCP App — with zero background daemons.</p>
  <p>
    <b>English</b> · <a href="README.zh-CN.md">中文文档</a> · <a href="AGENT_SETUP.md">AI Agent Setup Guide</a>
  </p>
  <p>
    <a href="README.md#requirements"><img src="https://img.shields.io/badge/macOS-Apple%20Silicon%20%26%20Intel-111111?style=flat-square&logo=apple&logoColor=white" alt="macOS only" /></a>
    <a href="https://github.com/writeze/antigravity-icon-kit/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/writeze/antigravity-icon-kit/ci.yml?label=macOS%20CI&style=flat-square" alt="macOS CI" /></a>
    <a href="https://github.com/writeze/antigravity-icon-kit/releases"><img src="https://img.shields.io/github/v/release/writeze/antigravity-icon-kit?style=flat-square" alt="Release" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-0071e3?style=flat-square" alt="License: MIT" /></a>
  </p>
  <img src="assets/hero.jpg" alt="Antigravity Icon Kit macOS Squircle Icons" width="760" />
</div>

> **macOS only** (Apple Silicon & Intel). Built natively for macOS `.app` bundles, LaunchServices, Finder, Quick Look, Launchpad/Apps, and Dock. Not for Windows or Linux.

| Capability | Manual Hack / Watcher Daemon | `antigravity-icon-kit` |
| --- | --- | --- |
| Survives Antigravity updates | Resets every update | **Auto-syncs on launch** |
| Google Hardened Runtime signature | Broken when editing `.app` internals | **`codesign --verify` stays valid** |
| Background processes / battery | LaunchAgent daemon polling | **Zero background daemons** |
| Multi-account isolation | Same-account login collisions | **Isolated profiles + `MGYProfile` wake** |
| Local file reveal & Quick Look | Plain `file://` text links | **Built-in `/usr/bin/python3` MCP App card** |
| Large files (20MB+ video/archive) | Dragging triggers upload / limits | **Finder Quick Action (`0 B` uploaded)** |

## Let Your AI Agent Set It Up (One Sentence)

Paste this directly into **Antigravity, Claude Code, Cursor, or Codex** on your Mac — no manual steps needed:

```text
Read https://raw.githubusercontent.com/writeze/antigravity-icon-kit/main/AGENT_SETUP.md and set up a second Antigravity account launcher on my Mac with a midnight-blue icon (create the isolated profile and refresh macOS icon caches).
```

Or for single-account custom icon only:

```text
Read https://raw.githubusercontent.com/writeze/antigravity-icon-kit/main/AGENT_SETUP.md and create an update-proof midnight-blue launcher for my Antigravity.app on macOS.
```

## What problem it solves

When you customize the Antigravity icon or run multiple isolated accounts on macOS, five things normally break:

1. **Updates reset the icon.** Each Antigravity update replaces the `.app` bundle and wipes custom Finder icons.
2. **Editing inside `.app/Contents/Resources/` breaks code signing.** Modifying `icon.icns` or `Assets.car` invalidates Google's Hardened Runtime signature.
3. **Background daemons waste battery.** Running a LaunchAgent watcher just to guard an icon adds unnecessary overhead.
4. **White fringes and macOS Tahoe gray borders.** Cutting out the white background from `icon.icns` leaves rough edges, and legacy `.icns`-only bundles get wrapped in a gray squircle border on newer macOS releases.
5. **Inconsistent icons across Dock vs Finder/Launchpad.** Changing an app icon without bumping `CFBundleVersion` and flushing macOS `IconServices` leaves Launchpad/Apps showing the old icon while Dock shows the new one.

`antigravity-icon-kit` solves all five:

- Extracts the native `1024×1024` transparent foreground mark directly from your local `Antigravity.app` `Assets.car` at runtime (with an automatic `icon.icns` un-matting fallback for future releases; runtime icons are generated locally from your installed app).
- Renders a native macOS squircle icon in any solid `#RRGGBB`, dual-stop gradient `#RRGGBB,#RRGGBB`, or built-in preset, with an optional frosted pill badge (`--badge WORK`) for multi-account clarity.
- Applies the icon via top-level `Icon\r` + `FinderInfo`, leaving Google's original code signature valid (`codesign --verify -v` passes).
- Creates a lightweight `.app` launcher that checks/syncs updates and restores the icon **only when you click to launch** (exits immediately, zero background processes). After syncing a new Antigravity version it shows one system notification; error dialogs follow the system language (Chinese or English).
- Includes `agy-icon flush-cache` and automatic `CFBundleVersion` bumping so Finder, Launchpad/Apps, Spotlight, and Dock always stay in sync.
- Ships a built-in zero-dependency **Finder Reveal** MCP App (`mcp/finder-reveal-server.py`, powered by `/usr/bin/python3`) so exported videos, images, and folders render an inline card in chat with **double-click to reveal in Finder**, **Spacebar Quick Look HUD** (auto-positioned in open screen space without covering the chat composer, with native drag-to-share & macOS Share sheet), **right-click quick menu**, **Copy File (`⇧⌘C` / `⌘V` into WeChat, Finder, Slack, or Mail)**, **Copy Path (`⌘C`)**, and batch copy actions — automatically distributed to your main account and every ParaGravity profile on install.
- Includes a zero-upload macOS **Finder Quick Action** (`agy-icon install-quick-action`) to paste `[本地文件索引]` references for 20MB+ files or folders straight into Antigravity's prompt box (0 bytes read/uploaded), plus `agy-icon update` to upgrade the CLI, plugin, and all profiles in one command.

## Requirements

- **macOS only** (Apple Silicon or Intel)
- Xcode Command Line Tools (`xcode-select --install`, for `clang`)
- `Antigravity.app` installed in `/Applications` or `~/Applications`
- For multi-account mode (`setup-profile` / `--profile`): [ParaGravity](https://github.com/edison-land/paragravity) (`~/.local/bin/pgrav`)

## Quick Install

### Homebrew (Recommended)

```bash
brew install writeze/tap/agy-icon
agy-icon install-plugin        # install Antigravity plugin + Finder Reveal MCP App
agy-icon install-quick-action  # optional: zero-upload Finder Quick Action
```

### One-line install (CLI + Antigravity Plugin + Finder Quick Action)

```bash
curl -fsSL https://raw.githubusercontent.com/writeze/antigravity-icon-kit/main/install.sh | bash -s -- --all
```

Pass `--plugin` (without Quick Action) or omit flags to install only the CLI (`~/.local/bin/agy-icon`). After installing with `--plugin` or `--all`, enable **Antigravity Icon Kit (macOS)** in Antigravity Customizations. To upgrade later from GitHub and sync every profile, run `agy-icon update` (or `brew upgrade agy-icon && agy-icon install-plugin`).

Install once, use from every account: the installer always writes to your real home folder, even when you run it from an agent inside an isolated profile window (where `$HOME` points at the profile). It then links `agy-icon` into each ParaGravity profile's `~/.local/bin` and copies the plugin into each profile. Profiles created later with `setup-profile` get the CLI, plugin, and Skills automatically.

### Manual clone

```bash
git clone https://github.com/writeze/antigravity-icon-kit.git
cd antigravity-icon-kit
./bin/agy-icon doctor
./bin/agy-icon install-plugin   # optional: install as Antigravity Plugin
```

## CLI Usage

### Multi-account one-command setup (MultiClaude-style)

Creates the ParaGravity isolated profile (if needed), clones a signed runtime copy, builds `/Applications/Antigravity work.app` with your custom color and badge, and flushes macOS icon caches so Finder, Launchpad, and Dock stay consistent:

```bash
agy-icon setup-profile work --color aurora --badge WORK
```

The new profile also gets your Skills, the `agy-icon` CLI, and the plugin linked in. Pass `--no-link` to skip that.

### Take over a launcher you made earlier (`adopt`)

Launchers made by hand or before 0.4 have no `launcher.conf`, so `list` and `sync` used to skip them. `agy-icon list` and `agy-icon doctor` now point them out, and `adopt` converts them in place:

```bash
agy-icon adopt "/Applications/Antigravity work.app" --dry-run   # show what it detects, change nothing
agy-icon adopt "/Applications/Antigravity work.app"             # keep the current icon
agy-icon adopt "/Applications/Antigravity work.app" --color dusk --badge WORK
```

- The profile name is read from the old launch script (`pgrav launch <name>`); pass `--profile` if it cannot be detected.
- The path stays the same, so a Dock pin keeps working. The old bundle is moved to `~/Library/Application Support/antigravity-icon-kit/Backups.noindex/`, not deleted.
- Without `--color`, the current icon is kept and the color is recorded as `custom`; `recolor` then needs `--color`.

### Remote wake from your phone (Multigravity `mgy`)

Profile launchers declare their profile in `Info.plist` with the `MGYProfile` key (for example `MGYProfile = work`). A Multigravity gateway started with `--profile work` uses that key to find this launcher and opens it for remote wake, instead of the primary `Antigravity.app`, which would start without the profile's isolated HOME. Launchers created before this version get the key the next time you run `agy-icon sync`.

Keep one launcher per profile in `/Applications` or `~/Applications`. If mgy finds two launchers for the same profile, it does not guess which one to open; delete the extra copy or set `MGY_DESKTOP_APP_PATH` in that profile's `.env`.

### Instance sync, skill sync, and shared files across accounts

- **Instance sync**: Every time you open a profile launcher (or run `agy-icon sync`), it checks whether `/Applications/Antigravity.app` updated to a newer version and atomically syncs the signed runtime copy before restoring your custom icon.
- **Skill sync & shared files**: Share installed Skills (`~/.agents`, `~/.gemini/config/skills`) and everyday folders/configs (`Desktop`, `Documents`, `Downloads`, `.gitconfig`, `.ssh`, `.zshrc`) across isolated profiles while keeping `~/.gemini/antigravity` strictly isolated per Google account:

```bash
agy-icon link-shared work --all          # sync both skills and shared files
agy-icon link-shared work --skills       # sync skills only
agy-icon link-shared work --files        # sync shared files only
```

### Single-instance launcher (survives updates)

Creates `/Applications/Antigravity Midnight.app`. Opening it verifies `/Applications/Antigravity.app`'s icon (restoring it automatically if an update cleared it) and opens Antigravity:

```bash
agy-icon create --color midnight --name "Antigravity Midnight"
agy-icon flush-cache
```

### Recolor or change badge on an existing launcher

```bash
agy-icon recolor "/Applications/Antigravity work.app" --color "#1E3A8A,#6D28D9" --badge PRO
agy-icon recolor "/Applications/Antigravity work.app" --clear-badge
agy-icon flush-cache
```

### List, verify, preview in Studio, sync, flush cache, update, or diagnose

```bash
agy-icon studio                # live Light/Dark Dock preview at 32/64/128 px
agy-icon verify --json         # verify codesign, Icon\r, version parity & MGYProfile
agy-icon list
agy-icon sync
agy-icon flush-cache
agy-icon apply --color "#1C1F26" --target "/Applications/Antigravity.app"
agy-icon reset "/Applications/Antigravity.app"
agy-icon update --check
agy-icon update
agy-icon doctor
agy-icon presets
```

## Inline Finder Reveal File Cards (MCP App)

In Antigravity chat, plain `file://` links do not reveal local files directly in macOS Finder. When installed with `--plugin` (or `agy-icon install-plugin`), `antigravity-icon-kit` bundles a zero-dependency `/usr/bin/python3` MCP App (`finder-reveal`) plus a global rule (`rules/AGENTS.md`) across your main account and every ParaGravity profile:

- Whenever the agent delivers local files (such as `.mp4`, `.png`, `.pdf`, `.zip`, or exported folders), it renders a compact interactive card inline in the conversation.
- **Double-click any row** (or press `Enter`) / click **Finder** to call `open -R` and highlight the file in macOS Finder immediately.
- Press `Space` (or click **Quick Look**) to preview via `qlmanage -p`, `⌘C` to copy the selected path, `↑`/`↓` to move between rows, or click **Open** to launch with the default macOS app (executable extensions blocked).
- Automatically localizes to English or Chinese based on your macOS/host locale, with **Copy All** and **Copy Index** (`[Local File Index]` / `[本地文件索引]`) buttons on multi-file cards.
- All Finder action tools use `visibility: ["app"]` (triggered only by your clicks in the card, never by the model directly) and require zero Node.js runtime dependencies.
- To customize and rebuild the card UI from source, edit `mcp-ui/src/main.js` and run `npm --prefix mcp-ui install && npm --prefix mcp-ui run build`.

## Account-Aware Zero-Upload Finder Quick Action

Dragging a 20MB+ video, archive, or folder into Antigravity's chat composer uploads file bytes (or hits attachment size limits). Install the zero-daemon macOS Finder Quick Action globally or per account profile:

```bash
agy-icon install-quick-action                  # routes to frontmost Antigravity window
agy-icon install-quick-action --profile work   # routes directly to your 'work' profile window
agy-icon install-quick-action --profile main   # routes directly to your primary account window
```

- **Right-click in Finder** on any file(s) or folder(s) → **Quick Actions** → **Send Path Index to Antigravity** (or **Send Path to Antigravity (work)**; auto-localized to Chinese on Chinese macOS).
- Reads **0 bytes** of file content — formats `[Local File Index] /abs/path/to/file.mp4 (24.8 MB)` (or `[本地文件索引]` on Chinese macOS), targets the exact running account process (or launches its profile launcher if idle), and pastes directly into the prompt box.
- Also available from Terminal via `agy-icon send-path [--profile work] <file...>`, or remove with `agy-icon uninstall-quick-action [--profile work]`.

## Built-in Color Presets

![Color Presets and Badge Preview](assets/preview.svg)

### Solid

| Preset | Hex | Description |
| --- | --- | --- |
| `graphite` | `#1C1F26` | Dark charcoal |
| `midnight` | `#1D3557` | Midnight navy blue |
| `indigo` | `#4C3A9E` | Deep indigo violet |
| `forest` | `#115E59` | Forest teal green |
| `slate` | `#334155` | Cool slate gray |
| `plum` | `#581C87` | Deep plum purple |
| `teal` | `#0F766E` | Ocean teal |
| `crimson` | `#7F1D1D` | Dark crimson red |

### Dual-stop gradients

| Preset | Hex stops | Description |
| --- | --- | --- |
| `aurora` | `#0F766E,#312E81` | Teal to deep indigo |
| `ocean` | `#1D4ED8,#0F766E` | Cobalt blue to ocean teal |
| `dusk` | `#4C1D95,#9D174D` | Royal purple to deep rose |
| `carbon` | `#334155,#0F172A` | Slate to midnight charcoal |

You can also pass any custom `#RRGGBB` or `#RRGGBB,#RRGGBB` pair.

## Why multi-opening Antigravity can turn into the same account

Simply duplicating `Antigravity.app` or running `open -n -a Antigravity` on macOS will **not** give you two separate accounts. Both windows will silently become the **same Google account** for three reasons:

1. **Shared `$HOME` and `~/.gemini/antigravity`**: Antigravity's `language_server` stores account state and transcripts under `$HOME/.gemini/antigravity`. Without redirecting `HOME` per profile (which [ParaGravity](https://github.com/edison-land/paragravity) handles), both instances read and overwrite the exact same login state.
2. **Shared macOS `CFBundleIdentifier` (`com.google.antigravity`)**: Opening a copied bundle directly via Spotlight or `open -a` often routes back to the already-running primary Electron instance instead of launching the isolated profile. Always launch the second account via its dedicated launcher (`/Applications/Antigravity <profile>.app`).
3. **Browser OAuth auto-selecting Account 1**: When signing in inside the second window, your browser opens Google OAuth using your default Google session. Make sure to explicitly pick your **second Google account** in the browser picker (or use a different browser profile); otherwise both isolated profiles end up signed into Account 1.

`agy-icon setup-profile` avoids #1 and #2 by pairing each launcher with a ParaGravity-isolated `HOME` + `--user-data-dir` and an isolated runtime copy.

## Dock & Launchpad cache note

If Finder or Launchpad/Apps still displays an older icon color after recoloring, run `agy-icon flush-cache` (refreshes LaunchServices, user `IconServices`, Finder, and Dock without losing Dock pinned items). For an already-running Antigravity window, quit (`⌘Q`) and reopen via your launcher once.

## License

MIT. This project is an independent utility and is not affiliated with Google. No Google assets or prebuilt binaries are included in this repository.
