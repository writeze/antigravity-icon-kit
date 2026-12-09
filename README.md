# antigravity-icon-kit

[![macOS CI](https://github.com/zhengze0528-cmd/antigravity-icon-kit/actions/workflows/ci.yml/badge.svg)](https://github.com/zhengze0528-cmd/antigravity-icon-kit/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/zhengze0528-cmd/antigravity-icon-kit)](https://github.com/zhengze0528-cmd/antigravity-icon-kit/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[English](README.md) | [中文文档](README.zh-CN.md)

![Color Presets and Badge Preview](assets/preview.svg)

Update-proof custom macOS app icons for Google Antigravity, packaged as both a standard **Antigravity Plugin** and a standalone zero-dependency CLI.

## What problem it solves

When you customize the Antigravity icon on macOS (for personal taste or to separate multiple accounts in the Dock), four things normally break:

1. **Updates reset the icon.** Each Antigravity update replaces the `.app` bundle and wipes custom Finder icons.
2. **Editing inside `.app/Contents/Resources/` breaks code signing.** Modifying `icon.icns` or `Assets.car` invalidates Google's Hardened Runtime signature.
3. **Background daemons waste battery.** Running a LaunchAgent watcher just to guard an icon adds unnecessary overhead.
4. **White fringes and macOS Tahoe gray borders.** Cutting out the white background from `icon.icns` leaves rough edges, and legacy `.icns`-only bundles get wrapped in a gray squircle border on newer macOS releases.

`antigravity-icon-kit` avoids all four:

- Extracts the native `1024×1024` transparent foreground mark directly from your local `Antigravity.app` `Assets.car` at runtime (with an automatic `icon.icns` un-matting fallback for future releases; no copyrighted artwork is bundled in this repository).
- Renders a native macOS squircle icon in any solid `#RRGGBB`, dual-stop gradient `#RRGGBB,#RRGGBB`, or built-in preset, with an optional frosted pill badge (`--badge WORK`) for multi-account clarity.
- Applies the icon via top-level `Icon\r` + `FinderInfo`, leaving Google's original code signature valid (`codesign --verify -v` passes).
- Creates a lightweight `.app` launcher that checks and restores the icon **only when you click to launch** (exits immediately, zero background processes).

## Requirements

- macOS (Apple Silicon or Intel)
- Xcode Command Line Tools (`xcode-select --install`, for `clang`)
- `Antigravity.app` installed in `/Applications` or `~/Applications`
- Optional: [ParaGravity](https://github.com/edison-land/paragravity) (`~/.local/bin/pgrav`) if using `--profile` multi-account mode

## Quick Install

### One-line install (CLI + Antigravity Plugin)

```bash
curl -fsSL https://raw.githubusercontent.com/zhengze0528-cmd/antigravity-icon-kit/main/install.sh | bash -s -- --plugin
```

Omit `--plugin` to install only the CLI (`~/.local/bin/agy-icon`). After installing with `--plugin`, enable **Antigravity Icon Kit** in Antigravity Customizations and ask Antigravity in natural language:

- `"Change my Antigravity macOS icon to midnight blue and keep it after updates"`
- `"Create an aurora-gradient launcher with a WORK badge for my work profile"`
- `"List my Antigravity launchers and sync any icons that reverted after an update"`

### Manual clone

```bash
git clone https://github.com/zhengze0528-cmd/antigravity-icon-kit.git
cd antigravity-icon-kit
./bin/agy-icon doctor
./bin/agy-icon install-plugin   # optional: install as Antigravity Plugin
```

## CLI Usage

### Single-instance launcher (survives updates)

Creates `/Applications/Antigravity Midnight.app`. Opening it verifies `/Applications/Antigravity.app`'s icon (restoring it automatically if an update cleared it) and opens Antigravity:

```bash
agy-icon create --color midnight --name "Antigravity Midnight"
```

### Multi-profile launcher with gradient and badge (ParaGravity)

Creates `/Applications/Antigravity work.app` backed by an isolated runtime copy in `~/Library/Application Support/Antigravity work/Runtimes.noindex/`. On launch, it syncs newer versions from `/Applications/Antigravity.app`, re-applies the icon, and launches the `work` profile:

```bash
agy-icon create --profile work --color aurora --badge WORK
```

### Recolor or change badge on an existing launcher

```bash
agy-icon recolor "/Applications/Antigravity work.app" --color "#1E3A8A,#6D28D9" --badge PRO
agy-icon recolor "/Applications/Antigravity work.app" --clear-badge
```

### List and sync all launchers (without opening windows)

```bash
agy-icon list
agy-icon sync
```

### One-shot apply, reset, or diagnose

```bash
agy-icon apply --color "#1C1F26" --target "/Applications/Antigravity.app"
agy-icon reset "/Applications/Antigravity.app"
agy-icon doctor
agy-icon presets
```

## Built-in Color Presets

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

## Dock cache note

macOS caches the Dock icon of an already-running app process. After changing an icon, quit (`⌘Q`) the running Antigravity window and reopen it via your launcher for the Dock tile to refresh.

## License

MIT. This project is an independent utility and is not affiliated with Google. No Google assets or prebuilt binaries are included in this repository.
