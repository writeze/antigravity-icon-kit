# antigravity-icon-kit

[English](README.md) | [中文文档](README.zh-CN.md)

![Color Presets Preview](assets/preview.svg)

Update-proof custom macOS app icons for Google Antigravity, packaged as both a standard **Antigravity Plugin** and a standalone zero-dependency CLI.

## What problem it solves

If you customize the Antigravity icon on macOS (for personal taste or to distinguish multiple accounts in the Dock), four things usually break:

1. **Updates reset the icon.** Each Antigravity update replaces the `.app` bundle and wipes custom Finder icons.
2. **Editing inside `.app/Contents/Resources/` breaks code signing.** Modifying `icon.icns` or `Assets.car` invalidates Google's Hardened Runtime signature.
3. **Background daemons waste battery.** Running a LaunchAgent watcher just to guard an icon is unnecessary overhead.
4. **White fringes and macOS Tahoe gray borders.** Cutting out the white background from `icon.icns` leaves rough edges, and legacy `.icns`-only bundles get wrapped inside a gray squircle frame on newer macOS releases.

`antigravity-icon-kit` avoids all four:

- Extracts the native `1024×1024` transparent foreground mark directly from your local `/Applications/Antigravity.app/Contents/Resources/Assets.car` at runtime (no copyrighted artwork is bundled in this repository).
- Renders a native macOS squircle icon in any `#RRGGBB` color via CoreGraphics.
- Applies the icon using top-level `Icon\r` + `FinderInfo`, leaving Google's original code signature valid (`codesign --verify -v` passes).
- Creates a lightweight `.app` launcher that checks and restores the icon **only when you click to launch** (exits immediately, zero background processes).

## Requirements

- macOS (Apple Silicon or Intel)
- Xcode Command Line Tools (`xcode-select --install`, for `clang`)
- `/Applications/Antigravity.app` installed locally
- Optional: [ParaGravity](https://github.com/edison-land/paragravity) (`~/.local/bin/pgrav`) if using `--profile` multi-account mode

## Option 1: Install as an Antigravity Plugin

Clone the repository into your Antigravity global plugins directory:

```bash
git clone https://github.com/<your-username>/antigravity-icon-kit.git \
  ~/.gemini/config/plugins/antigravity-icon-kit
```

Enable **Antigravity Icon Kit** in Antigravity Customizations. You can then ask Antigravity directly:

- `"Change my Antigravity macOS icon to midnight blue and keep it after updates"`
- `"Create a custom-colored launcher for my work Antigravity profile"`
- `"Recolor my existing Antigravity launcher to #115E59"`

## Option 2: Use the CLI directly

```bash
git clone https://github.com/<your-username>/antigravity-icon-kit.git
cd antigravity-icon-kit
chmod +x bin/agy-icon
```

### Single-instance launcher (survives updates)

Creates `/Applications/Antigravity Midnight.app`. Opening it verifies the icon on `/Applications/Antigravity.app` (restoring it automatically if an update cleared it) and opens Antigravity:

```bash
./bin/agy-icon create --color midnight --name "Antigravity Midnight"
```

### Multi-profile launcher (for ParaGravity)

Creates `/Applications/Antigravity work.app` backed by an isolated runtime copy in `~/Library/Application Support/Antigravity work/Runtimes.noindex/`. On launch, it syncs newer versions from `/Applications/Antigravity.app`, re-applies the icon, and launches the `work` profile:

```bash
./bin/agy-icon create --profile work --color "#115E59"
```

### Recolor an existing launcher

```bash
./bin/agy-icon recolor "/Applications/Antigravity work.app" --color "#4C3A9E"
```

### One-shot apply or reset

```bash
# Apply once without creating a launcher
./bin/agy-icon apply --color "#1C1F26" --target "/Applications/Antigravity.app"

# Restore default icon
./bin/agy-icon reset "/Applications/Antigravity.app"

# List built-in color presets
./bin/agy-icon presets
```

## Built-in color presets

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

You can also pass any custom 6-digit hex color such as `#2563EB`.

## Dock cache note

macOS caches the Dock icon of an already-running app process. After changing an icon, quit (`⌘Q`) the running Antigravity window and reopen it via your launcher for the Dock tile to refresh.

## Repository layout

```text
antigravity-icon-kit/
├── plugin.json                  # Antigravity plugin manifest
├── assets/logo.svg              # Plugin icon
├── skills/antigravity-icon/
│   └── SKILL.md                 # Agent instructions for plugin usage
├── bin/agy-icon                 # Main CLI and launcher generator
├── src/agy-icon-helper.m        # Native macOS AppKit/CoreGraphics helper (compiled locally)
├── tests/test-smoke.sh          # End-to-end smoke test suite
├── README.md
├── README.zh-CN.md
└── LICENSE
```

## License

MIT. This project is an independent utility and is not affiliated with Google. No Google assets or binaries are included in this repository.
